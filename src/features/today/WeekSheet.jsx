/* "This week" — Mon–Sun in one view: training, cardio, evening routine, creatine, weight.
   Opened from the Today boxes. Tap a past day (or today) to edit it on Today. */
import { Check, Flame, Moon, Pill, Scale, Dumbbell } from "lucide-react";
import { Sheet } from "../../components/ui.jsx";
import { useTraining } from "../training/store.js";
import { useCardio } from "../cardio/store.js";
import { useRoutines } from "../routines/store.js";
import { useNutrition } from "../nutrition/store.js";
import { useBody } from "../body/store.js";
import { TRAINING_KINDS } from "../training/engine/kinds.js";
import { CARDIO_TYPES } from "../cardio/data/cardio.js";
import { ROUTINES } from "../routines/programs.js";
import { weekOverview } from "./engine/week.js";
import { today, fromISO } from "../../lib/dates.js";
import { num } from "../../lib/format.js";

/* one line in a day card: coloured icon + text; done = full colour, otherwise grey */
function Line({ icon: Icon, color, done, children }) {
  return (
    <div className={`hstack small ${done ? "" : "muted"}`} style={{ gap: 6 }}>
      <Icon size={14} color={done ? color : "var(--faint)"} style={{ flexShrink: 0 }} />
      <span className="grow">{children}</span>
      {done && <Check size={14} color={color} strokeWidth={3} />}
    </div>
  );
}

export default function WeekSheet({ onClose, onPick }) {
  const [training] = useTraining();
  const [cardio] = useCardio();
  const [routines] = useRoutines();
  const [nutrition] = useNutrition();
  const [body] = useBody();
  const d = today();
  const week = weekOverview({ iso: d, training, cardioLogs: cardio.logs, cardioPicks: cardio.picks, routines, creatine: nutrition.creatine, weights: body.weights });

  const trained = week.filter((x) => x.done).length;
  const cardioMin = week.reduce((n, x) => n + x.cardio.reduce((m, l) => m + (l.minutes || 0), 0), 0);
  const cardioN = week.reduce((n, x) => n + x.cardio.length, 0);
  const rtDone = week.filter((x) => x.routine.done).length;
  const rtPlanned = week.filter((x) => x.routine.planned).length;
  const crea = week.filter((x) => x.creatine).length;
  const kgs = week.map((x) => x.weight).filter((k) => k != null);
  const avgKg = kgs.length ? kgs.reduce((a, b) => a + b, 0) / kgs.length : null;

  const status = (past, done) => (done ? "" : past ? " · missed" : " · planned");

  return (
    <Sheet title="This week" onClose={onClose} area="train">
      <div className="stack" style={{ gap: 8 }}>
        <div className="grid2" style={{ gap: 6 }}>
          <span className="badge" style={{ "--b": "var(--train)" }}><Dumbbell size={12} /> {trained} trainings</span>
          <span className="badge" style={{ "--b": "var(--cardio)" }}><Flame size={12} /> {cardioN} cardio · {cardioMin} min</span>
          <span className="badge" style={{ "--b": "var(--mobility)" }}><Moon size={12} /> {rtDone}/{rtPlanned} evenings</span>
          <span className="badge" style={{ "--b": "var(--money)" }}><Pill size={12} /> {crea}/7 creatine{avgKg ? ` · ⌀ ${num(avgKg, 1)} kg` : ""}</span>
        </div>

        {week.map((x) => {
          const past = x.date < d;
          const future = x.date > d;
          const kind = TRAINING_KINDS[x.kind]?.name;
          const rt = ROUTINES[x.routine.done] || ROUTINES[x.routine.planned];
          return (
            <div key={x.date} className={`card tight hstack ${!future && onPick ? "press" : ""}`} style={{ alignItems: "flex-start", ...(!future && onPick ? { cursor: "pointer" } : {}), ...(x.date === d ? { borderColor: "var(--train)" } : {}) }}
              {...(!future && onPick ? { role: "button", tabIndex: 0, "aria-label": `Edit ${fromISO(x.date).toLocaleDateString("en-GB", { weekday: "long" })}`, onClick: () => onPick(x.date), onKeyDown: (e) => { if (e.key === "Enter") onPick(x.date); } } : {})}>
              <div style={{ width: 40, flexShrink: 0 }}>
                <div className="eyebrow">{fromISO(x.date).toLocaleDateString("en-GB", { weekday: "short" })}</div>
                <div className="h3">{fromISO(x.date).getDate()}</div>
                {!future && onPick && <div className="xs accent" style={{ marginTop: 2 }}>Edit</div>}
              </div>
              <div className="grow stack" style={{ gap: 5 }}>
                {x.kind === "none" && !x.done
                  ? <Line icon={Dumbbell} color="var(--muted)" done>No training</Line>
                  : <Line icon={Dumbbell} color="var(--train)" done={x.done}>
                    {kind || (x.done ? "Training" : "Rest")}{kind ? status(past, x.done) : ""}
                  </Line>}
                {x.cardio.map((l) => (
                  <Line key={l.id} icon={Flame} color="var(--cardio)" done>
                    {l.quick ? l.note : `${CARDIO_TYPES[l.type]?.name || "Cardio"}${l.note ? ` · ${l.note}` : ""}`} <span className="xs muted">· {l.minutes} min</span>
                  </Line>
                ))}
                {x.noCardio && !x.cardio.length && <Line icon={Flame} color="var(--muted)" done>No cardio</Line>}
                {rt && (
                  <Line icon={Moon} color="var(--mobility)" done={!!x.routine.done}>
                    {rt.name}{status(past, x.routine.done)}
                  </Line>
                )}
                {!future && (
                  <div className="hstack xs muted" style={{ gap: 12 }}>
                    <span className="hstack" style={{ gap: 4 }}>
                      <Pill size={12} color={x.creatine ? "var(--money)" : "var(--faint)"} /> {x.creatine ? "Creatine ✓" : "No creatine"}
                    </span>
                    {x.weight != null && <span className="hstack" style={{ gap: 4 }}><Scale size={12} color="var(--food)" /> {num(x.weight, 1)} kg</span>}
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </Sheet>
  );
}
