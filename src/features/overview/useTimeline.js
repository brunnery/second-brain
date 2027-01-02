/* Collects everything that happens on one day for the timeline on the start page. */
import { useDay } from "../today/useDay.js";
import { useTraining } from "../training/store.js";
import { useCardio } from "../cardio/store.js";
import { useProfile } from "../profile/store.js";
import { useGroceries } from "../nutrition/groceryStore.js";
import { useNutrition } from "../nutrition/store.js";
import { groceryWeek, toggleDone, isShoppingDay } from "../nutrition/engine/groceries.js";
import { useRoutineToday } from "../routines/RoutinesView.jsx";
import { routineMinutes } from "../routines/programs.js";
import { guideFor, hardSets } from "../training/engine/guide.js";
import { workoutById } from "../cardio/data/cardio.js";
import { programWeek } from "../cardio/engine/program.js";
import { useCardioWeek, useFoodDay, timesFor } from "../coach.js";
import { buildTimeline, toggleRow } from "./engine/timeline.js";
import { dayIdx } from "../../lib/dates.js";

export function useTimeline(iso, events) {
  const x = useDay(iso), rt = useRoutineToday(iso), food = useFoodDay(iso), slots = useCardioWeek(iso);
  const [training] = useTraining();
  const [cardio] = useCardio();
  const [profile] = useProfile();
  const [groceries, setGroceries] = useGroceries();
  const [nutrition, setNutrition] = useNutrition();

  const pw = profile.cardioMode === "program" ? programWeek(iso, profile.programStart || undefined) : null;
  const t = timesFor(profile, training.plan, training.moves, slots, iso, cardio.skipped);
  const entry = training.guide?.[iso];
  const session = guideFor({ kind: x.kind, dayKey: x.day?.key, variant: entry?.key?.startsWith(x.kind) ? entry.key.slice(-1) : undefined });
  const todays = slots.filter((s) => s.program && s.date === iso && !cardio.skipped[s.key]);
  const timeline = buildTimeline({
    d: dayIdx(iso), food,
    gym: session && !x.noTraining ? { start: t.gymStart, minutes: t.liftMin || profile.sessionMin, title: session.name, sub: `${session.focus}, ${hardSets(session, !!pw?.deload)} sets` } : null,
    cardio: x.noCardio ? [] : todays.map((s) => { const w = workoutById(s.workoutId); return { key: s.key, when: s.when, start: t.starts[s.key], minutes: s.minutes, title: w.name, sub: w.how.split("\n")[0].replace("Structure: ", "") }; }),
    routine: rt.routine ? { start: profile.routineTime, minutes: routineMinutes(rt.routine), title: rt.routine.name } : null,
    events: events.filter((e) => e.date === iso && e.source !== "training"),
  });
  const ticks = nutrition.rowTicks?.[iso] || {};
  const shop = groceryWeek(groceries, iso);
  const meals = timeline.items.filter((i) => i.kind === "meal").map((i) => i.key);
  const isDone = (i) => ({ gym: x.trained, cardio: x.logs.length > 0, routine: rt.done, shop: shop.done, weight: x.kg != null, creatine: x.creatine }[i.kind] ?? !!ticks[i.key]);
  return {
    ...timeline, x, rt, food, session, pw, slots: todays, isDone,
    shopping: isShoppingDay(iso) && !timeline.items.some((i) => i.kind === "shop") ? shop : null,
    toggleShop: () => setGroceries((g) => toggleDone(g, iso)),
    toggleRow: (key) => setNutrition((n) => toggleRow(n, iso, key, meals)),
  };
}
