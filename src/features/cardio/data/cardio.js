/* ================================================================
   CARDIO MACHINES + WORKOUT LIBRARY
   MET values: 2024 Adult Compendium of Physical Activities
   (stair ergometer 9.3, rowing ergometer by watts, elliptical 5–9).
   Walking/running calories use the ACSM metabolic equations instead.
   ================================================================ */

import { runFuel } from "../engine/fuel.js";

export const CARDIO_TYPES = {
  stairmaster: { name: "Stairmaster", short: "Stairs", color: "#ff7a45", met: { easy: 6.5, moderate: 9.3, hard: 11 }, fields: ["level", "floors"], lowImpact: true },
  rower: { name: "Rower (Erg)", short: "Erg", color: "#7cc4ff", met: { easy: 5, moderate: 7.5, hard: 11 }, fields: ["distance", "watts"], lowImpact: true },
  bike: { name: "Bike", short: "Bike", color: "#ffc94a", met: { easy: 5.5, moderate: 7, hard: 10 }, fields: ["distance", "watts", "rpm"], lowImpact: true },
  airBike: { name: "Air bike", short: "Air bike", color: "#ff5f8f", met: { easy: 6, moderate: 8.5, hard: 12 }, fields: ["calories", "watts"], lowImpact: true },
  inclineWalk: { name: "Incline walk", short: "Incline", color: "#63d98f", met: { easy: 5, moderate: 7, hard: 9 }, fields: ["speed", "incline"], lowImpact: true },
  run: { name: "Run", short: "Run", color: "#b9a3ff", met: { easy: 8, moderate: 10, hard: 12.5 }, fields: ["distance", "incline"], lowImpact: false },
  elliptical: { name: "Elliptical", short: "Elliptical", color: "#56d6d0", met: { easy: 5, moderate: 6.5, hard: 9 }, fields: ["distance", "level"], lowImpact: true },
  walk: { name: "Walk outside", short: "Walk", color: "#a39e90", met: { easy: 3, moderate: 3.8, hard: 4.8 }, fields: ["distance"], lowImpact: true },
  swim: { name: "Swim", short: "Swim", color: "#4fc3f7", met: { easy: 6, moderate: 8, hard: 10 }, fields: ["distance"], lowImpact: true },
  other: { name: "Other", short: "Other", color: "#6f6a5f", met: { easy: 4, moderate: 6, hard: 8 }, fields: [], lowImpact: true },
};

export const ALL_PREF_TYPES = ["stairmaster", "rower", "bike", "airBike", "inclineWalk", "run", "elliptical", "walk", "swim"];

export const INTENTS = {
  z2: { name: "Zone 2", hint: "Easy, conversational (RPE 3–4). Builds the aerobic base, barely affects recovery.", intensity: "easy" },
  tempo: { name: "Tempo", hint: "Comfortably hard (RPE 6–7). Raises the threshold.", intensity: "moderate" },
  interval: { name: "Intervals", hint: "Hard repeats (RPE 8–9) with recoveries. Big fitness gains in little time.", intensity: "hard" },
  sprint: { name: "Sprints", hint: "Short all-out efforts. Power and conditioning, very time-efficient.", intensity: "hard" },
  recovery: { name: "Recovery", hint: "Very easy movement to loosen up (RPE 2).", intensity: "easy" },
};

const s = (label, sec, effort) => ({ label, sec, effort }); // effort: easy|moderate|hard|max|rest
const repeat = (n, parts) => Array.from({ length: n }, (_, i) => parts.map((p) => ({ ...p, label: `${p.label} ${i + 1}/${n}` }))).flat();

/* Each workout: id, type, intent, name, minutes, how (setting tip), steps (for the interval player) */
export const CARDIO_WORKOUTS = [
  /* ----- Stairmaster ----- */
  { id: "stairs-z2-30", type: "stairmaster", intent: "z2", name: "Steady climb", minutes: 30, how: "Level where you can still talk, no leaning on the rails.", steps: [s("Warm-up", 180, "easy"), s("Steady climb", 1440, "moderate"), s("Cool-down", 180, "easy")] },
  { id: "stairs-z2-40", type: "stairmaster", intent: "z2", name: "Long steady climb", minutes: 40, how: "Hands off the rails, upright posture, nose breathing.", steps: [s("Warm-up", 180, "easy"), s("Steady climb", 2040, "moderate"), s("Cool-down", 180, "easy")] },
  { id: "stairs-pyramid", type: "stairmaster", intent: "interval", name: "Level pyramid", minutes: 25, how: "Go up 2 levels every 2 min, then back down.", steps: [s("Warm-up", 180, "easy"), ...repeat(5, [s("Climb harder", 120, "hard"), s("Easier", 60, "moderate")]), s("Cool-down", 300, "easy")] },
  { id: "stairs-intervals", type: "stairmaster", intent: "interval", name: "3 min on / 2 min easy", minutes: 28, how: "Hard = level +3 above your steady level.", steps: [s("Warm-up", 180, "easy"), ...repeat(5, [s("Hard", 180, "hard"), s("Easy", 120, "easy")]), s("Cool-down", 60, "easy")] },
  { id: "stairs-tempo", type: "stairmaster", intent: "tempo", name: "Tempo climb", minutes: 25, how: "20 min at a level that is hard but sustainable.", steps: [s("Warm-up", 180, "easy"), s("Tempo", 1200, "hard"), s("Cool-down", 120, "easy")] },

  /* ----- Rower ----- */
  { id: "erg-z2-30", type: "rower", intent: "z2", name: "Steady row", minutes: 30, how: "Rate 18–22 spm, split you could hold for an hour. Legs-body-arms.", steps: [s("Warm-up", 180, "easy"), s("Steady row @ 20 spm", 1440, "moderate"), s("Cool-down", 180, "easy")] },
  { id: "erg-500s", type: "rower", intent: "interval", name: "6 × 500 m", minutes: 26, how: "Each 500 m at ~2k-race pace + 3 s. 1:30 easy paddle between.", steps: [s("Warm-up", 300, "easy"), ...repeat(6, [s("500 m hard", 110, "hard"), s("Easy paddle", 90, "rest")]), s("Cool-down", 120, "easy")] },
  { id: "erg-pyramid", type: "rower", intent: "interval", name: "Pyramid 1-2-3-4-3-2-1", minutes: 28, how: "Minutes hard at rate 26–28, half as long easy in between.", steps: [s("Warm-up", 240, "easy"), s("1 min hard", 60, "hard"), s("Easy", 30, "rest"), s("2 min hard", 120, "hard"), s("Easy", 60, "rest"), s("3 min hard", 180, "hard"), s("Easy", 90, "rest"), s("4 min hard", 240, "hard"), s("Easy", 120, "rest"), s("3 min hard", 180, "hard"), s("Easy", 90, "rest"), s("2 min hard", 120, "hard"), s("Easy", 60, "rest"), s("1 min hard", 60, "hard"), s("Cool-down", 240, "easy")] },
  { id: "erg-sprints", type: "rower", intent: "sprint", name: "10 × 30 s sprints", minutes: 18, how: "All-out 30 s at high rate, 60 s very easy.", steps: [s("Warm-up", 240, "easy"), ...repeat(10, [s("Sprint", 30, "max"), s("Easy", 60, "rest")]), s("Cool-down", 180, "easy")] },
  { id: "erg-tempo", type: "rower", intent: "tempo", name: "3 × 6 min threshold", minutes: 28, how: "Rate 24, split ~5 s slower than 2k pace. 2 min easy between.", steps: [s("Warm-up", 240, "easy"), ...repeat(3, [s("Threshold", 360, "hard"), s("Easy", 120, "rest")]), s("Cool-down", 120, "easy")] },

  /* ----- Bike ----- */
  { id: "bike-z2-30", type: "bike", intent: "z2", name: "Zone 2 spin", minutes: 30, how: "85–95 rpm, you can breathe through the nose.", steps: [s("Warm-up", 180, "easy"), s("Zone 2", 1440, "moderate"), s("Cool-down", 180, "easy")] },
  { id: "bike-z2-45", type: "bike", intent: "z2", name: "Long Zone 2 ride", minutes: 45, how: "Podcast ride. Same easy effort the whole time.", steps: [s("Warm-up", 300, "easy"), s("Zone 2", 2100, "moderate"), s("Cool-down", 300, "easy")] },
  { id: "bike-4x4", type: "bike", intent: "interval", name: "Norwegian 4×4", minutes: 32, how: "4 min at ~90 % max HR, 3 min easy spin. The classic VO₂max session.", steps: [s("Warm-up", 300, "easy"), ...repeat(4, [s("4 min hard", 240, "hard"), s("3 min easy", 180, "rest")]), s("Cool-down", 120, "easy")] },
  { id: "bike-tempo", type: "bike", intent: "tempo", name: "2 × 10 min sweet spot", minutes: 30, how: "Effort ~7/10, steady cadence 85–90.", steps: [s("Warm-up", 300, "easy"), s("Sweet spot", 600, "hard"), s("Easy", 180, "rest"), s("Sweet spot", 600, "hard"), s("Cool-down", 120, "easy")] },
  { id: "bike-30-30", type: "bike", intent: "interval", name: "30/30s", minutes: 25, how: "2 × 8 rounds of 30 s hard / 30 s easy, 3 min between blocks.", steps: [s("Warm-up", 300, "easy"), ...repeat(8, [s("Hard", 30, "hard"), s("Easy", 30, "rest")]), s("Block break", 180, "easy"), ...repeat(8, [s("Hard", 30, "hard"), s("Easy", 30, "rest")]), s("Cool-down", 60, "easy")] },
  { id: "bike-recovery", type: "bike", intent: "recovery", name: "Recovery spin", minutes: 20, how: "Very light, high cadence. Flushes the legs.", steps: [s("Easy spin", 1200, "easy")] },

  /* ----- Air bike ----- */
  { id: "air-tabata", type: "airBike", intent: "sprint", name: "Tabata 2 blocks", minutes: 16, how: "8 × 20 s max / 10 s off, twice, 3 min easy between.", steps: [s("Warm-up", 240, "easy"), ...repeat(8, [s("Max", 20, "max"), s("Off", 10, "rest")]), s("Easy", 180, "easy"), ...repeat(8, [s("Max", 20, "max"), s("Off", 10, "rest")]), s("Cool-down", 60, "easy")] },
  { id: "air-15-45", type: "airBike", intent: "sprint", name: "10 × 15 s / 45 s", minutes: 18, how: "Arms and legs all-out for 15 s, crawl for 45 s.", steps: [s("Warm-up", 240, "easy"), ...repeat(10, [s("All-out", 15, "max"), s("Easy", 45, "rest")]), s("Cool-down", 120, "easy")] },
  { id: "air-1min", type: "airBike", intent: "interval", name: "8 × 1 min hard", minutes: 22, how: "Hard but repeatable minutes, 1 min easy.", steps: [s("Warm-up", 240, "easy"), ...repeat(8, [s("Hard", 60, "hard"), s("Easy", 60, "rest")]), s("Cool-down", 120, "easy")] },
  { id: "air-z2", type: "airBike", intent: "z2", name: "Easy air bike", minutes: 25, how: "Smooth and easy, arms and legs together.", steps: [s("Warm-up", 120, "easy"), s("Steady", 1260, "moderate"), s("Cool-down", 120, "easy")] },

  /* ----- Incline walk ----- */
  { id: "incline-12-3-30", type: "inclineWalk", intent: "z2", name: "12-3-30", minutes: 30, how: "Incline 12 %, 3 mph (≈ 4.8 km/h), 30 min. Don't hold the rails.", steps: [s("Walk 12 % @ 4.8 km/h", 1800, "moderate")] },
  { id: "incline-45", type: "inclineWalk", intent: "z2", name: "Long incline walk", minutes: 45, how: "8–10 % incline, 5–5.5 km/h. Great on rest days.", steps: [s("Warm-up flat", 180, "easy"), s("Incline walk", 2340, "moderate"), s("Cool-down", 180, "easy")] },
  { id: "incline-hills", type: "inclineWalk", intent: "tempo", name: "Hill ladder", minutes: 30, how: "Every 3 min: +2 % up to 14 %, then back down.", steps: [s("Warm-up", 180, "easy"), ...repeat(8, [s("Climb +2 %", 180, "hard")]), s("Cool-down", 180, "easy")] },
  { id: "incline-recovery", type: "inclineWalk", intent: "recovery", name: "Easy incline walk", minutes: 20, how: "5 % incline, chatting pace.", steps: [s("Easy walk", 1200, "easy")] },

  /* ----- Run ----- */
  { id: "run-easy", type: "run", intent: "z2", name: "Easy run", minutes: 30, how: "Conversational pace — you could speak full sentences.", steps: [s("Easy run", 1800, "moderate")] },
  { id: "run-long", type: "run", intent: "z2", name: "Long easy run", minutes: 50, how: "Same easy pace, longer. Fuel if over 75 min.", steps: [s("Easy run", 3000, "moderate")] },
  { id: "run-tempo", type: "run", intent: "tempo", name: "20 min tempo", minutes: 35, how: "Comfortably hard — pace you could hold ~1 hour.", steps: [s("Warm-up jog", 600, "easy"), s("Tempo", 1200, "hard"), s("Cool-down jog", 300, "easy")] },
  { id: "run-intervals", type: "run", intent: "interval", name: "6 × 3 min", minutes: 38, how: "3 min at 5k pace, 2 min jog.", steps: [s("Warm-up jog", 600, "easy"), ...repeat(6, [s("5k pace", 180, "hard"), s("Jog", 120, "rest")]), s("Cool-down jog", 300, "easy")] },
  { id: "run-strides", type: "run", intent: "sprint", name: "Easy + 8 strides", minutes: 30, how: "25 min easy, then 8 × 20 s fast relaxed strides.", steps: [s("Easy run", 1500, "moderate"), ...repeat(8, [s("Stride", 20, "max"), s("Walk back", 40, "rest")])] },

  /* ----- Elliptical / walk / swim ----- */
  { id: "ell-z2", type: "elliptical", intent: "z2", name: "Elliptical steady", minutes: 30, how: "Moderate resistance, steady cadence.", steps: [s("Steady", 1800, "moderate")] },
  { id: "ell-intervals", type: "elliptical", intent: "interval", name: "1 min hard / 1 min easy", minutes: 24, how: "Raise resistance on the hard minutes.", steps: [s("Warm-up", 180, "easy"), ...repeat(9, [s("Hard", 60, "hard"), s("Easy", 60, "rest")]), s("Cool-down", 180, "easy")] },
  { id: "walk-outdoor", type: "walk", intent: "recovery", name: "Outdoor walk", minutes: 45, how: "Easy walk, ideally after a meal.", steps: [s("Walk", 2700, "easy")] },
  { id: "swim-easy", type: "swim", intent: "z2", name: "Easy swim", minutes: 30, how: "Relaxed laps, any stroke.", steps: [s("Swim", 1800, "moderate")] },
];

/* ----- Cut plan Jan–Jun (see engine/program.js) -----
   Title = "Machine · amount · type". `how` = structure line + what each effort means (one per line). */
const ZONE2 = "Zone 2 = easy: full sentences possible, nose breathing. Go by feel or heart rate, not pace — slower is fine.";
const JOG = "Jog = very easy, just keep moving.";
const RAILS = "Stand upright, hands off the rails.";
const lines = (...l) => l.join("\n");

const easyRun = (min) => ({
  id: `p-run-easy-${min}`, type: "run", intent: "z2", name: `Run · ${min} min · Zone 2`, minutes: min,
  how: lines(`Structure: ${min} min continuous, the same easy effort throughout.`, ZONE2),
  steps: [s("Zone 2", min * 60, "moderate")],
});
const stridesRun = (min) => ({
  id: `p-run-strides-${min}`, type: "run", intent: "z2", name: `Run · ${min} min · Zone 2 + strides`, minutes: min,
  how: lines(`Structure: ${min - 4} min Zone 2, then 6 × (20 s stride / 20 s walk or jog).`,
    "6 × 20 s = 6 strides in a row: 20 s stride, then 20 s walking or jogging back before the next one.", ZONE2,
    "Stride = 20 s quick and relaxed, about your 5k pace or a bit faster. Long, smooth steps — not a sprint, never strained."),
  steps: [s("Zone 2", (min - 4) * 60, "moderate"), ...repeat(6, [s("Stride", 20, "hard"), s("Walk / jog", 20, "rest")])],
});
const z2Machine = (type, label, min) => ({
  id: `p-${label}-z2-${min}`, type, intent: "z2", name: `${type === "bike" ? "Bike" : "Incline walk"} · ${min} min · Zone 2`, minutes: min,
  how: type === "bike"
    ? lines(`Structure: ${min} min steady at 85–95 rpm.`, "Zone 2 = easy: you could talk the whole time and breathe through your nose. Legs should feel fresher afterwards, not tired.")
    : lines(`Structure: ${min} min at 10–12 % incline, ~5 km/h.`, "Zone 2 = easy: you could talk the whole time and breathe through your nose. Lower the incline if your calves or back complain.", RAILS),
  steps: [s("Zone 2", min * 60, "moderate")],
});
const runIntervals = (n) => ({
  id: `p-run-${n}x4`, type: "run", intent: "interval", name: `Run · ${n} × 4 min · Intervals`, minutes: 20 + n * 4 + (n - 1) * 3,
  how: lines(`Structure: 10 min warm-up jog · ${n} × (4 min hard / 3 min jog) · 10 min cool-down jog.`,
    `${n} × 4 min = ${n} rounds: run 4 min hard, then jog 3 min easy to recover, then the next round. No jog after the last one — go straight into the cool-down.`,
    "Hard = Zone 4–5, ~90 % of max heart rate: only single words possible. Even pace across all reps — the last one hard but doable.", JOG),
  steps: [s("Warm-up jog", 600, "easy"), ...repeat(n, [s("4 min hard", 240, "hard"), s("Jog", 180, "rest")]).slice(0, -1), s("Cool-down jog", 600, "easy")],
});

export const PROGRAM_WORKOUTS = [
  ...[30, 35, 40].map(easyRun),
  ...[30, 35, 40].map(stridesRun),
  runIntervals(4),
  runIntervals(5),
  {
    id: "p-run-3x8", type: "run", intent: "tempo", name: "Run · 3 × 8 min · Threshold", minutes: 48,
    how: lines("Structure: 10 min warm-up jog · 3 × (8 min threshold / 2 min jog) · 10 min cool-down jog.",
      "3 × 8 min = 3 rounds: 8 min at threshold, then 2 min easy jog, then the next round.",
      "Threshold = \"calm but hard\": short sentences still possible, a pace you could hold for about 1 hour. Not a race — you should finish feeling you had one more rep.", JOG),
    steps: [s("Warm-up jog", 600, "easy"), ...repeat(3, [s("Threshold", 480, "hard"), s("Jog", 120, "rest")]).slice(0, -1), s("Cool-down jog", 600, "easy")],
  },
  {
    id: "p-stairs-a-light", type: "stairmaster", intent: "interval", name: "Stairs · 5 × 1 min · Intervals (intro)", minutes: 16,
    how: lines("Structure: 3 min easy · 5 × (1 min hard / 1 min very easy) · 3 min easy.",
      "5 × 1 min = 5 rounds: 1 min hard, then 1 min very easy, then the next round.",
      "Hard = 7–8 out of 10: breathing heavy, but not all out yet — the first weeks are for getting used to it.",
      "Very easy = slowest level, let your breathing calm down.", RAILS),
    steps: [s("Warm-up", 180, "easy"), ...repeat(5, [s("Hard", 60, "hard"), s("Very easy", 60, "rest")]), s("Cool-down", 180, "easy")],
  },
  {
    id: "p-stairs-a", type: "stairmaster", intent: "sprint", name: "Stairs · 8 × 1 min · All out", minutes: 22,
    how: lines("Structure: 3 min easy · 8 × (1 min all out / 1 min very easy) · 3 min easy.",
      "8 × 1 min = 8 rounds: 1 min all out, then 1 min very easy to catch your breath, then the next round.",
      "All out = the highest level you can hold for the full minute, 9–10 out of 10. Same level for all 8 — if you can't finish a rep, start lower next time.",
      "Very easy = slowest level, recover fully.", RAILS),
    steps: [s("Warm-up", 180, "easy"), ...repeat(8, [s("All out", 60, "max"), s("Very easy", 60, "rest")]), s("Cool-down", 180, "easy")],
  },
  {
    id: "p-stairs-b", type: "stairmaster", intent: "interval", name: "Stairs · 4 × 3 min · Intervals", minutes: 24,
    how: lines("Structure: 3 min easy · 4 × (3 min hard / 1:30 easy) · 3 min easy.",
      "4 × 3 min = 4 rounds: climb 3 min hard, then 1 min 30 s easy to recover, then the next round.",
      "Hard = 8 out of 10: breathing heavy, you couldn't hold it much longer than the 3 minutes.",
      "Easy = slow level, recover enough to do the next one at the same level.", RAILS),
    steps: [s("Warm-up", 180, "easy"), ...repeat(4, [s("Hard", 180, "hard"), s("Easy", 90, "rest")]), s("Cool-down", 180, "easy")],
  },
  {
    id: "p-stairs-c", type: "stairmaster", intent: "interval", name: "Stairs · 10 min · Benchmark", minutes: 16,
    how: lines("Structure: 3 min easy · 10 min max · 3 min easy.",
      "Max = as many floors as possible in 10 minutes. Pace it evenly (start controlled, last 2 min everything).",
      "Log the floors — the test comes back every 4 weeks, so you see your progress.", RAILS),
    steps: [s("Warm-up", 180, "easy"), s("10 min max floors", 600, "max"), s("Cool-down", 180, "easy")],
  },
  ...[15, 20, 30, 40].map((m) => z2Machine("bike", "bike", m)),
  ...[15, 20, 30, 40].map((m) => z2Machine("inclineWalk", "incline", m)),
];

const longRun = (id) => {
  const m = /^run-long-(\d+)k(-prog)?$/.exec(id);
  if (!m) return null;
  const km = Number(m[1]);
  const prog = !!m[2];
  const minutes = Math.round(km * 6.8);
  const f = runFuel(km, minutes);
  const fuel = f ? `Fuel: ${f.text}. First gel after about 40 min, then spread evenly. Eat the extra carbs from the food plan today: no deficit on this day.` : "";
  return {
    id, type: "run", intent: "z2", name: `Run · ${km} km · ${prog ? "Zone 2 + fast finish" : "Zone 2"}`, minutes, km,
    how: lines(
      prog ? `Structure: ${km - 3} km Zone 2, then the last 3 km at threshold.` : `Structure: ${km} km continuous in Zone 2.`,
      ZONE2,
      ...(prog ? ["Threshold = \"calm but hard\": short sentences still possible, a pace you could hold for about 1 hour."] : []),
      ...(fuel ? [fuel] : []),
    ),
    steps: prog ? [s("Zone 2", Math.round((km - 3) * 6.8 * 60), "moderate"), s("Last 3 km threshold", Math.round(3 * 6 * 60), "hard")] : [s("Zone 2", minutes * 60, "moderate")],
  };
};

export const workoutById = (id) => CARDIO_WORKOUTS.find((w) => w.id === id) || PROGRAM_WORKOUTS.find((w) => w.id === id) || longRun(id) || null;
