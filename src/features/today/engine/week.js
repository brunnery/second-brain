/* Mon–Sun overview for the Today "this week" sheet: training, cardio, evening routine, creatine, weight. */
import { dayForDate } from "../../training/engine/plan.js";
import { kindForDate } from "../../training/engine/kinds.js";
import { weekDays, dayIdx } from "../../../lib/dates.js";

/**
 * kind "none" / noCardio = deliberately skipped (ticked off, not counted).
 * @returns [{ date, planned, kind, done, cardio: [log], noCardio, routine: { planned, done }, creatine: bool, weight: kg|null }]
 * `kind` is what you picked/trained (falls back to the plan), `planned` is the plan's default.
 */
export function weekOverview({ iso, training, cardioLogs = [], cardioPicks = {}, routines = {}, creatine = {}, weights = [] }) {
  const { plan = null, moves = {}, checks = {}, kinds = {}, sessions = [] } = training || {};
  return weekDays(iso).map((date) => {
    const day = dayForDate(plan, date, moves);
    return {
      date,
      planned: kindForDate({}, date, day),
      kind: kindForDate(kinds, date, day),
      done: !!checks[date] || sessions.some((s) => s.date === date && s.finishedAt),
      cardio: cardioLogs.filter((l) => l.date === date),
      noCardio: cardioPicks[date] === "none",
      routine: { planned: routines.schedule?.[dayIdx(date)] || null, done: routines.done?.[date] || null },
      creatine: !!creatine[date],
      weight: weights.find((w) => w.date === date)?.kg ?? null,
    };
  });
}

/** Days of the current week (Mon → today) that can still be edited on Today; future days are locked. */
export function editableDays(iso) {
  return weekDays(iso).filter((date) => date <= iso);
}
