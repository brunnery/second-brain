/* ================================================================
   CUT PLAN JAN–JUN — fixed weekly cardio program (pure, unit-tested)
   Running first, Stairmaster only for hard sessions, bike / incline
   walk for easy non-running work. 26 weeks from the start Monday:
     Phase 1 (wk 1–4)   base: all easy, strides from wk 2, stairs light
     Phase 2 (wk 5–12)  + run intervals Thu, stair intervals Tue
     Phase 3 (wk 13–26) VO2 / threshold alternating, long run to 30 km
   Every 4th week is a deload (less volume, no hard run).
   Weekday 0 = Mon. when: "am" (before the gym) · "post" (after lifting) · "long" (Sunday)
   ================================================================ */
import { addDays, daysBetween, weekStart } from "../../../lib/dates.js";

export const PROGRAM_WEEKS = 26;
export const DEFAULT_PROGRAM_START = "2027-01-04";

/* Sunday long run, km per week (index 0 = week 1) */
/* Each step ≤ ~10 % above the longest run of the previous 30 days (Frandsen 2025, BJSM);
   deload weeks drop back without resetting that reference. Peak: 3 × 30 km (wk 21, 23, 25). */
export const LONG_RUN_KM = [10, 11, 12, 10, 13, 14, 15, 12, 16, 17, 18, 14, 19, 20, 22, 17, 24, 26, 28, 21, 30, 24, 30, 22, 30, 22];

export const PROGRAM_PHASES = {
  1: { name: "Base", weeks: "1–4", blurb: "Everything easy. Heart rate down to where it was in summer, joints used to running again." },
  2: { name: "Intensity", weeks: "5–12", blurb: "Run intervals on Thursday, stair intervals on Tuesday. 2 hard sessions a week, rest easy." },
  3: { name: "Towards 30 km", weeks: "13–26", blurb: "VO₂ max and threshold alternate, long run up to 30 km (three times), sometimes with a fast finish." },
};

/** Week of the program (1–26) for any date, or null outside it. */
export function programWeek(iso, start = DEFAULT_PROGRAM_START) {
  const w = Math.floor(daysBetween(weekStart(start), weekStart(iso)) / 7) + 1;
  if (w < 1 || w > PROGRAM_WEEKS) return null;
  const phase = w <= 4 ? 1 : w <= 12 ? 2 : 3;
  return { week: w, phase, deload: w % 4 === 0 };
}

/** Workout ids per weekday for a program week. */
export function programDays({ week, phase, deload }) {
  const easyMin = deload ? 30 : phase === 1 ? 30 : phase === 2 ? 35 : 40;
  const alt = week % 2 === 0;

  let stairs;
  if (deload) stairs = "p-stairs-a-light";
  else if (phase === 1) stairs = week === 3 ? "p-stairs-c" : "p-stairs-a-light";
  else stairs = [null, "p-stairs-a", "p-stairs-b", "p-stairs-c"][week % 4]; // benchmark once per 4-week block

  let thu;
  if (phase === 1 || deload) thu = "p-run-easy-35";
  else if (phase === 2) thu = week <= 8 ? "p-run-4x4" : "p-run-5x4";
  else thu = week % 2 ? "p-run-5x4" : "p-run-3x8";

  const km = LONG_RUN_KM[week - 1];
  const prog = phase === 3 && !deload && week % 3 === 2 && km < 28;

  return [
    { weekday: 0, workoutId: `p-run-easy-${easyMin}`, when: "am" },
    { weekday: 1, workoutId: stairs, when: "post" },
    { weekday: 2, workoutId: week === 1 ? "p-run-easy-30" : `p-run-strides-${easyMin}`, when: "am" },
    { weekday: 3, workoutId: thu, when: "am" },
    { weekday: 4, workoutId: `p-${alt ? "incline" : "bike"}-z2-${phase === 1 ? 15 : 20}`, when: "post" },
    { weekday: 5, workoutId: `p-${alt ? "bike" : "incline"}-z2-${phase === 3 ? 40 : 30}`, when: "post" },
    { weekday: 6, workoutId: `run-long-${km}k${prog ? "-prog" : ""}`, when: "long" },
  ];
}

/** Slots for the week starting `ws`, or null if the program doesn't cover it. */
export function programSlots(ws, start = DEFAULT_PROGRAM_START, lookup) {
  const info = programWeek(ws, start);
  if (!info) return null;
  return programDays(info).map((d) => {
    const w = lookup(d.workoutId);
    return { weekday: d.weekday, when: d.when, intent: w.intent, type: w.type, workoutId: w.id, minutes: w.minutes, program: info };
  });
}

/* ---------- clock times ----------
   The gym session ends at gymEnd (default 08:00, then off to work). Short cardio after lifting
   (≤ 25 min, leg days) fits inside the session; longer post-lift cardio makes the visit longer,
   so it starts earlier. A morning run ends `commuteMin` before the gym starts. */
const toMin = (t) => { const [h, m] = t.split(":").map(Number); return h * 60 + m; };
const toHM = (n) => { const x = ((n % 1440) + 1440) % 1440; return `${String(Math.floor(x / 60)).padStart(2, "0")}:${String(x % 60).padStart(2, "0")}`; };

/** Lifting minutes on a day with `postMin` of cardio after it. */
export const liftMinutes = (sessionMin = 60, postMin = 0) => (postMin > 0 && postMin <= 25 ? Math.max(30, sessionMin - postMin) : sessionMin);

/**
 * Times for one day. slots: [{ key, when, minutes, start? }] (start = manual time, wins).
 * returns { gymStart, liftMin, starts: { [key]: "HH:MM" } }
 */
export function dayTimes({ hasLift, slots = [], profile = {} }) {
  const { sessionMin = 60, gymEnd = "08:00", commuteMin = 60, longRunTime = "08:00" } = profile;
  const post = slots.filter((x) => x.when === "post");
  const postMin = post.reduce((a, x) => a + x.minutes, 0);
  const liftMin = hasLift ? liftMinutes(sessionMin, postMin) : 0;
  const gymStart = toMin(gymEnd) - liftMin - postMin;
  const starts = {};
  let t = gymStart + liftMin;
  for (const x of post) { starts[x.key] = toHM(t); t += x.minutes; }
  for (const x of slots) {
    if (x.when === "am") starts[x.key] = toHM(gymStart - commuteMin - x.minutes);
    if (x.when === "long") starts[x.key] = longRunTime;
    if (x.start) starts[x.key] = x.start;
  }
  return { gymStart: toHM(gymStart), liftMin, starts };
}

/**
 * Apply manual edits from the app: moves { [key]: { date?, start? } } — another day of the
 * same week and/or a fixed time. Slots carry { key, date }.
 */
export function applySlotEdits(slots, moves = {}) {
  return slots
    .map((x) => (moves[x.key] ? { ...x, date: moves[x.key].date || x.date, start: moves[x.key].start || null, moved: !!moves[x.key].date && moves[x.key].date !== x.date } : x))
    .sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));
}

/** Goal change waiting for its date (e.g. Cut from 4 Jan). */
export const goalDue = (profile, iso) => !!profile.pendingGoal && iso >= profile.pendingGoal.from;

export const programEnd = (start = DEFAULT_PROGRAM_START) => addDays(weekStart(start), PROGRAM_WEEKS * 7 - 1);
