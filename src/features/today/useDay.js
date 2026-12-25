/* Everything you can tick for one day, shared by the phone's Today boxes and the laptop's day cards. */
import { useTraining } from "../training/store.js";
import { useNutrition } from "../nutrition/store.js";
import { useCardio } from "../cardio/store.js";
import { useBody } from "../body/store.js";
import { kindForDate } from "../training/engine/kinds.js";
import { dayForDate } from "../training/engine/plan.js";

export function useDay(d) {
  const [training, setTraining] = useTraining();
  const [nutrition, setNutrition] = useNutrition();
  const [cardio, setCardio] = useCardio();
  const [body] = useBody();

  const day = dayForDate(training.plan, d, training.moves);
  const kind = kindForDate(training.kinds, d, day);
  const noTraining = kind === "none";
  const trainedOn = (iso) => !!training.checks?.[iso] || training.sessions.some((s) => s.date === iso && s.finishedAt);
  const trained = trainedOn(d);
  const logs = cardio.logs.filter((l) => l.date === d);
  const noCardio = (cardio.picks || {})[d] === "none";
  const creatine = !!nutrition.creatine[d];
  const foodLogged = !!nutrition.foodLogged?.[d];

  return {
    day, kind, noTraining, trained, trainedOn, logs, noCardio, creatine, foodLogged,
    kg: body.weights.find((w) => w.date === d)?.kg ?? null,
    toggleTrained: () => setTraining((t) => {
      if (t.kinds?.[d] === "none") { const k = { ...t.kinds }; delete k[d]; return { ...t, kinds: k }; } // un-tick "none" → back to plan
      const c = { ...(t.checks || {}) };
      if (c[d]) delete c[d]; else c[d] = day?.id || true;
      return { ...t, checks: c };
    }),
    // "None" = deliberately no training: counts as handled (ticked) but not as a training
    pickKind: (k) => setTraining((t) => {
      const c = { ...(t.checks || {}) };
      if (k === "none") delete c[d];
      return { ...t, checks: c, kinds: { ...(t.kinds || {}), [d]: k } };
    }),
    // "None" = deliberately no cardio: ticked off, nothing logged. Tapping None again clears it.
    setNoCardio: (on) => setCardio((c) => {
      const p = { ...(c.picks || {}) };
      if (on) p[d] = "none"; else delete p[d];
      return { ...c, picks: p };
    }),
    deleteLog: (id) => setCardio((c) => ({ ...c, logs: c.logs.filter((x) => x.id !== id) })),
    toggleCreatine: () => setNutrition((x) => ({ ...x, creatine: { ...x.creatine, [d]: !creatine } })),
    toggleFood: () => setNutrition((x) => ({ ...x, foodLogged: { ...(x.foodLogged || {}), [d]: !foodLogged } })),
  };
}

/** Prefilled log form for a planned session. */
export const plannedLog = (slot, w, date) => ({ date, type: w.type, intent: w.intent, minutes: w.minutes, workoutId: w.id, slotKey: slot.key, ...(w.km ? { distance: w.km } : {}) });
