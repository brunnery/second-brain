/* The training kinds you can pick on Today (plus "none"), and which one a plan day defaults to. */
export const TRAINING_KINDS = {
  push: { name: "Push", focus: "Chest · shoulders · triceps" },
  pull: { name: "Pull", focus: "Back · biceps · posture" },
  legs: { name: "Legs", focus: "Quads · hamstrings · glutes · core" },
};

/** Default kind for a plan day ("Push A" → push). Unknown names (upper, full body…) → null. */
export function kindOfDay(day) {
  const n = (day?.name || "").toLowerCase();
  return Object.keys(TRAINING_KINDS).find((k) => n.startsWith(k)) || null;
}

/** Kind shown for a date: your own pick wins, otherwise the plan day's default. */
export function kindForDate(kinds = {}, iso, day) {
  return kinds[iso] || kindOfDay(day);
}
