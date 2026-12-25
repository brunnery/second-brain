/* Laptop: the cardio plan as a page — one week with every session written out, and all 26 weeks.
   Opened from the week board (plan/cardio/<date>) or the side navigation. */
import { useEffect, useRef, useState } from "react";
import { Check, ChevronLeft, ChevronRight } from "lucide-react";
import { PageHead } from "../../components/ui.jsx";
import { CARDIO_TYPES, workoutById } from "../cardio/data/cardio.js";
import { PROGRAM_PHASES, PROGRAM_WEEKS, DEFAULT_PROGRAM_START, programWeek } from "../cardio/engine/program.js";
import { programTable } from "../cardio/engine/programTable.js";
import { logSummary } from "../cardio/CardioView.jsx";
import { useCardio } from "../cardio/store.js";
import { useTraining } from "../training/store.js";
import { useProfile } from "../profile/store.js";
import { SlotSheet } from "../today/PlanSheets.jsx";
import { useCardioWeek, timesFor } from "../coach.js";
import { dayForDate } from "../training/engine/plan.js";
import { today, addDays, weekStart, weekDays, daysBetween, fromISO, fmtShort } from "../../lib/dates.js";
import { go } from "../../app/router.js";

const HEIGHT = { rest: 22, easy: 38, moderate: 55, hard: 82, max: 100 };

/** The session drawn to scale: width = time, height = effort. */
function Profile({ steps, color }) {
  return (
    <div className="plan-profile" data-flat={steps.some((s) => s.effort === "hard" || s.effort === "max") ? undefined : "1"} style={{ "--c": color }} aria-hidden="true">
      {steps.map((s, i) => <span key={i} data-e={s.effort} title={`${s.label}: ${s.sec >= 60 ? `${+(s.sec / 60).toFixed(1)} min` : `${s.sec} s`}`} style={{ flexGrow: s.sec, height: `${HEIGHT[s.effort] || 40}%` }} />)}
    </div>
  );
}

function Session({ slot, time, off, onEdit }) {
  const w = workoutById(slot.workoutId);
  return (
    <div className="plan-session" style={off ? { opacity: 0.5 } : undefined}>
      <div className="between" style={{ alignItems: "flex-start" }}>
        <div>
          <h3 className="h2">{w.name}</h3>
          <div className="small muted">{off ? "Skipped" : `${time || "Any time"} · about ${w.minutes} min`}{slot.moved ? " · moved" : ""}</div>
        </div>
        <button type="button" className="btn sm ghost" onClick={onEdit}>Move / change</button>
      </div>
      <Profile steps={w.steps} color={CARDIO_TYPES[w.type].color} />
      {w.how.split("\n").map((l) => <p key={l} className="small">{l}</p>)}
    </div>
  );
}

export default function CardioPlanPage({ date }) {
  const [profile] = useProfile();
  const [training] = useTraining();
  const [cardio] = useCardio();
  const start = weekStart(profile.programStart || DEFAULT_PROGRAM_START);
  const now = today();
  // without a date: this week, or week 1 while the plan hasn't started yet
  const iso = date || (now < start ? start : now);
  const ws = weekStart(iso);
  const slots = useCardioWeek(iso);
  const [edit, setEdit] = useState(null);
  const sel = useRef(null);
  useEffect(() => { if (date) sel.current?.scrollIntoView({ block: "nearest" }); }, [date]);

  const on = profile.cardioMode === "program";
  const pw = on ? programWeek(iso, start) : null;
  const open = (d) => go(`plan/cardio/${d}`);
  const title = pw ? `Week ${pw.week} of ${PROGRAM_WEEKS}` : `Week of ${fmtShort(ws)}`;

  return (
    <div className="area-cardio plan-page">
      <PageHead eyebrow="Running first, stairs hard, bike and incline easy" title="Cardio plan" />
      <div className="plan-cols wide">
        <section className="card">
          <div className="card-head">
            <div>
              <h2 className="title">{title}</h2>
              <div className="small muted">{fmtShort(ws)} – {fmtShort(addDays(ws, 6))}{pw ? ` · ${PROGRAM_PHASES[pw.phase].name}${pw.deload ? " · deload, less volume" : ""}` : ""}</div>
            </div>
            <div className="hstack" style={{ gap: 6 }}>
              <button type="button" className="iconbtn sm" aria-label="Previous week" onClick={() => open(addDays(ws, -7))}><ChevronLeft size={17} /></button>
              <button type="button" className="iconbtn sm" aria-label="Next week" onClick={() => open(addDays(ws, 7))}><ChevronRight size={17} /></button>
            </div>
          </div>
          {!pw && (
            <div className="small" style={{ marginBottom: 12 }}>
              {on && ws < start ? <>The cut plan starts in {daysBetween(now, start)} days. Until then only what you log shows up here. <button type="button" className="btn sm" style={{ marginLeft: 8 }} onClick={() => open(start)}>Go to week 1</button></> : "No planned sessions in this week."}
            </div>
          )}
          {weekDays(iso).map((d) => {
            const day = slots.filter((s) => s.program && s.date === d);
            const logs = cardio.logs.filter((l) => l.date === d);
            const lift = dayForDate(training.plan, d, training.moves);
            const tm = timesFor(profile, training.plan, training.moves, slots, d, cardio.skipped);
            return (
              <div key={d} ref={d === date ? sel : undefined} className="plan-day" data-on={d === date ? "1" : undefined}>
                <div className="plan-date"><span>{fromISO(d).toLocaleDateString("en-GB", { weekday: "short" })}</span><b>{fromISO(d).getDate()}</b>
                  <span className="xs">{lift ? <>{lift.name}{pw && <><br />gym {tm.gymStart}</>}</> : "No lifting"}</span></div>
                <div className="grow stack" style={{ gap: 14 }}>
                  {logs.map((l) => <div key={l.id} className="hstack small"><Check size={15} strokeWidth={3} color="var(--accent)" /><span><b>{l.quick ? l.note : CARDIO_TYPES[l.type]?.name}</b> done · {logSummary(l)}</span></div>)}
                  {day.map((s) => <Session key={s.key} slot={s} time={tm.starts[s.key]} off={!!cardio.skipped[s.key]} onEdit={() => setEdit(s)} />)}
                  {!day.length && !logs.length && <div className="small muted">No cardio</div>}
                </div>
              </div>
            );
          })}
        </section>

        {on && (
          <section className="card plan-side">
            <h2 className="h2">All {PROGRAM_WEEKS} weeks</h2>
            <p className="small muted" style={{ margin: "2px 0 10px" }}>Click a week to see its sessions.</p>
            <table className="plan-weeks">
              <thead><tr><th>Week</th><th>From</th><th>Tue stairs</th><th>Thu run</th><th>Sun</th><th>Total</th></tr></thead>
              {[1, 2, 3].map((ph) => (
                <tbody key={ph}>
                  <tr className="plan-phase"><td colSpan={6}><b>{PROGRAM_PHASES[ph].name}.</b> {PROGRAM_PHASES[ph].blurb}</td></tr>
                  {programTable(start, workoutById).filter((r) => r.phase === ph).map((r) => (
                    <tr key={r.week} data-on={r.week === pw?.week ? "1" : undefined} onClick={() => open(r.from)}>
                      <td><button type="button" aria-label={`Open week ${r.week}`}>{r.week}</button></td>
                      <td>{fmtShort(r.from)}</td><td>{r.stairs}</td><td>{r.thursday}</td><td><b>{r.longKm} km</b></td>
                      <td>{Math.floor(r.minutes / 60)}:{String(r.minutes % 60).padStart(2, "0")} h{r.deload && <span className="xs" style={{ color: "var(--mobility)" }}> deload</span>}</td>
                    </tr>
                  ))}
                </tbody>
              ))}
            </table>
          </section>
        )}
      </div>
      {edit && <SlotSheet slot={edit} onClose={() => setEdit(null)} />}
    </div>
  );
}
