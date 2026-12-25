/* More → Notifications: turn push on for this device, set the reminders. */
import { useEffect, useState } from "react";
import { Bell, BellOff, Send, Smartphone } from "lucide-react";
import { Field, Toggle, Chips, Note, toast, TimeInput } from "../../components/ui.jsx";
import { useNotify } from "./store.js";
import { NOTIFY_RULES, REPEAT_OPTIONS, WEEKDAYS, mergeNotify } from "./engine/reminders.js";
import { pushSupport, currentSubscription, enablePush, disablePush, sendTestPush } from "./client.js";
import { currentUserId } from "../../lib/sync.js";
import { go } from "../../app/router.js";

function DeviceCard() {
  const sup = pushSupport();
  const [sub, setSub] = useState(null);
  const [busy, setBusy] = useState(false);
  useEffect(() => { currentSubscription().then(setSub).catch(() => {}); }, []);

  const run = (fn, ok) => async () => {
    setBusy(true);
    try { const r = await fn(); ok?.(r); } catch (e) { toast(e.message); } finally { setBusy(false); }
  };

  if (!currentUserId()) return (
    <div className="card stack">
      <div className="small muted">Push needs Cloud sync — the server reads your ticks from there.</div>
      <button className="btn" onClick={() => go("more/sync")}>Open Cloud sync</button>
    </div>
  );
  if (sup.ios && !sup.standalone) return (
    <Note icon={Smartphone} color="var(--accent)">
      On iPhone, push only works from the Home Screen app: Safari → Share → “Add to Home Screen”, open Brain from there, then come back here.
    </Note>
  );
  if (!sup.hasApi) return <Note icon={BellOff} color="var(--muted)">This browser can't receive push notifications.</Note>;

  return (
    <div className="card stack">
      <div className="hstack" style={{ gap: 10 }}>
        <span className="icon-tile" style={{ "--tile": sub ? "var(--money)" : "var(--muted)" }}>{sub ? <Bell size={17} /> : <BellOff size={17} />}</span>
        <div className="grow">
          <div style={{ fontWeight: 650 }}>{sub ? "On for this device" : "Off on this device"}</div>
          <div className="meta">{sub ? "Reminders arrive even when the app is closed." : sup.permission === "denied" ? "Blocked — allow in iPhone Settings → Notifications → Brain." : "Tap to allow notifications."}</div>
        </div>
      </div>
      {sub ? (
        <div className="hstack" style={{ gap: 8 }}>
          <button className="btn primary grow" disabled={busy} onClick={run(sendTestPush, (r) => toast(r.sent ? "Test sent — check your lock screen" : "No device reached"))}><Send size={16} /> Send test</button>
          <button className="btn" disabled={busy} onClick={run(disablePush, () => { setSub(null); toast("Push turned off on this device"); })}>Turn off</button>
        </div>
      ) : (
        <button className="btn primary" disabled={busy} onClick={run(enablePush, (s) => { setSub(s); toast("Notifications on"); })}><Bell size={16} /> Turn on notifications</button>
      )}
    </div>
  );
}

function RuleCard({ id, rule, onChange }) {
  const meta = NOTIFY_RULES[id];
  return (
    <div className="card stack">
      <div className="hstack" style={{ gap: 10 }}>
        <div className="grow"><div className="h3">{meta.label}</div><div className="xs muted">{meta.hint}</div></div>
        <Toggle on={rule.on} label={`${meta.label} reminder`} onChange={(on) => onChange({ on })} />
      </div>
      {rule.on && (
        <>
          <div className="grid2">
            <Field label="From"><TimeInput className="input" value={rule.from} onChange={(e) => onChange({ from: e.target.value })} /></Field>
            <Field label="Until"><TimeInput className="input" value={rule.until} onChange={(e) => onChange({ until: e.target.value })} /></Field>
          </div>
          <Field label="Days">
            <Chips multi value={rule.days || [0, 1, 2, 3, 4, 5, 6]} onChange={(days) => onChange({ days: [...days].sort() })} options={WEEKDAYS.map((w, i) => [i, w])} />
          </Field>
          <Field label="Repeat every">
            <Chips value={rule.every} onChange={(every) => onChange({ every })} options={REPEAT_OPTIONS.map((m) => [m, m < 60 ? `${m} min` : `${m / 60} h`])} />
          </Field>
        </>
      )}
    </div>
  );
}

export default function NotifyView() {
  const [stored, setNotify] = useNotify();
  const cfg = mergeNotify(stored);
  const update = (id, patch) => setNotify((n) => {
    const m = mergeNotify(n);
    return { ...m, rules: { ...m.rules, [id]: { ...m.rules[id], ...patch } } };
  });
  return (
    <div className="stack notify-page" style={{ "--accent": "var(--train)" }}>
      <DeviceCard />
      <div className="small muted">Reminders repeat until you tick the item off in the app. The server checks every 5 minutes; changes here reach it with the next sync.</div>
      <div className="stack notify-rules">{Object.keys(NOTIFY_RULES).map((id) => <RuleCard key={id} id={id} rule={cfg.rules[id]} onChange={(p) => update(id, p)} />)}</div>
    </div>
  );
}
