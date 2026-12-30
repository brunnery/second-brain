/* Uni: whole master, one semester next to the job, grades. */
import { useState } from "react";
import { Pencil, Plus } from "lucide-react";
import { PageHead, Seg, Bar, Empty, NumInput, Field, toast } from "../../components/ui.jsx";
import { useUni } from "../hubStores.js";
import { gradeStats, semEcts, currentSemester, isPassed } from "./engine/uni.js";
import UniFiles from "./UniFiles.jsx";
import { canLinkFolder } from "../../lib/folder.js";
import { useDesktop } from "../../lib/device.js";
import SemesterView from "./SemesterView.jsx";
import { SemesterSheet, CourseSheet } from "./sheets.jsx";
import { uid } from "../../lib/uid.js";
import { today, fromISO } from "../../lib/dates.js";
import { num } from "../../lib/format.js";
import { go } from "../../app/router.js";

const month = (iso) => fromISO(iso).toLocaleDateString("en-GB", { month: "short", year: "numeric" });

function Master({ uni, setUni, stats }) {
  const [edit, setEdit] = useState(null);
  const now = today();
  const list = [...uni.semesters].sort((a, b) => (a.from < b.from ? -1 : 1));
  const planned = list.reduce((a, s) => a + semEcts(s), 0);
  const cur = currentSemester(list, now);
  const save = (s) => { setUni((u) => ({ ...u, semesters: u.semesters.some((x) => x.id === s.id) ? u.semesters.map((x) => (x.id === s.id ? s : x)) : [...u.semesters, s] })); setEdit(null); };
  return (
    <>
      <div className="card stack">
        <div className="between"><h2 className="h2">Credits</h2><span className="small muted"><b className="hub-num">{num(stats.earned)}</b> earned, {num(planned)} listed, {num(uni.totalEcts)} needed</span></div>
        <div className="ects-bar" aria-hidden="true"><i style={{ width: `${Math.min(100, (planned / uni.totalEcts) * 100)}%` }} /><b style={{ width: `${Math.min(100, (stats.earned / uni.totalEcts) * 100)}%` }} /></div>
        {planned < uni.totalEcts && <div className="small muted">{num(uni.totalEcts - planned)} ECTS are not in the plan yet. Add earlier semesters too, so the total and your average are right.</div>}
      </div>
      <div className="terms">
        {list.map((s) => (
          <section key={s.id} className="term" data-now={s.id === cur?.id && s.from <= now ? "1" : undefined} data-past={s.to < now ? "1" : undefined}>
            <div className="term-when"><b>{s.name}</b><span>{month(s.from)} – {month(s.to)}</span></div>
            <button type="button" className="term-box" onClick={() => go(`uni/semester/${s.id}`)}>
              <span className="between"><b>{s.focus || `${(s.courses || []).length} courses`}</b><span className="muted small">{num(semEcts(s))} ECTS</span></span>
              <span className="chips">{(s.courses || []).map((c) => <span key={c.id} className="badge" style={{ "--b": isPassed(c) ? "var(--good)" : "var(--food)" }}>{c.name}</span>)}</span>
              <span className="term-job"><span className="small muted">Job {num(s.work || 0)}%</span><Bar thin value={s.work || 0} max={100} color="var(--cal-work)" /></span>
            </button>
            <button type="button" className="iconbtn sm bare" aria-label={`Edit ${s.name}`} onClick={() => setEdit(s)}><Pencil size={15} /></button>
          </section>
        ))}
      </div>
      {!list.length && <Empty>Add your semesters to see the whole master.</Empty>}
      <button className="btn" onClick={() => setEdit({ id: uid(), name: "", from: "", to: "", ects: null, work: 0, focus: "", courses: [], blocks: [] })}><Plus size={16} /> Add semester</button>
      {edit && <SemesterSheet initial={edit} onSave={save} onClose={() => setEdit(null)} onDelete={uni.semesters.some((x) => x.id === edit.id) ? () => { const before = uni.semesters; setUni((u) => ({ ...u, semesters: u.semesters.filter((x) => x.id !== edit.id) })); setEdit(null); toast("Semester deleted", () => setUni((u) => ({ ...u, semesters: before }))); } : null} />}
    </>
  );
}

function Grades({ uni, setUni, stats }) {
  const [edit, setEdit] = useState(null);
  const list = [...uni.semesters].sort((a, b) => (a.from > b.from ? -1 : 1));
  const n = stats.needed;
  return (
    <>
      <div className="grade-top">
        <div className="card hero"><div className="eyebrow">Average, weighted by ECTS</div><div className="big" style={{ margin: "8px 0 6px" }}>{stats.avg ? stats.avg.toFixed(2) : "–"}</div><div className="small muted">{stats.gradedEcts ? `${num(stats.gradedEcts)} graded ECTS` : "Tap a course below to enter its first grade."}</div></div>
        <div className="card stack"><div className="grid2"><Field label="Target average"><NumInput value={uni.target} onChange={(target) => setUni((u) => ({ ...u, target }))} /></Field><Field label="ECTS for the master"><NumInput value={uni.totalEcts} onChange={(v) => setUni((u) => ({ ...u, totalEcts: v || 120 }))} /></Field></div>
          <div className="small muted">{n == null ? "Enter open courses with their ECTS to see what you need." : n > 6 ? `The target is out of reach with the ${num(stats.openEcts)} open ECTS.` : n <= 4 ? "Passing the open courses is enough for your target." : <>You need a <b style={{ color: "var(--text)" }}>{(Math.ceil(n * 100) / 100).toFixed(2)}</b> on average in the {num(stats.openEcts)} open ECTS.</>}</div></div>
      </div>
      {stats.missingEcts > 0 && <div className="small warn">{stats.missingEcts} graded course{stats.missingEcts > 1 ? "s have" : " has"} no ECTS and does not count yet.</div>}
      {list.map((s) => (
        <section key={s.id} className="card flush"><div className="between" style={{ padding: "12px 14px 6px" }}><b>{s.name}</b><span className="small muted">{gradeStats([s]).avg ? `Ø ${gradeStats([s]).avg.toFixed(2)}` : ""}</span></div>
          <div className="list">{(s.courses || []).map((c) => <button key={c.id} className="row" onClick={() => setEdit({ s, c })}><div className="grow"><span>{c.name}</span><div className="meta">{c.ects ? `${num(c.ects)} ECTS` : "ECTS missing"}</div></div><b style={{ color: c.grade != null ? (c.grade >= 4 ? "var(--text)" : "var(--bad)") : c.passed ? "var(--good)" : "var(--faint)" }}>{c.passFail ? (c.passed ? "Passed" : "Pass / fail") : c.grade ?? "Add"}</b></button>)}
            {!(s.courses || []).length && <div className="small faint" style={{ padding: "4px 14px 14px" }}>No courses yet.</div>}</div></section>
      ))}
      {!list.length && <Empty>Add a semester under Master first.</Empty>}
      {edit && <CourseSheet initial={edit.c} onClose={() => setEdit(null)} onSave={(c) => { setUni((u) => ({ ...u, semesters: u.semesters.map((x) => (x.id === edit.s.id ? { ...x, courses: x.courses.map((y) => (y.id === c.id ? c : y)) } : x)) })); setEdit(null); }} />}
    </>
  );
}

export default function UniPage({ route }) {
  const [uni, setUni] = useUni();
  const tab = ["semester", "grades", "files"].includes(route[0]) ? route[0] : "master";
  const stats = gradeStats(uni.semesters, uni.target);
  const files = useDesktop() && canLinkFolder();
  return (
    <div className="stack area-food uni-page">
      <PageHead eyebrow={stats.avg ? `Average ${stats.avg.toFixed(2)}` : "Master"} title="Uni" />
      <Seg value={tab} onChange={(t) => go(`uni/${t}`)} options={[["master", "Master"], ["semester", "Semester"], ["grades", "Grades"], ...(files ? [["files", "Files"]] : [])]} />
      {tab === "master" && <Master uni={uni} setUni={setUni} stats={stats} />}
      {tab === "semester" && <SemesterView uni={uni} setUni={setUni} id={route[1]} />}
      {tab === "files" && files && <UniFiles />}
      {tab === "grades" && <Grades uni={uni} setUni={setUni} stats={stats} />}
    </div>
  );
}
