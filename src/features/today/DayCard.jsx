/* Laptop: one day of the week board, written out — session blocks, cardio, evening routine, daily ticks.
   Days of this week up to today can be ticked and edited here; titles open the full plan pages. */
import { useState } from "react";
import { Play, Trash2 } from "lucide-react";
import { Check } from "../../components/ui.jsx";
import StepPlayer from "../../components/StepPlayer.jsx";
import { TRAINING_KINDS } from "../training/engine/kinds.js";
import { useTraining } from "../training/store.js";
import { guideFor, sessionLines } from "../training/engine/guide.js";
import { CARDIO_TYPES, workoutById } from "../cardio/data/cardio.js";
import { useCardio } from "../cardio/store.js";
import { CardioLogSheet, logSummary } from "../cardio/CardioView.jsx";
import { useRoutineToday, routineSteps } from "../routines/RoutinesView.jsx";
import { ROUTINES, routineMinutes } from "../routines/programs.js";
import { useRoutines } from "../routines/store.js";
import { WeightSheet } from "../body/BodyView.jsx";
import { SlotSheet } from "./PlanSheets.jsx";
import { useProfile } from "../profile/store.js";
import { foodDay, foodPhase } from "../nutrition/engine/foodWeek.js";
import { useDay, plannedLog } from "./useDay.js";
import { today, fromISO } from "../../lib/dates.js";
import { num } from "../../lib/format.js";
import { go } from "../../app/router.js";

function Head({ to, title, sub, on, label, onTick, dim }) {
  return (
    <div className="dc-head">
      <button type="button" className="dc-title" data-dim={dim ? "1" : undefined} onClick={() => go(to)}>{title}{sub && <span>{sub}</span>}</button>
      {onTick && <Check on={on} label={label} onClick={onTick} />}
    </div>
  );
}

function Tick({ label, value, color, on, onTick }) {
  return (
    <div className="dc-tick" style={{ "--accent": color }} data-off={on ? undefined : "1"}>
      <span>{label}{value && <b> {value}</b>}</span>
      {onTick ? <Check on={on} label={label} onClick={onTick} /> : null}
    </div>
  );
}

export default function DayCard({ date, slots, times, canEdit, deload }) {
  const x = useDay(date);
  const [training] = useTraining();
  const [cardio] = useCardio();
  const [routines] = useRoutines();
  const rt = useRoutineToday(date);
  const [profile] = useProfile();
  const food = foodDay(date, foodPhase(profile));
  const [sheet, setSheet] = useState(null);
  const now = today();
  const past = date < now;
  const isToday = date === now;

  const entry = training.guide?.[date];
  const session = guideFor({ kind: x.kind, dayKey: x.day?.key, variant: entry?.key?.startsWith(x.kind) ? entry.key.slice(-1) : undefined });
  const kindName = TRAINING_KINDS[x.kind]?.name;
  const slot = slots.find((s) => s.program && s.date === date && !cardio.skipped[s.key]);
  const w = slot ? workoutById(slot.workoutId) : null;
  const routine = ROUTINES[routines.done[date]] || rt.routine;
  const close = () => setSheet(null);

  return (
    <article className="day-card" data-today={isToday ? "1" : undefined}>
      <header className="dc-date">
        <span>{fromISO(date).toLocaleDateString("en-GB", { weekday: isToday ? "long" : "short" })}</span><b>{fromISO(date).getDate()}</b>
      </header>

      <section className="area-train" data-done={x.trained ? "1" : undefined}>
        <Head to={`plan/training/${date}`} title={x.noTraining ? "No training" : session?.name || kindName || (x.trained ? "Training" : "Rest day")}
          sub={session ? `${session.focus}${times.gymStart ? `, ${times.gymStart}` : ""}` : null} dim={!session && !x.trained}
          on={x.trained || x.noTraining} label="Training done" onTick={canEdit ? x.toggleTrained : null} />
        {session && (
          <ul className="dc-blocks">
            {session.blocks.filter((b) => b.lines).map((b, i) => (
              <li key={i}>{b.title} <span>{sessionLines(b, deload).map((l) => `${l.sets} × ${l.reps}`).join(", ")}</span></li>
            ))}
          </ul>
        )}
        {canEdit && (
          <select className="dc-select" aria-label="What did you train?" value={x.kind || ""} onChange={(e) => x.pickKind(e.target.value)}>
            {!x.kind && <option value="" disabled>Rest, pick what you did</option>}
            {Object.entries(TRAINING_KINDS).map(([k, t]) => <option key={k} value={k}>{t.name}</option>)}
            <option value="none">No training</option>
          </select>
        )}
      </section>

      <section className="area-cardio" data-done={x.logs.length ? "1" : undefined}>
        {x.logs.map((l) => (
          <div key={l.id} className="dc-head">
            <button type="button" className="dc-title" onClick={() => go(`plan/cardio/${date}`)}>{l.quick ? l.note : CARDIO_TYPES[l.type]?.name || "Cardio"}<span>{logSummary(l)}</span></button>
            {canEdit && <button type="button" className="dc-icon" aria-label="Delete cardio" onClick={() => x.deleteLog(l.id)}><Trash2 size={14} /></button>}
          </div>
        ))}
        {!x.logs.length && (
          <>
            <Head to={`plan/cardio/${date}`} title={x.noCardio ? "No cardio" : w ? w.name : canEdit ? "Cardio" : past ? "No cardio" : "No cardio planned"} dim={x.noCardio || !w || past}
              sub={w && !x.noCardio ? `${times.starts[slot.key] || ""} · ${past ? "not logged" : `about ${w.minutes} min`}` : canEdit && !x.noCardio ? "nothing logged" : null}
              on={x.noCardio} label={x.noCardio ? "No cardio, ticked off" : "Log cardio"}
              onTick={canEdit ? () => (x.noCardio ? x.setNoCardio(false) : setSheet(w ? "planned" : "cardio")) : null} />
            {w && !x.noCardio && !past && <p className="dc-text">{w.how.split("\n")[0].replace("Structure: ", "")}</p>}
          </>
        )}
        <div className="dc-actions">
          {canEdit && <button type="button" onClick={() => { x.setNoCardio(false); setSheet("cardio"); }}>{x.logs.length ? "Add more" : w ? "Other" : "Log"}</button>}
          {canEdit && !x.logs.length && !x.noCardio && <button type="button" onClick={() => x.setNoCardio(true)}>None</button>}
          {slot && !past && !x.logs.length && !x.noCardio && <button type="button" onClick={() => setSheet("slot")}>Move</button>}
        </div>
      </section>

      <section className="area-mobility" data-done={rt.done ? "1" : undefined}>
        <Head to={routine ? `routines/${routine.id}` : "routines"} title={routine ? routine.name : "Rest evening"} dim={!routine}
          sub={routine ? `${Math.round(routineMinutes(routine))} min` : null}
          on={rt.done} label="Routine done" onTick={canEdit && routine ? rt.toggle : null} />
        {isToday && routine && !rt.done && <button type="button" className="btn sm primary" onClick={() => setSheet("play")}><Play size={14} /> Start</button>}
      </section>

      <footer>
        {date <= now && (
          <>
            <Tick label="Creatine" color="var(--money)" on={x.creatine} onTick={canEdit ? x.toggleCreatine : null} />
            <Tick label="Food logged" color="var(--good)" on={x.foodLogged} onTick={canEdit ? x.toggleFood : null} />
            <Tick label="Weight" value={x.kg != null ? num(x.kg, 1) : null} color="var(--food)" on={x.kg != null} onTick={canEdit ? () => setSheet("weight") : null} />
          </>
        )}
      </footer>

      <section className="area-food">
        <Head to={`plan/food/${date}`} title="Eat" sub={`about ${food.protein} g protein`} />
        <ul className="dc-blocks">
          {food.eat.map((m, i) => <li key={i}><span className="dc-when">{m.when.split(",")[0]}</span>{m.name} <span className="dc-amount">{m.amount}</span></li>)}
        </ul>
      </section>

      <section className="area-food" data-cook={food.cook ? "1" : undefined}>
        {food.prep.length > 0 && <Head to={`plan/food/${date}`} title={food.cook ? "Cook" : "Prepare"} />}
        {food.prep.length > 0 && (
          <ul className="dc-blocks">
            {food.prep.map((p) => <li key={p.name}>{p.name} {p.detail && <span className="dc-amount">{p.detail}</span>}</li>)}
          </ul>
        )}
      </section>


      {sheet === "play" && <StepPlayer title={routine.name} color={routine.color} steps={routineSteps(routine)} onClose={close} onDone={() => rt.markDone(routine.id)} />}
      {sheet === "weight" && <WeightSheet date={date} onClose={close} />}
      {sheet === "cardio" && <CardioLogSheet initial={{ date }} onClose={close} />}
      {sheet === "planned" && w && <CardioLogSheet initial={plannedLog(slot, w, date)} onClose={close} />}
      {sheet === "slot" && slot && <SlotSheet slot={slot} onClose={close} />}
    </article>
  );
}
