/* Paste the read-only links of the three calendars. They are stored in their own locked table, not in the synced app data. */
import { useEffect, useState } from "react";
import { Check, Plus, Trash2 } from "lucide-react";
import { Sheet, Field, Note, toast } from "../../components/ui.jsx";
import { table, calendarOwner, signedIn } from "../../lib/cloud.js";
import { PERSONAL_SLOTS, SOURCES, sourceOf, slotName } from "./useWeek.js";
import { go } from "../../app/router.js";

const HOW = {
  personal: "iPhone Calendar app → Calendars → ⓘ next to the calendar → Public Calendar on → Share Link. Every calendar has its own link.",
  uni: "Outlook on the web (uni) → Settings → Calendar → Shared calendars → Publish a calendar → copy the ICS link.",
  work: "Outlook on the web (work) → the same way. If the option is missing, your company has turned it off.",
};
export default function CalendarLinks({ onClose, onSaved }) {
  const [saved, setSaved] = useState([]);
  const [draft, setDraft] = useState({});
  const [extra, setExtra] = useState(1); // how many personal fields are open
  const last = PERSONAL_SLOTS.reduce((n, s, i) => (saved.includes(s) ? i + 1 : n), 0);
  const open = Math.max(extra, last);
  const slots = [...PERSONAL_SLOTS.slice(0, open), "uni", "work"];
  useEffect(() => { if (signedIn()) table("calendar_sources?select=slot").then((r) => setSaved(r.map((x) => x.slot))).catch(() => {}); }, []);
  const save = async (slot) => {
    const url = (draft[slot] || "").trim().replace(/^webcals?:\/\//i, "https://");
    if (!/^https:\/\/\S+$/.test(url)) return toast("Paste the whole link");
    if (/\.html(\?|$)/i.test(url)) return toast("That is the HTML link. Please copy the ICS link.");
    try {
      await table("calendar_sources?on_conflict=user_id,slot", { method: "POST", headers: { Prefer: "resolution=merge-duplicates,return=minimal" }, body: JSON.stringify({ user_id: calendarOwner(), slot, url }) });
      setSaved((s) => [...new Set([...s, slot])]); setDraft((d) => ({ ...d, [slot]: "" })); toast(`${slotName(slot)} calendar connected`); onSaved();
    } catch (e) { toast(e.message); }
    return undefined;
  };
  const remove = async (slot) => {
    if (!window.confirm(`Disconnect the ${slotName(slot)} calendar?`)) return;
    try { await table(`calendar_sources?slot=eq.${slot}`, { method: "DELETE" }); setSaved((s) => s.filter((x) => x !== slot)); onSaved(); } catch (e) { toast(e.message); }
  };
  return (
    <Sheet title="Connect calendars" onClose={() => { if (!Object.values(draft).some((x) => x?.trim()) || window.confirm("A pasted link is not saved yet. Close anyway?")) onClose(); }}>
      <div className="stack">
        {!signedIn() && <Note color="var(--warn)">Sign in first: <button className="card-link" onClick={() => { onClose(); go("more/sync"); }}><u>Cloud sync</u></button></Note>}
        <div className="small muted">Read only. Anyone who has such a link can see that calendar, so paste it only here.</div>
        {slots.map((slot) => (
          <div key={slot} className="stack-sm"><Field label={<span className="hstack" style={{ gap: 6 }}><i className="src-dot" style={{ "--c": SOURCES[sourceOf(slot)].color }} />{slotName(slot)}{saved.includes(slot) && <span className="good hstack" style={{ gap: 3 }}><Check size={13} /> connected</span>}</span>} hint={HOW[slot] /* the extra personal fields need no second explanation */}>
            <div className="hstack">
              <input className="input grow" type="url" autoComplete="off" placeholder={saved.includes(slot) ? "Paste a new link to replace it" : "https://… or webcal://…"} value={draft[slot] || ""} onChange={(e) => setDraft((d) => ({ ...d, [slot]: e.target.value }))} aria-label={`${slotName(slot)} link`} />
              {draft[slot] ? <button className="btn primary" onClick={() => save(slot)}>Save</button>
                : saved.includes(slot) && <button className="iconbtn" aria-label={`Disconnect ${slot}`} onClick={() => remove(slot)}><Trash2 size={16} /></button>}
            </div>
          </Field>
          {slot === PERSONAL_SLOTS[open - 1] && open < PERSONAL_SLOTS.length && <button className="btn sm ghost" style={{ alignSelf: "flex-start" }} onClick={() => setExtra(open + 1)}><Plus size={14} /> Another iPhone calendar</button>}</div>
        ))}
      </div>
    </Sheet>
  );
}
