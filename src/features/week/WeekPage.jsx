/* One view of the personal, uni and work calendars, with training and study plan. Starts with the look ahead. */
import { useState } from "react";
import { ChevronLeft, ChevronRight, Link2, RefreshCw, TriangleAlert } from "lucide-react";
import { PageHead, Note } from "../../components/ui.jsx";
import { useLocal } from "../../lib/storage.js";
import { useTodos, useUni } from "../hubStores.js";
import { useWeather } from "../weather/useWeather.js";
import { rideDay } from "../weather/engine/ride.js";
import { useWeekEvents, SOURCES, CALENDARS, sourceOf, slotName } from "./useWeek.js";
import { overlaps } from "./engine/overlap.js";
import CalendarLinks from "./CalendarLinks.jsx";
import { today, addDays, weekStart, weekDays, fromISO, fmtShort, daysBetween, isoWeek } from "../../lib/dates.js";
import { go } from "../../app/router.js";

const TO = { training: (d) => `plan/training/${d}`, study: () => "uni/semester" };
const dayName = (iso) => fromISO(iso).toLocaleDateString("en-GB", { weekday: "long" });

export default function WeekPage() {
  const { events, sources, busy, error, reload } = useWeekEvents();
  const [hidden, setHidden] = useLocal("weekHidden", []);
  const [offset, setOffset] = useState(0);
  const [links, setLinks] = useState(false);
  const [uni] = useUni();
  const [todos] = useTodos();
  const { days: wx } = useWeather();
  const now = today();
  const ws = addDays(weekStart(now), offset * 7);
  const days = weekDays(ws);
  const visible = events.filter((e) => !hidden.includes(e.source));
  const byDay = (d) => visible.filter((e) => e.date === d);
  const clash = new Set(days.flatMap((d) => [...overlaps(byDay(d))]));
  const ahead = days.filter((d) => d >= now);
  const count = ahead.reduce((a, d) => a + byDay(d).length, 0);
  const busiest = [...ahead].sort((a, b) => byDay(b).length - byDay(a).length)[0];
  const rides = ahead.filter((d) => wx[d] && rideDay(wx[d]).ok);
  const exams = uni.semesters.flatMap((s) => s.courses || []).filter((c) => c.exam >= now && daysBetween(now, c.exam) <= 42).sort((a, b) => (a.exam < b.exam ? -1 : 1));
  const open = todos.items.filter((t) => !t.done).length;
  const broken = sources.filter((s) => !s.ok);
  const missing = CALENDARS.filter((c) => !sources.some((s) => sourceOf(s.slot) === c));

  return (
    <div className="stack area-money week-page">
      <PageHead eyebrow={`Week ${isoWeek(ws)} · ${fmtShort(ws)} – ${fmtShort(addDays(ws, 6))}`} title={offset === 0 ? "This week" : offset === 1 ? "Next week" : offset === -1 ? "Last week" : `In ${offset} weeks`}
        right={<div className="hstack" style={{ gap: 6 }}>
          <button type="button" className="iconbtn sm" aria-label="Previous week" disabled={offset <= 0} onClick={() => setOffset((n) => n - 1)}><ChevronLeft size={17} /></button>
          <button type="button" className="iconbtn sm" aria-label="Next week" disabled={offset >= 7} onClick={() => setOffset((n) => n + 1)}><ChevronRight size={17} /></button>
          <button type="button" className="iconbtn sm" aria-label="Reload calendars" onClick={reload}><RefreshCw size={16} className={busy ? "spin" : ""} /></button>
        </div>} />
      <div className="card ahead">
        <div><span className="eyebrow">Ahead</span><b>{count} {count === 1 ? "entry" : "entries"}</b>{count > 0 && <span className="small muted">fullest: {dayName(busiest)}</span>}</div>
        {clash.size > 0 && <div><span className="eyebrow">Overlaps</span><b className="warn">{clash.size} entries</b><span className="small muted">marked below</span></div>}
        {exams.slice(0, 2).map((c) => <div key={c.id}><span className="eyebrow">Exam / due</span><b>{c.name}</b><span className="small muted">{fmtShort(c.exam)}, in {daysBetween(now, c.exam)} days</span></div>)}
        {ahead.some((d) => wx[d]) && <div><span className="eyebrow">Motorbike</span><b>{rides.length ? rides.map((d) => dayName(d).slice(0, 3)).join(", ") : "No day"}</b><span className="small muted">dry and above 0 °C</span></div>}
        <button type="button" onClick={() => go("progress")}><span className="eyebrow">To-dos</span><b>{open} open</b></button>
      </div>
      <div className="chips">
        {Object.entries(SOURCES).map(([k, s]) => (
          <button key={k} type="button" className="chip" aria-pressed={!hidden.includes(k)} data-off={hidden.includes(k) ? "1" : undefined} onClick={() => setHidden(hidden.includes(k) ? hidden.filter((x) => x !== k) : [...hidden, k])}>
            <i className="src-dot" style={{ "--c": s.color }} /> {s.name}
          </button>
        ))}
        <button type="button" className="chip" onClick={() => setLinks(true)}><Link2 size={14} /> Connect</button>
      </div>
      {error && <Note icon={TriangleAlert} color="var(--warn)">{error}</Note>}
      {broken.map((s) => <Note key={s.slot} icon={TriangleAlert} color="var(--warn)"><b>{slotName(s.slot)}:</b> {s.error}</Note>)}
      {!error && missing.length > 0 && <button type="button" className="card tight small muted" style={{ textAlign: "left" }} onClick={() => setLinks(true)}>Not connected yet: <b style={{ color: "var(--text)" }}>{missing.map((m) => SOURCES[m].name).join(", ")}</b>. Tap to add the calendar link.</button>}

      <div className="week-grid">
        {days.map((d) => (
          <section key={d} data-today={d === now ? "1" : undefined} data-past={d < now ? "1" : undefined}>
            <h2><span>{dayName(d)}</span><b>{fromISO(d).getDate()}</b></h2>
            {byDay(d).map((e) => {
              const inner = <><span className="ev-time">{e.start ? `${e.start}–${e.end}` : e.source === "study" ? "Study" : "All day"}</span><span className="ev-title">{e.title}</span>{e.place && <span className="ev-place">{e.place}</span>}{clash.has(e.key) && <span className="ev-clash"><TriangleAlert size={12} /> overlaps</span>}</>;
              const style = { "--c": SOURCES[e.source].color };
              return TO[e.source] ? <button key={e.key} type="button" className="ev" style={style} onClick={() => go(TO[e.source](d))}>{inner}</button> : <div key={e.key} className="ev" style={style}>{inner}</div>;
            })}
            {!byDay(d).length && <div className="small faint">Free</div>}
          </section>
        ))}
      </div>
      {links && <CalendarLinks onClose={() => setLinks(false)} onSaved={reload} />}
    </div>
  );
}
