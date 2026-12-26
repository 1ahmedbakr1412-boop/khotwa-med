import type { Flashcard } from "./types";

/** SM-2-lite spaced repetition. grade: 0=Again, 1=Hard, 2=Good, 3=Easy */
export function schedule(card: Flashcard, grade: 0 | 1 | 2 | 3): Flashcard {
  const now = Date.now();
  let { ease, intervalDays, reps, lapses } = card;
  if (grade === 0) {
    lapses += 1; reps = 0; intervalDays = 0;
    return { ...card, ease: Math.max(1.3, ease - 0.2), intervalDays, reps, lapses, dueAt: now + 10 * 60 * 1000 };
  }
  if (reps === 0) intervalDays = grade === 3 ? 4 : 1;
  else if (reps === 1) intervalDays = grade === 1 ? 2 : grade === 3 ? 6 : 3;
  else intervalDays = Math.round(intervalDays * (grade === 3 ? ease * 1.4 : grade === 1 ? 1.2 : ease));
  ease = Math.min(2.8, Math.max(1.3, ease + (grade === 3 ? 0.15 : grade === 1 ? -0.05 : 0)));
  return { ...card, ease, intervalDays: Math.max(1, intervalDays), reps: reps + 1, lapses, dueAt: now + Math.max(1, intervalDays) * 86400000 };
}
export const isDue = (c: Flashcard, now = Date.now()) => c.dueAt <= now;
