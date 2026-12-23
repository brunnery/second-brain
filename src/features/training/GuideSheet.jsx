/* Today → tap the training title: the session as a framework (slots with sets × reps,
   RIR, rest and exercise ideas). Tap a block to tick it off and note what you did —
   no weights. All blocks ticked → training is ticked on Today. */
import { useState } from "react";
import { CalendarDays, Info, Check as CheckIcon, ChevronDown } from "lucide-react";
import { Sheet, Seg, Note, Chips } from "../../components/ui.jsx";
import { EFFORT, PRINCIPLES } from "./data/framework.js";
import { guideFor, sessionLines, hardSets, guideProgress, patchBlock } from "./engine/guide.js";
import { useTraining } from "./store.js";

const fmtRest = (m) => (m ? `rest ${m < 1 ? `${m * 60} s` : `${m} min`}` : "straight on");

function Lines({ block, deload }) {
  return sessionLines(block, deload).map((l, i) => (
    <div key={i} className="hstack small" style={{ gap: 10 }}>
      {l.label && <span className="muted" style={{ minWidth: 72 }}>{l.label}</span>}
      <b style={{ minWidth: 76 }}>{l.sets} × {l.reps}</b>
      {l.rir != null && <span className="badge" style={{ "--b": l.rir === 0 ? "var(--bad)" : "var(--train)" }}>RIR {l.rir}{l.rir === 0 ? " · failure" : ""}</span>}
      {!block.filler && <span className="xs muted">{fmtRest(l.rest)}</span>}
    </div>
  ));
}

function Block({ block, deload, state = {}, open, onOpen, onPatch }) {
  const tickable = !!block.lines;
  const other = state.ex && !(block.options || []).includes(state.ex);
  return (
    <div className="card tight stack" style={{ gap: 6, ...(state.done ? { borderColor: "var(--train)" } : {}) }}>
      <div className="hstack" style={{ gap: 10 }}>
        <button type="button" className="grow" onClick={onOpen} aria-expanded={open}
          style={{ background: "none", border: 0, color: "inherit", textAlign: "left", padding: 0, cursor: "pointer" }}>
          <div className="hstack" style={{ gap: 6 }}>
            <span className="h3">{block.title}</span>
            {block.filler && <span className="badge" style={{ "--b": "var(--mobility)" }}>in rests</span>}
            {tickable && <ChevronDown size={15} className="faint" style={{ transform: open ? "rotate(180deg)" : "none" }} />}
          </div>
          {state.ex && <div className="xs" style={{ color: "var(--train)" }}>{state.ex}</div>}
        </button>
        {tickable && (
          <button type="button" className={`check ${state.done ? "on" : ""}`} aria-pressed={!!state.done}
            aria-label={state.done ? `${block.title} done` : `Tick ${block.title}`} onClick={() => onPatch({ done: !state.done })}>
            {state.done && <CheckIcon size={16} strokeWidth={3} />}
          </button>
        )}
      </div>
      {block.text && <div className="small muted">{block.text}</div>}
      <Lines block={block} deload={deload} />
      {!open && block.options && <div className="xs muted">{block.options.join(" · ")}</div>}
      {!open && block.note && <div className="xs faint">{block.note}</div>}
      {open && tickable && (
        <div className="stack" style={{ gap: 8, marginTop: 4 }}>
          {block.note && <div className="xs faint">{block.note}</div>}
          <div className="label">What did you do?</div>
          <Chips value={other ? "__other" : state.ex || ""} onChange={(v) => onPatch({ ex: v === state.ex ? "" : v === "__other" ? state.ex || "" : v })}
            options={[...(block.options || []).map((o) => [o, o]), ["__other", "Other…"]]} />
          {(other || state.ex === "") && (
            <input className="input" placeholder="Other exercise" value={other ? state.ex : ""} onChange={(e) => onPatch({ ex: e.target.value })} />
          )}
          <input className="input" placeholder="Note (optional) — e.g. felt heavy, shoulder ok" value={state.note || ""} onChange={(e) => onPatch({ note: e.target.value })} />
          <button type="button" className={`btn ${state.done ? "" : "primary"}`} onClick={() => { onPatch({ done: !state.done }); if (!state.done) onOpen(); }}>
            <CheckIcon size={16} /> {state.done ? "Mark as not done" : "Done"}
          </button>
        </div>
      )}
    </div>
  );
}

export default function GuideSheet({ date, kind, dayKey, deload, week, onClose, onWeek }) {
  const [training, setTraining] = useTraining();
  const entry = training.guide?.[date];
  const saved = entry?.key?.startsWith(kind) ? entry.key.slice(-1) : null;
  const [variant, setVariant] = useState(saved);
  const [open, setOpen] = useState(null);
  const s = guideFor({ kind, dayKey, variant });
  if (!s) return null;
  const v = s.key.slice(-1);
  const prog = guideProgress(s, entry);
  const blocks = entry?.key === s.key ? entry.blocks || {} : {};
  const K = `${s.kind[0].toUpperCase()}${s.kind.slice(1)}`;

  const patch = (i, p) => setTraining((t) => {
    const next = patchBlock(t.guide?.[date], s.key, i, p);
    const all = guideProgress(s, next).all;
    const checks = { ...(t.checks || {}) };
    if (all) checks[date] = s.key; // everything ticked → training ticked on Today
    return { ...t, guide: { ...(t.guide || {}), [date]: next }, checks };
  });

  return (
    <Sheet title={`${s.name} · ${s.focus}`} onClose={onClose} area="train">
      <div className="stack">
        <div className="between">
          <Seg value={v} onChange={(x) => { setVariant(x); setOpen(null); }} options={[["A", `${K} A`], ["B", `${K} B`]]} />
          <span className="xs muted">{prog.done}/{prog.total} done · ~{hardSets(s, deload)} sets</span>
        </div>
        {deload && (
          <Note icon={Info} color="var(--mobility)">
            Deload week{week ? ` (week ${week})` : ""}: same weights as last week, fewer sets (shown), everything RIR 3.
          </Note>
        )}
        {s.blocks.map((b, i) => (
          <Block key={`${s.key}-${i}`} block={b} deload={deload} state={blocks[i]} open={open === i}
            onOpen={() => setOpen(open === i ? null : i)} onPatch={(p) => patch(i, p)} />
        ))}
        {prog.all && <Note icon={CheckIcon} color="var(--train)">All blocks done — training is ticked on Today.</Note>}
        <details className="card tight">
          <summary className="h3" style={{ cursor: "pointer" }}>How hard is RIR?</summary>
          <div className="stack" style={{ gap: 6, marginTop: 8 }}>
            {EFFORT.map((e) => <div key={e.rir} className="small"><b>RIR {e.rir}</b> <span className="muted">— {e.text}</span></div>)}
            <div className="divider" />
            {PRINCIPLES.map((p) => <div key={p} className="small muted">• {p}</div>)}
          </div>
        </details>
        {onWeek && <button className="btn" onClick={onWeek}><CalendarDays size={16} /> This week</button>}
      </div>
    </Sheet>
  );
}
