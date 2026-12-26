import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import type { AppUser, NotebookData } from "./types";
import { emptyData } from "./types";

/**
 * Supabase integration (enabled automatically when env keys are present).
 *
 * - Auth: Supabase Auth (email/password). Sessions sync across devices.
 * - Data: one JSON document per user in the `user_data` table (RLS: users can
 *   only read/write their own row). The relational tables in
 *   supabase/schema.sql (notebooks/sources/chunks/…) remain the migration path
 *   for server-side analytics/embeddings later.
 * - Files: original PDFs are uploaded to the private `lectures` Storage bucket
 *   under `{user_id}/{notebook_id}/{source_id}.pdf` (best-effort mirror; text
 *   extraction still happens in the browser).
 *
 * If NEXT_PUBLIC_SUPABASE_URL / ANON_KEY are not set, every helper below is
 * bypassed and the app runs in local Demo Mode (see lib/storage.ts).
 * The anon key is safe in the browser ONLY because RLS is enabled — never
 * put the service-role key in NEXT_PUBLIC_ variables.
 */
let client: SupabaseClient | null | undefined;
export function getSupabase(): SupabaseClient | null {
  if (client !== undefined) return client;
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  client = url && anon && !url.includes("YOUR-PROJECT") ? createClient(url, anon) : null;
  return client;
}
export const supabaseEnabled = () => getSupabase() !== null;

const toAppUser = (u: { id: string; email?: string; user_metadata?: Record<string, unknown> }): AppUser => ({
  id: u.id,
  email: u.email || "",
  name: (typeof u.user_metadata?.name === "string" && u.user_metadata.name) || (u.email || "Student").split("@")[0],
});

export async function supabaseRegister(name: string, email: string, password: string): Promise<AppUser> {
  const sb = getSupabase()!;
  const { data, error } = await sb.auth.signUp({ email, password, options: { data: { name } } });
  if (error) throw new Error(error.message);
  if (!data.user) throw new Error("Could not create the account. Please try again.");
  if (!data.session) throw new Error("Almost done ✅ — check your email and click the confirmation link, then log in here.");
  return toAppUser(data.user);
}
export async function supabaseLogin(email: string, password: string): Promise<AppUser> {
  const sb = getSupabase()!;
  const { data, error } = await sb.auth.signInWithPassword({ email, password });
  if (error) throw new Error(error.message.includes("Invalid login") ? "Email or password is wrong." : error.message);
  if (!data.user) throw new Error("Login failed. Please try again.");
  return toAppUser(data.user);
}
export async function supabaseSessionUser(): Promise<AppUser | null> {
  const sb = getSupabase(); if (!sb) return null;
  const { data } = await sb.auth.getSession();
  return data.session?.user ? toAppUser(data.session.user) : null;
}
export async function supabaseLogout() { await getSupabase()?.auth.signOut(); }

/** Load the signed-in user's synced document (creates an empty one on first login). */
export async function cloudLoad(userId: string): Promise<NotebookData> {
  const sb = getSupabase(); if (!sb) return emptyData();
  const { data, error } = await sb.from("user_data").select("data").eq("user_id", userId).maybeSingle();
  if (error || !data) {
    const fresh = emptyData();
    await sb.from("user_data").upsert({ user_id: userId, data: fresh, updated_at: new Date().toISOString() });
    return fresh;
  }
  return { ...emptyData(), ...(data.data as NotebookData) };
}
/** Save the user's document (debounced by the caller). */
export async function cloudSave(userId: string, data: NotebookData): Promise<void> {
  const sb = getSupabase(); if (!sb) return;
  const { error } = await sb.from("user_data").upsert({ user_id: userId, data, updated_at: new Date().toISOString() });
  if (error) throw new Error(error.message);
}
/** Mirror the original PDF into private Storage (best-effort; failures are non-fatal). */
export async function cloudUploadPdf(userId: string, notebookId: string, sourceId: string, file: File): Promise<boolean> {
  const sb = getSupabase(); if (!sb) return false;
  try {
    const path = `${userId}/${notebookId}/${sourceId}.pdf`;
    const { error } = await sb.storage.from("lectures").upload(path, file, { contentType: "application/pdf", upsert: true });
    return !error;
  } catch { return false; }
}
