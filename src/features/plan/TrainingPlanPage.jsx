/* Laptop: the full lifting plan as a page — all sessions of the week, every block written out.
   Opened from the week board (plan/training/<date>) or the side navigation. */
import { useState } from "react";
import { Check, ListChecks } from "lucide-react";
import { PageHead, Seg } from "../../components/ui.jsx";
import { FRAMEWORK, EFFORT, PRINCIPLES } from "../training/data/framework.js";
import { guideFor, sessionLines, hardSets, guideProgress } from "../training/engine/guide.js";
import { kindForDate } from "../training/engine/kinds.js";
import { dayForDate } from "../training/engine/plan.js";
import { useTraining } from "../training/store.js";
import { useProfile } from "../profile/store.js";
import GuideSheet from "../training/GuideSheet.jsx";
import { programWeek } from "../cardio/engine/program.js";
import { editableDays } from "../today/engine/week.js";
import { today, fmtDay, WEEKDAYS } from "../../lib/dates.js";
import { go } from "../../app/router.js";

const rest = (m) => (m ? (m < 1 ? `${m * 60} s` : `${m} min`) : "none");

function BlockRow({ block, deload, state }) {
  const lines = sessionLines(block, deload);
  return (
    <div className="plan-block" data-done={state?.done ? "1" : undefined}>
      <div>
        <h3 className="h3">{block.title}{state?.done && <Check size={15} strokeWidth={3} aria-label="Done" />}</h3>
        {block.text && <p className="small muted">{block.text}</p>}
        {block.options && <p className="small">{block.options.join(", ")}</p>}
        {block.note && <p className="small muted">{block.note}</p>}
        {state?.ex && <p className="small accent">You did: {state.ex}{state.note ? ` (${state.note})` : ""}</p>}
      </div>
      {lines.length > 0 && (
        <table className="plan-sets">
          <thead><tr><th>{lines.some((l) => l.label) ? "Set" : ""}</th><th>Sets × reps</th><th>RIR</th><th>Rest</th></tr></thead>
          <tbody>
            {lines.map((l, i) => (
              <tr key={i}><td>{l.label}</td><td><b>{l.sets} × {l.reps}</b></td><td>{l.rir ?? "–"}</td><td>{block.filler ? "in the rests" : rest(l.rest)}</td></tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  );
}

export default function TrainingPlanPage({ date }) {
  const [training] = useTraining();
  const [profile] = useProfile();
  const iso = date || today();
  const day = dayForDate(training.plan, iso, training.moves);
  const kind = kindForDate(training.kinds, iso, day);
  const pw = profile.cardioMode === "program" ? programWeek(iso, profile.programStart || undefined) : null;
  const entry = training.guide?.[iso];
  // that day's session (what you ticked wins over the plan)
  const own = guideFor({ kind, dayKey: day?.key, variant: entry?.key?.startsWith(kind) ? entry.key.slice(-1) : undefined })?.key || null;
  const [picked, setPicked] = useState(own || "pushA");
  const [deload, setDeload] = useState(!!pw?.deload);
  const [ticking, setTicking] = useState(false);

  const planDays = [...(training.plan?.days || [])].filter((d) => FRAMEWORK[d.key]).sort((a, b) => a.weekday - b.weekday);
  const sessions = planDays.length ? planDays.map((d) => ({ key: d.key, weekday: d.weekday })) : Object.keys(FRAMEWORK).map((key) => ({ key }));
  const s = FRAMEWORK[picked];
  const isOwn = picked === own;
  const blocks = isOwn && entry?.key === picked ? entry.blocks || {} : {};
  const canTick = isOwn && editableDays(today()).includes(iso);
  const prog = isOwn ? guideProgress({ key: picked, ...s }, entry) : null;

  return (
    <div className="area-train plan-page">
      <PageHead eyebrow={date ? fmtDay(date) : "Lifting"} title="Training plan" />
      <div className="plan-cols">
        <nav className="card flush list plan-side" aria-label="Sessions">
          {sessions.map(({ key, weekday }) => (
            <button key={`${key}${weekday}`} type="button" className="row" data-on={picked === key ? "1" : undefined} aria-pressed={picked === key} onClick={() => setPicked(key)}>
              <span className="plan-wd">{weekday != null ? WEEKDAYS[weekday] : ""}</span>
              <span className="grow"><b>{FRAMEWORK[key].name}</b><span className="meta" style={{ display: "block" }}>{FRAMEWORK[key].focus}</span></span>
              <span className="xs muted">{hardSets(FRAMEWORK[key], deload)} sets</span>
            </button>
          ))}
        </nav>
        <div className="stack" style={{ gap: 20 }}>
          <section className="card">
            <div className="card-head wrap">
              <div>
                <h2 className="title">{s.name}</h2>
                <div className="small muted">{s.focus} · {hardSets(s, deload)} sets{prog?.done ? ` · ${prog.done} of ${prog.total} blocks done` : ""}</div>
              </div>
              <div className="hstack">
                <Seg value={deload ? "d" : "n"} onChange={(v) => setDeload(v === "d")} options={[["n", "Normal week"], ["d", "Deload week"]]} />
                {canTick && <button type="button" className="btn primary" onClick={() => setTicking(true)}><ListChecks size={16} /> Tick off</button>}
              </div>
            </div>
            {deload && <p className="small" style={{ margin: "0 0 8px" }}>Deload: same weights as last week, fewer sets, everything at RIR 3. Every 4th week of the plan.</p>}
            {s.blocks.map((b, i) => <BlockRow key={`${picked}${i}`} block={b} deload={deload} state={blocks[i]} />)}
          </section>
          <div className="plan-two">
            <section className="card">
              <h2 className="h2">How hard is RIR?</h2>
              <p className="small muted">Reps in reserve: how many clean reps you could still have done.</p>
              <dl className="plan-dl">{EFFORT.map((e) => <div key={e.rir}><dt>RIR {e.rir}</dt><dd>{e.text}</dd></div>)}</dl>
            </section>
            <section className="card">
              <h2 className="h2">Rules</h2>
              <ul className="plan-ul">{PRINCIPLES.map((p) => <li key={p}>{p}</li>)}<li>Back: no loaded spinal flexion, rows with chest support.</li></ul>
            </section>
          </div>
        </div>
      </div>
      {ticking && <GuideSheet date={iso} kind={kind} dayKey={day?.key} deload={deload} week={pw?.week} onClose={() => setTicking(false)} onWeek={() => go("home")} />}
    </div>
  );
}
