/* ================================================================
   iCalendar READER — pure (unit-tested, copied 1:1 into
   supabase/functions/hub/ics.js; a test keeps them identical).
   Reads iCloud and Outlook feeds: time zones (also Outlook's Windows
   names), repeating events, exceptions, moved and cancelled ones.
   Times are handled as "wall clock" milliseconds (Date.UTC of the
   local clock) in the event's own zone and shown in Europe/Zurich.
   ================================================================ */
const DAY = 86400000;
const HOME = "Europe/Zurich";
const WD = { SU: 0, MO: 1, TU: 2, WE: 3, TH: 4, FR: 5, SA: 6 };
const WINDOWS_TZ = {
  "W. Europe Standard Time": HOME, "Central Europe Standard Time": "Europe/Budapest", "Romance Standard Time": "Europe/Paris",
  "Central European Standard Time": "Europe/Warsaw", "GMT Standard Time": "Europe/London", "Greenwich Standard Time": "Atlantic/Reykjavik",
  "E. Europe Standard Time": "Europe/Chisinau", "FLE Standard Time": "Europe/Kiev", "GTB Standard Time": "Europe/Bucharest",
  "Eastern Standard Time": "America/New_York", "Central Standard Time": "America/Chicago", "Mountain Standard Time": "America/Denver",
  "Pacific Standard Time": "America/Los_Angeles", "India Standard Time": "Asia/Kolkata", "China Standard Time": "Asia/Shanghai",
  "Tokyo Standard Time": "Asia/Tokyo", "Singapore Standard Time": "Asia/Singapore", UTC: "UTC", "Coordinated Universal Time": "UTC",
};
const fmts = new Map();
function fmtFor(tz) {
  if (!fmts.has(tz)) {
    let f = null;
    try { f = new Intl.DateTimeFormat("en-CA", { timeZone: tz, hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit" }); } catch { /* unknown zone */ }
    fmts.set(tz, f);
  }
  return fmts.get(tz);
}
const zoneOf = (id) => {
  if (!id) return HOME;
  const clean = id.replace(/^"|"$/g, "").replace(/^\/.*?\/(?=[A-Z][a-z]+\/)/, "");
  const z = WINDOWS_TZ[clean] || clean;
  return fmtFor(z) ? z : HOME;
};
/** UTC ms → wall ms in tz */
export function toWall(utc, tz) {
  const p = Object.fromEntries(fmtFor(tz).formatToParts(new Date(utc)).map((x) => [x.type, x.value]));
  return Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour, +p.minute, +p.second);
}
/** wall ms in tz → UTC ms */
export function toUtc(wall, tz) {
  const guess = wall - (toWall(wall, tz) - wall);
  return guess - (toWall(guess, tz) - wall);
}

const unesc = (s) => s.replace(/\\n/gi, "\n").replace(/\\([,;\\])/g, "$1");
function parseLine(line) {
  // the first ":" outside quotes splits name+params from the value
  let q = false, i = 0;
  for (; i < line.length; i++) { if (line[i] === '"') q = !q; else if (line[i] === ":" && !q) break; }
  const [name, ...ps] = line.slice(0, i).split(";");
  return { name: name.toUpperCase(), params: Object.fromEntries(ps.map((p) => { const k = p.indexOf("="); return [p.slice(0, k).toUpperCase(), p.slice(k + 1)]; })), value: line.slice(i + 1) };
}
function parseTime(value, params = {}) {
  const m = /^(\d{4})(\d{2})(\d{2})(?:T(\d{2})(\d{2})(\d{2})?(Z)?)?/.exec(value.trim());
  if (!m) return null;
  const wall = Date.UTC(+m[1], +m[2] - 1, +m[3], +(m[4] || 0), +(m[5] || 0), +(m[6] || 0));
  if (!m[4]) return { wall, tz: null, allDay: true };
  return { wall, tz: m[7] ? "UTC" : zoneOf(params.TZID), allDay: false };
}
/** Any parsed time as wall ms in the zone `tz` (all-day values stay as they are). */
const wallIn = (t, tz) => (t.allDay || !tz || t.tz === tz ? t.wall : toWall(toUtc(t.wall, t.tz), tz));
function parseDuration(v) {
  const m = /^([+-])?P(?:(\d+)W)?(?:(\d+)D)?(?:T(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?)?$/.exec(v.trim());
  if (!m) return 0;
  return (m[1] === "-" ? -1 : 1) * (((+m[2] || 0) * 7 + (+m[3] || 0)) * DAY + (+m[4] || 0) * 3600e3 + (+m[5] || 0) * 60e3 + (+m[6] || 0) * 1e3);
}

/* ---------- repeating events ---------- */
function parseRule(v) {
  const r = Object.fromEntries(v.split(";").map((x) => x.split("=")).filter((x) => x.length === 2).map(([k, x]) => [k.toUpperCase(), x]));
  const nums = (x) => (x ? x.split(",").map(Number) : null);
  return {
    freq: r.FREQ, interval: Math.max(1, Number(r.INTERVAL) || 1), count: r.COUNT ? Number(r.COUNT) : null, until: r.UNTIL || null,
    byday: r.BYDAY ? r.BYDAY.split(",").map((d) => { const m = /^([+-]?\d+)?([A-Z]{2})$/.exec(d); return m && { n: m[1] ? Number(m[1]) : 0, wd: WD[m[2]] }; }).filter(Boolean) : null,
    bymonthday: nums(r.BYMONTHDAY), bymonth: nums(r.BYMONTH), bysetpos: nums(r.BYSETPOS), wkst: WD[r.WKST] ?? 1,
  };
}
const monthLen = (y, m) => new Date(Date.UTC(y, m + 1, 0)).getUTCDate();
function monthDays(y, m, rule, dayDefault) {
  const len = monthLen(y, m);
  if (rule.bymonthday) {
    const days = rule.bymonthday.map((d) => (d < 0 ? len + d + 1 : d)).filter((d) => d >= 1 && d <= len);
    return rule.byday ? days.filter((d) => rule.byday.some((b) => b.wd === new Date(Date.UTC(y, m, d)).getUTCDay())) : days;
  }
  if (rule.byday) {
    const out = [];
    for (const b of rule.byday) {
      const all = [];
      for (let d = 1; d <= len; d++) if (new Date(Date.UTC(y, m, d)).getUTCDay() === b.wd) all.push(d);
      if (!b.n) out.push(...all); else { const d = all[b.n > 0 ? b.n - 1 : all.length + b.n]; if (d) out.push(d); }
    }
    return out;
  }
  return dayDefault <= len ? [dayDefault] : [];
}
/** Start walls of all occurrences from `start` up to `end` (wall ms). */
export function occurrences(start, rule, end, tz) {
  const s = new Date(start), time = start % DAY < 0 ? (start % DAY) + DAY : start % DAY;
  const y0 = s.getUTCFullYear(), m0 = s.getUTCMonth(), d0 = s.getUTCDate(), base = start - time;
  let until = end;
  if (rule.until) { const u = parseTime(rule.until); if (u) until = Math.min(end, u.allDay ? u.wall + DAY - 1 : wallIn(u, tz || HOME)); }
  const out = [];
  let n = 0;
  for (let k = 0; k < 20000; k++) {
    let days = [];
    if (rule.freq === "DAILY") {
      const d = base + k * rule.interval * DAY;
      if (d > until) break;
      const x = new Date(d);
      if ((!rule.byday || rule.byday.some((b) => b.wd === x.getUTCDay())) && (!rule.bymonth || rule.bymonth.includes(x.getUTCMonth() + 1))
        && (!rule.bymonthday || rule.bymonthday.includes(x.getUTCDate()))) days = [d];
    } else if (rule.freq === "WEEKLY") {
      const ws = base - ((s.getUTCDay() - rule.wkst + 7) % 7) * DAY + k * rule.interval * 7 * DAY;
      if (ws > until) break;
      days = (rule.byday || [{ wd: s.getUTCDay() }]).map((b) => ws + ((b.wd - rule.wkst + 7) % 7) * DAY)
        .filter((d) => !rule.bymonth || rule.bymonth.includes(new Date(d).getUTCMonth() + 1));
    } else if (rule.freq === "MONTHLY") {
      const y = y0 + Math.floor((m0 + k * rule.interval) / 12), m = (m0 + k * rule.interval) % 12;
      if (Date.UTC(y, m, 1) > until) break;
      if (!rule.bymonth || rule.bymonth.includes(m + 1)) days = monthDays(y, m, rule, d0).map((d) => Date.UTC(y, m, d));
    } else if (rule.freq === "YEARLY") {
      const y = y0 + k * rule.interval;
      if (Date.UTC(y, 0, 1) > until) break;
      for (const m of rule.bymonth ? rule.bymonth.map((x) => x - 1) : [m0]) days.push(...monthDays(y, m, rule, d0).map((d) => Date.UTC(y, m, d)));
    } else break; // hourly etc. do not occur in personal calendars
    days = [...new Set(days)].sort((a, b) => a - b);
    if (rule.bysetpos) days = rule.bysetpos.map((p) => days[p > 0 ? p - 1 : days.length + p]).filter((d) => d != null).sort((a, b) => a - b);
    for (const d of days) {
      const t = d + time;
      if (t < start) continue;
      if (t > until || (rule.count && n >= rule.count)) return out;
      n++;
      out.push(t);
    }
  }
  return out;
}

/* ---------- feed → events ---------- */
const iso = (wall) => new Date(wall).toISOString().slice(0, 10);
const hm = (wall) => new Date(wall).toISOString().slice(11, 16);

/** One entry per calendar day (Europe/Zurich): { uid, date, start, end, allDay, title, place } */
export function readIcs(text, { from, to }) {
  const lines = String(text).replace(/\r?\n[ \t]/g, "").split(/\r?\n/);
  const events = [];
  let ev = null, depth = 0;
  for (const raw of lines) {
    if (!raw) continue;
    const l = parseLine(raw);
    if (l.name === "BEGIN") { if (l.value === "VEVENT") { ev = { ex: [], rd: [] }; depth = 0; } else if (ev) depth++; continue; }
    if (l.name === "END") { if (l.value === "VEVENT") { if (ev?.start) events.push(ev); ev = null; } else if (ev) depth--; continue; }
    if (!ev || depth > 0) continue; // alarms inside an event are skipped
    if (l.name === "DTSTART") ev.start = parseTime(l.value, l.params);
    else if (l.name === "DTEND") ev.end = parseTime(l.value, l.params);
    else if (l.name === "DURATION") ev.dur = parseDuration(l.value);
    else if (l.name === "SUMMARY") ev.title = unesc(l.value);
    else if (l.name === "LOCATION") ev.place = unesc(l.value);
    else if (l.name === "UID") ev.uid = l.value;
    else if (l.name === "STATUS") ev.status = l.value.toUpperCase();
    else if (l.name === "RRULE") ev.rule = parseRule(l.value);
    else if (l.name === "RECURRENCE-ID") ev.rid = parseTime(l.value, l.params);
    else if (l.name === "EXDATE") ev.ex.push(...l.value.split(",").map((v) => parseTime(v, l.params)).filter(Boolean));
    else if (l.name === "RDATE") ev.rd.push(...l.value.split(",").map((v) => parseTime(v, l.params)).filter(Boolean));
  }
  const lo = Date.parse(`${from}T00:00:00Z`), hi = Date.parse(`${to}T00:00:00Z`) + DAY; // [lo, hi) in Zurich wall time
  const moved = new Map(); // uid → original starts replaced by a single edited occurrence
  for (const e of events) if (e.rid) moved.set(e.uid, [...(moved.get(e.uid) || []), e.rid]);
  const out = [];
  for (const e of events) {
    if (e.status === "CANCELLED") continue;
    const { allDay, tz } = e.start;
    let len = e.end ? (allDay ? e.end.wall - e.start.wall : toUtc(e.end.wall, e.end.tz || tz) - toUtc(e.start.wall, tz)) : e.dur ?? (allDay ? DAY : 0);
    if (allDay && len < DAY) len = DAY;
    len = Math.max(0, len);
    const skip = new Set([...e.ex, ...(e.rid ? [] : moved.get(e.uid) || [])].map((t) => (t.allDay && !allDay ? `d${t.wall}` : wallIn(t, tz))));
    const starts = e.rule && !e.rid ? occurrences(e.start.wall, e.rule, hi + 2 * DAY, tz) : [e.start.wall];
    if (!e.rid) starts.push(...e.rd.map((t) => wallIn(t, tz)));
    for (const w of [...new Set(starts)]) {
      if (w + len < lo - 2 * DAY || w > hi + 2 * DAY) continue;
      if (skip.has(w) || skip.has(`d${w - (((w % DAY) + DAY) % DAY)}`)) continue;
      const a = allDay ? w : toWall(toUtc(w, tz), HOME);
      const b = allDay ? w + len : toWall(toUtc(w, tz) + len, HOME);
      const first = a - (((a % DAY) + DAY) % DAY);
      for (let d = first; d === first || d < b; d += DAY) {
        if (d < lo || d >= hi) continue;
        const whole = allDay || (a <= d && b >= d + DAY);
        out.push({
          uid: `${e.uid || e.title}-${w}`, date: iso(d), allDay: whole,
          start: whole ? null : a > d ? hm(a) : "00:00", end: whole ? null : b >= d + DAY ? "24:00" : hm(b),
          title: e.title || "(No title)", place: e.place || "",
        });
      }
    }
  }
  return sortEvents(out);
}

export const sortEvents = (list) => [...list].sort((a, b) => (a.date !== b.date ? (a.date < b.date ? -1 : 1) : (a.start || "") < (b.start || "") ? -1 : (a.start || "") > (b.start || "") ? 1 : a.title < b.title ? -1 : 1));
