/* Weekly progress: body weight against the goal and to-dos. */
import { useState } from "react";
import { ChevronLeft, ChevronRight, Plus, Trash2 } from "lucide-react";
import { PageHead, Check, Empty, Bar, toast } from "../../components/ui.jsx";
import { BarChart, LineChart, FitWidth } from "../../components/charts.jsx";
import { useBody } from "../body/store.js";
import { useProfile } from "../profile/store.js";
import { GOALS } from "../profile/goals.js";
import { WeightSheet } from "../body/BodyView.jsx";
import { useTodos } from "../hubStores.js";
import { weekWeight, weightChange, weekTodos, lastWeeks } from "./engine/progress.js";
import { today, addDays, weekStart, fmtShort, isoWeek } from "../../lib/dates.js";
import { uid } from "../../lib/uid.js";
import { num } from "../../lib/format.js";

const signed = (n, d) => `${n > 0 ? "+" : n < 0 ? "−" : "±"}${num(Math.abs(n), d)}`;

export default function ProgressPage() {
  const [body] = useBody();
  const [profile] = useProfile();
  const [todos, setTodos] = useTodos();
  const [offset, setOffset] = useState(0);
  const [text, setText] = useState("");
  const [weigh, setWeigh] = useState(false);
  const now = today();
  const ws = addDays(weekStart(now), offset * 7);
  const w = weekWeight(body.weights, ws), ch = weightChange(body.weights, ws);
  const goal = GOALS[profile.goal];
  const [lo, hi] = goal.ratePctPerWeek;
  // one or two weigh-ins swing too much for a verdict
  const enough = w?.n >= 3 && weekWeight(body.weights, addDays(ws, -7))?.n >= 3;
  const verdict = !ch || !enough ? null : ch.pct < lo - 0.05 ? (hi <= 0 ? "Faster than planned" : "Below the plan") : ch.pct > hi + 0.05 ? (lo < 0 ? "Slower than planned" : "Above the plan") : "On plan";
  const t = weekTodos(todos.items, ws, now);
  const weeks = lastWeeks(now, 8);
  const stats = weeks.map((x) => ({ ws: x, kg: weekWeight(body.weights, x)?.avg ?? null, done: weekTodos(todos.items, x, now).done.length }));
  const add = (e) => { e.preventDefault(); if (!text.trim()) return; setTodos((s) => ({ ...s, items: [...s.items, { id: uid(), text: text.trim(), added: now, done: null }] })); setText(""); };
  const toggle = (id) => setTodos((s) => ({ ...s, items: s.items.map((x) => (x.id === id ? { ...x, done: x.done ? null : offset === 0 ? now : addDays(ws, 6) } : x)) }));
  const remove = (id) => { const before = todos.items; setTodos((s) => ({ ...s, items: s.items.filter((x) => x.id !== id) })); toast("To-do deleted", () => setTodos((s) => ({ ...s, items: before }))); };
  return (
    <div className="stack area-train">
      <PageHead eyebrow={`Week ${isoWeek(ws)} · ${fmtShort(ws)} – ${fmtShort(addDays(ws, 6))}`} title="Progress" right={<div className="hstack" style={{ gap: 6 }}>
        <button type="button" className="iconbtn sm" aria-label="Previous week" onClick={() => setOffset((n) => n - 1)}><ChevronLeft size={17} /></button>
        <button type="button" className="iconbtn sm" aria-label="Next week" disabled={offset >= 0} onClick={() => setOffset((n) => n + 1)}><ChevronRight size={17} /></button></div>} />
      <div className="hub-cards two">
        <section className="card stack area-food">
          <div className="between"><h2 className="h2">Weight</h2>{offset === 0 && <button className="btn sm ghost" onClick={() => setWeigh(true)}><Plus size={14} /> Log</button>}</div>
          {w ? <div><span className="big">{num(w.avg, 1)} kg</span><div className="small muted" style={{ marginTop: 6 }}>Average of {w.n} weigh-in{w.n === 1 ? "" : "s"}{ch ? `, ${signed(ch.kg, 1)} kg (${signed(ch.pct, 2)} %) to the week before` : ""}</div></div> : <div className="small muted">No weigh-in this week.</div>}
          {verdict && <div className="small"><b style={{ color: verdict === "On plan" ? "var(--good)" : "var(--warn)" }}>{verdict}.</b> <span className="muted">{goal.name}: {signed(lo, 1)} to {signed(hi, 1)} % per week</span></div>}
          {ch && !enough && <div className="small muted">Compared with your plan from 3 weigh-ins per week.</div>}
          {stats.filter((s) => s.kg).length > 1 && <FitWidth>{(width) => <LineChart width={width} height={170} labels={stats.map((s) => `W${isoWeek(s.ws)}`)} format={(v) => `${num(v, 1)} kg`} series={[{ name: "Weekly average", color: "var(--food)", values: stats.map((s) => (s.kg ? +s.kg.toFixed(2) : null)) }]} />}</FitWidth>}
        </section>
        <section className="card stack">
          <div className="between"><h2 className="h2">To-dos</h2><span className="small muted"><b className="hub-num">{t.done.length}</b> of {t.total} done</span></div>
          <Bar value={t.done.length} max={t.total} />
          {offset === 0 && <form className="hstack" onSubmit={add}><input className="input grow" placeholder="Add a to-do" value={text} onChange={(e) => setText(e.target.value)} aria-label="New to-do" /><button className="iconbtn" aria-label="Add"><Plus size={18} /></button></form>}
          <div>{[...t.open, ...t.done].map((x) => <div key={x.id} className="todo-row" data-done={x.done ? "1" : undefined}><Check on={!!x.done} label={x.text} onClick={() => toggle(x.id)} /><span className="grow">{x.text}{!x.done && x.added < ws && <span className="xs muted"> since {fmtShort(x.added)}</span>}</span><button className="iconbtn sm bare" aria-label={`Delete ${x.text}`} onClick={() => remove(x.id)}><Trash2 size={15} className="faint" /></button></div>)}</div>
          {!t.total && <Empty>{offset === 0 ? "Nothing planned for this week yet." : "Nothing ticked off that week."}</Empty>}
          {stats.some((s) => s.done) && <div><div className="small muted" style={{ marginBottom: 6 }}>Done per week</div><FitWidth>{(width) => <BarChart width={width} height={130} format={(v) => `${v} done`} stacks={[{ name: "Done", color: "var(--train)" }]} data={stats.map((s) => ({ label: `W${isoWeek(s.ws)}`, values: [s.done] }))} />}</FitWidth></div>}
        </section>
      </div>
      {weigh && <WeightSheet date={now} onClose={() => setWeigh(false)} />}
    </div>
  );
}
