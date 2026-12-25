/* Which food day applies to a date: bulk until the cut starts, then the cut week (pure, tested). */
import { CUT_WEEK, BULK_WEEK } from "../data/foodWeek.js";
import { addDays, dayIdx } from "../../../lib/dates.js";

/**
 * @param cutStart Monday the cut starts (null = no cut planned)
 * @returns { phase, eat, prep, cook, protein } — the weekend before the cut already shops and cooks for it.
 */
export function foodDay(iso, { cutStart = null, goal = "bulk" } = {}) {
  const cutFrom = goal === "cut" ? "0000-00-00" : cutStart;
  const d = dayIdx(iso);
  const phase = cutFrom && iso >= cutFrom ? "cut" : "bulk";
  const eat = (phase === "cut" ? CUT_WEEK : BULK_WEEK)[d].eat;
  const prepCut = cutFrom && (phase === "cut" || iso >= addDays(cutFrom, -2));
  const { prep, cook = false } = (prepCut ? CUT_WEEK : BULK_WEEK)[d];
  return { phase, eat, prep, cook, protein: eat.reduce((n, m) => n + m.p, 0) };
}

/** The user's cut start from the profile: pending goal switch, or already cutting. */
export const foodPhase = (profile) => ({ goal: profile.goal, cutStart: profile.pendingGoal?.goal === "cut" ? profile.pendingGoal.from : null });
