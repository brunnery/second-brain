/* One semester: weekly load next to the job, courses with their plan, timetable, dated study sessions. */
import { useState } from "react";
import { ChevronDown, Plus } from "lucide-react";
import { Chips, Check, Empty, Bar } from "../../components/ui.jsx";
import { semLoad, currentSemester, blockHours, FULL_TIME_H, HOURS_PER_ECTS } from "./engine/uni.js";
import { CourseSheet, BlockSheet, SessionSheet } from "./sheets.jsx";
import { uid } from "../../lib/uid.js";
import { today, addDays, weekStart, WEEKDAYS, fmtDay, fmtShort, daysBetween } from "../../lib/dates.js";
import { num } from "../../lib/format.js";
import { go } from "../../app/router.js";

const COLORS = ["var(--food)", "var(--money)", "var(--mobility)", "var(--good)", "var(--cardio)", "var(--train)", "var(--protein)"];

export default function SemesterView({ uni, setUni, id }) {
  const [sheet, setSheet] = useState(null);
  const [allWeeks, setAllWeeks] = useState(false);
  const now = today();
  const list = [...uni.semesters].sort((a, b) => (a.from < b.from ? -1 : 1));
  const s = list.find((x) => x.id === id) || currentSemester(list, now);
  if (!s) return <Empty>Add a semester under Master first.</Empty>;
  const courses = s.courses || [], blocks = s.blocks || [];
  const patch = (p) => setUni((u) => ({ ...u, semesters: u.semesters.map((x) => (x.id === s.id ? { ...x, ...p(x) } : x)) }));
  const color = (cid) => (cid === "work" ? "var(--cal-work)" : COLORS[Math.max(0, courses.findIndex((c) => c.id === cid)) % COLORS.length]);
  const name = (cid) => (cid === "work" ? "Work" : courses.find((c) => c.id === cid)?.name || "Course");
  const load = semLoad(s);
  const mine = uni.sessions.filter((x) => courses.some((c) => c.id === x.course)).sort((a, b) => (a.date < b.date ? -1 : 1));
  const doneN = mine.filter((x) => x.done).length;
  const ws = weekStart(now);
  const shown = allWeeks ? mine : mine.filter((x) => x.date >= ws && x.date <= addDays(ws, 13));
  const close = () => setSheet(null);

  return (
    <>
      {list.length > 1 && <Chips scroll value={s.id} onChange={(x) => go(`uni/semester/${x}`)} options={list.map((x) => [x.id, x.name])} />}
      <div className="card stack">
        <div className="between"><h2 className="h2">Load per week</h2><span className="small muted"><b className="hub-num">≈ {num(load.total)} h</b></span></div>
        <div className="load-bar" role="img" aria-label={`Job ${num(load.job)} hours, uni ${num(load.uni)} hours`}><i style={{ flex: load.job || 0.001, "--c": "var(--cal-work)" }} /><i style={{ flex: load.uni || 0.001, "--c": "var(--food)" }} /></div>
        <div className="between small"><span><i className="src-dot" style={{ "--c": "var(--cal-work)" }} /> Job {num(s.work || 0)}%: {num(load.job)} h</span><span><i className="src-dot" style={{ "--c": "var(--food)" }} /> Uni: {num(load.uni)} h</span></div>
        <div className="xs faint">Rough guide: {FULL_TIME_H} h full-time week, 1 ECTS = {HOURS_PER_ECTS} h, spread over {load.weeks} weeks including the exam period.</div>
      </div>

      <div className="between"><h2 className="h2">Courses</h2><button className="btn sm ghost" onClick={() => setSheet({ t: "course", v: { id: uid(), name: "", ects: null, exam: null, grade: null, plan: "" } })}><Plus size={14} /> Course</button></div>
      <div className="hub-cards">
        {courses.map((c) => { const l = load.courses.find((x) => x.id === c.id); const ses = mine.filter((x) => x.course === c.id); return (
          <button key={c.id} type="button" className="card tight course" style={{ "--c": color(c.id) }} onClick={() => setSheet({ t: "course", v: c })}>
            <span className="between"><b>{c.name}</b><span className="small muted">{c.ects ? `${num(c.ects)} ECTS` : "add ECTS"}</span></span>
            {c.exam && <span className="small">{c.exam >= now ? <><b>{fmtDay(c.exam)}</b> <span className="muted">in {daysBetween(now, c.exam)} days</span></> : <span className="muted">{fmtDay(c.exam)}</span>}</span>}
            {l.need != null && <span className="small muted">≈ {num(l.need, 1)} h a week{l.planned ? `, ${num(l.planned, 1)} h in the timetable` : ""}</span>}
            {ses.length > 0 && <span><span className="small muted">{ses.filter((x) => x.done).length} of {ses.length} study sessions done</span><Bar thin value={ses.filter((x) => x.done).length} max={ses.length} color="var(--c)" /></span>}
            {c.plan && <span className="small muted" style={{ whiteSpace: "pre-line" }}>{c.plan}</span>}
          </button>); })}
      </div>
      {!courses.length && <Empty>{s.ects ? `${num(s.ects)} ECTS planned. Add the courses once you have picked them.` : "No courses yet."}</Empty>}

      <div className="between"><h2 className="h2">Weekly timetable</h2><button className="btn sm ghost" onClick={() => setSheet({ t: "block", v: { id: uid(), course: "work", day: 0, start: "08:00", end: "17:00", label: "" } })}><Plus size={14} /> Block</button></div>
      {blocks.length ? <div className="tt">{WEEKDAYS.map((wd, i) => { const day = blocks.filter((b) => b.day === i).sort((a, b) => (a.start < b.start ? -1 : 1)); return (
        <section key={wd}><h3>{wd}<span>{day.length ? `${num(day.reduce((a, b) => a + blockHours(b), 0), 1)} h` : ""}</span></h3>
          {day.map((b) => <button key={b.id} type="button" className="ev" style={{ "--c": color(b.course) }} onClick={() => setSheet({ t: "block", v: b, old: true })}><span className="ev-time">{b.start}–{b.end}</span><span className="ev-title">{name(b.course)}</span>{b.label && <span className="ev-place">{b.label}</span>}</button>)}</section>); })}</div>
        : <Empty>Add your work days first, then lectures and study time around them.</Empty>}

      <div className="between"><h2 className="h2">Study plan</h2><button className="btn sm ghost" disabled={!courses.length} onClick={() => setSheet({ t: "session", v: { id: uid(), course: courses[0]?.id, date: now, text: "", done: false } })}><Plus size={14} /> Session</button></div>
      {mine.length > 0 && <div className="card stack">
        <div className="between small"><span className="muted">{allWeeks ? "Whole semester" : `${fmtShort(ws)} – ${fmtShort(addDays(ws, 13))}`}</span><span><b>{doneN}</b> of {mine.length} done</span></div>
        <div>{shown.map((x, i) => <div key={x.id}>
          {(i === 0 || shown[i - 1].date !== x.date) && <div className="ses-day" data-today={x.date === now ? "1" : undefined}>{fmtDay(x.date)}</div>}
          <div className="todo-row" data-done={x.done ? "1" : undefined}><Check on={x.done} label={x.text} onClick={() => setUni((u) => ({ ...u, sessions: u.sessions.map((y) => (y.id === x.id ? { ...y, done: !y.done } : y)) }))} />
            <button type="button" className="grow todo-text" onClick={() => setSheet({ t: "session", v: x, old: true })}><span className="badge" style={{ "--b": color(x.course) }}>{name(x.course)}</span> {x.text}</button></div></div>)}</div>
        {!shown.length && <div className="small muted">Nothing in these two weeks.</div>}
        {shown.length < mine.length || allWeeks ? <button className="btn sm ghost" onClick={() => setAllWeeks((v) => !v)}><ChevronDown size={14} style={{ transform: allWeeks ? "rotate(180deg)" : "none" }} /> {allWeeks ? "Only these two weeks" : "Whole plan"}</button> : null}
      </div>}
      {!mine.length && courses.length > 0 && <Empty>Plan what you study on which day. It also shows up in the week view.</Empty>}

      {sheet?.t === "course" && <CourseSheet initial={sheet.v} onClose={close}
        onSave={(c) => { patch((x) => ({ courses: x.courses.some((y) => y.id === c.id) ? x.courses.map((y) => (y.id === c.id ? c : y)) : [...x.courses, c] })); close(); }}
        onDelete={courses.some((c) => c.id === sheet.v.id) ? () => { if (!window.confirm(`Delete ${sheet.v.name} with its timetable blocks and study sessions?`)) return; patch((x) => ({ courses: x.courses.filter((y) => y.id !== sheet.v.id), blocks: (x.blocks || []).filter((b) => b.course !== sheet.v.id) })); setUni((u) => ({ ...u, sessions: u.sessions.filter((y) => y.course !== sheet.v.id) })); close(); } : null} />}
      {sheet?.t === "block" && <BlockSheet initial={sheet.v} courses={courses} onClose={close}
        onSave={(b, days) => { patch((x) => ({ blocks: [...(x.blocks || []).filter((y) => y.id !== b.id), ...days.map((day, i) => ({ ...b, day, id: i ? uid() : b.id }))] })); close(); }}
        onDelete={sheet.old ? () => { patch((x) => ({ blocks: x.blocks.filter((y) => y.id !== sheet.v.id) })); close(); } : null} />}
      {sheet?.t === "session" && <SessionSheet initial={sheet.v} courses={courses} onClose={close}
        onSave={(v) => { setUni((u) => ({ ...u, sessions: [...u.sessions.filter((y) => y.id !== v.id), v] })); close(); }}
        onDelete={sheet.old ? () => { setUni((u) => ({ ...u, sessions: u.sessions.filter((y) => y.id !== sheet.v.id) })); close(); } : null} />}
    </>
  );
}
