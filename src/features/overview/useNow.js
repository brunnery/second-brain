/* Current date and time, refreshed every minute so the picture and "past" marks stay right. */
import { useEffect, useState } from "react";
import { toISO } from "../../lib/dates.js";
const read = () => { const d = new Date(); return { date: toISO(d), hour: d.getHours(), clock: d.toTimeString().slice(0, 5) }; };
export function useNow() {
  const [now, setNow] = useState(read);
  useEffect(() => { const t = setInterval(() => setNow(read()), 60e3); return () => clearInterval(t); }, []);
  return now;
}
