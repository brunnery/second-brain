/* All 26 weeks of the cut plan in one table, as planned (without your own moves or swaps). */
import { PROGRAM_WEEKS, LONG_RUN_KM, programWeek, programDays } from "./program.js";
import { addDays, weekStart } from "../../../lib/dates.js";

/** "Run · 4 × 4 min · Intervals" → "4 × 4 min" */
const amount = (w) => w.name.split(" · ")[1];

/** @returns [{ week, phase, deload, from, stairs, thursday, longKm, minutes }] */
export function programTable(start, lookup) {
  const first = weekStart(start);
  return Array.from({ length: PROGRAM_WEEKS }, (_, i) => {
    const from = addDays(first, i * 7);
    const info = programWeek(from, first);
    const w = programDays(info).map((d) => lookup(d.workoutId));
    return { ...info, from, stairs: amount(w[1]), thursday: amount(w[3]), longKm: LONG_RUN_KM[i], minutes: w.reduce((n, x) => n + x.minutes, 0) };
  });
}
