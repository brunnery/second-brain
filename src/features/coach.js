/* ================================================================
   COACH — the integration layer. Combines profile, training plan,
   cardio plan, body weight and nutrition into the suggestions shown
   across the app. Feature modules stay independent; only this file
   (and Home) knows about all of them.
   ================================================================ */
import { useMemo, useEffect } from "react";
import { useProfile, ageOf } from "./profile/store.js";
import { useTraining } from "./training/store.js";
import { useCardio } from "./cardio/store.js";
import { useRoutines } from "./routines/store.js";
import { SEED_MY_MEALS, VEG_FOODS } from "./nutrition/data/meals.js";
import { useBody, latestWeight } from "./body/store.js";
import { useNutrition } from "./nutrition/store.js";
import { useGroceries } from "./nutrition/groceryStore.js";
import { foodDay, foodPhase } from "./nutrition/engine/foodWeek.js";
import { runFuel } from "./cardio/engine/fuel.js";
import { generatePlan } from "./training/engine/plan.js";
import { planCardio, estimateKcal, intensityOfIntent, matchLogs } from "./cardio/engine/cardio.js";
import { computeTargets, weeklyExerciseKcal, planWeek, weeklyRate, checkIn } from "./nutrition/engine/nutrition.js";
import { workoutById } from "./cardio/data/cardio.js";
import { isoWeek, weekStart, weekDays, today, addDays, dayIdx } from "../lib/dates.js";
import { setState, getState, registerStore } from "../lib/storage.js";
import { dayForDate, reorderPPL } from "./training/engine/plan.js";
import { ROUTINES } from "./routines/programs.js";
import { exerciseById } from "./training/data/exercises.js";
import { CARDIO_TYPES as CT, INTENTS as INT } from "./cardio/data/cardio.js";
import { liftMinutes, programSlots, dayTimes, applySlotEdits, goalDue, DEFAULT_PROGRAM_START } from "./cardio/engine/program.js";

const LEG_KEYS = ["legsA", "legsB", "lowerA", "lowerB"];

export function cardioWeek(profile, plan, iso = today(), overrides = {}, moves = {}) {
  const liftDays = (plan?.days || []).map((d) => ({ weekday: d.weekday, leg: LEG_KEYS.includes(d.key) }));
  const ws = weekStart(iso);
  // Cut plan Jan–Jun: fixed program; outside its 26 weeks the rule-based planner takes over
  const program = profile.cardioMode === "program" ? programSlots(ws, profile.programStart || DEFAULT_PROGRAM_START, workoutById) : null;
  const slots = program || planCardio({
    phase: profile.phase, goal: profile.goal, prefs: profile.cardioPrefs,
    perWeek: profile.cardioPerWeek, liftDays, seed: isoWeek(ws),
  });
  const list = slots.map((s, i) => {
    const date = addDays(ws, s.weekday);
    const key = `${date}#${i}`;
    const workoutId = overrides[key] || s.workoutId;
    const w = workoutById(workoutId);
    return { ...s, key, date, workoutId, baseWorkoutId: s.workoutId, intent: w?.intent || s.intent, type: w?.type || s.type, minutes: w?.minutes || s.minutes };
  });
  // edits made in the app: another day of the week and/or a fixed time
  return applySlotEdits(list, moves).map((s) => ({ ...s, weekday: dayIdx(s.date) }));
}

/** The gym visit ends later on Saturday (no work after it). */
export const gymEndOn = (profile, date) => (dayIdx(date) === 5 ? profile.gymEndSat || "09:30" : profile.gymEnd || "08:00");

/** Clock times for one date: gym start, lifting minutes and each cardio slot's start. */
export function timesFor(profile, plan, trainingMoves, slots, date, skipped = {}) {
  const hasLift = !!dayForDate(plan, date, trainingMoves);
  return dayTimes({ hasLift, profile: { ...profile, gymEnd: gymEndOn(profile, date) }, slots: slots.filter((x) => x.date === date && x.when && !skipped[x.key]) });
}

export function useCardioWeek(iso = today()) {
  const [profile] = useProfile();
  const [training] = useTraining();
  const [cardio] = useCardio();
  return useMemo(() => cardioWeek(profile, training.plan, iso, cardio.overrides, cardio.moves), [profile, training.plan, iso, cardio.overrides, cardio.moves]);
}

/** Food for the 7 days of a week (Mon–Sun) incl. fuel and extra carbs for the long run. goal = show another phase. */
export function useFoodWeek(iso = today(), goal = null) {
  const [profile] = useProfile();
  const [cardio] = useCardio();
  const [groceries] = useGroceries();
  const slots = useCardioWeek(iso);
  return useMemo(() => weekDays(iso).map((d) => {
    const w = slots.filter((s) => s.program && s.date === d && !cardio.skipped?.[s.key]).map((s) => workoutById(s.workoutId)).find((x) => runFuel(x?.km, x?.minutes));
    return foodDay(d, { ...(goal ? { goal } : foodPhase(profile)), groceries: groceries.items, run: w ? { km: w.km, fuel: runFuel(w.km, w.minutes) } : null });
  }), [iso, goal, profile, cardio.skipped, groceries.items, slots]);
}
export const useFoodDay = (iso) => useFoodWeek(iso)[dayIdx(iso)];

/* Cut plan: the gym hour also holds the short cardio (counted separately), showers and changing. */
const PROGRAM_LIFT_MIN = 45;

/** opts.goal / opts.iso: targets for another goal and week (e.g. the cut before it starts). */
export function useTargets({ goal: forGoal = null, iso = null } = {}) {
  const now = today();
  const [profile] = useProfile();
  const [training] = useTraining();
  const [body] = useBody();
  const [nutrition] = useNutrition();
  return useMemo(() => {
    const weightKg = latestWeight(body, profile.weightKg);
    const goal = forGoal || profile.goal;
    const slots = cardioWeek({ ...profile, goal }, training.plan, iso || now);
    const sessions = training.plan?.days.length ?? profile.daysPerWeek;
    const program = slots.some((s) => s.program);
    const post = slots.filter((s) => s.program && s.when === "post");
    const lifted = program ? post.reduce((n, s) => n + Math.min(PROGRAM_LIFT_MIN, liftMinutes(profile.sessionMin, s.minutes)), 0) + Math.max(0, sessions - post.length) * PROGRAM_LIFT_MIN : sessions * profile.sessionMin;
    const exKcal = weeklyExerciseKcal({
      weightKg,
      liftSessions: sessions,
      sessionMin: lifted / (sessions || 1),
      cardioSlots: slots,
      cardioKcalFn: (c) => estimateKcal({ type: c.type, minutes: c.minutes, intensity: intensityOfIntent(c.intent) }, weightKg),
    });
    const t = computeTargets({
      sex: profile.sex, weightKg, heightCm: profile.heightCm, age: ageOf(profile), lifestyle: profile.lifestyle,
      goal, weeklyExerciseKcal: exKcal, adjust: nutrition.kcalAdjust || 0,
    });
    const rate = weeklyRate(body.weights || []);
    return { ...t, weightKg, exKcal, rate, checkIn: checkIn(goal, rate) };
  }, [profile, training.plan, body, nutrition.kcalAdjust, forGoal, iso, now]);
}

/** (Re)build training plan + meal plan from the current profile. */
export function rebuildPlans({ training = true, meals = true, keepLocked = true, silent = false } = {}) {
  const profile = getState("profile");
  if (training) {
    setState("training", (t) => ({ ...t, plan: generatePlan(profile), moves: {} }), { silent });
  }
  if (meals) {
    const n = getState("nutrition");
    const t = getState("training");
    const body = getState("body");
    const weightKg = latestWeight(body, profile.weightKg);
    const slots = cardioWeek(profile, t.plan);
    const exKcal = weeklyExerciseKcal({
      weightKg, liftSessions: t.plan?.days.length ?? profile.daysPerWeek, sessionMin: profile.sessionMin, cardioSlots: slots,
      cardioKcalFn: (c) => estimateKcal({ type: c.type, minutes: c.minutes, intensity: intensityOfIntent(c.intent) }, weightKg),
    });
    const targets = computeTargets({
      sex: profile.sex, weightKg, heightCm: profile.heightCm, age: ageOf(profile), lifestyle: profile.lifestyle,
      goal: profile.goal, weeklyExerciseKcal: exKcal, adjust: n.kcalAdjust || 0,
    });
    const plan = planWeek({
      targets, seed: Math.floor(Math.random() * 1e6) + 1,
      mealPrep: n.planSettings?.mealPrep ?? true, maxCost: n.planSettings?.maxCost ?? 2, source: n.planSettings?.source ?? "mine",
      prev: keepLocked ? n.plan : null,
    });
    setState("nutrition", (x) => ({ ...x, plan }), { silent });
  }
}

export const todayIdx = () => dayIdx(today());

/* ---------- calendar feed snapshot ----------
   The next 8 weeks of training, cardio and evening routines, stored as a
   synced key so the Supabase edge function can serve it as an .ics feed
   without duplicating the planning logic. */

registerStore("feed", () => ({ generatedAt: null, events: [] }));

export function buildFeedEvents({ profile, training, cardio, routines, from = today(), weeks = 8 }) {
  const events = [];
  const plan = training.plan;
  for (let w = 0; w < weeks; w++) {
    const ws = addDays(weekStart(from), w * 7);
    const slots = cardioWeek(profile, plan, ws, cardio.overrides, cardio.moves);
    for (let i = 0; i < 7; i++) {
      const date = addDays(ws, i);
      if (date < from) continue;
      const day = dayForDate(plan, date, training.moves);
      const tm = timesFor(profile, plan, training.moves, slots, date, cardio.skipped);
      if (day) {
        events.push({
          uid: `lift-${date}`, date, title: `🏋️ ${day.name}`,
          ...(profile.cardioMode === "program" ? { start: tm.gymStart, minutes: tm.liftMin } : {}),
          desc: `${day.focus}\n` + day.items.map((it) => `• ${exerciseById(it.exerciseId, training.customExercises)?.name || "?"} ${it.role === "finisher" ? `${it.minutes || 8} min` : `${it.sets}×${it.repMin}-${it.repMax}`}`).join("\n"),
        });
      }
      const matched = matchLogs(slots, cardio.logs || []);
      for (const s of slots.filter((x) => x.date === date && !cardio.skipped[x.key])) {
        const wk = workoutById(s.workoutId);
        const l = matched[s.key];
        const start = tm.starts[s.key];
        const time = start ? { start, minutes: s.minutes } : {};
        const icon = s.type === "run" ? "🏃" : "🔥";
        events.push(l
          ? { uid: `cardio-${s.key}`, date, ...time, title: `✅ ${CT[l.type]?.short || "Cardio"} ${l.minutes}′`, desc: l.note || "" }
          : s.program
            ? { uid: `cardio-${s.key}`, date, ...time, title: `${icon} ${wk?.name}`,
              desc: `${wk?.how || ""}\n\nCut plan · week ${s.program.week}${s.program.deload ? " (deload)" : ""}` }
            : { uid: `cardio-${s.key}`, date, ...time, title: `${icon} ${wk?.name} · ${CT[s.type].short} ${s.minutes}′`,
              desc: `${INT[s.intent].name}: ${wk?.how || ""}` });
      }
      const rid = routines.schedule[i];
      if (rid) {
        const r = ROUTINES[rid];
        events.push({
          uid: `routine-${date}`, date, title: `🌙 ${r.name}`, start: profile.routineTime || "21:00",
          minutes: Math.ceil(r.exercises.reduce((a, e) => a + e.sec, 0) / 60), alarm: true,
          desc: r.exercises.map((e) => `• ${e.name} ${e.sec}s`).join("\n"),
        });
      }
    }
  }
  return events;
}

/** Keep the synced feed snapshot fresh (runs in the app shell). */
export function useFeedSnapshot() {
  const [profile] = useProfile();
  const [training] = useTraining();
  const [cardio] = useCardio();
  const [routines] = useRoutines();
  const { plan, moves, customExercises } = training;
  const { overrides, skipped, logs, moves: cMoves } = cardio;
  useEffect(() => {
    if (!plan) return;
    const events = buildFeedEvents({ profile, training: { plan, moves, customExercises }, cardio: { overrides, skipped, logs, moves: cMoves }, routines });
    if (JSON.stringify(getState("feed").events) !== JSON.stringify(events)) {
      setState("feed", { generatedAt: new Date().toISOString(), events });
    }
  }, [profile, plan, moves, customExercises, overrides, skipped, logs, cMoves, routines]);
}

export function applyCutPlan() {
  setState("profile", (x) => ({
    ...x,
    cutPlan2027: true,
    pendingGoal: x.goal === "cut" ? null : { goal: "cut", from: DEFAULT_PROGRAM_START },
    daysPerWeek: 6, sessionMin: 60,
    cardioMode: "program", programStart: DEFAULT_PROGRAM_START,
    cardioPrefs: ["run", "stairmaster", "bike", "inclineWalk", "walk"], cardioPerWeek: null,
    gymEnd: x.gymEnd || "08:00", commuteMin: x.commuteMin ?? 60, longRunTime: x.longRunTime || "08:00",
  }), { silent: true });
  setState("training", (t) => ({ ...t, plan: reorderPPL(t.plan), moves: {} }), { silent: true });
}

/** One-time upgrades of stored data (run once per device on start). */
export function useMigrations() {
  const [profile] = useProfile();
  // Re-checked whenever the profile changes, so a cloud pull of older data gets upgraded too.
  useEffect(() => {
    // Dec 2026: cut plan Jan–Jun — Push/Legs/Pull ×2, fixed cardio program, calendar times, Cut from 4 Jan
    if (profile.onboarded && !profile.cutPlan2027) applyCutPlan();
    // a scheduled goal switch (e.g. Cut from 4 Jan) takes effect on its date
    else if (profile.onboarded && goalDue(profile, today())) {
      setState("profile", (x) => ({ ...x, goal: x.pendingGoal.goal, pendingGoal: null }), { silent: true });
      rebuildPlans({ training: false, meals: true, keepLocked: true, silent: true });
    }
  }, [profile]);
  useEffect(() => {
    const n = getState("nutrition");
    const p = getState("profile");
    // v2.1: meal plans built from "my meals" — rebuild an old plan once (locked meals kept)
    // v2.2: seed meals had all four vegetables — replace with the one-veg versions
    const seedIds = new Set(SEED_MY_MEALS.map((m) => m.id));
    const oldSeeds = (n.myMeals || []).filter((m) => seedIds.has(m.id) && m.items.filter((i) => VEG_FOODS.includes(i[0])).length >= 3);
    if (p.onboarded && oldSeeds.length) {
      setState("nutrition", (x) => ({ ...x, myMeals: x.myMeals.map((m) => (oldSeeds.some((o) => o.id === m.id) ? SEED_MY_MEALS.find((sm) => sm.id === m.id) : m)) }), { silent: true });
      rebuildPlans({ training: false, meals: true, keepLocked: false, silent: true });
    }
    if (p.onboarded && n.plan && n.planSettings && n.planSettings.source === undefined) {
      // silent: never mark local data as "newer" here, so a stale device can't overwrite the cloud
      setState("nutrition", (x) => ({ ...x, planSettings: { ...x.planSettings, source: "mine" } }), { silent: true });
      rebuildPlans({ training: false, meals: true, keepLocked: true, silent: true });
    }
  }, []);
}
