/* Cut plan, edited from Today: the week's cardio with times, and one session —
   move it to another day of the week, fix its time, swap the workout, skip it. */
import { useState } from "react";
import { ChevronRight, RotateCcw } from "lucide-react";
import { Sheet, Field, Chips, toast, TimeInput } from "../../components/ui.jsx";
import { useCardio } from "../cardio/store.js";
import { useTraining } from "../training/store.js";
import { useProfile } from "../profile/store.js";
import { CARDIO_TYPES, CARDIO_WORKOUTS, PROGRAM_WORKOUTS, workoutById } from "../cardio/data/cardio.js";
import { useCardioWeek, timesFor, gymEndOn } from "../coach.js";
import { dayForDate } from "../training/engine/plan.js";
import { weekDays, fromISO, WEEKDAYS } from "../../lib/dates.js";

const HARD = ["interval", "sprint", "tempo"];
const group = (intent) => (HARD.includes(intent) ? "hard" : "easy");

/** Same kind of session (easy / hard) on the machines you use. */
function alternatives(current, prefs) {
  const pool = [...PROGRAM_WORKOUTS, ...CARDIO_WORKOUTS].filter((w) => w.id === current.id ||
    (prefs.includes(w.type) && group(w.intent) === group(current.intent) && w.type !== "rower"));
  return pool.some((w) => w.id === current.id) ? pool : [current, ...pool];
}

export function SlotSheet({ slot, onClose }) {
  const [cardio, setCardio] = useCardio();
  const [profile] = useProfile();
  const days = weekDays(slot.date);
  const original = slot.key.split("#")[0];
  const cur = workoutById(slot.workoutId);
  const [date, setDate] = useState(slot.date);
  const [start, setStart] = useState(slot.start || "");
  const [wid, setWid] = useState(slot.workoutId);
  const [skip, setSkip] = useState(!!cardio.skipped[slot.key]);
  const [training] = useTraining();
  const week = useCardioWeek(slot.date);
  // automatic time on the chosen day (without a fixed time)
  const probe = week.map((x) => (x.key === slot.key ? { ...x, date, start: null } : x));
  const autoAt = timesFor(profile, training.plan, training.moves, probe, date, cardio.skipped).starts[slot.key];

  const save = () => {
    setCardio((c) => {
      const moves = { ...(c.moves || {}) };
      if (date !== original || start) moves[slot.key] = { ...(date !== original ? { date } : {}), ...(start ? { start } : {}) };
      else delete moves[slot.key];
      const overrides = { ...c.overrides };
      if (wid !== slot.baseWorkoutId) overrides[slot.key] = wid; else delete overrides[slot.key];
      const skipped = { ...c.skipped };
      if (skip) skipped[slot.key] = true; else delete skipped[slot.key];
      return { ...c, moves, overrides, skipped };
    });
    toast("Plan updated — calendar follows");
    onClose();
  };
  const reset = () => {
    setCardio((c) => {
      const moves = { ...(c.moves || {}) }; delete moves[slot.key];
      const overrides = { ...c.overrides }; delete overrides[slot.key];
      const skipped = { ...c.skipped }; delete skipped[slot.key];
      return { ...c, moves, overrides, skipped };
    });
    toast("Back to the plan");
    onClose();
  };

  return (
    <Sheet title={cur?.name || "Session"} onClose={onClose} area="cardio">
      <div className="stack">
        <Field label="Day">
          <Chips value={date} onChange={setDate} options={days.map((d, i) => [d, `${WEEKDAYS[i]}${d === original ? " •" : ""}`])} />
        </Field>
        <Field label="Time" hint={`Empty = automatic${autoAt ? ` (${autoAt})` : ""} from Goals & setup → Setup.`}>
          <div className="hstack" style={{ gap: 8 }}>
            <TimeInput className="input grow" value={start} onChange={(e) => setStart(e.target.value)} />
            {start && <button className="btn sm ghost" onClick={() => setStart("")}>Auto</button>}
          </div>
        </Field>
        <Field label="Workout">
          <select className="input" value={wid} onChange={(e) => setWid(e.target.value)}>
            {alternatives(cur, profile.cardioPrefs).map((w) => (
              <option key={w.id} value={w.id}>{w.name.includes(" · ") ? w.name : `${CARDIO_TYPES[w.type].short} · ${w.name} · ${w.minutes}′`}</option>
            ))}
          </select>
        </Field>
        <Chips value={skip ? "skip" : "keep"} onChange={(v) => setSkip(v === "skip")} options={[["keep", "Do it"], ["skip", "Skip this week"]]} />
        <button className="btn primary block" onClick={save}>Save</button>
        <button className="btn ghost block" onClick={reset}><RotateCcw size={15} /> Back to the plan</button>
      </div>
    </Sheet>
  );
}

export function WeekPlanSheet({ iso, onClose }) {
  const [cardio] = useCardio();
  const [training] = useTraining();
  const [profile] = useProfile();
  const week = useCardioWeek(iso);
  const [edit, setEdit] = useState(null);
  const program = week.find((s) => s.program)?.program;

  return (
    <Sheet title={program ? `Week ${program.week}${program.deload ? " · deload" : ""}` : "This week"} onClose={onClose} area="cardio">
      <div className="stack">
        <div className="xs muted">Tap a session to move it to another day, change the time or the workout, or skip it. Lifting days: use the Push / Pull / Legs chips on Today.</div>
        <div className="card flush list">
          {weekDays(iso).map((d, i) => {
            const lift = dayForDate(training.plan, d, training.moves);
            const tm = timesFor(profile, training.plan, training.moves, week, d, cardio.skipped);
            const slots = week.filter((s) => s.date === d);
            return (
              <div key={d}>
                <div className="row" style={{ cursor: "default" }}>
                  <span className="icon-tile" style={{ fontSize: 11, fontWeight: 700 }}>{WEEKDAYS[i]}</span>
                  <div className="grow">
                    <div style={{ fontWeight: 650 }}>{lift ? lift.name : "No lifting"}</div>
                    <div className="meta">{fromISO(d).toLocaleDateString("en-GB", { day: "numeric", month: "short" })}{lift ? ` · gym ${tm.gymStart}–${gymEndOn(profile, d)}` : ""}</div>
                  </div>
                </div>
                {slots.map((s) => {
                  const w = workoutById(s.workoutId);
                  const off = !!cardio.skipped[s.key];
                  return (
                    <button key={s.key} className="row" style={{ paddingLeft: 58, opacity: off ? 0.45 : 1 }} onClick={() => setEdit(s)}>
                      <span style={{ width: 8, height: 8, borderRadius: 2, background: CARDIO_TYPES[s.type].color, flex: "none" }} />
                      <div className="grow">
                        <div style={{ fontWeight: 600 }}>{w?.name}</div>
                        <div className="meta">~{s.minutes}′ · {off ? "skipped" : tm.starts[s.key] || "any time"}{s.moved ? " · moved" : ""}{s.start ? " · fixed time" : ""}</div>
                      </div>
                      <ChevronRight size={16} className="faint" />
                    </button>
                  );
                })}
              </div>
            );
          })}
        </div>
      </div>
      {edit && <SlotSheet slot={edit} onClose={() => setEdit(null)} />}
    </Sheet>
  );
}
