/* Laptop "Plan feed" page: the next 8 weeks exactly as they go to Apple Calendar (the synced feed). */
import { useStore } from "../../lib/storage.js";
import { today, addDays, weekStart, weekDays, fromISO, isoWeek, WEEKDAYS } from "../../lib/dates.js";
import { go } from "../../app/router.js";

const KIND = { lift: ["var(--train)", (d) => `plan/training/${d}`], cardio: ["var(--cardio)", (d) => `plan/cardio/${d}`], routine: ["var(--mobility)", () => "routines"] };

export default function CalendarGrid({ weeks = 8 }) {
  const [feed] = useStore("feed");
  const now = today();
  const first = weekStart(now);
  return (
    <div className="cal">
      <div className="cal-row cal-names"><span />{WEEKDAYS.map((w) => <span key={w}>{w}</span>)}</div>
      {Array.from({ length: weeks }, (_, i) => addDays(first, i * 7)).map((ws) => (
        <div key={ws} className="cal-row">
          <span className="cal-week">{isoWeek(ws)}</span>
          {weekDays(ws).map((d) => (
            <div key={d} className="cal-day" data-today={d === now ? "1" : undefined} data-past={d < now ? "1" : undefined}>
              <b>{fromISO(d).getDate()}{fromISO(d).getDate() === 1 || d === first ? ` ${fromISO(d).toLocaleDateString("en-GB", { month: "short" })}` : ""}</b>
              {feed.events.filter((e) => e.date === d).sort((a, b) => ((a.start || "99") < (b.start || "99") ? -1 : 1)).map((e) => {
                const [color, to] = KIND[e.uid.split("-")[0]] || KIND.cardio;
                return <button key={e.uid} type="button" style={{ "--c": color }} title={e.title} onClick={() => go(to(d))}>{e.start && <span>{e.start}</span>} {e.title.replace(/^\S+ /, "").split(" · ").slice(0, 2).join(" · ")}</button>;
              })}
            </div>
          ))}
        </div>
      ))}
    </div>
  );
}
