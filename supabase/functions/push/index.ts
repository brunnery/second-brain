// Second Brain — push reminders.
// POST with header x-cron-key  → run the reminder check for all users (pg_cron, every 5 min)
// POST with a user's JWT + {"action":"test"} → send a test notification to that user's devices
// Secrets live in the RLS-locked table public.push_secrets (read with the service role key).
// reminders.js / webpush.js are 1:1 copies of src/features/notify/engine/* (a test keeps them identical).
import { dueReminders, zurichNow } from "./reminders.js";
import { sendPush } from "./webpush.js";

const URL_ = Deno.env.get("SUPABASE_URL")!;
const SRK = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const svc = { apikey: SRK, Authorization: `Bearer ${SRK}`, "Content-Type": "application/json" };
const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-cron-key",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json" } });

async function rest(path: string, init: RequestInit = {}) {
  const res = await fetch(`${URL_}/rest/v1/${path}`, { ...init, headers: { ...svc, ...(init.headers || {}) } });
  if (!res.ok) throw new Error(`${path.split("?")[0]}: ${res.status} ${await res.text()}`);
  return res.status === 204 ? null : res.json().catch(() => null);
}

type Sub = { endpoint: string; user_id: string; p256dh: string; auth: string };

async function secrets() {
  const rows: { name: string; value: string }[] = await rest("push_secrets?select=name,value");
  const s = Object.fromEntries(rows.map((r) => [r.name, r.value]));
  return { jwk: JSON.parse(s.vapid_private_jwk), subject: s.vapid_subject, cron: s.cron_key };
}

async function deliver(subs: Sub[], msg: Record<string, unknown>, cfg: { jwk: JsonWebKey; subject: string }) {
  let sent = 0;
  for (const sub of subs) {
    try {
      const status = await sendPush(sub, msg, cfg);
      if (status === 404 || status === 410) {
        await rest(`push_subscriptions?endpoint=eq.${encodeURIComponent(sub.endpoint)}`, { method: "DELETE", headers: { Prefer: "return=minimal" } });
      } else if (status >= 200 && status < 300) {
        sent++;
        await rest(`push_subscriptions?endpoint=eq.${encodeURIComponent(sub.endpoint)}`, {
          method: "PATCH", headers: { Prefer: "return=minimal" }, body: JSON.stringify({ last_ok: new Date().toISOString() }),
        });
      } else {
        console.error("push failed", status, sub.endpoint.slice(0, 40));
      }
    } catch (e) {
      console.error("push error", String(e));
    }
  }
  return sent;
}

async function runReminders(cfg: Awaited<ReturnType<typeof secrets>>) {
  const subs: Sub[] = await rest("push_subscriptions?select=endpoint,user_id,p256dh,auth");
  if (!subs.length) return { users: 0, sent: 0 };
  const users = [...new Set(subs.map((s) => s.user_id))];
  const states: { user_id: string; data: unknown }[] = await rest(`app_state?select=user_id,data&user_id=in.(${users.join(",")})`);
  const logs: { user_id: string; rule: string; date: string; last_min: number; count: number }[] =
    await rest(`push_log?select=user_id,rule,date,last_min,count&user_id=in.(${users.join(",")})`);
  const now = zurichNow(new Date());
  let sent = 0;
  for (const st of states) {
    const log = Object.fromEntries(logs.filter((l) => l.user_id === st.user_id).map((l) => [l.rule, { date: l.date, last: l.last_min, count: l.count }]));
    const due = dueReminders({ data: st.data, now, log });
    for (const r of due) {
      sent += await deliver(subs.filter((s) => s.user_id === st.user_id), r, cfg);
      await rest("push_log?on_conflict=user_id,rule", {
        method: "POST", headers: { Prefer: "resolution=merge-duplicates,return=minimal" },
        body: JSON.stringify({ user_id: st.user_id, rule: r.rule, date: now.date, last_min: now.min, count: r.count }),
      });
    }
  }
  return { users: states.length, sent, at: now };
}

async function userFromJwt(auth: string | null) {
  if (!auth?.startsWith("Bearer ")) return null;
  const res = await fetch(`${URL_}/auth/v1/user`, { headers: { apikey: SRK, Authorization: auth } });
  if (!res.ok) return null;
  return (await res.json())?.id as string | null;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return json({ error: "POST only" }, 405);
  try {
    const cfg = await secrets();
    const cronKey = req.headers.get("x-cron-key");
    if (cronKey) {
      if (cronKey !== cfg.cron) return json({ error: "forbidden" }, 403);
      return json(await runReminders(cfg));
    }
    const userId = await userFromJwt(req.headers.get("Authorization"));
    if (!userId) return json({ error: "Sign in first" }, 401);
    const body = await req.json().catch(() => ({}));
    if (body.action !== "test") return json({ error: "unknown action" }, 400);
    const subs: Sub[] = await rest(`push_subscriptions?select=endpoint,user_id,p256dh,auth&user_id=eq.${userId}`);
    const sent = await deliver(subs, { rule: "test", title: "Push works ✓", body: "Reminders will look like this.", url: "/#/more/notify" }, cfg);
    return json({ sent, devices: subs.length });
  } catch (e) {
    console.error(e);
    return json({ error: String(e) }, 500);
  }
});
