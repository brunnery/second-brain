// Second Brain — hub: calendars, flights, prices.
// POST with x-cron-key                       → weekly check of due flights + prices, push on a new low
// POST with a user's JWT + {action}          → "calendar" {from,to} · "check" {kind,id}
// Deploy with Verify JWT off (own auth, like "push"). ics.js / track.js / webpush.js are 1:1 copies of the app engines.
import { readIcs } from "./ics.js";
import { alertFor, flightUrl, flightWindows, priceFromHtml, thuToSun } from "./track.js";
import { sendPush } from "./webpush.js";

const URL_ = Deno.env.get("SUPABASE_URL")!;
const SRK = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const svc = { apikey: SRK, Authorization: `Bearer ${SRK}`, "Content-Type": "application/json" };
const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-cron-key",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json" } });

async function rest(path: string, init: RequestInit = {}) {
  const res = await fetch(`${URL_}/rest/v1/${path}`, { ...init, headers: { ...svc, ...(init.headers || {}) } });
  if (!res.ok) throw new Error(`${path.split("?")[0]}: ${res.status} ${await res.text()}`);
  return res.status === 204 ? null : res.json().catch(() => null);
}
const upsert = (table: string, keys: string, row: unknown) =>
  rest(`${table}?on_conflict=${keys}`, { method: "POST", headers: { Prefer: "resolution=merge-duplicates,return=minimal" }, body: JSON.stringify(row) });
const zurichDate = () => new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Zurich", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());

/* ---------- fetching foreign pages safely ---------- */
const CAL_HOSTS = /(^|\.)(outlook\.office365\.com|outlook\.office\.com|outlook\.live\.com|icloud\.com|ethz\.ch|calendar\.google\.com)$/i;
const publicHost = (h: string) => /^[a-z0-9.-]+\.[a-z]{2,}$/i.test(h) && !/(^|\.)(localhost|local|internal|supabase\.co)$/i.test(h);

async function getText(url: string, allowed: (host: string) => boolean, max = 4_000_000) {
  let u = new URL(url);
  for (let hop = 0; hop < 5; hop++) {
    if (u.protocol !== "https:" || u.port || !allowed(u.hostname)) throw new Error("address not allowed");
    const res = await fetch(u, { redirect: "manual", signal: AbortSignal.timeout(20000), headers: { "User-Agent": "SecondBrain/2.0 (personal app)", Accept: "text/html,text/calendar,application/json,*/*", "Accept-Language": "de-CH,de;q=0.9" } });
    if (res.status >= 300 && res.status < 400 && res.headers.get("location")) { await res.body?.cancel(); u = new URL(res.headers.get("location")!, u); continue; }
    if (!res.ok || !res.body) { await res.body?.cancel(); return { status: res.status, text: "" }; }
    const chunks: Uint8Array[] = [];
    let size = 0;
    for await (const c of res.body) { size += c.length; if (size > max) throw new Error("page too large"); chunks.push(c); }
    return { status: res.status, text: await new Blob(chunks as BlobPart[]).text() };
  }
  throw new Error("too many redirects");
}

/* ---------- calendars ---------- */
async function calendars(userId: string, from: string, to: string) {
  const rows: { slot: string; url: string }[] = await rest(`calendar_sources?select=slot,url&user_id=eq.${userId}`);
  return Promise.all(rows.map(async ({ slot, url }) => {
    try {
      const { status, text } = await getText(url, (h) => CAL_HOSTS.test(h), 15_000_000);
      if (status !== 200) return { slot, ok: false, error: `The calendar server answered ${status}. Is the link still published?`, events: [] };
      if (!text.includes("BEGIN:VCALENDAR")) return { slot, ok: false, error: "This link is not a calendar (ICS) link.", events: [] };
      return { slot, ok: true, events: readIcs(text, { from, to }) };
    } catch (e) {
      return { slot, ok: false, error: String((e as Error).message || e), events: [] };
    }
  }));
}

/* ---------- flights + prices ---------- */
type Item = { userId: string; kind: "flight" | "price"; id: string; name: string; from?: string; code?: string; url?: string; target?: number | null; manual?: { date: string; price: number }[] };
type Sub = { endpoint: string; user_id: string; p256dh: string; auth: string };
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

// deno-lint-ignore no-explicit-any
function itemsOf(userId: string, data: any): Item[] {
  const iata = /^[A-Z]{3}$/;
  const from = data?.travel?.origin || "ZRH";
  const flights = (data?.travel?.destinations || []).filter((d: Item) => iata.test(d.code || "") && iata.test(from))
    .map((d: { id: string; name: string; code: string; target?: number }) => ({ userId, kind: "flight" as const, id: d.id, name: d.name, code: d.code, from, target: d.target }));
  const prices = (data?.buy?.items || []).filter((b: { bought?: string; url?: string }) => !b.bought && /^https:\/\//.test(b.url || ""))
    .map((b: { id: string; name: string; url: string; target?: number; manual?: [] }) => ({ userId, kind: "price" as const, id: b.id, name: b.name, url: b.url, target: b.target, manual: b.manual || [] }));
  return [...flights, ...prices];
}

async function flightTrips(it: Item) {
  const answers = await Promise.all(flightWindows(zurichDate()).map(async (w) => {
    for (let n = 0; n < 3; n++) {
      const res = await fetch(flightUrl(it.from!, it.code!, w), { signal: AbortSignal.timeout(45000) }).catch(() => null);
      const body = res?.ok ? await res.json().catch(() => null) : null;
      if (body?.results?.length) return body.results;
      // deno-lint-ignore no-explicit-any
      const retry = !body || (body.metadata?.hints || []).some((h: any) => h.suggested?.retry);
      if (!retry) return [];
      if (n < 2) await wait(6000);
    }
    return null;
  }));
  if (answers.every((a) => a === null)) throw new Error("The flight search did not answer. It is tried again later.");
  return thuToSun(answers.flatMap((a) => a || []));
}

async function check(it: Item) {
  const key = `user_id=eq.${it.userId}&kind=eq.${it.kind}&item_id=eq.${encodeURIComponent(it.id)}`;
  const today = zurichDate();
  const save = (status: string, data: unknown) => upsert("watch_state", "user_id,kind,item_id", { user_id: it.userId, kind: it.kind, item_id: it.id, status, data, checked_at: new Date().toISOString() });
  let price: number | null = null, data: Record<string, unknown> = {};
  try {
    if (it.kind === "flight") {
      const trips = await flightTrips(it);
      if (!trips.length) { await save("none", { message: "No Thursday to Sunday flights found for the next 3 months." }); return { it, status: "none" }; }
      price = trips[0].price;
      data = { from: it.from, code: it.code, trips: trips.slice(0, 5) };
    } else {
      const { status, text } = await getText(it.url!, publicHost);
      const hit = status === 200 ? priceFromHtml(text) : null;
      if (!hit) {
        const blocked = status !== 200;
        await save(blocked ? "blocked" : "noprice", { url: it.url, message: blocked ? "This shop does not allow automatic checks." : "No readable price on this page." });
        return { it, status: blocked ? "blocked" : "noprice" };
      }
      price = hit.price;
      data = { url: it.url, currency: hit.currency || "CHF" };
    }
  } catch (e) {
    await save("error", { message: String((e as Error).message || e) });
    return { it, status: "error" };
  }
  const before: { date: string; price: number }[] = await rest(`watch_points?select=date,price&${key}&date=lt.${today}&order=date`);
  const history = [...before.map((p) => ({ date: p.date, price: Number(p.price) })), ...(it.manual || []).filter((m) => m.date < today)].sort((a, b) => (a.date < b.date ? -1 : 1));
  await upsert("watch_points", "user_id,kind,item_id,date", { user_id: it.userId, kind: it.kind, item_id: it.id, date: today, price });
  await save("ok", { ...data, price });
  return { it, status: "ok", price, alert: alertFor(history.map((h) => h.price), price!, it.target || null), currency: (data.currency as string) || "CHF" };
}

async function push(userId: string, msg: Record<string, unknown>) {
  const subs: Sub[] = await rest(`push_subscriptions?select=endpoint,user_id,p256dh,auth&user_id=eq.${userId}`);
  if (!subs.length) return;
  const rows: { name: string; value: string }[] = await rest("push_secrets?select=name,value");
  const s = Object.fromEntries(rows.map((r) => [r.name, r.value]));
  for (const sub of subs) {
    try {
      const status = await sendPush(sub, msg, { jwk: JSON.parse(s.vapid_private_jwk), subject: s.vapid_subject });
      if (status === 404 || status === 410) await rest(`push_subscriptions?endpoint=eq.${encodeURIComponent(sub.endpoint)}`, { method: "DELETE", headers: { Prefer: "return=minimal" } });
    } catch (e) { console.error("push error", String(e)); }
  }
}
const chf = (n: number, cur = "CHF") => `${cur} ${n % 1 ? n.toFixed(2) : n}`;

const PER_RUN = 4;
async function weekly() {
  const states: { user_id: string; data: unknown }[] = await rest("app_state?select=user_id,data");
  const last: { user_id: string; kind: string; item_id: string; status: string; checked_at: string }[] = await rest("watch_state?select=user_id,kind,item_id,status,checked_at");
  const age = (it: Item) => {
    const l = last.find((x) => x.user_id === it.userId && x.kind === it.kind && x.item_id === it.id);
    return l ? { h: (Date.now() - Date.parse(l.checked_at)) / 3600e3, status: l.status } : { h: Infinity, status: "" };
  };
  const all = states.flatMap((s) => itemsOf(s.user_id, s.data));
  // a week old = due; checked by hand a few days ago is still due on Sunday; errors are tried again in the next run
  const due = all.filter((it) => { const a = age(it); return a.h > 12 || (a.status === "error" && a.h > 0.1); }).sort((a, b) => age(b).h - age(a).h);
  const batch = due.slice(0, PER_RUN);
  const done = await Promise.all(batch.map(check));
  for (const r of done) {
    if (!("alert" in r) || !r.alert) continue;
    const what = r.alert === "target" ? "Target price reached" : "Lowest price so far";
    await push(r.it.userId, { rule: `${r.it.kind}-${r.it.id}`, title: `${r.it.name}: ${chf(r.price!, r.currency)}`, body: r.it.kind === "flight" ? `${what}, Thursday to Sunday.` : `${what}.`, url: r.it.kind === "flight" ? "/#/travel" : "/#/buy" });
  }
  // one flight summary per user once everything is checked
  const today = zurichDate();
  for (const userId of new Set(batch.filter((i) => i.kind === "flight").map((i) => i.userId))) {
    if (due.slice(PER_RUN).some((i) => i.userId === userId && i.kind === "flight")) continue;
    const log = await rest(`push_log?select=date&user_id=eq.${userId}&rule=eq.flights`);
    if (log?.[0]?.date === today) continue;
    const rows: { item_id: string; data: { price?: number } }[] = await rest(`watch_state?select=item_id,data&user_id=eq.${userId}&kind=eq.flight&status=eq.ok`);
    const top = all.filter((i) => i.userId === userId && i.kind === "flight").map((i) => ({ name: i.name, price: rows.find((r) => r.item_id === i.id)?.data.price })).filter((x) => x.price).sort((a, b) => a.price! - b.price!).slice(0, 3);
    if (!top.length) continue;
    await push(userId, { rule: "flights", title: "Cheapest flights this week", body: top.map((t) => `${t.name} ${chf(t.price!)}`).join(" · "), url: "/#/travel" });
    await upsert("push_log", "user_id,rule", { user_id: userId, rule: "flights", date: today, last_min: 0, count: 1 });
  }
  return { due: due.length, checked: done.map((d) => [d.it.kind, d.status]) };
}

async function userFromJwt(auth: string | null) {
  if (!auth?.startsWith("Bearer ")) return null;
  const res = await fetch(`${URL_}/auth/v1/user`, { headers: { apikey: SRK, Authorization: auth } });
  return res.ok ? ((await res.json())?.id as string | null) : null;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return json({ error: "POST only" }, 405);
  try {
    const cronKey = req.headers.get("x-cron-key");
    if (cronKey) {
      const row = await rest("push_secrets?select=value&name=eq.cron_key");
      return cronKey === row?.[0]?.value ? json(await weekly()) : json({ error: "forbidden" }, 403);
    }
    const userId = await userFromJwt(req.headers.get("Authorization"));
    if (!userId) return json({ error: "Sign in under Cloud sync first." }, 401);
    const body = await req.json().catch(() => ({}));
    const isDate = (x: unknown) => /^\d{4}-\d{2}-\d{2}$/.test(String(x));
    if (body.action === "calendar") {
      if (!isDate(body.from) || !isDate(body.to) || Date.parse(body.to) - Date.parse(body.from) > 70 * 86400000) return json({ error: "bad range" }, 400);
      return json({ sources: await calendars(userId, body.from, body.to) });
    }
    if (body.action === "check") {
      const rows = await rest(`app_state?select=data&user_id=eq.${userId}`);
      const it = itemsOf(userId, rows?.[0]?.data).find((i) => i.kind === body.kind && i.id === body.id);
      if (!it) return json({ error: "Not synced yet. Try again in a few seconds." }, 404);
      const r = await check(it);
      return json({ status: r.status });
    }
    return json({ error: "unknown action" }, 400);
  } catch (e) {
    console.error(e);
    return json({ error: "Server error" }, 500);
  }
});
