/* Destinations with the cheapest Thursday-to-Sunday flights, checked every Sunday by the server. */
import { useState } from "react";
import { ExternalLink, Plane, Plus, RefreshCw } from "lucide-react";
import { PageHead, Sheet, Field, NumInput, Empty, toast } from "../../components/ui.jsx";
import { Sparkline } from "../../components/charts.jsx";
import { useTravel } from "../hubStores.js";
import { useWatch } from "./useWatch.js";
import { AIRPORTS } from "./airports.js";
import { uid } from "../../lib/uid.js";
import { fmtShort } from "../../lib/dates.js";
import { num } from "../../lib/format.js";

function DestinationSheet({ initial, onSave, onDelete, onClose }) {
  const [f, setF] = useState(initial);
  const pick = (name) => setF((x) => ({ ...x, name, code: AIRPORTS[name] || x.code }));
  const save = () => {
    if (!f.name.trim() || !/^[A-Z]{3}$/.test(f.code)) return toast("Needs a name and a 3-letter airport code");
    return onSave({ ...f, name: f.name.trim() });
  };
  return (
    <Sheet title={initial.name || "New destination"} onClose={onClose} area="money">
      <div className="stack">
        <Field label="Where"><input className="input" autoFocus={!initial.name} list="airports" value={f.name} onChange={(e) => pick(e.target.value)} placeholder="Lisbon" /></Field>
        <datalist id="airports">{Object.keys(AIRPORTS).map((a) => <option key={a} value={a} />)}</datalist>
        <div className="grid2">
          <Field label="Airport code"><input className="input" maxLength={3} value={f.code} onChange={(e) => setF({ ...f, code: e.target.value.toUpperCase() })} placeholder="LIS" /></Field>
          <Field label="Tell me below (CHF)"><NumInput value={f.target} onChange={(target) => setF({ ...f, target })} placeholder="optional" /></Field>
        </div>
        <Field label="Notes"><textarea className="input" value={f.note} onChange={(e) => setF({ ...f, note: e.target.value })} placeholder="Ideas, who comes along, best season" /></Field>
        <button className="btn primary" onClick={save}>Save</button>
        {onDelete && <button className="btn danger" onClick={onDelete}>Delete destination</button>}
      </div>
    </Sheet>
  );
}

function Destination({ d, w, onCheck, onEdit }) {
  const trips = w.latest?.data?.trips || [];
  const best = trips[0];
  const prev = w.points.length > 1 ? w.points[w.points.length - 2].price : null;
  const diff = best && prev != null ? best.price - prev : null;
  return (
    <section className="card stack" style={{ gap: 10 }}>
      <div className="between" style={{ alignItems: "flex-start" }}>
        <button type="button" className="card-link" style={{ flexDirection: "column", alignItems: "flex-start" }} onClick={onEdit}><span className="h2">{d.name}</span><span className="small muted">{d.code}{d.target ? ` · alert below CHF ${d.target}` : ""}</span></button>
        {best && <div style={{ textAlign: "right" }}><b className="big" style={{ fontSize: 26 }}>CHF {best.price}</b>
          <div className="small" style={{ color: diff < 0 ? "var(--good)" : diff > 0 ? "var(--bad)" : "var(--muted)" }}>{diff == null ? "return, per person" : diff === 0 ? "same as last check" : `CHF ${num(Math.abs(diff))} ${diff < 0 ? "cheaper" : "more"} than last check`}</div></div>}
      </div>
      {trips.length > 0 && <table className="fly"><tbody>{trips.slice(0, 3).map((t) => (
        <tr key={t.out}><td><b>{fmtShort(t.out)} – {fmtShort(t.back)}</b><span>Thu {t.outAt || ""} · Sun {t.backAt || ""}</span></td><td><span>{t.airline}</span><span>{t.stops ? `${t.stops} stop${t.stops > 1 ? "s" : ""}` : "nonstop"}</span></td><td><b>CHF {t.price}</b></td>
          <td>{t.url && <a href={t.url} target="_blank" rel="noreferrer" className="iconbtn sm" aria-label={`Open the flight on ${fmtShort(t.out)}`}><ExternalLink size={15} /></a>}</td></tr>))}</tbody></table>}
      {w.latest && !trips.length && <div className="small muted">{w.latest.data?.message}</div>}
      {!w.latest && <div className="small muted">Not checked yet.</div>}
      {d.note && <div className="small muted" style={{ whiteSpace: "pre-line" }}>{d.note}</div>}
      <div className="between">
        <span className="xs faint">{w.latest ? `Checked ${fmtShort(w.latest.checked_at.slice(0, 10))}` : ""}</span>
        <span className="hstack">{w.points.length > 1 && <Sparkline values={w.points.map((p) => p.price)} color="var(--money)" />}
          <button className="btn sm ghost" disabled={w.checking} onClick={onCheck}><RefreshCw size={14} className={w.checking ? "spin" : ""} /> {w.checking ? "Searching" : "Check now"}</button></span>
      </div>
    </section>
  );
}

export default function TravelPage() {
  const [travel, setTravel] = useTravel();
  const { of, check } = useWatch("flight");
  const [edit, setEdit] = useState(null);
  const best = (d) => of(d.id).latest?.data?.price ?? Infinity;
  const list = [...travel.destinations].sort((a, b) => best(a) - best(b) || (a.name < b.name ? -1 : 1));
  const save = (d) => {
    const old = travel.destinations.find((x) => x.id === d.id);
    // another airport = another price history
    const item = old && old.code !== d.code ? { ...d, id: uid() } : d;
    setTravel((t) => ({ ...t, destinations: old ? t.destinations.map((x) => (x.id === d.id ? item : x)) : [...t.destinations, item] }));
    setEdit(null);
  };
  return (
    <div className="stack area-money">
      <PageHead eyebrow={`From ${travel.origin} · Thursday to Sunday`} title="Travel" right={<button className="btn sm primary" onClick={() => setEdit({ id: uid(), name: "", code: "", target: null, note: "" })}><Plus size={15} /> Add</button>} />
      <div className="small muted">Every Sunday evening the app looks up the cheapest weekends of the next three months and sends you the top three.</div>
      {!list.length && <Empty><Plane size={22} /><br />Add the places you want to visit.</Empty>}
      <div className="hub-cards">{list.map((d) => <Destination key={d.id} d={d} w={of(d.id)} onCheck={() => check(d.id)} onEdit={() => setEdit(d)} />)}</div>
      {list.length > 0 && <div className="xs faint">Fares: whentofly / Kiwi.com, one adult, usually without checked bag. The seller confirms the final price.</div>}
      {edit && <DestinationSheet initial={edit} onSave={save} onClose={() => setEdit(null)}
        onDelete={travel.destinations.some((x) => x.id === edit.id) ? () => { const before = travel.destinations; setTravel((t) => ({ ...t, destinations: t.destinations.filter((x) => x.id !== edit.id) })); setEdit(null); toast("Destination deleted", () => setTravel((t) => ({ ...t, destinations: before }))); } : null} />}
    </div>
  );
}
