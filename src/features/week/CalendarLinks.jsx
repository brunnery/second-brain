/* Paste the read-only links of the three calendars. They are stored in their own locked table, not in the synced app data. */
import { useEffect, useState } from "react";
import { Check, Link2, Trash2 } from "lucide-react";
import { Sheet, Field, Note, toast } from "../../components/ui.jsx";
import { table, calendarOwner, signedIn } from "../../lib/cloud.js";
import { CALENDARS, SOURCES } from "./useWeek.js";
import { go } from "../../app/router.js";

const HOW = {
  personal: "iPhone Calendar app → Calendars → ⓘ next to your calendar → Public Calendar on → Share Link.",
  uni: "Outlook on the web (uni) → Settings → Calendar → Shared calendars → Publish a calendar → copy the ICS link.",
  work: "Outlook on the web (work) → the same way. If the option is missing, your company has turned it off.",
};
export default function CalendarLinks({ onClose, onSaved }) {
  const [saved, setSaved] = useState([]);
  const [draft, setDraft] = useState({});
  useEffect(() => { if (signedIn()) table("calendar_sources?select=slot").then((r) => setSaved(r.map((x) => x.slot))).catch(() => {}); }, []);
  const save = async (slot) => {
    const url = (draft[slot] || "").trim().replace(/^webcals?:\/\//i, "https://");
    if (!/^https:\/\/\S+$/.test(url)) return toast("Paste the whole link");
    if (/\.html(\?|$)/i.test(url)) return toast("That is the HTML link. Please copy the ICS link.");
    try {
      await table("calendar_sources?on_conflict=user_id,slot", { method: "POST", headers: { Prefer: "resolution=merge-duplicates,return=minimal" }, body: JSON.stringify({ user_id: calendarOwner(), slot, url }) });
      setSaved((s) => [...new Set([...s, slot])]); setDraft((d) => ({ ...d, [slot]: "" })); toast(`${SOURCES[slot].name} calendar connected`); onSaved();
    } catch (e) { toast(e.message); }
    return undefined;
  };
  const remove = async (slot) => {
    if (!window.confirm(`Disconnect the ${SOURCES[slot].name} calendar?`)) return;
    try { await table(`calendar_sources?slot=eq.${slot}`, { method: "DELETE" }); setSaved((s) => s.filter((x) => x !== slot)); onSaved(); } catch (e) { toast(e.message); }
  };
  return (
    <Sheet title="Connect calendars" onClose={onClose}>
      <div className="stack">
        {!signedIn() && <Note color="var(--warn)">Sign in first: <button className="card-link" onClick={() => { onClose(); go("more/sync"); }}><u>Cloud sync</u></button></Note>}
        <div className="small muted">Read only. Anyone who has such a link can see that calendar, so paste it only here.</div>
        {CALENDARS.map((slot) => (
          <Field key={slot} label={<span className="hstack" style={{ gap: 6 }}><i className="src-dot" style={{ "--c": SOURCES[slot].color }} />{SOURCES[slot].name}{saved.includes(slot) && <span className="good hstack" style={{ gap: 3 }}><Check size={13} /> connected</span>}</span>} hint={HOW[slot]}>
            <div className="hstack">
              <input className="input grow" type="url" autoComplete="off" placeholder={saved.includes(slot) ? "Paste a new link to replace it" : "https://… or webcal://…"} value={draft[slot] || ""} onChange={(e) => setDraft((d) => ({ ...d, [slot]: e.target.value }))} aria-label={`${SOURCES[slot].name} link`} />
              {draft[slot] ? <button className="iconbtn" aria-label={`Save ${slot}`} onClick={() => save(slot)}><Link2 size={17} /></button>
                : saved.includes(slot) && <button className="iconbtn" aria-label={`Disconnect ${slot}`} onClick={() => remove(slot)}><Trash2 size={16} /></button>}
            </div>
          </Field>
        ))}
      </div>
    </Sheet>
  );
}
