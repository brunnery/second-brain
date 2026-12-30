/* Laptop start page: one look at every tab. The detailed day cards moved to "Day plan". */
import { useEffect } from "react";
import { ChevronRight } from "lucide-react";
import Scene from "./Scene.jsx";
import { useNow } from "./useNow.js";
import { Check, Ring } from "../../components/ui.jsx";
import { Sparkline } from "../../components/charts.jsx";
import { SyncBadge } from "../settings/SyncPanel.jsx";
import { useProfile } from "../profile/store.js";
import { useBody } from "../body/store.js";
import { useDay } from "../today/useDay.js";
import { useRoutineToday } from "../routines/RoutinesView.jsx";
import { TRAINING_KINDS } from "../training/engine/kinds.js";
import { foodDay, foodPhase } from "../nutrition/engine/foodWeek.js";
import { movingAverage } from "../nutrition/engine/nutrition.js";
import { useWeather } from "../weather/useWeather.js";
import { rideDay } from "../weather/engine/ride.js";
import { useWeekEvents, SOURCES } from "../week/useWeek.js";
import { useUni, useTravel, useBuy, useTodos, useMoneyKpi } from "../hubStores.js";
import { gradeStats } from "../uni/engine/uni.js";
import { weekTodos, weightChange } from "../progress/engine/progress.js";
import { currentPeriod } from "../money/engine/moneydesk.js";
import { useWatch } from "../travel/useWatch.js";
import { linkedFolder, folderReady, weeklyBackup } from "../../lib/folder.js";
import { addDays, weekStart, fromISO, fmtShort, daysBetween } from "../../lib/dates.js";
import { num, moneyShort } from "../../lib/format.js";
import { go } from "../../app/router.js";

const wd = (iso, style = "short") => fromISO(iso).toLocaleDateString("en-GB", { weekday: style });
const deg = (t) => (t == null ? "–" : `${Math.round(t)}°`);
const Tile = ({ to, title, area, span, right, children }) => (
  <section className={`ov-tile area-${area}`} style={{ "--span": span }}>
    <header><button type="button" className="card-link h2" onClick={() => go(to)}>{title} <ChevronRight size={16} /></button>{right && <span className="small muted">{right}</span>}</header>
    {children}
  </section>
);
const Hint = ({ children }) => <p className="ov-hint">{children}</p>;

function Hero({ now, hour, profile, wx }) {
  const hours = wx.days[now] || [];
  const r = rideDay(hours), cur = hours.find((x) => x.h === hour);
  const hello = hour < 5 ? "Late night" : hour < 11 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening";
  return (
    <section className="ov-hero">
      <Scene hour={hour} temp={cur?.temp} wet={(cur?.mm || 0) >= 0.1} ride={r.ok === true} />
      <div className="ov-hero-text">
        <div className="eyebrow">{fromISO(now).toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long" })}</div>
        <h1>{hello}{profile.name ? `, ${profile.name}` : ""}</h1>
        <button type="button" onClick={() => go("weather")}>
          {cur && <b>{deg(cur.temp)}</b>}
          <span>{r.ok == null ? "No forecast yet" : r.ok ? (r.ice ? "Bike day, but watch for ice" : "Bike day") : "Leave the bike at home"}<small>{r.ok === false ? r.why : r.ok ? `${deg(r.parts[0].minTemp)} in the morning, ${deg(r.parts[1].minTemp)} in the evening, dry` : wx.place.name}</small></span>
        </button>
      </div>
      <div className="ov-sync"><SyncBadge /></div>
    </section>
  );
}

function TodayTile({ now, clock, events }) {
  const x = useDay(now), rt = useRoutineToday(now);
  const list = events.filter((e) => e.date === now);
  const name = x.noTraining ? "No training" : TRAINING_KINDS[x.kind]?.name || x.day?.name;
  const cardio = x.logs.length > 0 || x.noCardio;
  const ticks = [
    [name || "Rest day", x.trained || x.noTraining, x.toggleTrained, "var(--train)"],
    ["Cardio", cardio, () => go("days"), "var(--cardio)"],
    ...(rt.routine ? [[rt.routine.name, rt.done, rt.toggle, "var(--mobility)"]] : []),
    ["Creatine", x.creatine, x.toggleCreatine, "var(--money)"], ["Food logged", x.foodLogged, x.toggleFood, "var(--good)"],
    ["Weight", x.kg != null, () => go("more/body"), "var(--food)"],
  ];
  return (
    <Tile to="days" title="Today" area="home" span={5} right={`${ticks.filter((t) => t[1]).length} of ${ticks.length} ticked`}>
      <div className="ov-ticks">{ticks.map(([label, on, fn, color]) => <div key={label} style={{ "--accent": color }}><Check on={!!on} label={label} onClick={fn} /><span>{label}</span></div>)}</div>
      {list.length ? <ul className="ov-list">{list.slice(0, 7).map((e) => <li key={e.key} data-past={e.end && e.end <= clock ? "1" : undefined}><i className="src-dot" style={{ "--c": SOURCES[e.source].color }} /><span className="ov-when">{e.start || (e.source === "study" ? "Study" : "All day")}</span><span className="truncate">{e.title}</span></li>)}{list.length > 7 && <li className="muted">and {list.length - 7} more</li>}</ul> : <Hint>Nothing in the calendar today.</Hint>}
    </Tile>
  );
}

function WeekTile({ now, events, wx, exams }) {
  const days = Array.from({ length: 7 }, (_, i) => addDays(now, i));
  const timed = (d) => events.filter((e) => e.date === d);
  const max = Math.max(4, ...days.map((d) => timed(d).length));
  return (
    <Tile to="week" title="Next 7 days" area="money" span={7} right={`${days.reduce((a, d) => a + timed(d).length, 0)} entries`}>
      <div className="ov-week">{days.map((d) => {
        const l = timed(d), r = wx.days[d] ? rideDay(wx.days[d]) : null, ex = exams.find((c) => c.exam === d);
        return <div key={d} data-today={d === now ? "1" : undefined}>
          <span className="ov-stack" role="img" aria-label={`${l.length} entries`}>{Object.keys(SOURCES).map((s) => { const n = l.filter((e) => e.source === s).length; return n ? <i key={s} title={`${SOURCES[s].name}: ${n}`} style={{ height: `${(n / max) * 100}%`, background: SOURCES[s].color }} /> : null; })}</span>
          <b>{wd(d)}</b><span className="xs muted">{fromISO(d).getDate()}</span>
          <span className="xs" style={{ color: !r || r.ok == null ? "var(--faint)" : r.ok ? "var(--good)" : "var(--bad)" }}>{!r || r.ok == null ? "–" : r.ok ? "Bike" : "No bike"}</span>
          {ex && <span className="xs warn">{ex.name}</span>}
        </div>; })}</div>
      <div className="ov-legend">{Object.values(SOURCES).map((s) => <span key={s.name}><i className="src-dot" style={{ "--c": s.color }} /> {s.name}</span>)}</div>
    </Tile>
  );
}

function UniTile({ now, uni, exams }) {
  const next = exams[0], ses = next ? uni.sessions.filter((s) => s.course === next.id) : [], done = ses.filter((s) => s.done).length;
  const g = gradeStats(uni.semesters, uni.target);
  return (
    <Tile to="uni/semester" title="Uni" area="food" span={4} right={g.avg ? `Average ${g.avg.toFixed(2)}` : `${num(g.earned)} of ${num(uni.totalEcts)} ECTS`}>
      {next ? <div className="hstack" style={{ gap: 18 }}>
        <Ring value={done} max={ses.length || 1} size={104} color="var(--food)"><div><b className="big" style={{ fontSize: 30 }}>{daysBetween(now, next.exam)}</b><div className="xs muted">days</div></div></Ring>
        <div className="grow"><div className="h3">{next.name}</div><div className="small muted">{fmtShort(next.exam)}{ses.length ? `, ${done} of ${ses.length} sessions done` : ""}</div>
          {exams.slice(1, 3).map((c) => <div key={c.id} className="small" style={{ marginTop: 6 }}>{c.name} <span className="muted">in {daysBetween(now, c.exam)} days</span></div>)}</div>
      </div> : <Hint>No exam ahead. Add dates under Uni.</Hint>}
    </Tile>
  );
}

function ProgressTile({ now }) {
  const [body] = useBody();
  const [todos, setTodos] = useTodos();
  const ws = weekStart(now), t = weekTodos(todos.items, ws, now), ch = weightChange(body.weights, ws);
  const avg = movingAverage([...body.weights].sort((a, b) => (a.date < b.date ? -1 : 1))).slice(-42), last = avg[avg.length - 1];
  return (
    <Tile to="progress" title="Progress" area="train" span={4} right={t.total ? `${t.done.length} of ${t.total} to-dos` : null}>
      {last ? <div className="between"><div><b className="big" style={{ fontSize: 30 }}>{num(last.avg, 1)} kg</b><div className="small muted">{ch ? `${ch.kg > 0 ? "+" : "−"}${num(Math.abs(ch.kg), 1)} kg to last week` : "7-day average"}</div></div><Sparkline values={avg.map((w) => w.avg)} color="var(--food)" width={130} height={46} /></div> : <Hint>No weigh-in yet.</Hint>}
      {t.open.slice(0, 3).map((x) => <div key={x.id} className="ov-todo"><Check on={false} label={x.text} onClick={() => setTodos((s) => ({ ...s, items: s.items.map((y) => (y.id === x.id ? { ...y, done: now } : y)) }))} /><span className="truncate">{x.text}</span></div>)}
      {!t.open.length && <Hint>{t.total ? "All to-dos done." : "No open to-dos."}</Hint>}
    </Tile>
  );
}

function MoneyTile({ now }) {
  const [kpi] = useMoneyKpi();
  const p = currentPeriod(kpi.periods, now);
  return (
    <Tile to="money" title="Money" area="money" span={4} right={p ? `until ${fmtShort(p.end)}` : null}>
      {p ? <><div><b className="big" style={{ fontSize: 30, color: p.leftEnd < 0 ? "var(--bad)" : undefined }}>{moneyShort(p.leftEnd)}</b><div className="small muted">left at the end of the period</div></div>
        <div className="ov-split" role="img" aria-label="Paid, still to pay, left"><i style={{ flex: p.spent, "--c": "var(--faint)" }} /><i style={{ flex: p.open, "--c": "var(--warn)" }} /><i style={{ flex: Math.max(0, p.leftEnd), "--c": "var(--money)" }} /></div>
        <div className="ov-legend"><span><i className="src-dot" style={{ "--c": "var(--faint)" }} /> Paid {moneyShort(p.spent)}</span><span><i className="src-dot" style={{ "--c": "var(--warn)" }} /> To pay {moneyShort(p.open)}</span></div></>
        : <Hint>Choose your Money Desk file once under Money.</Hint>}
    </Tile>
  );
}

function TravelTile() {
  const [travel] = useTravel();
  const { of } = useWatch("flight");
  const list = travel.destinations.map((d) => ({ ...d, trip: of(d.id).latest?.data?.trips?.[0] })).sort((a, b) => (a.trip?.price ?? 1e9) - (b.trip?.price ?? 1e9));
  return (
    <Tile to="travel" title="Travel" area="money" span={5} right="Thursday to Sunday">
      {list.length ? <ul className="ov-rows">{list.slice(0, 4).map((d) => <li key={d.id}><b>{d.name}</b><span className="muted">{d.trip ? `${fmtShort(d.trip.out)} – ${fmtShort(d.trip.back)}` : "not checked yet"}</span><b>{d.trip ? `CHF ${d.trip.price}` : ""}</b></li>)}</ul> : <Hint>Add places you want to see.</Hint>}
    </Tile>
  );
}
function BuyTile() {
  const [buy] = useBuy();
  const { of } = useWatch("price");
  const list = buy.items.filter((i) => !i.bought).map((i) => { const p = [...of(i.id).points, ...(i.manual || [])].sort((a, b) => (a.date < b.date ? -1 : 1)); const n = p[p.length - 1]?.price; return { ...i, now: n, low: p.length > 1 && n === Math.min(...p.map((x) => x.price)) && p.some((x) => x.price > n) }; });
  return (
    <Tile to="buy" title="To buy" area="food" span={4} right={list.length ? `${list.length} on the list` : null}>
      {list.length ? <ul className="ov-rows">{list.slice(0, 4).map((i) => <li key={i.id}><b className="truncate">{i.name}</b><span className="good">{i.low ? "lowest" : ""}</span><b>{i.now ? `CHF ${num(i.now, i.now % 1 ? 2 : 0)}` : "–"}</b></li>)}</ul> : <Hint>Your wish list is empty.</Hint>}
    </Tile>
  );
}
function FoodTile({ now, profile }) {
  const f = foodDay(now, foodPhase(profile));
  return (
    <Tile to={`plan/food/${now}`} title="Food" area="food" span={3} right={`${f.protein} g protein`}>
      <ul className="ov-food">{f.eat.slice(0, 5).map((m, i) => <li key={i}><span className="muted">{m.when}</span> {m.name}</li>)}</ul>
    </Tile>
  );
}

export default function Overview() {
  const [profile] = useProfile();
  const [uni] = useUni();
  const wx = useWeather();
  const { events } = useWeekEvents();
  const { date: now, hour, clock } = useNow();
  const exams = uni.semesters.flatMap((s) => s.courses || []).filter((c) => c.exam >= now).sort((a, b) => (a.exam < b.exam ? -1 : 1));
  // linked folder: one backup a week, silently
  useEffect(() => { linkedFolder().then(async (h) => { if (await folderReady(h)) await weeklyBackup(h); }).catch(() => {}); }, []);
  return (
    <div className="overview area-home">
      <Hero now={now} hour={hour} profile={profile} wx={wx} />
      <div className="ov-grid">
        <TodayTile now={now} clock={clock} events={events} />
        <WeekTile now={now} events={events} wx={wx} exams={exams} />
        <UniTile now={now} uni={uni} exams={exams} />
        <ProgressTile now={now} />
        <MoneyTile now={now} />
        <TravelTile />
        <BuyTile />
        <FoodTile now={now} profile={profile} />
      </div>
    </div>
  );
}
