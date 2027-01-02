/* Weekly groceries: tick off in the shop; tap an item for brand, store and label values. */
import { useState } from "react";
import { Camera, Plus, RotateCcw } from "lucide-react";
import { PageHead, Sheet, Field, NumInput, Check, Chips, Seg, Bar, Toggle, toast } from "../../components/ui.jsx";
import { useGroceries } from "./groceryStore.js";
import { GROCERY_CATS } from "./data/groceries.js";
import { groceryWeek, labelCount, groupGroceries, toggleItem, toggleDone, resetWeek } from "./engine/groceries.js";
import { foodPhase, weekAverage } from "./engine/foodWeek.js";
import StorageGuide from "./StorageGuide.jsx";
import { useLabelScan, ScanStatus } from "./ScanLabel.jsx";
import { useProfile } from "../profile/store.js";
import { useTargets, useFoodWeek } from "../coach.js";
import { useLocal } from "../../lib/storage.js";
import { today, weekStart, addDays, fmtShort } from "../../lib/dates.js";
import { uid } from "../../lib/uid.js";
import { num } from "../../lib/format.js";

const STORES = ["Migros", "Coop", "Aldi", "Lidl", "Denner"];
const dec = (n) => num(n, n % 1 ? 1 : 0);

function ItemSheet({ initial, stores, onSave, onDelete, onClose }) {
  const [f, setF] = useState(initial);
  const set = (k) => (v) => setF((x) => ({ ...x, [k]: v }));
  const label = (k) => (v) => setF((x) => ({ ...x, [k]: v, exact: true })); // typed values come from the pack
  const scan = useLabelScan((r) => {
    if (!r?.found.length) return;
    if (r.basis === "portion") { toast("That was the portion column. Type in the values per 100 g."); return; }
    setF((x) => ({ ...x, kcal: r.kcal ?? x.kcal, p: r.p ?? x.p, exact: r.kcal != null && r.p != null }));
  });
  const save = () => {
    if (!f.name.trim()) return toast("Give it a name");
    return onSave({ ...f, name: f.name.trim(), buy: f.buy.trim(), brand: f.brand.trim(), store: f.store.trim() });
  };
  return (
    <Sheet title={initial.name || "New item"} onClose={onClose} area="food">
      <div className="stack">
        <Field label="What"><input className="input" autoFocus={!initial.name} value={f.name} onChange={(e) => set("name")(e.target.value)} /></Field>
        <div className="grid2">
          <Field label="Buy"><input className="input" value={f.buy} onChange={(e) => set("buy")(e.target.value)} placeholder="e.g. 2 × 500 g" /></Field>
          <Field label="Brand"><input className="input" value={f.brand} onChange={(e) => set("brand")(e.target.value)} placeholder="optional" /></Field>
        </div>
        <Field label="Store">
          <input className="input" value={f.store} onChange={(e) => set("store")(e.target.value)} placeholder="optional" />
          <div style={{ marginTop: 8 }}><Chips value={f.store} onChange={(s) => set("store")(s === f.store ? "" : s)} options={stores.map((s) => [s, s])} /></div>
        </Field>
        <div className="grid2">
          <Field label="kcal per 100 g"><NumInput value={f.kcal} onChange={label("kcal")} /></Field>
          <Field label="Protein per 100 g"><NumInput value={f.p} onChange={label("p")} /></Field>
        </div>
        {scan.input}
        <button className="btn" disabled={scan.busy} onClick={scan.open}><Camera size={16} /> Fill from label photo</button>
        <ScanStatus scan={scan} />
        <div className="between small"><span>Exact values from the pack</span><Toggle on={f.exact} onChange={set("exact")} label="Exact values from the pack" /></div>
        <Field label="Group"><Chips value={f.staple ? "staple" : f.cat} onChange={(c) => setF((x) => ({ ...x, cat: c, staple: c === "staple" }))} options={Object.entries(GROCERY_CATS)} /></Field>
        <button className="btn primary" onClick={save}>Save</button>
        {onDelete && <button className="btn danger" onClick={onDelete}>Delete item</button>}
      </div>
    </Sheet>
  );
}

function Item({ it, on, onTick, onEdit }) {
  return (
    <div className="row groc-row" data-on={on ? "1" : undefined}>
      <Check on={on} label={it.name} onClick={onTick} />
      <button type="button" className="groc-open" aria-label={`Edit ${it.name}`} onClick={onEdit}>
        <span className="grow"><span className="groc-name">{it.name}</span><span className="meta">{[it.buy, it.brand, it.store].filter(Boolean).join(" · ")}</span></span>
        {it.kcal != null && <span className="groc-val">{it.exact ? "" : "~"}{num(it.kcal)} kcal<br />{it.exact ? "" : "~"}{dec(it.p || 0)} g protein</span>}
      </button>
    </div>
  );
}

export default function GroceryPage() {
  const [g, setG] = useGroceries();
  const [profile] = useProfile();
  const now = today();
  const { cutStart } = foodPhase(profile);
  // the list is the cut food, so compare it with the cut target even on the weekend before
  const from = cutStart && cutStart > now ? cutStart : now;
  const target = useTargets({ goal: "cut", iso: from });
  const avg = weekAverage(useFoodWeek(from, "cut"));
  const [by, setBy] = useLocal("groceries.by", "cat");
  const [edit, setEdit] = useState(null);
  const w = groceryWeek(g, now), m = labelCount(g.items);
  const used = [...new Set(g.items.map((i) => i.store).filter(Boolean))];
  const ws = weekStart(now);
  const save = (f) => { setG((x) => ({ ...x, items: x.items.some((i) => i.id === f.id) ? x.items.map((i) => (i.id === f.id ? f : i)) : [...x.items, f] })); setEdit(null); };
  const remove = (id) => { const before = g.items; setG((x) => ({ ...x, items: x.items.filter((i) => i.id !== id) })); setEdit(null); toast("Item deleted", () => setG((x) => ({ ...x, items: before }))); };
  const reset = () => { const before = g; setG((x) => resetWeek(x, now)); toast("Ticks cleared", () => setG((x) => ({ ...x, ticks: before.ticks, done: before.done }))); };

  return (
    <div className="stack area-food">
      <PageHead eyebrow={`Week ${fmtShort(ws)} – ${fmtShort(addDays(ws, 6))}`} title="Groceries" right={<button className="btn sm primary" onClick={() => setEdit({ id: uid(), name: "", cat: "other", buy: "", kcal: null, p: null, staple: false, exact: false, brand: "", store: "" })}><Plus size={15} /> Add</button>} />
      <section className="card stack" style={{ gap: 12 }}>
        <div className="hstack">
          <div className="grow"><div className="h2">{w.done ? "Shopping done" : `${w.left} of ${w.total} left`}</div><div className="small muted">The ticks start fresh every Monday.</div></div>
          <Check on={w.done} label="Weekly shopping done" onClick={() => setG((x) => toggleDone(x, now))} />
        </div>
        <Bar value={w.total - w.left} max={w.total} color="var(--food)" thin />
        <div className="groc-sum">
          <div><b className="big">~{num(avg.kcal)}</b><span className="small muted">kcal a day in the food plan, target {num(target.kcal)}</span></div>
          <div><b className="big">~{num(avg.protein)} g</b><span className="small muted">protein a day, target {num(target.protein)} g</span></div>
        </div>
        <div className="xs muted">{m.exact === m.total ? "All items use values from the pack." : `${m.exact} of ${m.total} items use values from the pack, the rest (~) are estimates. Tap an item to add brand, store and label values.`}</div>
      </section>
      <div className="between">
        {used.length > 0 ? <Seg value={by} onChange={setBy} options={[["cat", "By group"], ["store", "By store"]]} /> : <span className="small muted">Values per 100 g</span>}
        <button className="btn sm ghost" onClick={reset}><RotateCcw size={14} /> Clear ticks</button>
      </div>
      <div className="hub-cards">
        {groupGroceries(g.items, used.length ? by : "cat").map(([title, items]) => (
          <section key={title}>
            <h2 className="eyebrow" style={{ margin: "6px 0" }}>{title}</h2>
            <div className="card flush list">{items.map((it) => <Item key={it.id} it={it} on={!!w.ticks[it.id]} onTick={() => setG((x) => toggleItem(x, now, it.id))} onEdit={() => setEdit(it)} />)}</div>
          </section>
        ))}
      </div>
      <StorageGuide />
      {edit && <ItemSheet initial={edit} stores={[...new Set([...used, ...STORES])]} onSave={save} onClose={() => setEdit(null)} onDelete={g.items.some((i) => i.id === edit.id) ? () => remove(edit.id) : null} />}
    </div>
  );
}
