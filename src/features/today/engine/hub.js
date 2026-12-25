/* Laptop dashboard: habit history (which days were ticked, open, missed or deliberately off). */
import { dayForDate } from "../../training/engine/plan.js";
import { addDays, dayIdx } from "../../../lib/dates.js";

const firstOf = (dates) => dates.filter(Boolean).sort()[0] || null;
const trueKeys = (map = {}) => Object.keys(map).filter((k) => map[k]);

/**
 * @returns [{ key, name, color, cells: [{ date, state }], done, due }]
 * state: done · miss · open (today, not ticked yet) · off (rest day / "None" / before you started using it).
 * "off" and "open" never count against you.
 */
export function habitHistory({ iso, days = 28, training = {}, cardio = {}, routines = {}, nutrition = {} }) {
  const { plan = null, moves = {}, checks = {}, kinds = {}, sessions = [] } = training;
  const logs = cardio.logs || [];
  const finished = sessions.filter((s) => s.finishedAt).map((s) => s.date);
  const dates = Array.from({ length: days }, (_, i) => addDays(iso, i - days + 1));

  const rows = [
    { key: "training", name: "Training", color: "var(--train)",
      first: firstOf([...trueKeys(checks), ...finished]),
      done: (d) => !!checks[d] || finished.includes(d),
      off: (d) => kinds[d] === "none" || !dayForDate(plan, d, moves) },
    // cardio is not due every day: days without it are neutral, never missed
    { key: "cardio", name: "Cardio", color: "var(--cardio)", first: null,
      done: (d) => logs.some((l) => l.date === d), off: () => true },
    { key: "routine", name: "Evening routine", color: "var(--mobility)",
      first: firstOf(trueKeys(routines.done)),
      done: (d) => !!routines.done?.[d], off: (d) => !routines.schedule?.[dayIdx(d)] },
    { key: "creatine", name: "Creatine", color: "var(--money)",
      first: firstOf(trueKeys(nutrition.creatine)),
      done: (d) => !!nutrition.creatine?.[d], off: () => false },
    { key: "food", name: "Food logged", color: "var(--good)",
      first: firstOf(trueKeys(nutrition.foodLogged)),
      done: (d) => !!nutrition.foodLogged?.[d], off: () => false },
  ];

  return rows.map(({ key, name, color, first, done, off }) => {
    const cells = dates.map((date) => {
      const state = done(date) ? "done" : off(date) || !first || date < first ? "off" : date === iso ? "open" : "miss";
      return { date, state };
    });
    const n = cells.filter((c) => c.state === "done").length;
    return { key, name, color, cells, done: n, due: n + cells.filter((c) => c.state === "miss").length };
  });
}
