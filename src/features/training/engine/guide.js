/* Which framework session to show for a day, and its deload version (pure, tested). */
import { FRAMEWORK } from "../data/framework.js";

/** Deload: same weights, about half the sets (3 → 2, 2 → 1, 1 → 1), everything RIR 3. */
export const deloadSets = (sets) => Math.max(1, sets - 1);

/**
 * @param kind     "push" | "pull" | "legs" (what is picked on Today)
 * @param dayKey   plan day key, e.g. "pushB"
 * @param variant  "A" | "B" to override
 * @returns { key, ...session } or null
 */
export function guideFor({ kind, dayKey, variant }) {
  if (!kind || kind === "none") return null;
  let key = variant ? `${kind}${variant}` : null;
  if (!key) key = FRAMEWORK[dayKey]?.kind === kind ? dayKey : `${kind}A`;
  const s = FRAMEWORK[key];
  return s ? { key, ...s } : null;
}

/** Lines adjusted for a deload week. */
export function sessionLines(block, deload) {
  return (block.lines || []).map((l) => (deload ? { ...l, sets: deloadSets(l.sets), rir: l.rir == null ? null : 3 } : l));
}

/** Hard sets in a session (warm-up excluded), for the header. */
export function hardSets(session, deload = false) {
  return session.blocks.reduce((n, b) => n + sessionLines(b, deload).reduce((m, l) => m + l.sets, 0), 0);
}

/* ---------- ticking blocks in the guide (per day) ---------- */
/** Blocks that count for "all done" (warm-up is optional). */
export const countedBlocks = (session) => session.blocks.map((b, i) => i).filter((i) => !!session.blocks[i].lines);

export function guideProgress(session, entry) {
  const idx = countedBlocks(session);
  const done = entry?.key === session.key ? idx.filter((i) => entry.blocks?.[i]?.done).length : 0;
  return { done, total: idx.length, all: idx.length > 0 && done === idx.length };
}

/** Update one block of a day's entry. Switching A/B starts a fresh entry. */
export function patchBlock(entry, key, i, patch) {
  const base = entry?.key === key ? entry : { key, blocks: {} };
  return { ...base, blocks: { ...base.blocks, [i]: { ...(base.blocks?.[i] || {}), ...patch } } };
}
