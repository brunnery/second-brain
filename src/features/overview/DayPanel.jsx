/* One day: picture with the motorbike verdict on top, the whole day as a timeline below. Used for today and tomorrow. */
import { useState } from "react";
import { BriefcaseBusiness, CalendarDays, ChefHat, ChevronRight, Dumbbell, Flame, GraduationCap, MapPin, Moon, Motorbike, Pill, Play, Scale, ShoppingCart, Snowflake, Utensils } from "lucide-react";
import Scene from "./Scene.jsx";
import { useCity } from "./useCity.js";
import { useTimeline } from "./useTimeline.js";
import { nowIndex } from "./engine/timeline.js";
import { CITIES } from "./engine/city.js";
import { Check, Chips, Sheet, toast } from "../../components/ui.jsx";
import StepPlayer from "../../components/StepPlayer.jsx";
import { routineSteps } from "../routines/RoutinesView.jsx";
import { CardioLogSheet } from "../cardio/CardioView.jsx";
import { workoutById } from "../cardio/data/cardio.js";
import { WeightSheet } from "../body/BodyView.jsx";
import { useBody, latestWeight } from "../body/store.js";
import GuideSheet from "../training/GuideSheet.jsx";
import { SlotSheet } from "../today/PlanSheets.jsx";
import { plannedLog } from "../today/useDay.js";
import { useWeather } from "../weather/useWeather.js";
import { rideDay } from "../weather/engine/ride.js";
import { SOURCES } from "../week/useWeek.js";
import { fromISO } from "../../lib/dates.js";
import { num } from "../../lib/format.js";
import { go } from "../../app/router.js";

const deg = (t) => (t == null ? "–" : `${Math.round(t)}°`);
const tone = (ok) => (ok == null ? "var(--faint)" : ok ? "var(--good)" : "var(--bad)");
const KIND = { weight: [Scale, "var(--food)"], creatine: [Pill, "var(--money)"], gym: [Dumbbell, "var(--train)"], cardio: [Flame, "var(--cardio)"], routine: [Moon, "var(--mobility)"], meal: [Utensils, "var(--food)"], prep: [ChefHat, "var(--food)"], shop: [ShoppingCart, "var(--food)"] };
const EVENT_ICON = { work: BriefcaseBusiness, uni: GraduationCap, study: GraduationCap };

function PictureSheet({ mode, choose, onClose }) {
  return (
    <Sheet title="Picture" onClose={onClose}><div className="stack">
      <Chips value={mode} onChange={async (m) => { const err = await choose(m); if (err) toast(err); else onClose(); }} options={[["auto", "Where I am"], ...Object.entries(CITIES).map(([k, c]) => [k, c.name])]} />
      <div className="small muted">“Where I am” asks for this device's location. Only the city's name is kept, on this device. In places without their own drawing you see the mountains.</div>
    </div></Sheet>
  );
}

/* the bike is on the road or parked in the picture; the two commutes are the bar below it */
function RideScene({ date, isToday, hour, extra }) {
  const { city, mode, choose } = useCity();
  const [pick, setPick] = useState(false);
  const away = isToday && city !== "zurich" && CITIES[city] ? CITIES[city] : null;
  const home = useWeather(), local = useWeather(away);
  const r = rideDay(home.days[date] || []);
  const at = isToday ? hour : 8;
  const cur = ((away ? local : home).days[date] || []).find((x) => x.h === at);
  return (
    <div className="day-scene">
      <div className="day-pic">
        <Scene hour={at} temp={cur?.temp} wet={(cur?.mm || 0) >= 0.1} ride={r.ok === true} city={city} />
        <div className="day-pic-text">
          <span className="day-name">{isToday ? "Today" : "Tomorrow"}</span>
          <span className="small">{fromISO(date).toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long" })}{cur ? `, ${deg(cur.temp)}` : ""}</span>
        </div>
        {isToday && <div className="day-pic-tools"><button type="button" className="chip" onClick={() => setPick(true)}><MapPin size={14} /> {CITIES[city]?.name || "Mountains"}</button>{extra}</div>}
      </div>
      <button type="button" className="ride-bar" style={{ "--v": tone(r.ok) }} onClick={() => go("weather")}>
        <span className="ride-word"><Motorbike size={20} /> {r.ok == null ? "No forecast yet" : r.ok ? "Bike day" : "Leave the bike"}{r.ice && <Snowflake size={15} color="var(--money)" aria-label="Watch for ice" />}</span>
        {r.parts.map((p) => <span key={p.key} className="ride-part" style={{ "--v": tone(p.ok) }}><i /><span>{p.from}–{p.to} h</span>{p.minTemp != null && <b>{deg(p.minTemp)}</b>}{p.prob != null && <span>{p.prob}% rain</span>}</span>)}
      </button>
      {pick && <PictureSheet mode={mode} choose={choose} onClose={() => setPick(false)} />}
    </div>
  );
}

function Row({ i, done, past, next, onTick, onOpen, open }) {
  const src = SOURCES[i.source];
  const [Icon, color] = i.kind === "event" ? [EVENT_ICON[i.source] || CalendarDays, src?.color] : KIND[i.kind];
  return (
    <li className="tl-row" style={{ "--accent": color }} data-kind={i.kind} data-done={done ? "1" : undefined} data-past={past ? "1" : undefined} data-next={next ? "1" : undefined}>
      <span className="tl-time">{i.at}{i.end && <small>{i.end}</small>}</span>
      <span className="tl-node"><Icon size={15} /></span>
      <button type="button" className="tl-body" aria-expanded={open} onClick={onOpen}>
        <b>{i.title}</b>{i.sub && !open && <small>{i.label ? `${i.label}: ` : ""}{i.sub}</small>}
        {open && (i.list ? <ul>{i.list.map((p) => <li key={p.name}>{p.name}{p.detail && <span>. {p.detail}</span>}</li>)}</ul> : <small>{i.label ? `${i.label}: ` : ""}{i.sub}</small>)}
      </button>
      {onTick && <Check on={done} label={`${i.title} done`} onClick={onTick} />}
    </li>
  );
}

export default function DayPanel({ date, isToday, hour, clock, events, extra = null }) {
  const t = useTimeline(date, events);
  const { x, rt } = t;
  const [body] = useBody();
  const last = latestWeight(body, null);
  const weightSub = x.kg != null ? `${num(x.kg, 1)} kg, tap to correct` : isToday ? `Tap to enter${last ? `, last ${num(last, 1)} kg` : ""}` : "";
  const [open, setOpen] = useState(null);
  const [sheet, setSheet] = useState(null);
  const close = () => setSheet(null);
  const at = isToday ? nowIndex(t.items, clock) : -1;
  const slot = sheet?.slot, w = slot ? workoutById(slot.workoutId) : null;
  const slotOf = (i) => t.slots.find((s) => s.key === i.slotKey);

  const tick = (i) => {
    if (i.kind === "weight") return setSheet({ name: "weight" });
    if (i.kind === "creatine") return x.toggleCreatine();
    if (i.kind === "gym") return x.toggleTrained();
    if (i.kind === "routine") return rt.toggle();
    if (i.kind === "shop") return t.toggleShop();
    if (i.kind === "cardio") return setSheet({ name: x.logs.length ? "logged" : "log", slot: slotOf(i) });
    return t.toggleRow(i.key);
  };
  const openRow = (i) => {
    if (i.kind === "weight") return isToday ? setSheet({ name: "weight" }) : undefined;
    if (i.kind === "gym") return setSheet({ name: "guide" });
    if (i.kind === "cardio") return setSheet({ name: "slot", slot: slotOf(i) });
    if (i.kind === "shop") return go("groceries");
    return setOpen(open === i.key ? null : i.key);
  };
  const anytime = [
    ["Food logged", x.foodLogged, x.toggleFood, "var(--good)"],
    ...(t.shopping ? [["Groceries", t.shopping.done, t.toggleShop, "var(--food)"]] : []),
  ];
  const nowLine = <li key="now" className="tl-now" aria-label={`Now ${clock}`}><span>{clock}</span><i /></li>;
  const rows = t.items.map((i, k) => (
    <Row key={i.key} i={i.kind === "weight" ? { ...i, sub: weightSub } : i} done={t.isDone(i)} past={isToday && k < at && !(i.end && i.end > clock)} next={k === at} open={open === i.key}
      onOpen={() => openRow(i)} onTick={isToday && i.kind !== "event" ? () => tick(i) : null} />
  ));
  if (isToday) rows.splice(at, 0, nowLine);

  return (
    <section className="day-panel" aria-label={isToday ? "Today" : "Tomorrow"}>
      <RideScene date={date} isToday={isToday} hour={hour} extra={extra} />
      {t.allDay.length > 0 && <div className="day-all">{t.allDay.map((e) => <span key={e.key}><i className="src-dot" style={{ "--c": SOURCES[e.source]?.color }} /> {e.title}</span>)}</div>}
      <ol className="tl">{rows}</ol>
      {isToday && <div className="day-any">{anytime.map(([label, on, fn, color]) => <div key={label} style={{ "--accent": color }}><Check on={!!on} label={label} onClick={fn} /><span>{label}</span></div>)}</div>}
      <button type="button" className="card-link day-foot" onClick={() => go(`plan/food/${date}`)}>{num(t.food.kcal)} kcal, {t.food.protein} g protein <ChevronRight size={14} /></button>
      {isToday && rt.routine && !rt.done && clock >= "19:00" && <button type="button" className="btn primary" style={{ "--accent": "var(--mobility)", margin: "0 16px 16px" }} onClick={() => setSheet({ name: "play" })}><Play size={15} /> Start {rt.routine.name}</button>}

      {sheet?.name === "guide" && <GuideSheet date={date} kind={x.kind} dayKey={x.day?.key} deload={!!t.pw?.deload} week={t.pw?.week} onClose={close} onWeek={() => { close(); go(`plan/training/${date}`); }} />}
      {sheet?.name === "slot" && slot && <SlotSheet slot={slot} onClose={close} />}
      {sheet?.name === "log" && w && <CardioLogSheet initial={plannedLog(slot, w, date)} onClose={close} />}
      {sheet?.name === "logged" && <Sheet title="Cardio is logged" area="cardio" onClose={close}><div className="stack">{x.logs.map((l) => <div key={l.id} className="between"><span>{l.note || workoutById(l.workoutId)?.name || "Cardio"}, {l.minutes} min</span><button type="button" className="btn sm danger" onClick={() => { x.deleteLog(l.id); close(); }}>Remove</button></div>)}</div></Sheet>}
      {sheet?.name === "weight" && <WeightSheet date={date} onClose={close} />}
      {sheet?.name === "play" && <StepPlayer title={rt.routine.name} color={rt.routine.color} steps={routineSteps(rt.routine)} onClose={close} onDone={() => rt.markDone(rt.routine.id)} />}
    </section>
  );
}
