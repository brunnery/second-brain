/* One day as a list with times: meals, gym, cardio, prep, calendar, evening routine (pure, tested).
   Meals follow the training times, so a moved session moves the food around it too.
   The fixed times come from the day plans in the Cut-Plan 2027 sheet. */
const toMin = (t) => { const [h, m] = t.split(":").map(Number); return h * 60 + m; };
const toHM = (n) => { const x = Math.max(0, Math.min(1439, Math.round(n))); return `${String(Math.floor(x / 60)).padStart(2, "0")}:${String(x % 60).padStart(2, "0")}`; };

/** When to eat a meal. d = weekday (Mon 0), gym = { start, end } | null, run = { start, end } | null (minutes) */
export function mealTime(meal, { d, gym, run, phase = "cut" }) {
  const weekend = d >= 5;
  switch (meal.when) {
    case "Before run": return run ? run.start - (run.long ? 45 : 15) : toMin("06:30");
    case "During run": return run ? run.start + 40 : toMin("08:40");
    case "After run": return run ? run.end + 10 : toMin("09:30");
    case "Breakfast":
      if (phase === "bulk" || !gym) return toMin(weekend ? "08:30" : "07:30");
      return gym.start - (/^Overnight/.test(meal.name) ? 55 : 90); // oats on the bus, toast at home
    case "After gym": return gym ? gym.end + 5 : toMin("10:00");
    case "Brunch": return Math.max(toMin("10:00"), run ? run.end + 45 : 0);
    case "Extra": return toMin("12:30");
    case "Lunch": return toMin("12:00");
    case "Shake": return toMin("15:30");
    case "Snack": return toMin(d === 6 ? "15:00" : "15:30");
    case "Dinner": return toMin(weekend ? "18:30" : "18:15");
    case "Evening": return toMin("20:30");
    default: return toMin("12:00");
  }
}

const PREP = {
  am: { name: "Pack for uni", at: (c) => (c.gym ? c.gym.start - 62 : toMin("07:00")) },
  shop: { name: "Weekly shopping", at: (c) => (c.gym ? c.gym.end + 60 : toMin("10:30")) },
  uni: { name: "Buy a skyr cup", at: () => toMin("15:10") },
  prep: { name: "Meal prep", at: () => toMin("15:10"), end: () => toMin("17:30") },
  cook: { name: "Cook", at: () => toMin("17:55") },
  pm: { name: "Get tomorrow ready", at: (c) => toMin(c.d === 6 ? "19:30" : "19:00") },
};

/**
 * @param food     foodDay() result: { phase, eat, prep }
 * @param gym      { start: "07:00", minutes, title, sub } | null
 * @param cardio   [{ key, start, minutes, title, sub, when }]
 * @param routine  { start, minutes, title } | null
 * @param events   calendar entries { key, title, start, end, source, place }
 * @returns { items: [{ key, kind, at, end, title, sub, ... }] sorted, allDay: [event] }
 */
export function buildTimeline({ d, food, gym = null, cardio = [], routine = null, events = [] }) {
  const items = [];
  const post = cardio.filter((c) => c.when === "post").reduce((n, c) => n + c.minutes, 0);
  const g = gym ? { start: toMin(gym.start), end: toMin(gym.start) + gym.minutes + post } : null;
  const r = cardio.find((c) => c.start && (c.when === "am" || c.when === "long"));
  const ctx = { d, phase: food.phase, gym: g, run: r ? { start: toMin(r.start), end: toMin(r.start) + r.minutes, long: r.when === "long" } : null };
  const add = (x, start, end = null) => items.push({ ...x, at: toHM(start), end: end == null ? null : toHM(end) });

  if (gym) add({ key: "gym", kind: "gym", title: gym.title, sub: gym.sub }, g.start, g.start + gym.minutes);
  for (const c of cardio) if (c.start) add({ key: `cardio:${c.key}`, kind: "cardio", slotKey: c.key, title: c.title, sub: c.sub }, toMin(c.start), toMin(c.start) + c.minutes);
  food.eat.forEach((m) => add({ key: `meal:${m.when}`, kind: "meal", title: m.name, label: m.when, sub: m.amount }, Math.round(mealTime(m, ctx) / 5) * 5));
  for (const [t, p] of Object.entries(PREP)) {
    const list = food.prep.filter((x) => (x.t || "pm") === t);
    if (list.length) add({ key: `prep:${t}`, kind: t === "shop" ? "shop" : "prep", title: p.name, sub: list.map((x) => x.name).join(", "), list }, p.at(ctx), p.end?.());
  }
  if (routine) add({ key: "routine", kind: "routine", title: routine.title, sub: `${Math.round(routine.minutes)} min` }, toMin(routine.start), toMin(routine.start) + routine.minutes);
  for (const e of events) if (e.start) items.push({ key: `event:${e.key}`, kind: "event", source: e.source, title: e.title, sub: e.place || "", at: e.start, end: e.end || null });
  // weigh-in and creatine come before everything else in the morning (entries in the middle of the night don't count)
  const first = Math.min(...items.map((i) => toMin(i.at)).filter((m) => m >= 240), toMin("08:30"));
  add({ key: "weight", kind: "weight", title: "Weigh-in", sub: "" }, first - 10);
  add({ key: "creatine", kind: "creatine", title: "Creatine", sub: "5 g" }, first - 5);
  const order = { prep: 0, meal: 1 }; // same minute: cook or pack first, then eat
  items.sort((a, b) => (a.at < b.at ? -1 : a.at > b.at ? 1 : (order[a.kind] ?? 2) - (order[b.kind] ?? 2)));
  return { items, allDay: events.filter((e) => !e.start) };
}

/** Index where "now" belongs: in front of the first item that has not started yet. */
export const nowIndex = (items, clock) => { const i = items.findIndex((x) => x.at > clock); return i < 0 ? items.length : i; };

/** Tick one row. Ticking the last meal also ticks "Food logged", un-ticking a meal clears it. */
export function toggleRow(nutrition, iso, key, mealKeys) {
  const day = { ...(nutrition.rowTicks?.[iso] || {}) };
  const on = !day[key];
  if (on) day[key] = true; else delete day[key];
  const keep = Object.fromEntries(Object.entries(nutrition.rowTicks || {}).sort(([a], [b]) => (a < b ? 1 : -1)).slice(0, 14));
  const next = { ...nutrition, rowTicks: { ...keep, [iso]: day } };
  if (!mealKeys.includes(key)) return next;
  const all = mealKeys.every((k) => day[k]);
  return all || !on ? { ...next, foodLogged: { ...(nutrition.foodLogged || {}), [iso]: all } } : next;
}
