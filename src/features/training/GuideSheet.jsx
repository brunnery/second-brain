/* Today → tap the training title: the session as a framework (slots with sets × reps,
   RIR, rest and exercise ideas). Nothing to log — the main screen stays a tick. */
import { useState } from "react";
import { CalendarDays, Info } from "lucide-react";
import { Sheet, Seg, Note } from "../../components/ui.jsx";
import { EFFORT, PRINCIPLES } from "./data/framework.js";
import { guideFor, sessionLines, hardSets } from "./engine/guide.js";

const fmtRest = (m) => (m ? `rest ${m < 1 ? `${m * 60} s` : `${m} min`}` : "straight on");

function Block({ block, deload }) {
  const lines = sessionLines(block, deload);
  return (
    <div className="card tight stack" style={{ gap: 6 }}>
      <div className="between">
        <div className="h3">{block.title}</div>
        {block.filler && <span className="badge" style={{ "--b": "var(--mobility)" }}>in rests</span>}
      </div>
      {block.text && <div className="small muted">{block.text}</div>}
      {lines.map((l, i) => (
        <div key={i} className="hstack small" style={{ gap: 10 }}>
          {l.label && <span className="muted" style={{ minWidth: 72 }}>{l.label}</span>}
          <b style={{ minWidth: 76 }}>{l.sets} × {l.reps}</b>
          {l.rir != null && <span className="badge" style={{ "--b": l.rir === 0 ? "var(--bad)" : "var(--train)" }}>RIR {l.rir}{l.rir === 0 ? " · failure" : ""}</span>}
          {!block.filler && <span className="xs muted">{fmtRest(l.rest)}</span>}
        </div>
      ))}
      {block.options && <div className="xs muted">{block.options.join(" · ")}</div>}
      {block.note && <div className="xs faint">{block.note}</div>}
    </div>
  );
}

export default function GuideSheet({ kind, dayKey, deload, week, onClose, onWeek }) {
  const [variant, setVariant] = useState(null);
  const s = guideFor({ kind, dayKey, variant });
  if (!s) return null;
  const v = s.key.slice(-1);
  return (
    <Sheet title={`${s.name} · ${s.focus}`} onClose={onClose} area="train">
      <div className="stack">
        <div className="between">
          <Seg value={v} onChange={setVariant} options={[["A", `${s.kind[0].toUpperCase()}${s.kind.slice(1)} A`], ["B", `${s.kind[0].toUpperCase()}${s.kind.slice(1)} B`]]} />
          <span className="xs muted">~{hardSets(s, deload)} hard sets</span>
        </div>
        {deload && (
          <Note icon={Info} color="var(--mobility)">
            Deload week{week ? ` (week ${week})` : ""}: same weights as last week, fewer sets (shown), everything RIR 3.
          </Note>
        )}
        {s.blocks.map((b, i) => <Block key={i} block={b} deload={deload} />)}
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
