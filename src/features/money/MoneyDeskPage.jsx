/* Main numbers from the local Money Desk file. Only totals are kept and synced, never single bookings. */
import { useEffect, useRef, useState } from "react";
import { FileUp, RefreshCw } from "lucide-react";
import { PageHead, Bar, Empty, Seg, toast } from "../../components/ui.jsx";
import { BarChart, FitWidth } from "../../components/charts.jsx";
import { useMoneyKpi } from "../hubStores.js";
import { readMoneyDesk, currentPeriod } from "./engine/moneydesk.js";
import { keepHandle, loadHandle } from "../../lib/handles.js";
import { today, fmtShort, daysBetween } from "../../lib/dates.js";
import { money, moneyShort } from "../../lib/format.js";

const GROUPS = { fixed: "Fixed", weekends: "Weekends", categories: "Categories", flexible: "Flexible" };
const label = (p) => new Date(`${p.key}-15T12:00:00`).toLocaleDateString("en-GB", { month: "short", year: "2-digit" });
const stamp = (iso) => (iso ? new Date(iso).toLocaleString("de-CH", { day: "2-digit", month: "2-digit", year: "2-digit", hour: "2-digit", minute: "2-digit" }) : "–");

export default function MoneyDeskPage() {
  const [kpi, setKpi] = useMoneyKpi();
  const [key, setKey] = useState(null);
  const [handle, setHandle] = useState(null);
  const input = useRef(null);
  const canLink = typeof window !== "undefined" && !!window.showOpenFilePicker;

  const take = async (file, quiet) => {
    let json = null;
    try { json = JSON.parse(await file.text()); } catch { /* not JSON */ }
    const r = readMoneyDesk(json);
    if (!r.ok) return quiet ? undefined : toast(r.error);
    setKpi((k) => (JSON.stringify(k.periods) === JSON.stringify(r.periods) && k.savedAt === r.savedAt ? k : { savedAt: r.savedAt, importedAt: new Date().toISOString(), periods: r.periods }));
    return quiet ? undefined : toast("Numbers updated");
  };
  // laptop: once the file is linked, read it again on every visit (if the browser still allows it)
  useEffect(() => {
    if (!canLink) return;
    loadHandle("moneydesk").then(async (h) => {
      if (!h) return;
      setHandle(h);
      if ((await h.queryPermission({ mode: "read" })) === "granted") take(await h.getFile(), true);
    }).catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const update = async (relink) => {
    if (!canLink) return input.current.click();
    try {
      let h = relink ? null : handle;
      if (h && (await h.requestPermission({ mode: "read" })) !== "granted") h = null;
      if (!h) { [h] = await window.showOpenFilePicker({ types: [{ description: "Money Desk data", accept: { "application/json": [".json"] } }] }); await keepHandle("moneydesk", h); setHandle(h); }
      await take(await h.getFile());
    } catch (e) { if (e.name !== "AbortError") toast("The file could not be read"); }
    return undefined;
  };

  const now = today();
  const cur = currentPeriod(kpi.periods, now);
  const p = kpi.periods.find((x) => x.key === key) || cur;
  const recent = kpi.periods.filter((x) => x.start <= now).slice(-6);
  const left = p && p.start <= now && now <= p.end ? daysBetween(now, p.end) + 1 : null;
  return (
    <div className="stack area-money">
      <PageHead eyebrow={kpi.savedAt ? `Money Desk · saved ${stamp(kpi.savedAt)}` : "From Money Desk"} title="Money"
        right={<button className="btn sm primary" onClick={() => update(false)}>{kpi.periods.length ? <RefreshCw size={15} /> : <FileUp size={15} />} {kpi.periods.length ? "Update" : "Choose file"}</button>} />
      <input ref={input} type="file" accept="application/json,.json" hidden onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) take(f); }} />
      {!p && <Empty>Choose <b>money-desk-data.json</b> from your Money Desk folder.<br />On the laptop you do this once; after that the numbers refresh when you open this page. The phone gets them through Cloud sync.</Empty>}
      {p && <>
        {recent.length > 1 && <Seg value={p.key} onChange={setKey} options={recent.map((x) => [x.key, label(x)])} />}
        <div className="money-top">
          <div className="card hero">
            <div className="eyebrow">Left at the end · {fmtShort(p.start)} – {fmtShort(p.end)}</div>
            <div className="big" style={{ margin: "8px 0 6px", color: p.leftEnd < 0 ? "var(--bad)" : undefined }}>{money(p.leftEnd)}</div>
            <div className="small muted">Income − paid − still to pay.{left ? ` ${left} day${left === 1 ? "" : "s"} to go.` : ""}</div>
          </div>
          <dl className="card kpis">
            <div><dt>Income</dt><dd>{money(p.income)}</dd></div>
            <div><dt>Paid</dt><dd>{money(p.spent)}</dd></div>
            <div><dt>Still to pay</dt><dd>{money(p.open)}</dd></div>
            <div><dt>Left now</dt><dd>{money(p.leftNow)}</dd></div>
            {p.hasBalance && <><div><dt>Savings account</dt><dd>{money(p.savings)}</dd></div><div><dt>Both accounts</dt><dd>{money(p.total)}</dd></div></>}
          </dl>
        </div>
        <div className="hub-cards two">
          <section className="card stack">
            <h2 className="h2">Where it goes</h2>
            {Object.entries(GROUPS).map(([k, name]) => { const g = p.by[k]; const max = Math.max(...Object.values(p.by).map((x) => x.paid + x.open), 1); return (
              <div key={k}><div className="between small"><span>{name}</span><span><b>{moneyShort(g.paid)}</b>{g.open > 0 && <span className="muted"> + {moneyShort(g.open)} open</span>}</span></div><Bar thin value={g.paid} max={max} color="var(--money)" /></div>); })}
          </section>
          {recent.length > 1 && <section className="card"><h2 className="h2" style={{ marginBottom: 10 }}>Left per period</h2>
            <FitWidth>{(w) => <BarChart width={w} height={190} format={(v) => money(v)} stacks={[{ name: "Paid", color: "color-mix(in srgb, var(--money) 40%, var(--surface))" }, { name: "Left", color: "var(--money)" }]} data={recent.map((x) => ({ label: label(x), values: [x.spent, Math.max(0, x.leftNow)] }))} />}</FitWidth></section>}
        </div>
        <div className="xs faint">Only these totals are synced, no single bookings. {canLink && handle && <button className="card-link" onClick={() => update(true)}><u>Choose another file</u></button>}</div>
      </>}
    </div>
  );
}
