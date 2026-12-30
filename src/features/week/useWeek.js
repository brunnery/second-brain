/* All events of the coming weeks: the three calendars (via the server), training feed and study plan. */
import { useCallback, useEffect, useMemo, useState } from "react";
import { useLocal, useStore } from "../../lib/storage.js";
import { hub, signedIn } from "../../lib/cloud.js";
import { useUni } from "../hubStores.js";
import { today, addDays, weekStart } from "../../lib/dates.js";
import { sortEvents } from "./engine/ics.js";
import { endOf } from "./engine/overlap.js";

export const SOURCES = {
  personal: { name: "Personal", color: "var(--cal-personal)" },
  uni: { name: "Uni", color: "var(--cal-uni)" },
  work: { name: "Work", color: "var(--cal-work)" },
  training: { name: "Training", color: "var(--train)" },
  study: { name: "Study plan", color: "var(--mobility)" },
};
export const CALENDARS = ["personal", "uni", "work"];
/* iPhone calendars are shared one by one, so "personal" takes up to four links */
export const PERSONAL_SLOTS = ["personal", "personal2", "personal3", "personal4"];
export const sourceOf = (slot) => slot.replace(/\d$/, "");
export const slotName = (slot) => `${SOURCES[sourceOf(slot)].name}${/\d$/.test(slot) ? ` ${slot.slice(-1)}` : ""}`;

export function useWeekEvents() {
  const [cache, setCache] = useLocal("calendars", { at: 0, sources: [] });
  const [feed] = useStore("feed");
  const [uni] = useUni();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const reload = useCallback(async () => {
    if (!signedIn()) return;
    setBusy(true);
    const from = weekStart(today());
    try { const r = await hub({ action: "calendar", from, to: addDays(from, 55) }); setCache({ at: Date.now(), sources: r.sources }); setError(null); }
    catch (e) { setError(e.message); } finally { setBusy(false); }
  }, [setCache]);
  const old = Date.now() - cache.at > 15 * 60e3;
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { if (old) reload(); }, []);
  const events = useMemo(() => sortEvents([
    ...cache.sources.flatMap((s) => s.events.map((e) => ({ ...e, source: sourceOf(s.slot), key: `${s.slot}-${e.uid}-${e.date}` }))),
    ...feed.events.map((e) => ({ uid: e.uid, key: e.uid, source: "training", date: e.date, title: e.title.replace(/^\S+ /, ""), start: e.start || null, end: e.start ? endOf(e.start, e.minutes || 30) : null, allDay: !e.start })),
    ...uni.sessions.filter((s) => !s.done).map((s) => ({ uid: s.id, key: `study-${s.id}`, source: "study", date: s.date, title: [uni.semesters.flatMap((x) => x.courses || []).find((c) => c.id === s.course)?.name, s.text].filter(Boolean).join(": "), start: null, end: null, allDay: true })),
  ]), [cache.sources, feed.events, uni.sessions, uni.semesters]);
  return { events, sources: cache.sources, at: cache.at, busy, error, reload };
}
