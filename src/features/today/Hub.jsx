/* Laptop only (≥ 1024 px): the dashboard next to the Today boxes —
   week board, weight trend, habits of the last 4 weeks, long-run plan. The phone never renders it. */
import { useState } from "react";
import { ChevronLeft, ChevronRight, Dumbbell, Flame, Moon, Pill, Scale, Utensils } from "lucide-react";
import { useTraining } from "../training/store.js";
import { useCardio } from "../cardio/store.js";
import { useRoutines } from "../routines/store.js";
import { useNutrition } from "../nutrition/store.js";
import { useBody } from "../body/store.js";
import { useProfile } from "../profile/store.js";
import { TRAINING_KINDS } from "../training/engine/kinds.js";
import { CARDIO_TYPES, workoutById } from "../cardio/data/cardio.js";
import { LONG_RUN_KM, PROGRAM_PHASES, PROGRAM_WEEKS, DEFAULT_PROGRAM_START, programWeek } from "../cardio/engine/program.js";
import { ROUTINES } from "../routines/programs.js";
import { movingAverage, weeklyRate } from "../nutrition/engine/nutrition.js";
import { useCardioWeek, timesFor } from "../coach.js";
import { weekOverview, editableDays } from "./engine/week.js";
import Portions from "./Portions.jsx";
import { habitHistory } from "./engine/hub.js";
import { LineChart, BarChart } from "../../components/charts.jsx";
import { today, addDays, daysBetween, weekStart, fromISO, fmtShort, fmtDay } from "../../lib/dates.js";
import { num } from "../../lib/format.js";
import { go } from "../../app/router.js";

/* one box in the week board; `to` opens the full plan behind it */
function Item({ icon: Icon, color, done, faded, children, sub, to }) {
  return (
    <button type="button" className="wb-item" onClick={() => go(to)} data-done={done ? "1" : undefined} data-faded={faded ? "1" : undefined} style={{ "--c": color }}>
      <Icon size={13} aria-label={done ? "Done" : undefined} />
      <span className="grow">{children}{sub && <span className="wb-sub">{sub}</span>}</span>
    </button>
  );
}

const CardLink = ({ to, children }) => <h2 className="h2"><button type="button" className="card-link" onClick={() => go(to)}>{children} <ChevronRight size={16} /></button></h2>;

function WeekBoard({ selected, onPick }) {
  const [offset, setOffset] = useState(0);
  const [training] = useTraining();
  const [cardio] = useCardio();
  const [routines] = useRoutines();
  const [nutrition] = useNutrition();
  const [body] = useBody();
  const [profile] = useProfile();
  const now = today();
  const iso = addDays(weekStart(now), offset * 7);
  const slots = useCardioWeek(iso);
  const week = weekOverview({ iso, training, cardioLogs: cardio.logs, cardioPicks: cardio.picks, routines, creatine: nutrition.creatine, weights: body.weights });
  const editable = editableDays(now);
  const pw = profile.cardioMode === "program" ? programWeek(iso, profile.programStart || undefined) : null;

  return (
    <section className="card">
      <div className="card-head">
        <div>
          <h2 className="h2">{offset === 0 ? "This week" : offset === 1 ? "Next week" : offset === -1 ? "Last week" : `Week of ${fmtShort(iso)}`}</h2>
          <div className="small muted">{fmtShort(iso)} – {fmtShort(addDays(iso, 6))}{pw ? ` · plan week ${pw.week}${pw.deload ? " · deload" : ""}` : ""}</div>
        </div>
        <div className="hstack" style={{ gap: 6 }}>
          {offset !== 0 && <button type="button" className="chip" onClick={() => setOffset(0)}>This week</button>}
          <button type="button" className="iconbtn sm" aria-label="Previous week" onClick={() => setOffset(offset - 1)}><ChevronLeft size={17} /></button>
          <button type="button" className="iconbtn sm" aria-label="Next week" onClick={() => setOffset(offset + 1)}><ChevronRight size={17} /></button>
        </div>
      </div>
      <div className="week-board">
        {week.map((x) => {
          const past = x.date < now;
          const future = x.date > now;
          const can = editable.includes(x.date);
          const kind = TRAINING_KINDS[x.kind]?.name;
          const rt = ROUTINES[x.routine.done] || ROUTINES[x.routine.planned];
          // planned sessions only from the cut plan, like on Today
          const plan = past || x.cardio.length || x.noCardio ? [] : slots.filter((s) => s.program && s.date === x.date && !cardio.skipped[s.key]);
          const starts = plan.length ? timesFor(profile, training.plan, training.moves, slots, x.date, cardio.skipped).starts : {};
          return (
            <div key={x.date} className="wb-day" data-today={x.date === now ? "1" : undefined} data-on={x.date === selected ? "1" : undefined}>
              <button type="button" className="wb-date" disabled={!can} title={can ? "Edit this day on the left" : undefined} onClick={() => onPick(x.date === now ? null : x.date)}>
                <span>{fromISO(x.date).toLocaleDateString("en-GB", { weekday: "short" })}</span><b>{fromISO(x.date).getDate()}</b>
              </button>
              <Item to={`plan/training/${x.date}`} icon={Dumbbell} color="var(--train)" done={x.done} faded={!x.done && (past || !kind)}>{kind || (x.done ? "Training" : "Rest")}</Item>
              {x.cardio.map((l) => (
                <Item key={l.id} to={`plan/cardio/${x.date}`} icon={Flame} color="var(--cardio)" done sub={`${l.minutes} min`}>{l.quick ? l.note : CARDIO_TYPES[l.type]?.short || CARDIO_TYPES[l.type]?.name || "Cardio"}</Item>
              ))}
              {plan.map((s) => <Item key={s.key} to={`plan/cardio/${x.date}`} icon={Flame} color="var(--cardio)" sub={starts[s.key]}>{workoutById(s.workoutId)?.name}</Item>)}
              {rt && <Item to={`routines/${rt.id}`} icon={Moon} color="var(--mobility)" done={!!x.routine.done} faded={past && !x.routine.done}>{rt.name}</Item>}
              {!future && (
                <span className="wb-foot">
                  <Pill size={14} color={x.creatine ? "var(--money)" : "var(--line-strong)"} aria-label={x.creatine ? "Creatine taken" : "No creatine"} />
                  <Utensils size={14} color={nutrition.foodLogged?.[x.date] ? "var(--good)" : "var(--line-strong)"} aria-label={nutrition.foodLogged?.[x.date] ? "Food logged" : "Food not logged"} />
                  {x.weight != null && <span className="hstack" style={{ gap: 4 }}><Scale size={13} color="var(--food)" />{num(x.weight, 1)}</span>}
                </span>
              )}
            </div>
          );
        })}
      </div>
    </section>
  );
}

function WeightCard() {
  const [body] = useBody();
  const sorted = [...body.weights].sort((a, b) => (a.date < b.date ? -1 : 1));
  const from = addDays(today(), -90);
  const avg = movingAverage(sorted).filter((w) => w.date >= from);
  const rate = weeklyRate(sorted);
  const last = avg[avg.length - 1];
  return (
    <section className="card">
      <div className="card-head">
        <CardLink to="more/body">Weight</CardLink>
        <span className="small muted">{last ? <><b className="hub-num">{num(last.avg, 1)} kg</b> 7-day avg{rate != null ? ` · ${rate > 0 ? "+" : ""}${num(rate, 2)} %/week` : ""}</> : ""}</span>
      </div>
      {avg.length > 1 ? (
        <LineChart height={150} labels={avg.map((w) => fmtShort(w.date))} format={(v) => `${num(v, 1)} kg`}
          series={[{ name: "Weigh-in", color: "var(--faint)", values: avg.map((w) => w.kg) }, { name: "7-day average", color: "var(--food)", values: avg.map((w) => +w.avg.toFixed(2)), dots: false }]} />
      ) : <div className="empty">Log a few weigh-ins to see the trend.</div>}
    </section>
  );
}

const STATE = { done: "done", miss: "missed", open: "still open", off: "nothing due" };

function HabitsCard() {
  const [training] = useTraining();
  const [cardio] = useCardio();
  const [routines] = useRoutines();
  const [nutrition] = useNutrition();
  const rows = habitHistory({ iso: today(), training, cardio, routines, nutrition });
  return (
    <section className="card">
      <div className="card-head"><h2 className="h2">Last 4 weeks</h2><span className="small muted">{fmtShort(rows[0].cells[0].date)} – today</span></div>
      <div className="stack" style={{ gap: 14 }}>
        {rows.map((r) => (
          <div key={r.key} style={{ "--c": r.color }}>
            <div className="between small"><b>{r.name}</b><span className="muted">{r.key === "cardio" ? `${r.done} days` : r.due ? `${r.done} of ${r.due}` : "Not started"}</span></div>
            <div className="habit-cells">
              {r.cells.map((c) => <span key={c.date} data-s={c.state} title={`${fmtDay(c.date)}: ${STATE[c.state]}`} />)}
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}

function PlanCard() {
  const [profile] = useProfile();
  if (profile.cardioMode !== "program") return null;
  const start = weekStart(profile.programStart || DEFAULT_PROGRAM_START);
  const now = today();
  const pw = programWeek(now, start);
  const wait = daysBetween(now, start);
  if (!pw && wait <= 0) return null; // plan finished
  const next = pw?.week || 1;
  const phase = PROGRAM_PHASES[pw?.phase || 1];
  return (
    <section className="card">
      <div className="card-head">
        <CardLink to="plan/cardio">Cut plan</CardLink>
        <span className="small muted"><b className="hub-num">{pw ? `Week ${pw.week} of ${PROGRAM_WEEKS}` : `${wait} day${wait === 1 ? "" : "s"}`}</b>{pw ? "" : " until it starts"}</span>
      </div>
      <BarChart height={132} format={(v) => `${v} km`}
        stacks={[{ name: "Sunday long run, km", color: "color-mix(in srgb, var(--cardio) 45%, var(--surface))" }, { name: pw ? "This week" : "First week", color: "var(--cardio)" }]}
        data={LONG_RUN_KM.map((km, i) => ({ label: `W${i + 1}`, values: i + 1 === next ? [0, km] : [km, 0] }))} />
      <div className="small muted" style={{ marginTop: 10 }}><b style={{ color: "var(--text)" }}>{phase.name}, weeks {phase.weeks}.</b> {phase.blurb}</div>
    </section>
  );
}

function PortionsCard() {
  const [profile] = useProfile();
  return (
    <section className="hub-portions">
      <Portions phase={profile.goal === "cut" ? "cut" : "bulk"} title="Meal prep, per box" />
    </section>
  );
}

export default function Hub({ selected, onPick }) {
  return (
    <div className="hub">
      <WeekBoard selected={selected} onPick={onPick} />
      <div className="hub-cols">
        <div className="stack hub-col"><WeightCard /><PlanCard /></div>
        <div className="stack hub-col"><HabitsCard /><PortionsCard /></div>
      </div>
    </div>
  );
}
