/* Which timed events of one day overlap another one? → Set of event keys */
export function overlaps(list) {
  const timed = list.filter((e) => e.start && e.end && e.end > e.start);
  const hit = new Set();
  timed.forEach((a, i) => timed.slice(i + 1).forEach((b) => { if (a.start < b.end && b.start < a.end) { hit.add(a.key); hit.add(b.key); } }));
  return hit;
}
/** start "08:15" + minutes → "09:15" (capped at 24:00) */
export const endOf = (start, min) => {
  const [h, m] = start.split(":").map(Number);
  const t = Math.min(1440, h * 60 + m + min);
  return `${String(Math.floor(t / 60)).padStart(2, "0")}:${String(t % 60).padStart(2, "0")}`;
};
