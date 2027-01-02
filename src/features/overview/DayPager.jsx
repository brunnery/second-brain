/* Phone: today and tomorrow next to each other, swipe or tap to change. The height follows the visible day. */
import { useEffect, useRef, useState } from "react";
import DayPanel from "./DayPanel.jsx";
import { useNow } from "./useNow.js";
import { useWeekEvents } from "../week/useWeek.js";
import { Seg } from "../../components/ui.jsx";
import { addDays } from "../../lib/dates.js";

export default function DayPager() {
  const { date, hour, clock } = useNow();
  const { events } = useWeekEvents();
  const box = useRef(null);
  const [page, setPage] = useState(0);
  useEffect(() => {
    const el = box.current, panel = el.children[page];
    const fit = () => { el.style.height = `${panel.offsetHeight}px`; };
    const o = new ResizeObserver(fit);
    o.observe(panel); fit();
    return () => o.disconnect();
  }, [page]);
  const show = (p) => box.current.scrollTo({ left: p * box.current.clientWidth, behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
  return (
    <div className="stack">
      <Seg value={page} onChange={show} options={[[0, "Today"], [1, "Tomorrow"]]} />
      <div className="day-pager" ref={box} onScroll={(e) => { const p = Math.round(e.currentTarget.scrollLeft / e.currentTarget.clientWidth); if (p !== page) setPage(p); }}>
        <div><DayPanel key={date} date={date} isToday hour={hour} clock={clock} events={events} /></div>
        <div><DayPanel key={addDays(date, 1)} date={addDays(date, 1)} hour={hour} clock={clock} events={events} /></div>
      </div>
    </div>
  );
}
