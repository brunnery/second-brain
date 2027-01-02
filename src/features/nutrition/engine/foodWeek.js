/* Which food day applies to a date: bulk until the cut starts, then the cut week (pure, tested). */
import { CUT_WEEK, BULK_WEEK, BOXES } from "../data/foodWeek.js";
import { GROCERIES } from "../data/groceries.js";
import { addDays, dayIdx } from "../../../lib/dates.js";

/** kcal + protein of a meal or box; missing grocery items fall back to the default values. */
export function mealMacro(m, groceries = GROCERIES) {
  const val = (id, k) => groceries.find((i) => i.id === id)?.[k] ?? GROCERIES.find((i) => i.id === id)?.[k] ?? 0;
  const sum = (k) => Object.entries(m.items || {}).reduce((n, [id, g]) => n + (g * val(id, k)) / 100, m.est?.[k] || 0);
  return { kcal: sum("kcal"), p: sum("p") };
}
export const boxMacro = (k, groceries) => mealMacro(BOXES[k], groceries);

/* A long run burns about 90 kcal per km. Up to 10 km is in the normal day; beyond that the fuel and
   extra rice, pasta, potatoes or bread make up for it, so the long run does not add to the deficit. */
const KCAL_PER_KM = 90;
function longRunMeals(run, groceries) {
  const items = { gel: run.fuel.gels * 40, drink: run.fuel.bottles * 32 };
  const fuel = { when: "During run", name: "Gels and carb drink", amount: run.fuel.text, items };
  const open = (run.km - 10) * KCAL_PER_KM - mealMacro(fuel, groceries).kcal;
  const dry = Math.round(open / 355 / 0.25) * 25;
  return { fuel, extra: dry > 0 ? { when: "Extra", name: "More carbs for the long run", amount: `${dry} g rice or pasta (dry) or the same in bread and potatoes, split over brunch and dinner`, items: { rice: dry } } : null };
}

/**
 * @param cutStart Monday the cut starts (null = no cut planned)
 * @param run { km, fuel } the day's long run, if it needs fuel
 * @returns { phase, eat, prep, cook, kcal, protein } — the weekend before the cut already shops and cooks for it.
 */
export function foodDay(iso, { cutStart = null, goal = "bulk", run = null, groceries } = {}) {
  const cutFrom = goal === "cut" ? "0000-00-00" : cutStart;
  const d = dayIdx(iso);
  const phase = cutFrom && iso >= cutFrom ? "cut" : "bulk";
  let eat = (phase === "cut" ? CUT_WEEK : BULK_WEEK)[d].eat;
  if (run?.fuel) {
    const { fuel, extra } = longRunMeals(run, groceries);
    const at = eat.findIndex((m) => m.when === "Before run") + 1;
    eat = [...eat.slice(0, at), fuel, ...eat.slice(at), ...(extra ? [extra] : [])];
  }
  const prepCut = cutFrom && (phase === "cut" || iso >= addDays(cutFrom, -2));
  const { prep, cook = false } = (prepCut ? CUT_WEEK : BULK_WEEK)[d];
  const sum = eat.map((m) => mealMacro(m, groceries)).reduce((a, m) => ({ kcal: a.kcal + m.kcal, p: a.p + m.p }), { kcal: 0, p: 0 });
  return { phase, eat, prep, cook, kcal: Math.round(sum.kcal / 10) * 10, protein: Math.round(sum.p) };
}

export const weekAverage = (days) => ({
  kcal: Math.round(days.reduce((n, d) => n + d.kcal, 0) / days.length / 10) * 10,
  protein: Math.round(days.reduce((n, d) => n + d.protein, 0) / days.length),
});

/** The user's cut start from the profile: pending goal switch, or already cutting. */
export const foodPhase = (profile) => ({ goal: profile.goal, cutStart: profile.pendingGoal?.goal === "cut" ? profile.pendingGoal.from : null });
