/* ================================================================
   FLIGHTS + PRICES — pure rules (unit-tested, copied 1:1 into
   supabase/functions/hub/track.js; a test keeps them identical).
   ================================================================ */
const wd = (iso) => new Date(`${iso}T12:00:00Z`).getUTCDay();
const plus = (iso, n) => new Date(Date.parse(`${iso}T12:00:00Z`) + n * 86400000).toISOString().slice(0, 10);

/** Search windows: the next ~3 months in month slices (one live lookup covers 31 days). */
export function flightWindows(now, slices = 3) {
  return Array.from({ length: slices }, (_, i) => ({ earliest: plus(now, 7 + i * 30), latest: plus(now, 7 + i * 30 + 32) }));
}
export function flightUrl(from, to, w) {
  const q = new URLSearchParams({ from: `airport:${from}`, to: `airport:${to}`, earliest: w.earliest, latest: w.latest, min_days: "3", max_days: "3", top_n: "50", currency: "CHF", ch: "out-second-brain" });
  return `https://whentofly.io/search?${q}`;
}
const clock = (t) => (t ? String(t).slice(11, 16) : null);
/** API answer → Thursday-to-Sunday trips only, cheapest per weekend, cheapest first. */
export function thuToSun(results) {
  const best = new Map();
  for (const r of results || []) {
    const amount = Number(r.price?.amount ?? r.price);
    if (!r.departure_date || !r.return_date || !Number.isFinite(amount) || amount <= 0 || r.outside_requested_window) continue;
    if ((r.price?.currency || "CHF") !== "CHF") continue;
    if (wd(r.departure_date) !== 4 || wd(r.return_date) !== 0 || plus(r.departure_date, 3) !== r.return_date) continue;
    const t = { out: r.departure_date, back: r.return_date, price: Math.round(amount), airline: r.airline_name || r.airline || "", stops: Math.max(r.transfers || 0, r.return_transfers || 0), outAt: clock(r.outbound_departure_local), backAt: clock(r.return_departure_local), url: /^https:\/\//.test(r.book_url || "") ? r.book_url : null };
    const prev = best.get(t.out);
    if (!prev || t.price < prev.price) best.set(t.out, t);
  }
  return [...best.values()].sort((a, b) => a.price - b.price || (a.out < b.out ? -1 : 1));
}

/* ---------- shop prices ---------- */
export function parsePrice(v) {
  if (typeof v === "number") return v > 0 ? v : null;
  let s = String(v ?? "").replace(/[^\d.,]/g, "").replace(/[.,]+$/, "");
  if (!s) return null;
  if (/,\d{1,2}$/.test(s)) s = s.replace(/\./g, "").replace(",", "."); else s = s.replace(/,/g, "");
  const n = parseFloat(s);
  return Number.isFinite(n) && n > 0 ? n : null;
}
/** Price from a product page's structured data (JSON-LD offer, then meta tags) — never guessed from page text. */
export function priceFromHtml(html) {
  const found = [];
  const offer = (o) => {
    if (!o || typeof o !== "object") return;
    if (Array.isArray(o)) return o.forEach(offer);
    const spec = [].concat(o.priceSpecification || [])[0];
    const price = parsePrice(o.lowPrice ?? o.price ?? spec?.price);
    if (price) found.push({ price, currency: o.priceCurrency || spec?.priceCurrency || null });
    else if (o.offers) offer(o.offers);
  };
  const walk = (x) => {
    if (!x || typeof x !== "object") return;
    if (Array.isArray(x)) return x.forEach(walk);
    const type = [].concat(x["@type"] || []);
    if (type.includes("Product") || type.includes("ProductGroup")) { offer(x.offers); if (!found.length) walk(x.hasVariant); return; }
    walk(x["@graph"]); walk(x.mainEntity);
  };
  for (const m of String(html).matchAll(/<script[^>]*application\/ld\+json[^>]*>([\s\S]*?)<\/script>/gi)) { try { walk(JSON.parse(m[1])); } catch { /* broken block */ } }
  if (found.length) return found.reduce((a, b) => (b.price < a.price ? b : a));
  const meta = (name) => {
    const tag = new RegExp(`<meta[^>]*(?:property|name|itemprop)=["']${name}["'][^>]*>`, "i").exec(html)?.[0];
    return tag ? /content=["']([^"']+)["']/i.exec(tag)?.[1] : null;
  };
  const price = parsePrice(meta("product:price:amount") || meta("og:price:amount") || meta("price"));
  return price ? { price, currency: meta("product:price:currency") || meta("og:price:currency") || meta("priceCurrency") } : null;
}

/** Should this price trigger a message? Needs an earlier price to beat, or a target that is newly reached. */
export function alertFor(history, price, target = null) {
  const prev = history.length ? Math.min(...history) : null;
  const last = history.length ? history[history.length - 1] : null;
  if (target && price <= target && (last == null || last > target)) return "target";
  if (prev != null && price < prev) return "low";
  return null;
}
