/* Wish list with weekly price check. Shops that block automatic checks: type the price in now and then. */
import { useState } from "react";
import { ExternalLink, Plus, RefreshCw, ShoppingBag, Check, Undo2 } from "lucide-react";
import { PageHead, Sheet, Field, NumInput, Empty, toast } from "../../components/ui.jsx";
import { Sparkline } from "../../components/charts.jsx";
import { useBuy } from "../hubStores.js";
import { useWatch } from "../travel/useWatch.js";
import { uid } from "../../lib/uid.js";
import { today, fmtShort } from "../../lib/dates.js";
import { num } from "../../lib/format.js";

const price = (n, cur = "CHF") => `${cur} ${num(n, n % 1 ? 2 : 0)}`;

function ItemSheet({ initial, onSave, onDelete, onClose }) {
  const [f, setF] = useState(initial);
  const save = () => {
    if (!f.name.trim()) return toast("Give it a name");
    const url = (f.url || "").trim();
    if (url && !/^https:\/\/\S+\.\S+/.test(url)) return toast("The link must start with https://");
    return onSave({ ...f, name: f.name.trim(), url });
  };
  return (
    <Sheet title={initial.name || "New item"} onClose={onClose} area="food">
      <div className="stack">
        <Field label="What"><input className="input" autoFocus={!initial.name} value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} /></Field>
        <Field label="Link to the product page"><input className="input" type="url" value={f.url} onChange={(e) => setF({ ...f, url: e.target.value })} placeholder="https://" /></Field>
        <Field label="Tell me below (CHF)" hint="You always get a message when the price is lower than ever before."><NumInput value={f.target} onChange={(target) => setF({ ...f, target })} placeholder="optional" /></Field>
        <button className="btn primary" onClick={save}>Save</button>
        {onDelete && <button className="btn danger" onClick={onDelete}>Delete item</button>}
      </div>
    </Sheet>
  );
}
function PriceSheet({ item, onSave, onClose }) {
  const [v, setV] = useState(null);
  return <Sheet title={`Price of ${item.name}`} onClose={onClose} area="food"><div className="stack">
    <NumInput className="input big-num" autoFocus value={v} onChange={setV} placeholder="CHF" aria-label="Price in CHF" />
    <button className="btn primary" disabled={!v} onClick={() => onSave(v)}>Save today's price</button></div></Sheet>;
}

function Item({ it, w, onCheck, onEdit, onPrice, onBought }) {
  const auto = new Map(w.points.map((p) => [p.date, p.price]));
  for (const m of it.manual || []) if (!auto.has(m.date)) auto.set(m.date, m.price);
  const pts = [...auto].map(([date, p]) => ({ date, price: p })).sort((a, b) => (a.date < b.date ? -1 : 1));
  const now = pts[pts.length - 1], low = pts.length ? Math.min(...pts.map((p) => p.price)) : null;
  const cur = w.latest?.data?.currency || "CHF";
  const isLow = pts.length > 1 && now.price === low && pts.some((p) => p.price > low);
  const problem = w.latest && !["ok", "error"].includes(w.latest.status);
  return (
    <section className="card stack" style={{ gap: 10 }}>
      <div className="between" style={{ alignItems: "flex-start" }}>
        <button type="button" className="card-link" style={{ flexDirection: "column", alignItems: "flex-start", textAlign: "left" }} onClick={onEdit}><span className="h2">{it.name}</span><span className="small muted">{it.url ? new URL(it.url).hostname.replace(/^www\./, "") : "no link"}{it.target ? ` · alert below CHF ${it.target}` : ""}</span></button>
        {now && <div style={{ textAlign: "right", flex: "none" }}><b className="big" style={{ fontSize: 26 }}>{price(now.price, cur)}</b><div className="small muted">{isLow ? <span className="good">lowest so far</span> : pts.length > 1 ? `lowest ${price(low, cur)}` : `since ${fmtShort(now.date)}`}</div></div>}
      </div>
      {problem && <div className="small muted">{w.latest.data?.message} Type the price in when you see it.</div>}
      {w.latest?.status === "error" && <div className="small muted">The last check failed. It is tried again automatically.</div>}
      <div className="between wrap">
        <span className="hstack">{pts.length > 1 && <Sparkline values={pts.map((p) => p.price)} color="var(--food)" />}<span className="xs faint">{now ? fmtShort(now.date) : "No price yet"}</span></span>
        <span className="hstack" style={{ gap: 6 }}>
          {it.url && <a className="iconbtn sm" href={it.url} target="_blank" rel="noreferrer" aria-label={`Open ${it.name}`}><ExternalLink size={15} /></a>}
          {it.url && !problem && <button className="iconbtn sm" disabled={w.checking} aria-label="Check price now" onClick={onCheck}><RefreshCw size={15} className={w.checking ? "spin" : ""} /></button>}
          <button className="btn sm ghost" onClick={onPrice}>Enter price</button>
          <button className="btn sm ghost" onClick={onBought}><Check size={14} /> Bought</button>
        </span>
      </div>
    </section>
  );
}

export default function BuyPage() {
  const [buy, setBuy] = useBuy();
  const { of, check } = useWatch("price");
  const [edit, setEdit] = useState(null);
  const [pricing, setPricing] = useState(null);
  const patch = (id, p) => setBuy((b) => ({ ...b, items: b.items.map((x) => (x.id === id ? { ...x, ...p } : x)) }));
  const open = buy.items.filter((i) => !i.bought), bought = buy.items.filter((i) => i.bought);
  const save = (f) => {
    const old = buy.items.find((x) => x.id === f.id);
    // another link = another product page: check it as a new item, keep typed prices
    const item = old && old.url && old.url !== f.url ? { ...f, id: uid() } : f;
    setBuy((b) => ({ ...b, items: old ? b.items.map((x) => (x.id === f.id ? item : x)) : [...b.items, item] }));
    setEdit(null);
  };
  return (
    <div className="stack area-food">
      <PageHead eyebrow={`${open.length} on the list`} title="To buy" right={<button className="btn sm primary" onClick={() => setEdit({ id: uid(), name: "", url: "", target: null, manual: [], added: today() })}><Plus size={15} /> Add</button>} />
      <div className="small muted">Prices are checked every Sunday evening. A new lowest price comes as a notification.</div>
      {!open.length && <Empty><ShoppingBag size={22} /><br />Nothing on the list. Add something with its product link.</Empty>}
      <div className="hub-cards">{open.map((it) => <Item key={it.id} it={it} w={of(it.id)} onCheck={() => check(it.id)} onEdit={() => setEdit(it)} onPrice={() => setPricing(it)} onBought={() => { patch(it.id, { bought: today() }); toast(`${it.name} bought`, () => patch(it.id, { bought: null })); }} />)}</div>
      {bought.length > 0 && <div className="card flush list">{bought.map((it) => <div key={it.id} className="row"><Check size={16} className="good" /><div className="grow"><span>{it.name}</span><div className="meta">Bought {fmtShort(it.bought)}</div></div><button className="iconbtn sm bare" aria-label={`Put ${it.name} back on the list`} onClick={() => patch(it.id, { bought: null })}><Undo2 size={15} /></button></div>)}</div>}
      {edit && <ItemSheet initial={edit} onSave={save} onClose={() => setEdit(null)}
        onDelete={buy.items.some((x) => x.id === edit.id) ? () => { const before = buy.items; setBuy((b) => ({ ...b, items: b.items.filter((x) => x.id !== edit.id) })); setEdit(null); toast("Item deleted", () => setBuy((b) => ({ ...b, items: before }))); } : null} />}
      {pricing && <PriceSheet item={pricing} onClose={() => setPricing(null)} onSave={(p) => {
        const old = [...of(pricing.id).points, ...(pricing.manual || [])].map((x) => x.price);
        patch(pricing.id, { manual: [...(pricing.manual || []).filter((m) => m.date !== today()), { date: today(), price: p }] });
        toast(old.length && p < Math.min(...old) ? "Lowest price so far!" : "Price saved"); setPricing(null);
      }} />}
    </div>
  );
}
