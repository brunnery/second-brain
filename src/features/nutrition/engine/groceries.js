/* Weekly grocery list: ticks per week, grouping, kcal / protein estimate (pure, tested). */
import { GROCERY_CATS } from "../data/groceries.js";
import { addDays, dayIdx, weekStart } from "../../../lib/dates.js";

const KEEP_WEEKS = 8;
const ticksOf = (g, iso) => g.ticks?.[weekStart(iso)] || {};

/** State of this week's shopping. Staples can be ticked but never hold up "done". */
export function groceryWeek(g, iso) {
  const ticks = ticksOf(g, iso);
  const need = g.items.filter((i) => !i.staple);
  const left = need.filter((i) => !ticks[i.id]).length;
  return { ticks, total: need.length, left, done: g.done?.[weekStart(iso)] ?? (need.length > 0 && left === 0) };
}

const recent = (byWeek, iso) => Object.fromEntries(Object.entries(byWeek || {}).filter(([w]) => w >= addDays(weekStart(iso), -7 * KEEP_WEEKS)));

export function toggleItem(g, iso, id) {
  const w = weekStart(iso), ticks = { ...ticksOf(g, iso) };
  if (ticks[id]) delete ticks[id]; else ticks[id] = true;
  const done = { ...recent(g.done, iso) };
  delete done[w]; // the list decides again
  return { ...g, ticks: { ...recent(g.ticks, iso), [w]: ticks }, done };
}

/** The one tick for the whole shopping. */
export const toggleDone = (g, iso) => ({ ...g, done: { ...recent(g.done, iso), [weekStart(iso)]: !groceryWeek(g, iso).done } });

export function resetWeek(g, iso) {
  const w = weekStart(iso), ticks = { ...g.ticks }, done = { ...g.done };
  delete ticks[w]; delete done[w];
  return { ...g, ticks, done };
}

/** Average per day from what is eaten in a week; exact = items with real label values. */
export function groceryMacros(items) {
  const sum = (k) => items.reduce((n, i) => n + ((i.use || 0) * (i[k] || 0)) / 100, 0) / 7;
  return { kcal: Math.round(sum("kcal") / 10) * 10, p: Math.round(sum("p")), exact: items.filter((i) => i.exact).length, total: items.length };
}

/** [[title, items]] by category, or by store with staples and items without a store last. */
export function groupGroceries(items, by = "cat") {
  if (by === "cat") return Object.entries(GROCERY_CATS).map(([k, t]) => [t, items.filter((i) => (i.staple ? "staple" : i.cat) === k)]).filter(([, l]) => l.length);
  const stores = [...new Set(items.map((i) => i.store).filter(Boolean))].sort();
  return [...stores, ""].map((s) => [s || "No store yet", items.filter((i) => (i.store || "") === s).sort((a, b) => a.staple - b.staple)]).filter(([, l]) => l.length);
}

/** Shopping is on the weekend: show the box on Today on Saturday and Sunday. */
export const isShoppingDay = (iso) => dayIdx(iso) >= 5;
