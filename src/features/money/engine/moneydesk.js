/* Money Desk file (money-desk-data.json, version 3) → KPIs only. Pure, unit-tested.
   Same maths as Money Desk itself; no single bookings, labels or notes leave this function. */
const r2 = (n) => Math.round((n + Number.EPSILON) * 100) / 100;

/** Amount cells may hold formulas like "12.5+30" or "=(20+5)*2". */
export function evalExpr(raw) {
  let s = String(raw ?? "").trim().replace(/^=/, "").replace(/[’'\s]/g, "").replace(/−/g, "-").replace(/(\d),(\d)/g, "$1.$2").replace(/chf/gi, "");
  if (!s || /[^0-9+\-*/().]/.test(s)) return 0;
  let i = 0;
  const num = () => { const m = /^(\d*\.?\d+|\d+\.)/.exec(s.slice(i)); if (!m) throw new Error("num"); i += m[0].length; return parseFloat(m[0]); };
  const factor = () => {
    if (s[i] === "-") { i++; return -factor(); }
    if (s[i] === "+") { i++; return factor(); }
    if (s[i] === "(") { i++; const v = expr(); if (s[i++] !== ")") throw new Error(")"); return v; }
    return num();
  };
  const term = () => { let v = factor(); while (s[i] === "*" || s[i] === "/") { const op = s[i++], r = factor(); v = op === "*" ? v * r : v / r; } return v; };
  const expr = () => { let v = term(); while (s[i] === "+" || s[i] === "-") { const op = s[i++], r = term(); v = op === "+" ? v + r : v - r; } return v; };
  try { const v = expr(); return i === s.length && Number.isFinite(v) ? r2(v) : 0; } catch { return 0; }
}
const paid = (r) => (r ? r2(evalExpr(r.expr) + (Array.isArray(r.items) ? r.items : []).reduce((a, x) => a + (Number(x.amount) || 0), 0)) : 0);
const plan = (r) => evalExpr(r?.proj);
const sum = (list, f) => r2((list || []).reduce((a, r) => a + f(r), 0));

/* weekends are stored by their Friday; count the ones that touch the period */
const touches = (fri, m) => { const sun = new Date(Date.parse(`${fri}T00:00:00Z`) + 2 * 86400000).toISOString().slice(0, 10); return fri <= m.end && sun >= m.start; };

export function periodKpis(m) {
  const we = Object.entries(m.weekends || {}).filter(([fri]) => touches(fri, m)).map(([, r]) => r);
  const groups = { fixed: m.fixed, weekends: we, categories: m.cats, flexible: m.flex };
  const income = sum(m.income, paid);
  const by = Object.fromEntries(Object.entries(groups).map(([k, l]) => [k, { paid: sum(l, paid), open: sum(l, plan) }]));
  const spent = r2(Object.values(by).reduce((a, g) => a + g.paid, 0));
  const open = r2(Object.values(by).reduce((a, g) => a + g.open, 0));
  const start = evalExpr(m.spar) + evalExpr(m.lohn);
  const savings = r2(evalExpr(m.spar) - evalExpr(m.sparToLohn) + evalExpr(m.lohnToSpar));
  const total = r2(start + income - spent);
  return { key: m.key, start: m.start, end: m.end, income, spent, open, leftNow: r2(income - spent), leftEnd: r2(income - spent - open), total, savings, salary: r2(total - savings), hasBalance: !!(String(m.spar ?? "").trim() || String(m.lohn ?? "").trim()), by };
}

/** Parsed file → { ok, error?, savedAt, periods } (periods sorted, empty ones dropped) */
export function readMoneyDesk(json) {
  if (!json || typeof json !== "object" || !json.months || typeof json.months !== "object") return { ok: false, error: "This is not a Money Desk data file (money-desk-data.json)." };
  const periods = Object.entries(json.months).filter(([, m]) => m?.start && m?.end).map(([key, m]) => periodKpis({ ...m, key })).filter((p) => p.income || p.spent || p.open)
    .sort((a, b) => (a.start < b.start ? -1 : 1));
  if (!periods.length) return { ok: false, error: "No periods with amounts found in this file." };
  return { ok: true, savedAt: json.savedAt || null, periods };
}
export const currentPeriod = (periods, now) => periods.find((p) => p.start <= now && now <= p.end) || [...periods].reverse().find((p) => p.start <= now) || periods[0] || null;
