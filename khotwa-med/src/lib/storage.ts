import { emptyData, type AppUser, type NotebookData } from "./types";

/** Tiny IndexedDB key-value store (survives reloads, larger than localStorage). Falls back to localStorage. */
function openDb(): Promise<IDBDatabase | null> {
  return new Promise((res) => {
    if (typeof indexedDB === "undefined") return res(null);
    const req = indexedDB.open("khotwa-med", 1);
    req.onupgradeneeded = () => req.result.createObjectStore("kv");
    req.onsuccess = () => res(req.result);
    req.onerror = () => res(null);
  });
}
async function kvGet<T>(key: string): Promise<T | null> {
  const db = await openDb();
  if (!db) { try { const v = localStorage.getItem(key); return v ? JSON.parse(v) : null; } catch { return null; } }
  return new Promise((res) => {
    const tx = db.transaction("kv", "readonly").objectStore("kv").get(key);
    tx.onsuccess = () => res((tx.result as T) ?? null);
    tx.onerror = () => res(null);
  });
}
async function kvSet(key: string, value: unknown): Promise<boolean> {
  const db = await openDb();
  if (!db) { try { localStorage.setItem(key, JSON.stringify(value)); return true; } catch { return false; } }
  return new Promise((res) => {
    const tx = db.transaction("kv", "readwrite").objectStore("kv").put(value, key);
    tx.onsuccess = () => res(true); tx.onerror = () => res(false);
  });
}

// Demo accounts store only a SHA-256 hash — this is NOT production auth.
// Production auth = Supabase Auth (see supabase/schema.sql + lib/supabase.ts).
async function sha256(s: string) {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s));
  return Array.from(new Uint8Array(buf)).map((b) => b.toString(16).padStart(2, "0")).join("");
}
interface DemoUser { id: string; email: string; name: string; passHash: string; }

export async function register(name: string, email: string, password: string): Promise<AppUser> {
  const users = (await kvGet<DemoUser[]>("users")) || [];
  if (users.some((u) => u.email === email.toLowerCase())) throw new Error("This email already has an account. Try logging in.");
  const u: DemoUser = { id: "u_" + Math.random().toString(36).slice(2, 10), email: email.toLowerCase(), name, passHash: await sha256(password) };
  users.push(u); await kvSet("users", users);
  const pub = { id: u.id, email: u.email, name: u.name };
  await kvSet("session", pub);
  await kvSet(`data_${u.id}`, emptyData());
  return pub;
}
export async function login(email: string, password: string): Promise<AppUser> {
  const users = (await kvGet<DemoUser[]>("users")) || [];
  const h = await sha256(password);
  const u = users.find((x) => x.email === email.toLowerCase());
  if (!u || u.passHash !== h) throw new Error("Email or password is wrong. Check spelling, or create an account.");
  const pub = { id: u.id, email: u.email, name: u.name };
  await kvSet("session", pub);
  return pub;
}
export const getSession = () => kvGet<AppUser>("session");
export async function logout() { const db = await openDb(); if (db) db.transaction("kv", "readwrite").objectStore("kv").delete("session"); else localStorage.removeItem("session"); }
export const loadData = async (userId: string): Promise<NotebookData> => (await kvGet<NotebookData>(`data_${userId}`)) || emptyData();
export const saveData = (userId: string, data: NotebookData) => kvSet(`data_${userId}`, data);
