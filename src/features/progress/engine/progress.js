/* Weekly progress: weight averages and to-dos per week (weeks start Monday). Pure, unit-tested. */
import { addDays, weekStart } from "../../../lib/dates.js";

export function weekWeight(weights, ws) {
  const list = (weights || []).filter((w) => w.date >= ws && w.date <= addDays(ws, 6));
  return list.length ? { avg: list.reduce((a, w) => a + w.kg, 0) / list.length, n: list.length } : null;
}
/** Change against the week before, in kg and % — null if either week has no weigh-in. */
export function weightChange(weights, ws) {
  const a = weekWeight(weights, addDays(ws, -7)), b = weekWeight(weights, ws);
  return a && b ? { kg: b.avg - a.avg, pct: ((b.avg - a.avg) / a.avg) * 100 } : null;
}
/** To-dos of a week: done in it, plus — for the running week — everything still open. */
export function weekTodos(items, ws, now) {
  const we = addDays(ws, 6);
  const done = items.filter((t) => t.done && t.done >= ws && t.done <= we);
  const open = weekStart(now) === ws ? items.filter((t) => !t.done) : [];
  return { done, open, total: done.length + open.length };
}
export const lastWeeks = (now, n = 8) => Array.from({ length: n }, (_, i) => addDays(weekStart(now), (i - n + 1) * 7));
