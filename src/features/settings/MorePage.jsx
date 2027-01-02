import { useRef, useState } from "react";
import { Target, Scale, Cloud, Download, Upload, CalendarDays, Trash2, ChevronRight, Info, Copy, Clock, UtensilsCrossed, Bell, CloudSun, Wallet, Plane, ShoppingBag, ShoppingCart } from "lucide-react";
import { PageHead, Field, toast, TimeInput } from "../../components/ui.jsx";
import { go } from "../../app/router.js";
import { useProfile } from "../profile/store.js";
import { GOALS } from "../profile/goals.js";
import { fmtShort } from "../../lib/dates.js";
import GoalsSheet from "../profile/GoalsSheet.jsx";
import CalendarGrid from "./CalendarGrid.jsx";
import { useDesktop } from "../../lib/device.js";
import BodyView from "../body/BodyView.jsx";
import Portions from "../today/Portions.jsx";
import SyncPanel from "./SyncPanel.jsx";
import NotifyView from "../notify/NotifyView.jsx";
import { exportBackup, importBackup, downloadFile } from "../../lib/backup.js";
import { resetAll, getState } from "../../lib/storage.js";
import { buildIcs } from "../../lib/ics.js";
import { copyText } from "../../lib/device.js";
import { SUPABASE_URL } from "../../config.js";

function Row({ icon: Icon, title, sub, onClick }) {
  return (
    <button className="row" onClick={onClick}>
      <span className="icon-tile" style={{ "--tile": "var(--muted)" }}><Icon size={17} /></span>
      <div className="grow"><div style={{ fontWeight: 650 }}>{title}</div>{sub && <div className="meta">{sub}</div>}</div>
      <ChevronRight size={17} className="faint" />
    </button>
  );
}

function CalendarSection() {
  const [profile, setProfile] = useProfile();
  const [token, setToken] = useState("");
  const desktop = useDesktop();
  const url = `${SUPABASE_URL}/functions/v1/calendar?token=${token || "YOUR_FEED_TOKEN"}`;
  return (
    <div className="stack calendar-page">
      {desktop && <CalendarGrid />}
      <div className="stack">
      <div className="small muted">Your lifting sessions, runs and cardio (with times from Goals & setup → Setup) and your evening routines for the next 8 weeks — routines get a reminder at their time.</div>
      <Field label="Evening routine time"><TimeInput className="input" value={profile.routineTime} onChange={(e) => setProfile((p) => ({ ...p, routineTime: e.target.value }))} /></Field>
      <button className="btn primary" onClick={() => { downloadFile("second-brain.ics", buildIcs(getState("feed").events), "text/calendar"); toast("Calendar file downloaded — open it to import"); }}>
        <Download size={16} /> Download .ics (one-time import)
      </button>
      </div>
      <div className="divider" />
      <div className="stack">
      <div className="h3">Live subscription (auto-updates)</div>
      <div className="small muted">Needs the Supabase edge function from the README. Paste your FEED_TOKEN to build the link. iPhone: Settings → Apps → Calendar → Calendar Accounts → Add Account → Other → Add Subscribed Calendar → paste the link. The calendar refreshes by itself.</div>
      <input className="input" placeholder="FEED_TOKEN" value={token} onChange={(e) => setToken(e.target.value)} aria-label="Feed token" />
      <div className="code">{url}</div>
      <button className="btn" onClick={async () => toast((await copyText(url)) ? "Link copied" : "Copy failed — select the text")}><Copy size={16} /> Copy link</button>
      </div>
    </div>
  );
}

/* Backup file and reset — last part of More on the phone, own page on the laptop */
function DataSection() {
  const fileRef = useRef(null);
  return (
    <>
      <div className="card flush list">
        <Row icon={Download} title="Export backup" sub="All data as a JSON file" onClick={exportBackup} />
        <Row icon={Upload} title="Import backup" sub="Replaces current data" onClick={() => fileRef.current?.click()} />
        <input ref={fileRef} type="file" accept="application/json" hidden onChange={async (e) => {
          const file = e.target.files?.[0];
          e.target.value = "";
          if (!file || !window.confirm("Replace all current data with this backup?")) return;
          const r = await importBackup(file);
          toast(r.ok ? `Backup restored (${r.found.length} sections)` : r.error);
        }} />
      </div>

      <button className="btn danger" onClick={() => {
        if (!window.confirm("Delete ALL data on this device (and in the cloud on next sync)?")) return;
        if (!window.confirm("Really? This cannot be undone. Export a backup first if unsure.")) return;
        resetAll();
        toast("All data reset");
        go("home");
      }}><Trash2 size={16} /> Reset all data</button>
    </>
  );
}

export default function MorePage({ route }) {
  const [profile] = useProfile();
  const [goals, setGoals] = useState(false);
  const sub = route[0];

  if (sub === "body") return <><PageHead eyebrow="More" title="Body" /><BodyView /></>;
  if (sub === "portions") return <><PageHead eyebrow="More" title="Portions per box" /><div className="portions-page"><Portions phase={profile.goal === "cut" ? "cut" : "bulk"} /></div></>;
  if (sub === "goals") return <GoalsSheet page />;
  if (sub === "backup") return <><PageHead eyebrow="Settings" title="Backup" /><div className="stack backup-page"><DataSection /></div></>;
  if (sub === "sync") return <><PageHead eyebrow="More" title="Sync" /><div className="sync-page"><SyncPanel /></div></>;
  if (sub === "notify") return <><PageHead eyebrow="More" title="Notifications" /><NotifyView /></>;
  if (sub === "calendar") return <><PageHead eyebrow="More" title="Training plan as calendar" /><CalendarSection /></>;

  return (
    <div className="stack">
      <PageHead eyebrow="Settings" title="More" />
      <div className="card flush list">
        <Row icon={ShoppingCart} title="Groceries" sub="Weekly shopping list to tick off" onClick={() => go("groceries")} />
        <Row icon={CloudSun} title="Weather" sub="By the hour · motorbike yes or no" onClick={() => go("weather")} />
        <Row icon={Wallet} title="Money" sub="Main numbers from Money Desk" onClick={() => go("money")} />
        <Row icon={Plane} title="Travel" sub="Cheapest flights, Thursday to Sunday" onClick={() => go("travel")} />
        <Row icon={ShoppingBag} title="To buy" sub="Wish list with price check" onClick={() => go("buy")} />
      </div>
      <div className="card flush list">
        <Row icon={Target} title="Goals & setup" sub={`${GOALS[profile.goal].name}${profile.pendingGoal ? ` → ${GOALS[profile.pendingGoal.goal].name} ${fmtShort(profile.pendingGoal.from)}` : ""} · ${profile.daysPerWeek} days${profile.cardioMode === "program" ? " · cut plan cardio" : ""}`} onClick={() => setGoals(true)} />
        <Row icon={UtensilsCrossed} title="Portions" sub="Chicken · mince · rice · pasta per box" onClick={() => go("more/portions")} />
        <Row icon={Scale} title="Body weight" sub="Weigh-ins, 7-day average, trend" onClick={() => go("more/body")} />
        <Row icon={Cloud} title="Cloud sync" sub="iPhone · iPad · laptop" onClick={() => go("more/sync")} />
        <Row icon={Bell} title="Notifications" sub="Creatine · weigh-in · evening routine" onClick={() => go("more/notify")} />
        <Row icon={CalendarDays} title="Training plan as calendar" sub="Export or subscribe" onClick={() => go("more/calendar")} />
        <Row icon={Clock} title="Evening routines" sub="Schedule & programs" onClick={() => go("routines")} />
      </div>

      <DataSection />

      <div className="note xs"><Info size={14} /><span>Second Brain v2 · suggestions are rule-based (training science + nutrition guidelines), not medical advice. With back pain or new symptoms, check with a physio first.</span></div>
      {goals && <GoalsSheet onClose={() => setGoals(false)} />}
    </div>
  );
}
