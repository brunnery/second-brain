/* Laptop start page (≥ 1024 px): the whole week as detailed day cards, below it weight trend,
   the last 4 weeks, long-run plan and portions. The phone shows TodayPage instead. */
import { useEffect, useRef, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { useTraining } from "../training/store.js";
import { useCardio } from "../cardio/store.js";
import { useRoutines } from "../routines/store.js";
import { useNutrition } from "../nutrition/store.js";
import { useBody } from "../body/store.js";
import { useProfile } from "../profile/store.js";
import { LONG_RUN_KM, PROGRAM_PHASES, PROGRAM_WEEKS, DEFAULT_PROGRAM_START, programWeek } from "../cardio/engine/program.js";
import { movingAverage, weeklyRate } from "../nutrition/engine/nutrition.js";
import { useCardioWeek, timesFor } from "../coach.js";
import { editableDays } from "./engine/week.js";
import DayCard from "./DayCard.jsx";
import { PageHead } from "../../components/ui.jsx";
import { SyncBadge } from "../settings/SyncPanel.jsx";
import Portions from "./Portions.jsx";
import { habitHistory } from "./engine/hub.js";
import { LineChart, BarChart } from "../../components/charts.jsx";
import { today, addDays, daysBetween, weekStart, weekDays, fromISO, fmtShort, fmtDay } from "../../lib/dates.js";
import { num } from "../../lib/format.js";
import { go } from "../../app/router.js";

const CardLink = ({ to, children }) => <h2 className="h2"><button type="button" className="card-link" onClick={() => go(to)}>{children} <ChevronRight size={16} /></button></h2>;

function WeekBoard() {
  const [offset, setOffset] = useState(0);
  const board = useRef(null);
  // small screens scroll the week sideways: start at today
  useEffect(() => {
    const el = board.current;
    const card = el?.querySelector("[data-today]");
    if (el) el.scrollLeft = card ? card.offsetLeft - el.offsetLeft - 160 : 0;
  }, [offset]);
  const [training] = useTraining();
  const [cardio] = useCardio();
  const [profile] = useProfile();
  const now = today();
  const iso = addDays(weekStart(now), offset * 7);
  const slots = useCardioWeek(iso);
  const editable = editableDays(now);
  const program = profile.cardioMode === "program";
  const pw = program ? programWeek(iso, profile.programStart || undefined) : null;

  return (
    <section>
      <div className="card-head">
        <div className="hstack" style={{ alignItems: "baseline" }}>
          <h2 className="h2">{offset === 0 ? "This week" : offset === 1 ? "Next week" : offset === -1 ? "Last week" : `Week of ${fmtShort(iso)}`}</h2>
          <span className="small muted">{fmtShort(iso)} – {fmtShort(addDays(iso, 6))}{pw ? ` · plan week ${pw.week}${pw.deload ? ", deload" : ""}` : ""}</span>
        </div>
        <div className="hstack" style={{ gap: 6 }}>
          {offset !== 0 && <button type="button" className="chip" onClick={() => setOffset(0)}>This week</button>}
          <button type="button" className="iconbtn sm" aria-label="Previous week" onClick={() => setOffset((n) => n - 1)}><ChevronLeft size={17} /></button>
          <button type="button" className="iconbtn sm" aria-label="Next week" onClick={() => setOffset((n) => n + 1)}><ChevronRight size={17} /></button>
        </div>
      </div>
      <div className="week-board" ref={board} style={offset === 0 ? { "--cols": weekDays(iso).map((d) => (d === now ? "minmax(200px, 1.4fr)" : "minmax(136px, 1fr)")).join(" ") } : undefined}>
        {weekDays(iso).map((d) => {
          const t = timesFor(profile, training.plan, training.moves, slots, d, cardio.skipped);
          return <DayCard key={d} date={d} slots={slots} canEdit={editable.includes(d)} deload={!!pw?.deload} times={{ starts: t.starts, gymStart: pw && d >= now ? t.gymStart : null }} />;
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

const greeting = () => {
  const h = new Date().getHours();
  return h < 5 ? "Late night" : h < 11 ? "Good morning" : h < 17 ? "Good afternoon" : "Good evening";
};

export default function Hub() {
  const [profile] = useProfile();
  return (
    <div className="hub area-home">
      <PageHead eyebrow={fromISO(today()).toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long" })} title={`${greeting()}${profile.name ? `, ${profile.name}` : ""}`} right={<SyncBadge />} />
      <WeekBoard />
      <div className="hub-cols">
        <div className="stack hub-col"><WeightCard /><PlanCard /></div>
        <HabitsCard />
        <PortionsCard />
      </div>
    </div>
  );
}
