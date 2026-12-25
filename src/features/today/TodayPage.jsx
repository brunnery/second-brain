/* The whole app, Nov 2026: today's lifting day + a done check, tonight's routine,
   creatine, body weight and optional manual cardio. Portions live under More.
   Dec 2026: the day strip on top lets you go back to earlier days of this week and fix or add things. */
import { useState } from "react";
import { Play, Check, Moon, Pill, Scale, Dumbbell, Flame, ChevronRight, Trash2, Utensils } from "lucide-react";
import { useTraining } from "../training/store.js";
import { useNutrition } from "../nutrition/store.js";
import { useCardio } from "../cardio/store.js";
import { useBody } from "../body/store.js";
import { TRAINING_KINDS, kindOfDay, kindForDate } from "../training/engine/kinds.js";
import { useProfile } from "../profile/store.js";
import { dayForDate } from "../training/engine/plan.js";
import { movingAverage } from "../nutrition/engine/nutrition.js";
import { CARDIO_TYPES, workoutById } from "../cardio/data/cardio.js";
import { useCardioWeek, timesFor } from "../coach.js";
import { WeekPlanSheet, SlotSheet } from "./PlanSheets.jsx";
import { CardioLogSheet, logSummary } from "../cardio/CardioView.jsx";
import { useRoutineToday, routineSteps } from "../routines/RoutinesView.jsx";
import { routineMinutes } from "../routines/programs.js";
import { WeightSheet } from "../body/BodyView.jsx";
import StepPlayer from "../../components/StepPlayer.jsx";
import WeekSheet from "./WeekSheet.jsx";
import Hub from "./Hub.jsx";
import { useDesktop } from "../../lib/device.js";
import GuideSheet from "../training/GuideSheet.jsx";
import { programWeek } from "../cardio/engine/program.js";
import { editableDays } from "./engine/week.js";
import { Check as CheckBox, Chips } from "../../components/ui.jsx";
import { Sparkline } from "../../components/charts.jsx";
import { SyncBadge } from "../settings/SyncPanel.jsx";
import { go } from "../../app/router.js";
import { today, weekStart, weekDays, addDays, fromISO, fmtShort } from "../../lib/dates.js";
import { num } from "../../lib/format.js";

const greeting = () => {
  const h = new Date().getHours();
  return h < 5 ? "Late night" : h < 11 ? "Good morning" : h < 17 ? "Good afternoon" : "Good evening";
};

function streakOf(map) {
  let s = 0;
  let d = map[today()] ? today() : addDays(today(), -1);
  while (map[d]) { s++; d = addDays(d, -1); }
  return s;
}

export default function TodayPage() {
  const [training, setTraining] = useTraining();
  const [nutrition, setNutrition] = useNutrition();
  const [cardio, setCardio] = useCardio();
  const [body] = useBody();
  const [profile] = useProfile();
  const [picked, setPicked] = useState(null); // null = today; else an earlier day of this week
  const desktop = useDesktop();
  const now = today();
  const editable = editableDays(now);
  const d = picked && editable.includes(picked) ? picked : now; // falls back to today after midnight / a new week
  const isToday = d === now;
  const rt = useRoutineToday(d);
  const [playing, setPlaying] = useState(false);
  const [sheet, setSheet] = useState(null);
  const [showHow, setShowHow] = useState(false); // planned cardio: description only after a tap
  const dayLabel = fromISO(d).toLocaleDateString("en-GB", { weekday: "long" });

  const day = dayForDate(training.plan, d, training.moves);
  // Cut plan: today's planned cardio from the program (auto-planner suggestions stay hidden as before)
  const cardioWeek = useCardioWeek(d);
  const plannedSlot = profile.cardioMode === "program" ? cardioWeek.find((s) => s.date === d && s.program && !cardio.skipped[s.key]) : null;
  const plannedW = plannedSlot ? workoutById(plannedSlot.workoutId) : null;
  const plannedAt = plannedSlot ? timesFor(profile, training.plan, training.moves, cardioWeek, d, cardio.skipped).starts[plannedSlot.key] : null;
  const checks = training.checks || {};
  const trainedOn = (iso) => !!checks[iso] || training.sessions.some((s) => s.date === iso && s.finishedAt);
  const trained = trainedOn(d);
  const toggleTrained = () => setTraining((t) => {
    if (t.kinds?.[d] === "none") { const k = { ...t.kinds }; delete k[d]; return { ...t, kinds: k } } // un-tick "none" → back to plan
    const c = { ...(t.checks || {}) };
    if (c[d]) delete c[d]; else c[d] = day?.id || true;
    return { ...t, checks: c };
  });
  const ws = weekStart(d);
  const planned = training.plan?.days.length || 0;
  const doneWeek = [0, 1, 2, 3, 4, 5, 6].filter((k) => trainedOn(addDays(ws, k))).length;

  const planKind = kindOfDay(day);
  const kind = kindForDate(training.kinds, d, day);
  const kindInfo = TRAINING_KINDS[kind];
  const noTraining = kind === "none";
  const trainingTicked = trained || noTraining;
  // "None" = deliberately no training today: counts as handled (ticked) but not as a training
  const pickKind = (k) => setTraining((t) => {
    const c = { ...(t.checks || {}) };
    if (k === "none") delete c[d];
    return { ...t, checks: c, kinds: { ...(t.kinds || {}), [d]: k } };
  });

  const pw = programWeek(d, profile.programStart || undefined); // cut-plan week (deload info for the session guide)
  const creatine = !!nutrition.creatine[d];
  const foodLogged = !!nutrition.foodLogged?.[d];
  const cardioToday = cardio.logs.filter((l) => l.date === d);
  const noCardio = (cardio.picks || {})[d] === "none";
  const cardioDone = cardioToday.length > 0 || noCardio;
  // "None" = deliberately no cardio today: ticked off, nothing logged. Tapping None again clears it.
  const setNoCardio = (on) => setCardio((c) => {
    const p = { ...(c.picks || {}) };
    if (on) p[d] = "none"; else delete p[d];
    return { ...c, picks: p };
  });
  const toggleCardio = () => (noCardio ? setNoCardio(false) : setSheet("cardio"));

  const weights = [...body.weights].sort((a, b) => (a.date < b.date ? -1 : 1));
  const avg = movingAverage(weights);
  const last = avg[avg.length - 1];
  const weighedToday = body.weights.some((w) => w.date === d);
  const dayKg = body.weights.find((w) => w.date === d)?.kg;

  const boxes = (
    <div className="stack area-home">
      <div className="page-head" style={{ marginBottom: 4 }}>
        <div>
          <div className="eyebrow">{fromISO(d).toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long" })}</div>
          <h1 className="title">{isToday ? `${greeting()}${profile.name ? `, ${profile.name}` : ""}` : `Editing ${dayLabel}`}</h1>
        </div>
        <SyncBadge />
      </div>

      {/* day strip: Mon–Sun of this week; earlier days can be opened and edited, future days are locked */}
      <div className="day-strip" role="tablist" aria-label="Day of this week">
        {weekDays(now).map((iso) => {
          const open = editable.includes(iso);
          return (
            <button key={iso} type="button" role="tab" className="day-pill" disabled={!open}
              aria-selected={iso === d} data-on={iso === d ? "1" : undefined} data-today={iso === now ? "1" : undefined}
              onClick={() => setPicked(iso === now ? null : iso)}>
              <span className="xs">{fromISO(iso).toLocaleDateString("en-GB", { weekday: "narrow" })}</span>
              <b>{fromISO(iso).getDate()}</b>
            </button>
          );
        })}
      </div>
      {!isToday && (
        <div className="card tight between small" style={{ borderColor: "var(--accent)" }}>
          <span>Changes go to <b>{dayLabel}</b>.</span>
          <button type="button" className="chip on" onClick={() => setPicked(null)}>Back to today</button>
        </div>
      )}

      {/* box 1 — training: pick what you did + one check */}
      <div className="card hero area-train stack" style={{ gap: 10 }}>
        <div className="hstack">
          <button className="hstack grow" style={{ background: "none", border: 0, color: "inherit", textAlign: "left", padding: 0, cursor: "pointer" }} onClick={() => setSheet(noTraining || !kindInfo ? "week" : "guide")} aria-label={noTraining || !kindInfo ? "Open this week" : "Open today's session"}>
          <span className="icon-tile"><Dumbbell size={18} /></span>
          <div className="grow">
            <div className="eyebrow">Training · {doneWeek}/{planned} this week <ChevronRight size={11} style={{ verticalAlign: -1 }} /></div>
            <div className="h2">{noTraining ? "No training" : kindInfo ? kindInfo.name : day ? `${day.name} day` : "Rest day"}</div>
            <div className="small muted">{noTraining ? "Rest day — ticked off." : kindInfo ? (kind === planKind ? day.focus : kindInfo.focus) : day ? day.focus : "Recover — or pick what you did."}</div>
          </div>
          </button>
          <button className="todo-check" onClick={toggleTrained} data-on={trainingTicked ? "1" : undefined} aria-pressed={trainingTicked} aria-label={trainingTicked ? "Training done" : "Mark training done"}>
            <Check size={22} strokeWidth={3} />
          </button>
        </div>
        <Chips value={kind} onChange={pickKind} options={[...Object.entries(TRAINING_KINDS).map(([k, t]) => [k, t.name]), ["none", "None"]]} />
      </div>

      {/* box 2 — cardio: the planned session (cut plan) or anything logged + one check */}
      <div className="card hero area-cardio stack" style={{ gap: 10 }}>
        <div className="hstack">
          <button className="hstack grow" style={{ background: "none", border: 0, color: "inherit", textAlign: "left", padding: 0, cursor: "pointer" }} onClick={() => setSheet("week")} aria-label="Open this week">
          <span className="icon-tile"><Flame size={18} /></span>
          <div className="grow">
            <div className="eyebrow">Cardio <ChevronRight size={11} style={{ verticalAlign: -1 }} /></div>
            <div className="h2">{noCardio ? "No cardio" : cardioToday.length ? `${cardioToday.length} session${cardioToday.length > 1 ? "s" : ""} done` : plannedW ? "Planned today" : "No session planned"}</div>
            <div className="small muted">{noCardio ? `Skipped ${isToday ? "today" : "that day"} — ticked off.` : cardioToday.length ? `${cardioToday.reduce((m, l) => m + (l.minutes || 0), 0)} min` : plannedW ? "See below — log it or None" : "Log one if you did, or None"}</div>
          </div>
          </button>
          <button className="todo-check" onClick={toggleCardio} data-on={cardioDone ? "1" : undefined} aria-pressed={cardioDone} aria-label={cardioDone ? "Cardio done" : "Mark cardio done"}>
            <Check size={22} strokeWidth={3} />
          </button>
        </div>
        {cardioToday.map((l) => (
          <div key={l.id} className="between small">
            <span><b>{l.quick ? l.note : `${CARDIO_TYPES[l.type]?.name}${l.note ? ` · ${l.note}` : ""}`}</b> <span className="xs muted">· {logSummary(l)}</span></span>
            <button className="iconbtn sm bare" aria-label="Delete cardio" onClick={() => setCardio((c) => ({ ...c, logs: c.logs.filter((x) => x.id !== l.id) }))}><Trash2 size={15} className="faint" /></button>
          </div>
        ))}
        {plannedW && !noCardio && !cardioToday.length && (
          <div className="card tight" style={{ background: "var(--surface)" }}>
            <button type="button" className="between" aria-expanded={showHow} onClick={() => setShowHow((v) => !v)}
              style={{ width: "100%", background: "none", border: 0, color: "inherit", textAlign: "left", padding: 0, cursor: "pointer", gap: 8 }}>
              <span>
                <span className="eyebrow" style={{ display: "block" }}>Plan · week {plannedSlot.program.week}{plannedSlot.program.deload ? " · deload" : ""} · {plannedAt}{plannedSlot.moved ? " · moved" : ""}</span>
                <span className="h3" style={{ display: "block" }}>{plannedW.name}</span>
              </span>
              <ChevronRight size={16} className="faint" style={{ flex: "none", transform: showHow ? "rotate(90deg)" : "none", transition: "transform .15s" }} />
            </button>
            {showHow && <div className="xs muted" style={{ marginTop: 6, whiteSpace: "pre-line" }}>{plannedW.how}</div>}
            <div className="hstack wrap" style={{ gap: 6, marginTop: 8 }}>
              <button type="button" className="btn sm primary" onClick={() => setSheet("planned")}><Check size={14} /> Log as planned</button>
              <button type="button" className="btn sm ghost" onClick={() => setSheet("slot")}>Move / change</button>
            </div>
          </div>
        )}
        <div className="chips">
          <button type="button" className="chip" onClick={() => { setNoCardio(false); setSheet("cardio"); }}>{plannedW ? "Log something else" : "Select training"} <ChevronRight size={12} /></button>
          <button type="button" className={`chip ${noCardio ? "on" : ""}`} aria-pressed={noCardio} onClick={() => setNoCardio(!noCardio)}>None</button>
          {profile.cardioMode === "program" && cardioWeek.some((s) => s.program) && <button type="button" className="chip" onClick={() => setSheet("weekplan")}>Week plan <ChevronRight size={12} /></button>}
        </div>
      </div>

      {/* evening routine */}
      <div className="card tight hstack area-mobility">
        <span className="icon-tile"><Moon size={18} /></span>
        <button className="grow" style={{ background: "none", border: 0, color: "inherit", textAlign: "left", padding: 0, cursor: "pointer" }} onClick={() => go("routines")}>
          <div className="eyebrow">{isToday ? `Tonight · ${profile.routineTime}` : `${dayLabel} evening`}</div>
          <div className="h3">{rt.routine ? rt.routine.name : "Rest evening"}</div>
          <div className="xs muted">{rt.routine ? `${routineMinutes(rt.routine)} min · ` : ""}{rt.streak} evening streak</div>
        </button>
        {isToday && rt.routine && !rt.done && <button className="btn sm primary" onClick={() => setPlaying(true)}><Play size={14} /> Start</button>}
        {/* rest evening = nothing to do, so it counts as ticked */}
        <CheckBox on={rt.done || !rt.routine} label={rt.routine ? "Routine done" : "Rest evening"} onClick={rt.routine ? rt.toggle : undefined} />
      </div>

      {/* creatine */}
      <div className="card tight between area-money">
        <span className="hstack small" style={{ gap: 8 }}><Pill size={16} color="var(--money)" /> Creatine 5 g <span className="xs muted">· {streakOf(nutrition.creatine)} day streak</span></span>
        <CheckBox on={creatine} label="Creatine taken" onClick={() => setNutrition((x) => ({ ...x, creatine: { ...x.creatine, [d]: !creatine } }))} />
      </div>

      {/* food logged — simple tick for now, details can come later */}
      <div className="card tight between" style={{ "--accent": "var(--good)" }}>
        <span className="hstack small" style={{ gap: 8 }}><Utensils size={16} color="var(--good)" /> Food logged <span className="xs muted">· {streakOf(nutrition.foodLogged || {})} day streak</span></span>
        <CheckBox on={foodLogged} label="Food logged" onClick={() => setNutrition((x) => ({ ...x, foodLogged: { ...(x.foodLogged || {}), [d]: !foodLogged } }))} />
      </div>

      {/* weight */}
      <div className="card tight hstack area-food">
        <span className="icon-tile" style={{ "--tile": "var(--food)" }}><Scale size={18} /></span>
        <button className="grow" style={{ background: "none", border: 0, color: "inherit", textAlign: "left", padding: 0, cursor: "pointer" }} onClick={() => go("more/body")}>
          <div className="eyebrow">Weight{isToday ? "" : ` · ${dayLabel}`}</div>
          <div className="h3">{!isToday ? (dayKg ? `${num(dayKg, 1)} kg` : "Not logged") : last ? `${num(last.kg, 1)} kg` : "No weigh-in yet"}</div>
          <div className="xs muted">{!isToday ? (dayKg ? "Tap ✓ to correct it" : `Tap ✓ to log it for ${dayLabel}`) : last ? `7-day avg ${num(last.avg, 1)} kg · ${fmtShort(last.date)}` : "Mornings, after the toilet"}</div>
        </button>
        {avg.length > 1 && <Sparkline values={avg.slice(-21).map((w) => w.avg)} color="var(--food)" />}
        {/* ticked once today's weight is logged; tap to log or correct it */}
        <CheckBox on={weighedToday} label={weighedToday ? "Weight logged — edit" : "Log weight"} onClick={() => setSheet("weight")} />
      </div>


      {playing && rt.routine && (
        <StepPlayer title={rt.routine.name} color={rt.routine.color} steps={routineSteps(rt.routine)} onClose={() => setPlaying(false)} onDone={() => rt.markDone(rt.routine.id)} />
      )}
      {sheet === "weight" && <WeightSheet date={d} onClose={() => setSheet(null)} />}
      {sheet === "cardio" && <CardioLogSheet initial={{ date: d }} onClose={() => setSheet(null)} />}
      {sheet === "weekplan" && <WeekPlanSheet iso={d} onClose={() => setSheet(null)} />}
      {sheet === "slot" && plannedSlot && <SlotSheet slot={plannedSlot} onClose={() => setSheet(null)} />}
      {sheet === "planned" && plannedW && <CardioLogSheet initial={{ date: d, type: plannedW.type, intent: plannedW.intent, minutes: plannedW.minutes, workoutId: plannedW.id, slotKey: plannedSlot.key, ...(plannedW.km ? { distance: plannedW.km } : {}) }} onClose={() => setSheet(null)} />}
      {sheet === "guide" && <GuideSheet date={d} kind={kind} dayKey={kind === planKind ? day?.key : null} deload={!!(profile.cardioMode === "program" && pw?.deload)} week={pw?.week} onClose={() => setSheet(null)} onWeek={() => setSheet("week")} />}
      {sheet === "week" && <WeekSheet onClose={() => setSheet(null)} onPick={(iso) => { setPicked(iso === now ? null : iso); setSheet(null); }} />}
    </div>
  );

  // laptop: same boxes on the left, dashboard on the right
  return desktop ? <div className="desk">{boxes}<Hub selected={d} onPick={setPicked} /></div> : boxes;
}
