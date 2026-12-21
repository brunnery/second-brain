/* Cut plan Jan–Jun: status, phases and the weekly template (Goals & setup → Cardio). */
import { CalendarDays } from "lucide-react";
import { Field } from "../../components/ui.jsx";
import { CARDIO_TYPES, workoutById } from "../cardio/data/cardio.js";
import { programWeek, programDays, dayTimes, PROGRAM_PHASES, PROGRAM_WEEKS, DEFAULT_PROGRAM_START, programEnd } from "../cardio/engine/program.js";
import { today, addDays, weekStart, daysBetween, fmtShort, WEEKDAYS } from "../../lib/dates.js";

const LIFT = ["Push", "Legs", "Pull", "Push", "Legs", "Pull", "–"];
const WHEN = { am: "before gym", post: "after lifting", long: "" };

export default function ProgramOverview({ p, set }) {
  const start = p.programStart || DEFAULT_PROGRAM_START;
  const now = programWeek(today(), start);
  const shown = now || programWeek(start, start);
  const shownWs = addDays(weekStart(start), (shown.week - 1) * 7);
  const days = programDays(shown);
  const timeOf = (d) => dayTimes({ hasLift: d.weekday < 6, profile: p, slots: [{ key: "x", when: d.when, minutes: workoutById(d.workoutId).minutes }] }).starts.x;
  const status = now
    ? `Week ${now.week} of ${PROGRAM_WEEKS} · Phase ${now.phase} (${PROGRAM_PHASES[now.phase].name})${now.deload ? " · deload" : ""}`
    : today() < start ? `Starts Mon ${fmtShort(start)} · in ${daysBetween(today(), start)} days` : `Finished ${fmtShort(programEnd(start))} — the auto planner is back`;

  return (
    <div className="stack">
      <div className="card tight">
        <div className="eyebrow">Cut plan Jan–Jun</div>
        <div className="h3">{status}</div>
        <div className="xs muted" style={{ marginTop: 4 }}>Running first · Stairmaster only hard · bike / incline walk for easy work · every 4th week lighter.</div>
      </div>

      <Field label="Start (Monday)">
        <input type="date" className="input" value={start} onChange={(e) => e.target.value && set({ programStart: weekStart(e.target.value) })} />
      </Field>

      <div className="stack-sm">
        {Object.entries(PROGRAM_PHASES).map(([k, ph]) => (
          <div key={k} className="card tight" style={shown.phase === Number(k) ? { borderColor: "var(--accent)" } : undefined}>
            <div className="between"><div className="h3">{k} · {ph.name}</div><span className="xs faint">weeks {ph.weeks}</span></div>
            <div className="xs muted" style={{ marginTop: 4 }}>{ph.blurb}</div>
          </div>
        ))}
      </div>

      <div className="h3"><CalendarDays size={15} style={{ verticalAlign: -2 }} /> {now ? "This week" : "Week 1"} · from {fmtShort(shownWs)}</div>
      <div className="card flush list">
        {days.map((d) => {
          const w = workoutById(d.workoutId);
          const t = CARDIO_TYPES[w.type];
          const time = timeOf(d);
          return (
            <div key={d.weekday} className="row" style={{ cursor: "default" }}>
              <span className="icon-tile" style={{ "--tile": t.color, fontSize: 11, fontWeight: 700 }}>{WEEKDAYS[d.weekday]}</span>
              <div className="grow">
                <div style={{ fontWeight: 650 }}>{w.name}</div>
                <div className="meta">{t.name} · {w.minutes} min · {LIFT[d.weekday] !== "–" ? `${LIFT[d.weekday]} day` : "rest from lifting"}</div>
              </div>
              <div className="xs faint" style={{ textAlign: "right" }}>{time}<br />{WHEN[d.when]}</div>
            </div>
          );
        })}
      </div>
      <div className="xs faint">Times come from Setup → Calendar times. Move, swap or skip single sessions on the Today page (Extra cardio → Week plan).</div>
    </div>
  );
}
