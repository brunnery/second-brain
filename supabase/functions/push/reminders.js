/* ================================================================
   PUSH REMINDERS — pure rules (unit-tested, also copied 1:1 into
   supabase/functions/push/reminders.js; a test keeps them identical).
   A reminder fires inside its window [from, until] while the thing is
   not ticked off, and repeats every `every` minutes until it is.
   Reads only the synced app_state JSON — no imports.
   ================================================================ */

export const NOTIFY_RULES = {
  creatine: { label: "Creatine", hint: "Until it is ticked off today." },
  weigh: { label: "Weigh-in", hint: "Until today's weight is logged." },
  routine: { label: "Evening routine", hint: "On days with a planned routine, until it is done." },
};

export const REPEAT_OPTIONS = [15, 30, 60, 120];

export const defaultNotify = () => ({
  schemaVersion: 1,
  rules: {
    creatine: { on: true, from: "09:00", until: "21:30", every: 60 },
    weigh: { on: false, from: "08:30", until: "11:00", every: 60 },
    routine: { on: false, from: "21:30", until: "22:30", every: 30 },
  },
});

/** Stored settings merged over the defaults (new rules get their defaults). */
export function mergeNotify(stored) {
  const base = defaultNotify();
  const rules = {};
  for (const id of Object.keys(base.rules)) rules[id] = { ...base.rules[id], ...(stored?.rules?.[id] || {}) };
  return { ...base, ...(stored || {}), rules };
}

export const toMin = (hm) => {
  const m = /^(\d{1,2}):(\d{2})$/.exec(hm || "");
  return m ? Number(m[1]) * 60 + Number(m[2]) : null;
};

/** Local date + minute of day in Europe/Zurich for a JS Date. */
export function zurichNow(d = new Date()) {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat("en-CA", {
      timeZone: "Europe/Zurich", year: "numeric", month: "2-digit", day: "2-digit",
      hour: "2-digit", minute: "2-digit", hourCycle: "h23",
    }).formatToParts(d).map((p) => [p.type, p.value]),
  );
  return { date: `${parts.year}-${parts.month}-${parts.day}`, min: Number(parts.hour) * 60 + Number(parts.minute) };
}

// Mon = 0 … Sun = 6 for a YYYY-MM-DD date
const dayIdx = (iso) => (new Date(`${iso}T12:00:00Z`).getUTCDay() + 6) % 7;

/** Is the reminder's task already done (or not needed) on `date`? */
export function isDone(rule, data, date) {
  if (rule === "creatine") return !!data?.nutrition?.creatine?.[date];
  if (rule === "weigh") return (data?.body?.weights || []).some((w) => w.date === date);
  if (rule === "routine") {
    const planned = data?.routines?.schedule?.[dayIdx(date)];
    return !planned || !!data?.routines?.done?.[date];
  }
  return true;
}

function message(rule, count) {
  const again = count > 0;
  if (rule === "creatine") return {
    title: again ? "Still no creatine today" : "Creatine not taken yet",
    body: "5 g, then tick it off in the app — reminders stop once it's ticked.",
  };
  if (rule === "weigh") return {
    title: again ? "Weigh-in still open" : "Morning weigh-in",
    body: "After the toilet, before breakfast — then log it.",
  };
  return {
    title: again ? "Evening routine still open" : "Evening routine",
    body: "A few minutes now — your back will thank you. Tick it off when done.",
  };
}

/**
 * Which reminders should go out now?
 * @param data   app_state.data (synced stores)
 * @param now    { date: "YYYY-MM-DD", min: minute of day } in Europe/Zurich
 * @param log    { [rule]: { date, last: minute, count } } — what was already sent
 * @returns [{ rule, title, body, url, count }]
 */
export function dueReminders({ data, now, log = {} }) {
  const cfg = mergeNotify(data?.notify);
  const out = [];
  for (const [rule, r] of Object.entries(cfg.rules)) {
    if (!r.on || !NOTIFY_RULES[rule]) continue;
    const from = toMin(r.from), until = toMin(r.until);
    if (from == null || until == null || now.min < from || now.min > until) continue;
    if (isDone(rule, data, now.date)) continue;
    const prev = log[rule]?.date === now.date ? log[rule] : null;
    const every = Math.max(5, Number(r.every) || 60);
    // 2-min tolerance: the server checks every 5 min and may run a little early/late
    if (prev && now.min - prev.last < every - 2) continue;
    const count = prev ? prev.count : 0;
    out.push({ rule, ...message(rule, count), url: "/#/home", count: count + 1 });
  }
  return out;
}
