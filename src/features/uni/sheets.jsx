/* Forms of the Uni page: semester, course, timetable block, study session. */
import { useState } from "react";
import { Sheet, Field, NumInput, DateInput, TimeInput, Chips, Toggle, toast } from "../../components/ui.jsx";
import { WEEKDAYS } from "../../lib/dates.js";

const Actions = ({ onSave, onDelete, what }) => <><button className="btn primary" onClick={onSave}>Save</button>{onDelete && <button className="btn danger" onClick={onDelete}>Delete {what}</button>}</>;

export function SemesterSheet({ initial, onSave, onDelete, onClose }) {
  const [f, setF] = useState(initial);
  const set = (p) => setF((x) => ({ ...x, ...p }));
  const save = () => (!f.name.trim() || !f.from || !f.to || f.to <= f.from ? toast("Needs a name, a start and a later end") : onSave(f));
  return <Sheet title={initial.name || "New semester"} onClose={onClose} area="food"><div className="stack">
    <Field label="Name"><input className="input" value={f.name} onChange={(e) => set({ name: e.target.value })} placeholder="FS 2027" /></Field>
    <div className="grid2"><Field label="From"><DateInput value={f.from} onChange={(e) => set({ from: e.target.value })} /></Field><Field label="Until"><DateInput value={f.to} onChange={(e) => set({ to: e.target.value })} /></Field></div>
    <div className="grid2"><Field label="Planned ECTS"><NumInput value={f.ects} onChange={(ects) => set({ ects })} /></Field><Field label="Job in %"><NumInput value={f.work} onChange={(work) => set({ work })} /></Field></div>
    <Field label="Focus"><input className="input" value={f.focus || ""} onChange={(e) => set({ focus: e.target.value })} placeholder="5 courses, heaviest semester" /></Field>
    <Actions onSave={save} onDelete={onDelete} what="semester" /></div></Sheet>;
}
export function CourseSheet({ initial, onSave, onDelete, onClose }) {
  const [f, setF] = useState(initial);
  const set = (p) => setF((x) => ({ ...x, ...p }));
  const save = () => {
    if (!f.name.trim()) return toast("Needs a name");
    if (f.grade != null && (f.grade < 1 || f.grade > 6)) return toast("Grades go from 1 to 6");
    return onSave({ ...f, grade: f.passFail ? null : f.grade });
  };
  return <Sheet title={initial.name || "New course"} onClose={onClose} area="food"><div className="stack">
    <Field label="Name"><input className="input" autoFocus={!initial.name} value={f.name} onChange={(e) => set({ name: e.target.value })} /></Field>
    <div className="grid2"><Field label="ECTS"><NumInput value={f.ects} onChange={(ects) => set({ ects })} /></Field><Field label="Exam or hand-in"><DateInput value={f.exam || ""} onChange={(e) => set({ exam: e.target.value || null })} /></Field></div>
    <div className="between"><span>Pass / fail, no grade</span><Toggle on={!!f.passFail} label="Pass or fail" onChange={(passFail) => set({ passFail })} /></div>
    {f.passFail ? <div className="between"><span>Passed</span><Toggle on={!!f.passed} label="Passed" onChange={(passed) => set({ passed })} /></div>
      : <Field label="Grade"><NumInput className="input big-num" value={f.grade} onChange={(grade) => set({ grade })} placeholder="–" /></Field>}
    <div className="between"><span>Done at work (internship)</span><Toggle on={!!f.atWork} label="Done at work" onChange={(atWork) => set({ atWork })} /></div>
    <Field label="Plan for this course"><textarea className="input" value={f.plan || ""} onChange={(e) => set({ plan: e.target.value })} placeholder="Lecture live, exercises on Friday, summary from week 10" /></Field>
    <Actions onSave={save} onDelete={onDelete} what="course" /></div></Sheet>;
}
export function BlockSheet({ initial, courses, onSave, onDelete, onClose }) {
  const [f, setF] = useState(initial);
  const [days, setDays] = useState([initial.day]);
  const set = (p) => setF((x) => ({ ...x, ...p }));
  const save = () => (!f.course || !days.length || !(f.end > f.start) ? toast("Pick what, at least one day and an end after the start") : onSave(f, days));
  return <Sheet title={onDelete ? "Edit block" : "New block"} onClose={onClose} area="food"><div className="stack">
    <Field label="What"><Chips value={f.course} onChange={(course) => set({ course })} options={[["work", "Work"], ...courses.map((c) => [c.id, c.name])]} /></Field>
    <Field label={onDelete ? "Day" : "Days"}><Chips multi={!onDelete} value={onDelete ? days[0] : days} onChange={(v) => setDays(onDelete ? [v] : v)} options={WEEKDAYS.map((w, i) => [i, w])} /></Field>
    <div className="grid2"><Field label="From"><TimeInput value={f.start} onChange={(e) => set({ start: e.target.value })} /></Field><Field label="Until"><TimeInput value={f.end} onChange={(e) => set({ end: e.target.value })} /></Field></div>
    <Field label="Label"><input className="input" value={f.label || ""} onChange={(e) => set({ label: e.target.value })} placeholder="Lecture, exercise, self-study" /></Field>
    <Actions onSave={save} onDelete={onDelete} what="block" /></div></Sheet>;
}
export function SessionSheet({ initial, courses, onSave, onDelete, onClose }) {
  const [f, setF] = useState(initial);
  const set = (p) => setF((x) => ({ ...x, ...p }));
  return <Sheet title={onDelete ? "Edit session" : "New study session"} onClose={onClose} area="food"><div className="stack">
    <Field label="Course"><Chips value={f.course} onChange={(course) => set({ course })} options={courses.map((c) => [c.id, c.name])} /></Field>
    <Field label="Date"><DateInput value={f.date} onChange={(e) => set({ date: e.target.value })} /></Field>
    <Field label="What"><input className="input" value={f.text} onChange={(e) => set({ text: e.target.value })} placeholder="Chapter 3, exercise 2" /></Field>
    <Actions onSave={() => (f.text.trim() && f.date ? onSave(f) : toast("Needs a date and a text"))} onDelete={onDelete} what="session" /></div></Sheet>;
}
