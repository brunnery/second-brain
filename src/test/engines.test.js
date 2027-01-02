import { describe, it, expect } from "vitest";
import { generatePlan, weeklyVolume, mesoWeek, dayForDate, candidatesFor } from "../features/training/engine/plan.js";
import { suggestNext, e1rm, historyOf } from "../features/training/engine/progression.js";
import { planCardio, estimateKcal, weeklyIntents } from "../features/cardio/engine/cardio.js";
import { computeTargets, planWeek, dayTotals, shoppingList, checkIn, weeklyRate, scaleFor } from "../features/nutrition/engine/nutrition.js";
import { mealById, MEALS } from "../features/nutrition/data/meals.js";
import { parseLabel, labelWarning, labelMacros } from "../features/nutrition/engine/label.js";
import { EXERCISES } from "../features/training/data/exercises.js";
import { FOODS } from "../features/nutrition/data/foods.js";
import { ROUTINES, routineSteps, routineMinutes, assignDay, swapDays } from "../features/routines/programs.js";
import { PORTIONS } from "../features/today/portions.js";
import { addDays, weekStart } from "../lib/dates.js";
import { planSync } from "../lib/sync.js";

const profile = { goal: "leanBulk", phase: "hypertrophy", daysPerWeek: 6, sessionMin: 75, backCare: true, equipment: "gym" };

describe("data integrity", () => {
  it("exercise ids are unique", () => {
    expect(new Set(EXERCISES.map((e) => e.id)).size).toBe(EXERCISES.length);
    expect(EXERCISES.length).toBeGreaterThan(150);
  });
  it("meals reference existing foods", () => {
    const ids = new Set(FOODS.map((f) => f.id));
    for (const m of MEALS) for (const [id] of m.items) expect(ids.has(id), `${m.id} → ${id}`).toBe(true);
  });
  it("food ids are unique", () => {
    expect(new Set(FOODS.map((f) => f.id)).size).toBe(FOODS.length);
  });
});

describe("training plan", () => {
  it("builds 6 PPL days with no duplicate exercise inside a day", () => {
    const plan = generatePlan(profile);
    expect(plan.days).toHaveLength(6);
    for (const d of plan.days) {
      expect(d.items.length).toBeGreaterThanOrEqual(5);
      expect(new Set(d.items.map((i) => i.exerciseId)).size).toBe(d.items.length);
    }
  });
  it("back care excludes high spinal-load lifts in hypertrophy", () => {
    const plan = generatePlan(profile);
    const ids = plan.days.flatMap((d) => d.items.map((i) => i.exerciseId));
    const heavy = EXERCISES.filter((e) => e.spine === 2).map((e) => e.id);
    expect(ids.some((id) => heavy.includes(id))).toBe(false);
  });
  it("strength phase uses low reps on primaries and fewer accessories", () => {
    const plan = generatePlan({ ...profile, phase: "strength" });
    const prim = plan.days[0].items.find((i) => i.role === "primary");
    expect(prim.repMax).toBeLessThanOrEqual(5);
    for (const d of plan.days) expect(d.items.filter((i) => i.role === "accessory").length).toBeLessThanOrEqual(3);
  });
  it("conditioning adds finishers", () => {
    const plan = generatePlan({ ...profile, phase: "conditioning" });
    expect(plan.days.every((d) => d.items.some((i) => i.role === "finisher"))).toBe(true);
  });
  it("every split size works", () => {
    for (const n of [3, 4, 5, 6]) expect(generatePlan({ ...profile, daysPerWeek: n }).days).toHaveLength(n);
  });
  it("weekly volume is in a sensible range for chest", () => {
    const v = weeklyVolume(generatePlan(profile));
    expect(v.chest).toBeGreaterThanOrEqual(10);
    expect(v.chest).toBeLessThanOrEqual(30);
  });
  it("mesoWeek cycles 1..6", () => {
    const plan = { mesoStart: "2026-01-05" };
    expect(mesoWeek(plan, "2026-01-05")).toBe(1);
    expect(mesoWeek(plan, "2026-02-09")).toBe(6);
    expect(mesoWeek(plan, "2026-02-16")).toBe(1);
  });
  it("dayForDate respects swaps", () => {
    const plan = generatePlan(profile);
    const mon = "2026-10-12", tue = "2026-10-13";
    expect(dayForDate(plan, mon).weekday).toBe(0);
    const moves = { [mon]: plan.days[1].id, [tue]: plan.days[0].id };
    expect(dayForDate(plan, mon, moves).id).toBe(plan.days[1].id);
    expect(dayForDate(plan, tue, moves).id).toBe(plan.days[0].id);
  });
  it("home equipment only uses home gear", () => {
    expect(candidatesFor("h_press", { equipment: "home" }).every((e) => ["dumbbell", "bodyweight", "band", "kettlebell", "other"].includes(e.equipment))).toBe(true);
  });
});

describe("progression", () => {
  const item = { sets: 3, repMin: 8, repMax: 12, rir: 1 };
  const ex = EXERCISES.find((e) => e.id === "bb-bench");
  it("adds weight when every set hits the top", () => {
    const r = suggestNext(item, [{ date: "x", sets: [12, 12, 12].map((reps) => ({ kg: 80, reps, done: true })) }], ex);
    expect(r.kg).toBe(82.5);
  });
  it("holds weight otherwise", () => {
    const r = suggestNext(item, [{ date: "x", sets: [12, 10, 9].map((reps) => ({ kg: 80, reps, done: true })) }], ex);
    expect(r.kg).toBe(80);
  });
  it("backs off after two misses", () => {
    const miss = { date: "x", sets: [7, 6, 6].map((reps) => ({ kg: 80, reps, done: true })) };
    expect(suggestNext(item, [miss, miss], ex).kg).toBe(76);
  });
  it("e1rm epley", () => expect(Math.round(e1rm(100, 5))).toBe(117));
  it("historyOf returns newest first", () => {
    const s = [
      { date: "2026-01-01", finishedAt: 1, entries: [{ exerciseId: "a", sets: [] }] },
      { date: "2026-02-01", finishedAt: 1, entries: [{ exerciseId: "a", sets: [] }] },
    ];
    expect(historyOf(s, "a")[0].date).toBe("2026-02-01");
  });
});

describe("cardio", () => {
  const liftDays = [0, 1, 2, 3, 4, 5].map((w) => ({ weekday: w, leg: w === 2 || w === 5 }));
  it("cut gets more sessions than bulk", () => {
    expect(weeklyIntents("hypertrophy", "cut").length).toBeGreaterThan(weeklyIntents("hypertrophy", "bulk").length);
  });
  it("hard sessions avoid leg days and the day before", () => {
    const plan = planCardio({ phase: "conditioning", goal: "cut", prefs: ["stairmaster", "rower", "bike", "airBike", "inclineWalk", "run"], liftDays });
    for (const s of plan.filter((p) => p.intent !== "z2")) {
      expect([2, 5]).not.toContain(s.weekday);
      expect([1, 4]).not.toContain(s.weekday);
    }
  });
  it("only uses preferred machines", () => {
    const plan = planCardio({ phase: "hybrid", goal: "maintain", prefs: ["rower", "inclineWalk"], liftDays });
    expect(plan.every((p) => ["rower", "inclineWalk"].includes(p.type))).toBe(true);
  });
  it("incline walk calories via ACSM", () => {
    const k = estimateKcal({ type: "inclineWalk", minutes: 30, speed: 4.8, incline: 12 }, 85);
    expect(k).toBeGreaterThan(250);
    expect(k).toBeLessThan(400);
  });
});

describe("nutrition", () => {
  const base = { sex: "male", weightKg: 85, heightCm: 182, age: 25, lifestyle: "mixed" };
  it("cut < maintain < bulk", () => {
    const c = computeTargets({ ...base, goal: "cut" }).kcal;
    const m = computeTargets({ ...base, goal: "maintain" }).kcal;
    const b = computeTargets({ ...base, goal: "bulk" }).kcal;
    expect(c).toBeLessThan(m);
    expect(m).toBeLessThan(b);
  });
  it("macros add up to kcal", () => {
    const t = computeTargets({ ...base, goal: "leanBulk", weeklyExerciseKcal: 3000 });
    expect(Math.abs(t.protein * 4 + t.carbs * 4 + t.fat * 9 - t.kcal)).toBeLessThan(10);
  });
  it("meal plan lands near target kcal and protein", () => {
    const targets = computeTargets({ ...base, goal: "leanBulk", weeklyExerciseKcal: 3000 });
    const plan = planWeek({ targets, seed: 7 });
    expect(plan.days).toHaveLength(7);
    for (const d of plan.days) {
      const t = dayTotals(d);
      expect(Math.abs(t.kcal - targets.kcal) / targets.kcal).toBeLessThan(0.15);
      expect(t.p).toBeGreaterThan(targets.protein * 0.8);
      expect(t.p).toBeLessThan(targets.protein * 1.4);
    }
  });
  it("meal prep repeats lunches", () => {
    const targets = computeTargets({ ...base, goal: "maintain" });
    const plan = planWeek({ targets, seed: 3 });
    const lunch = (d) => plan.days[d].meals.find((m) => m.slot === "lunch").mealId;
    expect(lunch(0)).toBe(lunch(1));
    expect(lunch(1)).toBe(lunch(2));
  });
  it("shopping list sums foods", () => {
    const targets = computeTargets({ ...base, goal: "maintain" });
    expect(shoppingList(planWeek({ targets, seed: 3 })).length).toBeGreaterThan(5);
  });
  it("scaleFor resizes", () => {
    expect(scaleFor(mealById("chicken-rice-broc"), 800, 50).cf).toBeGreaterThan(0.5);
  });
  it("check-in", () => {
    expect(checkIn("bulk", 0).action).toBe("up");
    expect(checkIn("cut", -0.4).action).toBe("ok");
  });
  it("weekly rate from weights", () => {
    const w = Array.from({ length: 22 }, (_, i) => ({ date: addDays("2026-01-01", i), kg: 85 + i * 0.03 }));
    expect(weeklyRate(w)).toBeGreaterThan(0.15);
  });
});

describe("routines + sync + dates", () => {
  it("sync merges per store: only edited stores are pushed over a newer cloud copy", () => {
    const T1 = "2026-12-30T10:00:00Z", T2 = "2026-12-30T11:00:00+00:00";
    expect(planSync({ remoteTs: null })).toEqual({ pull: false, push: true });
    expect(planSync({ base: T1, remoteTs: T1 })).toEqual({ pull: false, push: false });
    expect(planSync({ base: T1, remoteTs: T2 })).toEqual({ pull: true, push: false });
    expect(planSync({ dirty: { feed: 1 }, base: T1, remoteTs: T2 })).toEqual({ pull: true, push: true });
    expect(planSync({ dirty: { feed: 1 }, base: T2, remoteTs: "2026-12-30T11:00:00Z" })).toEqual({ pull: false, push: true });
  });
  it("weekStart is Monday", () => expect(weekStart("2026-10-18")).toBe("2026-10-12"));
});

import { dueDates, pendingRecurring, feedbackFor, monthSummary, SEED_CATS } from "../features/finance/engine.js";
describe("finance", () => {
  it("monthly on the 31st clamps to month end", () => {
    const d = dueDates({ interval: "monthly", day: 31, start: "2026-01-01" }, "2026-04-30");
    expect(d).toEqual(["2026-01-31", "2026-02-28", "2026-03-31", "2026-04-30"]);
  });
  it("yearly + weekly", () => {
    expect(dueDates({ interval: "yearly", day: 15, month: 3, start: "2025-01-01" }, "2026-12-31")).toEqual(["2025-03-15", "2026-03-15"]);
    expect(dueDates({ interval: "weekly", start: "2026-01-05" }, "2026-01-20")).toHaveLength(3);
  });
  it("recurring generation is idempotent", () => {
    let n = 0;
    const st = { entries: [], recurring: [{ id: "r", amount: 900, kind: "expense", cat: "Rent", interval: "monthly", day: 1, start: "2026-01-01" }] };
    const first = pendingRecurring(st, "2026-03-15", () => `id${n++}`);
    expect(first).toHaveLength(3);
    expect(pendingRecurring({ ...st, entries: first }, "2026-03-15")).toHaveLength(0);
  });
  it("budget feedback warns at 80 %", () => {
    const st = { cats: SEED_CATS, entries: [{ date: "2026-10-01", amount: 100, kind: "expense", cat: "Eating out" }] };
    expect(feedbackFor(st.entries[0], st).tone).toBe("warn");
  });
  it("summary", () => {
    const s = monthSummary([{ date: "2026-10-01", amount: 1000, kind: "income" }, { date: "2026-10-02", amount: 250, kind: "expense" }], "2026-10");
    expect(s.net).toBe(750);
    expect(s.savingsRate).toBe(75);
  });
});

import { buildIcs, fold } from "../lib/ics.js";
import { validateBackup } from "../lib/backup.js";
describe("ics + backup", () => {
  it("folds long lines at 75 octets and uses CRLF", () => {
    const f = fold("SUMMARY:" + "x".repeat(200));
    expect(f.split("\r\n ").every((l) => new TextEncoder().encode(l).length <= 75)).toBe(true);
    const ics = buildIcs([{ uid: "a", date: "2026-10-12", title: "Back", start: "21:00", minutes: 7, alarm: true }]);
    expect(ics).toContain("DTSTART;TZID=Europe/Zurich:20261012T210000");
    expect(ics).toContain("DTEND;TZID=Europe/Zurich:20261012T210700");
    expect(ics.includes("\r\n")).toBe(true);
  });
  it("validates backups", () => {
    expect(validateBackup({ app: "x" }, ["profile"]).ok).toBe(false);
    expect(validateBackup({ app: "second-brain", schemaVersion: 2, data: { profile: {} } }, ["profile"]).ok).toBe(true);
    expect(validateBackup({ app: "second-brain", schemaVersion: 99, data: { profile: {} } }, ["profile"]).ok).toBe(false);
  });
});

import { matchLogs } from "../features/cardio/engine/cardio.js";
describe("cardio log matching", () => {
  const slots = [{ key: "2026-10-12#0", date: "2026-10-12" }, { key: "2026-10-15#1", date: "2026-10-15" }];
  it("links by slotKey and by same day", () => {
    const logs = [{ id: "a", date: "2026-10-12", slotKey: "2026-10-12#0" }, { id: "b", date: "2026-10-15" }, { id: "c", date: "2026-10-15" }];
    const m = matchLogs(slots, logs);
    expect(m["2026-10-12#0"].id).toBe("a");
    expect(m["2026-10-15#1"].id).toBe("b");
  });
  it("leaves unmatched suggestions alone", () => {
    expect(matchLogs(slots, [{ id: "x", date: "2026-10-13" }])).toEqual({});
  });
});

import { topUp, nextMealTarget, planWeek as planWeek2, dayTotals as dayTotals2, computeTargets as ct2 } from "../features/nutrition/engine/nutrition.js";
import { setUserMeals, SEED_MY_MEALS } from "../features/nutrition/data/meals.js";
describe("my meals + top-up", () => {
  const targets = ct2({ sex: "male", weightKg: 85, heightCm: 182, age: 25, lifestyle: "mixed", goal: "bulk", weeklyExerciseKcal: 3000 });
  it("plans only own meals in 'mine' mode, and they cover most of the day", () => {
    setUserMeals(SEED_MY_MEALS);
    const plan = planWeek2({ targets, seed: 5, source: "mine" });
    for (const d of plan.days) {
      expect(d.meals).toHaveLength(3);
      expect(d.meals.every((m) => m.mealId.startsWith("my-"))).toBe(true);
      const t = dayTotals2(d);
      expect(t.kcal / targets.kcal).toBeGreaterThan(0.75);
      expect(t.kcal / targets.kcal).toBeLessThan(1.0);
    }
    setUserMeals([]);
  });
  it("top-up closes protein then fat then carbs", () => {
    const items = topUp({ kcal: 700, p: 40, c: 60, f: 20 });
    expect(items[0].foodId).toBe("whey");
    expect(items.some((i) => i.foodId === "mixed-nuts")).toBe(true);
    const sum = items.reduce((a, i) => a + i.kcal, 0);
    expect(sum).toBeGreaterThan(400);
    expect(sum).toBeLessThan(950);
    expect(topUp({ kcal: 50, p: 5, c: 5, f: 2 })).toEqual([]);
  });
  it("next meal target shrinks as the day fills", () => {
    const a = nextMealTarget(targets, { kcal: 0, p: 0 }, 3);
    const b = nextMealTarget(targets, { kcal: 1500, p: 80 }, 1);
    expect(a.kcal).toBeGreaterThan(700);
    expect(b.kcal).toBeLessThan(targets.kcal);
  });
});

import { registerStore, replaceAll, getState } from "../lib/storage.js";
describe("storage", () => {
  it("cloud data from an older version gets new default fields", () => {
    registerStore("t-merge", () => ({ a: 1, added: [1, 2] }));
    replaceAll({ "t-merge": { a: 5 } });
    expect(getState("t-merge")).toEqual({ a: 5, added: [1, 2] });
  });
});

import { netAmount, myShare, openShares, owedByPerson, splitEqually, needTotals, needOf } from "../features/finance/engine.js";
describe("shared expenses + necessity", () => {
  const round = { id: "r", date: "2026-10-10", amount: 60, kind: "expense", cat: "Going out",
    shares: [{ id: "a", name: "Luca", amount: 15, received: true }, { id: "b", name: "Mia", amount: 15, received: false }, { id: "c", name: "Noah", amount: 15, received: false }] };
  it("only received shares reduce the expense", () => {
    expect(netAmount(round)).toBe(45);
    expect(myShare(round)).toBe(15);
  });
  it("lists open shares by person", () => {
    expect(openShares([round])).toHaveLength(2);
    expect(owedByPerson([round, { ...round, id: "r2", shares: [{ id: "d", name: "Mia", amount: 10, received: false }] }])[0]).toEqual(["Mia", 25]);
  });
  it("splits equally including me", () => {
    expect(splitEqually(60, ["A", "B", "C"])).toEqual([{ name: "A", amount: 15 }, { name: "B", amount: 15 }, { name: "C", amount: 15 }]);
  });
  it("necessity totals use entry override, then category", () => {
    const cats = { Rent: { need: "need" }, "Going out": { need: "want" } };
    expect(needOf({ cat: "Going out", need: "waste" }, cats)).toBe("waste");
    const t = needTotals([{ date: "2026-10-01", amount: 900, kind: "expense", cat: "Rent" }, round], cats, "2026-10");
    expect(t).toEqual({ need: 900, want: 45, waste: 0 });
  });
});

import { mealById as mealById3, setUserMeals as setUM, SEED_MY_MEALS as SEEDS, vegOf as vegOf3 } from "../features/nutrition/data/meals.js";
import { planWeek as pw3, computeTargets as ct3 } from "../features/nutrition/engine/nutrition.js";
describe("one vegetable per day", () => {
  it("variant ids swap the vegetable", () => {
    setUM(SEEDS);
    const m = mealById3("my-pasta-chicken~broccoli");
    expect(vegOf3(m)).toBe("broccoli");
    expect(m.items.filter((i) => ["bell-pepper", "zucchini", "mushrooms"].includes(i[0]))).toHaveLength(0);
    expect(m.name).toContain("broccoli");
  });
  it("lunch and dinner share a single vegetable each day", () => {
    setUM(SEEDS);
    const t = ct3({ sex: "male", weightKg: 85, heightCm: 182, age: 25, lifestyle: "mixed", goal: "bulk" });
    const plan = pw3({ targets: t, seed: 2 });
    for (const d of plan.days) {
      const vegs = new Set(d.meals.filter((m) => m.slot !== "breakfast").map((m) => vegOf3(mealById3(m.mealId))));
      expect(vegs.size).toBe(1);
    }
    expect(new Set(plan.days.map((d) => vegOf3(mealById3(d.meals[1].mealId)))).size).toBeGreaterThan(1);
    setUM([]);
  });
});

describe("nutrition label scan", () => {
  const near = (a, b, tol = 0.01) => expect(Math.abs(a - b)).toBeLessThanOrEqual(tol);
  it("reads a bilingual Swiss label (per 100 g column first)", () => {
    const r = parseLabel(`Nährwerte / Valeurs nutritives   pro 100 g   pro Portion (40 g)
Energie / Énergie 1550 kJ (370 kcal) 620 kJ (148 kcal)
Fett / Matières grasses 12 g 4.8 g
davon gesättigte Fettsäuren / dont acides gras saturés 3,5 g 1,4 g
Kohlenhydrate / Glucides 50 g 20 g
davon Zucker / dont sucres 12 g 4.8 g
Ballaststoffe / Fibres alimentaires 5 g 2 g
Eiweiss / Protéines 10 g 4 g
Salz / Sel 0.5 g 0.2 g`);
    expect(r.kcal).toBe(370);
    expect(r.f).toBe(12);
    expect(r.c).toBe(50);
    expect(r.p).toBe(10);
    expect(r.basis).toBe("100g");
    expect(r.warning).toBeNull();
  });
  it("converts kJ, reads decimals with commas and wrapped values", () => {
    const r = parseLabel(`Energie 418 kJ
Fett
0,5 g
Kohlenhydrate 4,0 g
davon Zucker 4,0 g
Eiweiss 11 g`);
    expect(r.kcal).toBe(100);
    near(r.f, 0.5);
    near(r.c, 4);
    expect(r.p).toBe(11);
  });
  it("handles OCR noise: 'O' for zero, '<' values and '12g' read as '129'", () => {
    const r = parseLabel(`energy 7OO kj / 167 kcal
fat <0.5 g
carbohydrate 129
of which sugars 3 g
protein 1O g`);
    expect(r.kcal).toBe(167);
    near(r.f, 0.5);
    expect(r.c).toBe(12);
    expect(r.p).toBe(10);
  });
  it("reads unit-less kJ/kcal columns and Italian keywords", () => {
    const r = parseLabel(`kJ / kcal
Energia 1550 370
Grassi 12 g
di cui acidi grassi saturi 2 g
Carboidrati 50 g
Proteine 10 g`);
    expect(r.kcal).toBe(370);
    expect([r.f, r.c, r.p]).toEqual([12, 50, 10]);
  });
  it("flags missing or inconsistent values", () => {
    expect(labelWarning({ kcal: 370, p: 10, c: null, f: 12 })).toMatch(/Not all/);
    expect(labelWarning({ kcal: 100, p: 10, c: 50, f: 12 })).toMatch(/kcal/);
    expect(labelWarning({ kcal: 370, p: 60, c: 50, f: 12 })).toMatch(/100 g/);
    expect(parseLabel("random text without numbers").found).toEqual([]);
  });
  it("scales macros to the amount eaten", () => {
    expect(labelMacros({ kcal: 370, p: 10, c: 50, f: 12 }, 40)).toEqual({ kcal: 148, p: 4, c: 20, f: 4.8 });
    expect(labelMacros({ kcal: 148, p: 4, c: 20, f: 4.8 }, 80, 40)).toEqual({ kcal: 296, p: 8, c: 40, f: 9.6 });
  });
});

describe("nutrition label scan — OCR unit/decimal mix-ups", () => {
  it("uses the kcal to decide between '79' and '7g'", () => {
    // real values: P 7, C 60, F 3 → 4·7 + 4·60 + 9·3 = 295 kcal
    const r = parseLabel("Energie 1234 kJ / 295 kcal\nFett 39\nKohlenhydrate 60 g\nEiweiss 79");
    expect([r.p, r.c, r.f]).toEqual([7, 60, 3]);
  });
  it("restores a dropped decimal point ('3.5g' → '359')", () => {
    // P 20, C 2, F 3.5 → 80 + 8 + 31.5 ≈ 120 kcal
    const r = parseLabel("Energie 502 kJ / 120 kcal\nFett 359\nKohlenhydrate 2 g\nEiweiss 20 g");
    expect(r.f).toBe(3.5);
  });
  it("keeps a real 9 when it fits the kcal", () => {
    // P 19, C 0, F 1.5 → 76 + 13.5 ≈ 90 kcal
    const r = parseLabel("Energie 377 kJ / 90 kcal\nFett 1.5 g\nKohlenhydrate 0 g\nEiweiss 19");
    expect(r.p).toBe(19);
  });
});

describe("nutrition label scan — real OCR output", () => {
  it("reads Tesseract output of a greyscale label photo ('129g' for '12 g')", () => {
    const r = parseLabel(`Nährwerte / Valeurs nutritives pro 100 g pro Portion (40 g)
Energie / Energie 1550 kJ (370 kcal) 620 kJ (148 kcal)
Fett / Matières grasses 129g 4.89
davon gesättigte Fettsäuren 3.5g 1.49
Kohlenhydrate / Glucides 50g 20g
davon Zucker / dont sucres 129 489
Ballaststoffe / Fibres 59g 29
Eiweiss / Protéines 10g 49
Salz / Sel 0.5g 0.29`);
    expect([r.kcal, r.p, r.c, r.f]).toEqual([370, 10, 50, 12]);
    expect(r.warning).toBeNull();
  });
});

describe("routine transitions + week planner", () => {
  it("adds a 5 s get-ready step between exercises, timings untouched", () => {
    const rt = ROUTINES.back;
    const steps = routineSteps(rt);
    expect(steps.length).toBe(rt.exercises.length * 2 - 1);
    expect(steps[0].prep).toBeUndefined();
    expect(steps[1]).toMatchObject({ prep: true, sec: 5, label: rt.exercises[1].name });
    expect(steps.filter((s) => !s.prep).map((s) => s.sec)).toEqual(rt.exercises.map((e) => e.sec));
    expect(routineSteps(rt, 0).length).toBe(rt.exercises.length);
  });
  it("minutes include the transitions", () => {
    const rt = ROUTINES.core; // 255 s + 5 × 5 s = 280 s
    expect(routineMinutes(rt)).toBe(4.7);
    expect(routineMinutes(rt, 0)).toBe(4.3);
  });
  it("assigns and swaps weekdays", () => {
    const s = ["back", "core", "mobility", null, null, "back", "core"];
    expect(assignDay(s, 3, "core")[3]).toBe("core");
    expect(assignDay(s, 0, null)[0]).toBe(null);
    expect(swapDays(s, 0, 3)).toEqual([null, "core", "mobility", "back", null, "back", "core"]);
    expect(swapDays(s, 2, 2)).toBe(s);
    expect(s[0]).toBe("back"); // pure
  });
  it("portion cheat sheet matches what was agreed", () => {
    const row = (n) => PORTIONS.rows.find((r) => r.name.startsWith(n));
    expect(row("Chicken")).toMatchObject({ bulk: 250, cut: 250 });
    expect(row("Mince")).toMatchObject({ bulk: 175, cut: 200 });
    expect(row("Rice")).toMatchObject({ bulk: 125, cut: 150 });
    expect(row("Pasta")).toMatchObject({ bulk: 125, cut: 150 });
  });
});

import { kindOfDay, kindForDate, TRAINING_KINDS } from "../features/training/engine/kinds.js";
describe("training kinds", () => {
  it("maps plan days to push / pull / legs", () => {
    expect(kindOfDay({ name: "Push A" })).toBe("push");
    expect(kindOfDay({ name: "Pull B" })).toBe("pull");
    expect(kindOfDay({ name: "Legs A" })).toBe("legs");
    expect(kindOfDay({ name: "Upper A" })).toBe(null);
    expect(kindOfDay(null)).toBe(null);
  });
  it("own pick overrides the plan", () => {
    expect(kindForDate({ "2026-11-27": "none" }, "2026-11-27", { name: "Push A" })).toBe("none");
    expect(kindForDate({}, "2026-11-27", { name: "Legs B" })).toBe("legs");
  });
  it("has push / pull / legs", () => {
    expect(Object.keys(TRAINING_KINDS)).toEqual(["push", "pull", "legs"]);
  });
});

import { weekOverview } from "../features/today/engine/week.js";
describe("today week overview", () => {
  const plan = generatePlan({ goal: "leanBulk", phase: "hypertrophy", daysPerWeek: 6, sessionMin: 75, backCare: true, equipment: "gym" });
  it("lists Mon–Sun with picks, done ticks and cardio", () => {
    const training = { plan, moves: {}, sessions: [], checks: { "2026-11-23": "x", "2026-11-25": true }, kinds: { "2026-11-25": "legs" } };
    const logs = [{ id: "a", date: "2026-11-24", minutes: 15, note: "Sprints" }, { id: "b", date: "2026-12-01", minutes: 30 }];
    const w = weekOverview({ iso: "2026-11-27", training, cardioLogs: logs });
    expect(w.map((x) => x.date)).toEqual(["2026-11-23", "2026-11-24", "2026-11-25", "2026-11-26", "2026-11-27", "2026-11-28", "2026-11-29"]);
    expect(w[0]).toMatchObject({ planned: "push", kind: "push", done: true });
    expect(w[1].cardio.map((l) => l.id)).toEqual(["a"]);
    expect(w[2]).toMatchObject({ planned: "pull", kind: "legs", done: true });
    expect(w[6]).toMatchObject({ planned: null, kind: null, done: false, cardio: [] });
  });
  it("adds routine, creatine and weight per day", () => {
    const w = weekOverview({
      iso: "2026-11-27", training: {},
      routines: { schedule: ["back", "core", null, null, null, null, null], done: { "2026-11-23": "back" } },
      creatine: { "2026-11-24": true }, weights: [{ date: "2026-11-24", kg: 89.7 }],
    });
    expect(w[0].routine).toEqual({ planned: "back", done: "back" });
    expect(w[1]).toMatchObject({ routine: { planned: "core", done: null }, creatine: true, weight: 89.7 });
    expect(w[2]).toMatchObject({ routine: { planned: null, done: null }, creatine: false, weight: null });
  });
  it("marks deliberately skipped training and cardio", () => {
    const w = weekOverview({ iso: "2026-11-30", training: { kinds: { "2026-11-30": "none" } }, cardioPicks: { "2026-11-30": "none" } });
    expect(w[0]).toMatchObject({ kind: "none", done: false, noCardio: true });
    expect(w[1].noCardio).toBe(false);
  });
});

import { editableDays } from "../features/today/engine/week.js";
describe("today editable days", () => {
  it("allows Monday up to today, never the future", () => {
    expect(editableDays("2026-12-09")).toEqual(["2026-12-07", "2026-12-08", "2026-12-09"]);
  });
  it("only today on a Monday, the full week on a Sunday", () => {
    expect(editableDays("2026-12-07")).toEqual(["2026-12-07"]);
    expect(editableDays("2026-12-13")).toHaveLength(7);
  });
});

import { programWeek, programDays, programSlots, dayTimes, applySlotEdits, goalDue, liftMinutes, LONG_RUN_KM, PROGRAM_WEEKS } from "../features/cardio/engine/program.js";
import { workoutById } from "../features/cardio/data/cardio.js";
describe("cut plan cardio program", () => {
  const start = "2027-01-04";
  it("counts weeks, phases and deloads inside the 26 weeks only", () => {
    expect(programWeek("2027-01-03", start)).toBeNull();
    expect(programWeek("2027-01-10", start)).toEqual({ week: 1, phase: 1, deload: false });
    expect(programWeek("2027-01-25", start)).toMatchObject({ week: 4, phase: 1, deload: true });
    expect(programWeek("2027-02-01", start)).toMatchObject({ week: 5, phase: 2 });
    expect(programWeek("2027-03-29", start)).toMatchObject({ week: 13, phase: 3 });
    expect(programWeek("2027-07-04", start)).toMatchObject({ week: 26 });
    expect(programWeek("2027-07-05", start)).toBeNull();
    expect(LONG_RUN_KM).toHaveLength(PROGRAM_WEEKS);
  });
  it("every program workout exists, long run reaches 30 km", () => {
    for (let week = 1; week <= PROGRAM_WEEKS; week++) {
      const info = programWeek(addDays(start, (week - 1) * 7), start);
      for (const d of programDays(info)) expect(workoutById(d.workoutId), `${week} ${d.workoutId}`).toBeTruthy();
    }
    expect(Math.max(...LONG_RUN_KM)).toBe(30);
    // no long run more than ~10 % above the longest of the previous 4 weeks
    LONG_RUN_KM.forEach((km, i) => {
      if (i < 4) return;
      const ref = Math.max(...LONG_RUN_KM.slice(i - 4, i));
      expect(km).toBeLessThanOrEqual(Math.ceil(ref * 1.1));
    });
    expect(workoutById("run-long-12k")).toMatchObject({ type: "run", intent: "z2", km: 12 });
  });
  it("keeps stairs hard, legs days without running and hard runs out of phase 1 and deloads", () => {
    for (let week = 1; week <= PROGRAM_WEEKS; week++) {
      const info = programWeek(addDays(start, (week - 1) * 7), start);
      const days = programDays(info).map((d) => ({ ...d, w: workoutById(d.workoutId) }));
      expect(days.map((d) => d.weekday)).toEqual([0, 1, 2, 3, 4, 5, 6]);
      const stairs = days.filter((d) => d.w.type === "stairmaster");
      expect(stairs.every((d) => d.w.intent !== "z2")).toBe(true);
      expect(days[1].w.type).toBe("stairmaster"); // Tue legs: stairs after lifting
      expect(days[4].w.type).not.toBe("run"); // Fri legs: bike / incline
      const hardRuns = days.filter((d) => d.w.type === "run" && d.w.intent !== "z2");
      if (info.phase === 1 || info.deload) expect(hardRuns).toHaveLength(0);
      else expect(hardRuns.map((d) => d.weekday)).toEqual([3]);
    }
  });
  it("builds slots with clock times", () => {
    const slots = programSlots("2027-02-01", start, workoutById);
    expect(slots).toHaveLength(7);
    expect(slots[3]).toMatchObject({ workoutId: "p-run-4x4", intent: "interval", type: "run", when: "am" });
    expect(programSlots("2026-12-21", start, workoutById)).toBeNull();
    expect(liftMinutes(60, 22)).toBe(38);
    expect(liftMinutes(60, 30)).toBe(60);
    expect(liftMinutes(60, 0)).toBe(60);
  });
  it("ends the gym visit at 08:00 and fits runs before it", () => {
    const prof = { sessionMin: 60, gymEnd: "08:00", commuteMin: 60, longRunTime: "08:00" };
    // Tue: legs + 22 min stairs inside the hour
    expect(dayTimes({ hasLift: true, profile: prof, slots: [{ key: "s", when: "post", minutes: 22 }] })).toEqual({ gymStart: "07:00", liftMin: 38, starts: { s: "07:38" } });
    // Mon: 30 min run, then 1 h commute, gym 07:00–08:00
    expect(dayTimes({ hasLift: true, profile: prof, slots: [{ key: "r", when: "am", minutes: 30 }] }).starts.r).toBe("05:30");
    // Thu: 48 min intervals start earlier
    expect(dayTimes({ hasLift: true, profile: prof, slots: [{ key: "r", when: "am", minutes: 48 }] }).starts.r).toBe("05:12");
    // Sat: 60 lifting + 30 incline → starts 06:30, still done at 08:00
    expect(dayTimes({ hasLift: true, profile: prof, slots: [{ key: "w", when: "post", minutes: 30 }] })).toMatchObject({ gymStart: "06:30", starts: { w: "07:30" } });
    // Sun long run + a manual time wins
    expect(dayTimes({ hasLift: false, profile: prof, slots: [{ key: "l", when: "long", minutes: 75 }, { key: "m", when: "am", minutes: 30, start: "18:00" }] }).starts).toEqual({ l: "08:00", m: "18:00" });
  });
  it("applies moves and fixed times from the app", () => {
    const slots = [{ key: "2027-02-01#0", date: "2027-02-01" }, { key: "2027-02-02#1", date: "2027-02-02" }];
    const out = applySlotEdits(slots, { "2027-02-01#0": { date: "2027-02-03", start: "18:30" } });
    expect(out.map((x) => x.key)).toEqual(["2027-02-02#1", "2027-02-01#0"]);
    expect(out[1]).toMatchObject({ date: "2027-02-03", start: "18:30", moved: true });
    expect(applySlotEdits(slots)).toEqual(slots);
  });
  it("switches the goal only from its date", () => {
    const prof = { goal: "bulk", pendingGoal: { goal: "cut", from: "2027-01-04" } };
    expect(goalDue(prof, "2027-01-03")).toBe(false);
    expect(goalDue(prof, "2027-01-04")).toBe(true);
    expect(goalDue({ goal: "cut" }, "2027-02-01")).toBe(false);
  });
});

import { reorderPPL } from "../features/training/engine/plan.js";
describe("PPL reorder", () => {
  it("moves an old Push/Pull/Legs plan to Push/Legs/Pull and keeps the exercises", () => {
    const old = { days: ["pushA", "pullA", "legsA", "pushB", "pullB", "legsB"].map((key, i) => ({ id: key, key, weekday: i, items: [{ exerciseId: key }] })) };
    const p = reorderPPL(old);
    expect(p.days.map((d) => d.key)).toEqual(["pushA", "legsA", "pullA", "pushB", "legsB", "pullB"]);
    expect(p.days.map((d) => d.weekday)).toEqual([0, 1, 2, 3, 4, 5]);
    expect(p.days.find((d) => d.key === "legsB").items).toEqual([{ exerciseId: "legsB" }]);
  });
});

/* ---------------- push reminders ---------------- */
import { readFileSync } from "node:fs";
import { dueReminders, mergeNotify, zurichNow, isDone, toMin } from "../features/notify/engine/reminders.js";
import { encryptPayload, vapidAuth, b64u, hkdf, concat } from "../features/notify/engine/webpush.js";

describe("push reminders", () => {
  const day = "2027-01-04"; // Monday
  const only = (id) => ({ notify: { rules: Object.fromEntries(["training", "cardio", "routine", "creatine", "food", "weigh"].map((r) => [r, { on: r === id }])) } });
  const data = (extra = {}) => ({ ...only("creatine"), nutrition: { creatine: {} }, body: { weights: [] }, routines: { schedule: ["core", null, null, null, null, null, null], done: {} }, ...extra });

  it("defaults: every Today box has a reminder, merged over stored settings", () => {
    const m = mergeNotify({ rules: { weigh: { on: false } } });
    expect(Object.keys(m.rules)).toEqual(["training", "cardio", "routine", "creatine", "food", "weigh"]);
    expect(m.rules.creatine.on).toBe(true);
    expect(m.rules.weigh).toMatchObject({ on: false, from: "08:30", every: 60 });
    expect(m.rules.training.days).toEqual([0, 1, 2, 3, 4, 5]);
    expect(toMin("09:05")).toBe(545);
  });

  it("fires inside the window while creatine is not ticked, not before/after", () => {
    expect(dueReminders({ data: data(), now: { date: day, min: toMin("08:59") } })).toEqual([]);
    const due = dueReminders({ data: data(), now: { date: day, min: toMin("09:00") } });
    expect(due).toHaveLength(1);
    expect(due[0]).toMatchObject({ rule: "creatine", count: 1, title: "Creatine not taken yet" });
    expect(dueReminders({ data: data(), now: { date: day, min: toMin("21:31") } })).toEqual([]);
  });

  it("repeats every N minutes until ticked off", () => {
    const log = { creatine: { date: day, last: toMin("09:00"), count: 1 } };
    expect(dueReminders({ data: data(), now: { date: day, min: toMin("09:30") }, log })).toEqual([]);
    const again = dueReminders({ data: data(), now: { date: day, min: toMin("09:58") }, log }); // 2-min tolerance
    expect(again[0]).toMatchObject({ count: 2, title: "Still no creatine today" });
    const ticked = data({ nutrition: { creatine: { [day]: true } } });
    expect(dueReminders({ data: ticked, now: { date: day, min: toMin("10:00") }, log })).toEqual([]);
    // yesterday's log does not block today
    expect(dueReminders({ data: data(), now: { date: day, min: toMin("09:05") }, log: { creatine: { date: "2027-01-03", last: 600, count: 5 } } })[0].count).toBe(1);
  });

  it("weigh-in and evening routine know when they are done", () => {
    expect(isDone("weigh", data({ body: { weights: [{ date: day, kg: 88 }] } }), day)).toBe(true);
    expect(isDone("weigh", data(), day)).toBe(false);
    expect(isDone("routine", data(), day)).toBe(false);            // Monday: core planned, not done
    expect(isDone("routine", data(), "2027-01-05")).toBe(true);    // Tuesday: nothing planned
    expect(isDone("routine", data({ routines: { schedule: ["core"], done: { [day]: "core" } } }), day)).toBe(true);
    const all = { notify: { rules: { creatine: { on: false }, food: { on: false }, weigh: { on: true, from: "08:00", until: "11:00", every: 60 }, routine: { on: true, from: "21:30", until: "22:30", every: 30 } } } };
    expect(dueReminders({ data: data(all), now: { date: day, min: toMin("21:30") } }).map((r) => r.rule)).toEqual(["routine"]);
  });

  it("training, cardio and food: done when ticked or set to None; training skips Sundays", () => {
    const sun = "2027-01-10";
    expect(isDone("training", { training: { checks: { [day]: "pushA" } } }, day)).toBe(true);
    expect(isDone("training", { training: { kinds: { [day]: "none" } } }, day)).toBe(true);
    expect(isDone("training", { training: { sessions: [{ date: day, finishedAt: 1 }] } }, day)).toBe(true);
    expect(isDone("training", { training: {} }, day)).toBe(false);
    expect(isDone("cardio", { cardio: { picks: { [day]: "none" } } }, day)).toBe(true);
    expect(isDone("cardio", { cardio: { logs: [{ date: day }] } }, day)).toBe(true);
    expect(isDone("cardio", { cardio: { logs: [], picks: {} } }, day)).toBe(false);
    expect(isDone("food", { nutrition: { foodLogged: { [day]: true } } }, day)).toBe(true);
    expect(isDone("food", { nutrition: {} }, day)).toBe(false);
    const t = { ...only("training"), training: {} };
    expect(dueReminders({ data: t, now: { date: day, min: toMin("08:15") } }).map((r) => r.rule)).toEqual(["training"]);
    expect(dueReminders({ data: t, now: { date: sun, min: toMin("08:15") } })).toEqual([]);
  });

  it("uses Zurich local time (winter UTC+1, summer UTC+2)", () => {
    expect(zurichNow(new Date("2027-01-04T08:00:00Z"))).toEqual({ date: "2027-01-04", min: 9 * 60 });
    expect(zurichNow(new Date("2027-07-01T22:30:00Z"))).toEqual({ date: "2027-07-02", min: 30 });
  });

  it("edge function copies are identical to the app engines", () => {
    for (const f of ["reminders.js", "webpush.js"]) {
      const a = readFileSync(new URL(`../features/notify/engine/${f}`, import.meta.url), "utf8");
      const b = readFileSync(new URL(`../../supabase/functions/push/${f}`, import.meta.url), "utf8");
      expect(b).toBe(a);
    }
  });
});

describe("web push crypto", () => {
  const subtle = globalThis.crypto.subtle;
  it("encrypts so the browser side can decrypt (RFC 8291 aes128gcm)", async () => {
    const ua = await subtle.generateKey({ name: "ECDH", namedCurve: "P-256" }, true, ["deriveBits"]);
    const uaPub = new Uint8Array(await subtle.exportKey("raw", ua.publicKey));
    const auth = globalThis.crypto.getRandomValues(new Uint8Array(16));
    const msg = JSON.stringify({ title: "Creatine not taken yet", body: "5 g ✓" });
    const out = await encryptPayload({ p256dh: b64u.enc(uaPub), auth: b64u.enc(auth) }, msg);
    // receiver: parse header, derive keys, decrypt
    const salt = out.slice(0, 16), idlen = out[20], asPub = out.slice(21, 21 + idlen), cipher = out.slice(21 + idlen);
    expect(new DataView(out.buffer).getUint32(16)).toBe(4096);
    const asKey = await subtle.importKey("raw", asPub, { name: "ECDH", namedCurve: "P-256" }, false, []);
    const shared = new Uint8Array(await subtle.deriveBits({ name: "ECDH", public: asKey }, ua.privateKey, 256));
    const te = new TextEncoder();
    const ikm = await hkdf(auth, shared, concat(te.encode("WebPush: info\0"), uaPub, asPub), 32);
    const cek = await hkdf(salt, ikm, te.encode("Content-Encoding: aes128gcm\0"), 16);
    const nonce = await hkdf(salt, ikm, te.encode("Content-Encoding: nonce\0"), 12);
    const key = await subtle.importKey("raw", cek, "AES-GCM", false, ["decrypt"]);
    const plain = new Uint8Array(await subtle.decrypt({ name: "AES-GCM", iv: nonce }, key, cipher));
    expect(plain[plain.length - 1]).toBe(2);
    expect(new TextDecoder().decode(plain.slice(0, -1))).toBe(msg);
  });

  it("signs a valid VAPID JWT for the push service origin", async () => {
    const kp = await subtle.generateKey({ name: "ECDSA", namedCurve: "P-256" }, true, ["sign", "verify"]);
    const jwk = await subtle.exportKey("jwk", kp.privateKey);
    const h = await vapidAuth("https://web.push.apple.com/QWxl", jwk, "mailto:me@example.com", 1_800_000_000);
    const [, jwt, k] = /^vapid t=([^,]+), k=(.+)$/.exec(h);
    const [head, claims, sig] = jwt.split(".");
    expect(JSON.parse(new TextDecoder().decode(b64u.dec(claims)))).toEqual({ aud: "https://web.push.apple.com", exp: 1_800_000_000 + 43200, sub: "mailto:me@example.com" });
    expect(await subtle.verify({ name: "ECDSA", hash: "SHA-256" }, kp.publicKey, b64u.dec(sig), new TextEncoder().encode(`${head}.${claims}`))).toBe(true);
    expect(b64u.dec(k)).toHaveLength(65);
  });
});

/* ---------------- training framework ---------------- */
import { FRAMEWORK } from "../features/training/data/framework.js";
import { guideFor, deloadSets, sessionLines, hardSets } from "../features/training/engine/guide.js";
import { SPLITS } from "../features/training/data/splits.js";

describe("training framework guide", () => {
  it("covers every day of the 6-day split, each block has sets/reps/RIR or text", () => {
    for (const key of SPLITS[6].days) expect(FRAMEWORK[key]).toBeTruthy();
    for (const s of Object.values(FRAMEWORK)) for (const b of s.blocks) {
      expect(b.title).toBeTruthy();
      expect(Boolean(b.text) || (b.lines?.length > 0)).toBe(true);
      for (const l of b.lines || []) { expect(l.sets).toBeGreaterThan(0); expect(l.reps).toBeTruthy(); }
    }
  });

  it("picks the plan day, falls back to A, and A/B can be switched", () => {
    expect(guideFor({ kind: "push", dayKey: "pushB" }).key).toBe("pushB");
    expect(guideFor({ kind: "pull", dayKey: "pushB" }).key).toBe("pullA");   // picked pull on a push day
    expect(guideFor({ kind: "legs", dayKey: "legsA", variant: "B" }).key).toBe("legsB");
    expect(guideFor({ kind: "none", dayKey: "pushA" })).toBe(null);
  });

  it("deload: fewer sets, RIR 3", () => {
    expect([1, 2, 3].map(deloadSets)).toEqual([1, 1, 2]);
    const main = FRAMEWORK.pushA.blocks[1];
    expect(sessionLines(main, true).map((l) => [l.sets, l.rir])).toEqual([[1, 3], [1, 3]]);
    expect(hardSets(FRAMEWORK.pushA, true)).toBeLessThan(hardSets(FRAMEWORK.pushA));
    expect(hardSets(FRAMEWORK.pushA)).toBe(19);
  });
});

import { guideProgress, patchBlock, countedBlocks } from "../features/training/engine/guide.js";
describe("guide ticks", () => {
  const s = guideFor({ kind: "legs", dayKey: "legsA" });
  it("counts blocks without the warm-up and ticks per day", () => {
    expect(countedBlocks(s)).toEqual([1, 2, 3, 4]);
    let e = patchBlock(undefined, s.key, 1, { done: true, ex: "Leg press" });
    expect(guideProgress(s, e)).toEqual({ done: 1, total: 4, all: false });
    for (const i of [2, 3, 4]) e = patchBlock(e, s.key, i, { done: true });
    expect(guideProgress(s, e).all).toBe(true);
    expect(e.blocks[1].ex).toBe("Leg press");
  });
  it("switching variant starts fresh", () => {
    const e = patchBlock({ key: "legsA", blocks: { 1: { done: true } } }, "legsB", 2, { done: true });
    expect(e).toEqual({ key: "legsB", blocks: { 2: { done: true } } });
    expect(guideProgress(s, e).done).toBe(0);
  });
});

import { foodDay, foodPhase } from "../features/nutrition/engine/foodWeek.js";
import { BOXES, CUT_WEEK } from "../features/nutrition/data/foodWeek.js";
import { GROCERIES } from "../features/nutrition/data/groceries.js";
import { runFuel } from "../features/cardio/engine/fuel.js";
describe("food week", () => {
  const p = foodPhase({ goal: "bulk", pendingGoal: { goal: "cut", from: "2027-01-04" } });
  it("bulk until the cut starts, but the weekend before already shops and cooks for the cut", () => {
    expect(foodDay("2026-12-25", p).phase).toBe("bulk");
    expect(foodDay("2027-01-02", p).prep[0].name).toBe("Weekly shopping");
    expect(foodDay("2027-01-03", p)).toMatchObject({ phase: "bulk", cook: true });
    expect(foodDay("2027-01-03", p).prep[0].name).toBe("Meal prep: 10 boxes");
    expect(foodDay("2027-01-04", p).phase).toBe("cut");
    expect(foodDay("2027-03-10", foodPhase({ goal: "cut", pendingGoal: null })).phase).toBe("cut");
  });
  it("the 10 cooked boxes are exactly the ones eaten Mon–Fri", () => {
    for (const b of Object.values(BOXES)) expect(CUT_WEEK.flatMap((d) => d.eat).filter((m) => m.name === `${b.name} box`)).toHaveLength(b.boxes);
    expect(Object.values(BOXES).reduce((n, b) => n + b.boxes, 0)).toBe(10);
  });
  const week = ["2027-01-04", "2027-01-05", "2027-01-06", "2027-01-07", "2027-01-08", "2027-01-09", "2027-01-10"];
  it("cut days land at 180–265 g protein and 2750–3150 kcal", () => {
    for (const d of week) {
      const f = foodDay(d, p);
      expect(f.protein).toBeGreaterThanOrEqual(180); expect(f.protein).toBeLessThanOrEqual(265);
      expect(f.kcal).toBeGreaterThanOrEqual(2750); expect(f.kcal).toBeLessThanOrEqual(3150);
    }
  });
  it("every ingredient exists in the groceries, label values change the day", () => {
    const ids = new Set(GROCERIES.map((i) => i.id));
    for (const m of CUT_WEEK.flatMap((d) => d.eat)) for (const id of Object.keys(m.items)) expect(ids.has(id)).toBe(true);
    const fat = GROCERIES.map((i) => (i.id === "rice" ? { ...i, kcal: 455 } : i));
    expect(foodDay(week[0], { ...p, groceries: fat }).kcal - foodDay(week[0], p).kcal).toBeGreaterThan(100);
  });
  it("the meals use what the shopping list buys", () => {
    const use = {};
    for (const m of CUT_WEEK.flatMap((d) => d.eat)) for (const [id, g] of Object.entries(m.items)) use[id] = (use[id] || 0) + g;
    expect(use).toMatchObject({ chicken: 1500, mince: 800, rice: 900, pasta: 600, oats: 340, skyr: 1000, cottage: 750, clearwhey: 210, whey: 45, quark: 2000, nuts: 210, bananas: 840 });
    expect(use.toast).toBeLessThanOrEqual(500); expect(use.coldcuts).toBeLessThanOrEqual(250);
  });
  it("no fuel below 12 km, then gels, drink and extra carbs that grow with the distance", () => {
    expect(runFuel(11, 75)).toBe(null);
    expect(runFuel(12, 82)).toMatchObject({ gels: 1, bottles: 1, carbs: 55 });
    expect(runFuel(30, 204)).toMatchObject({ gels: 4, bottles: 2 });
    const sun = (km) => foodDay("2027-01-10", { ...p, run: { km, fuel: runFuel(km, km * 6.8) } });
    expect(sun(12).eat.map((m) => m.when).slice(0, 3)).toEqual(["Before run", "During run", "After run"]);
    const base = foodDay("2027-01-10", p).kcal;
    for (const km of [18, 24, 30]) expect(Math.abs(sun(km).kcal - base - (km - 10) * 90)).toBeLessThan(60);
  });
});

import { programTable } from "../features/cardio/engine/programTable.js";
import { workoutById as cardioById } from "../features/cardio/data/cardio.js";
describe("cut plan table", () => {
  it("lists all 26 weeks with dates, sessions and total time", () => {
    const t = programTable("2027-01-04", cardioById);
    expect(t).toHaveLength(26);
    expect(t[0]).toMatchObject({ week: 1, phase: 1, deload: false, from: "2027-01-04", stairs: "5 × 1 min", thursday: "35 min", longKm: 10 });
    expect(t[4]).toMatchObject({ phase: 2, stairs: "8 × 1 min", thursday: "4 × 4 min" });
    expect(t[25].from).toBe("2027-06-28");
    expect(t.every((w) => w.minutes > 150)).toBe(true);
    expect(t.filter((w) => w.deload).map((w) => w.week)).toEqual([4, 8, 12, 16, 20, 24]);
  });
});
