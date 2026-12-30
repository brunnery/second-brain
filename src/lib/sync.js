/* ================================================================
   CLOUD SYNC — Supabase (plain fetch, no SDK)
   One row per user in `app_state` holding all synced stores as JSON.
   Changes are tracked per store, so devices merge instead of overwriting each other.
   ================================================================ */
import { useSyncExternalStore } from "react";
import { SUPABASE_URL, SUPABASE_ANON_KEY, SCHEMA_VERSION } from "../config.js";
import { collectAll, replaceAll, getMeta, setMeta, dirtyKeys, clearDirty, onAnyChange } from "./storage.js";

export const syncConfigured = () => Boolean(SUPABASE_URL && SUPABASE_ANON_KEY);

/* ---------- status store for the UI ---------- */
let status = { state: syncConfigured() ? "signedout" : "off", lastSync: getMeta().lastSync || null, error: null };
const subs = new Set();
const setStatus = (patch) => { status = { ...status, ...patch }; subs.forEach((f) => f()); };
export const useSyncStatus = () =>
  useSyncExternalStore((f) => { subs.add(f); return () => subs.delete(f); }, () => status);

/* ---------- pure decision (unit-tested) ----------
   Merged store by store: a device only overwrites what was really changed on it.
   base = version of the cloud copy this device saw last. */
export function planSync({ dirty = {}, base = null, remoteTs = null }) {
  const edits = Object.keys(dirty).length > 0;
  if (!remoteTs) return { pull: false, push: true };
  const others = !base || Date.parse(base) !== Date.parse(remoteTs); // another device wrote since
  return { pull: others, push: edits };
}

/* ---------- auth ---------- */
const session = () => getMeta().session || null;
const headers = (token) => ({
  apikey: SUPABASE_ANON_KEY,
  "Content-Type": "application/json",
  ...(token ? { Authorization: `Bearer ${token}` } : {}),
});

async function authRequest(path, body) {
  const res = await fetch(`${SUPABASE_URL}/auth/v1/${path}`, {
    method: "POST", headers: headers(), body: JSON.stringify(body),
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(json.error_description || json.msg || json.message || "Sign-in failed");
  return json;
}

const storeSession = (j) =>
  setMeta({
    session: {
      access_token: j.access_token,
      refresh_token: j.refresh_token,
      expires_at: Date.now() + (j.expires_in || 3600) * 1000,
      email: j.user?.email,
      user_id: j.user?.id,
    },
  });

/** preferRemote: a fresh device takes the cloud copy even if it has local edits (e.g. from onboarding). */
export async function signIn(email, password, { preferRemote = false } = {}) {
  const j = await authRequest("token?grant_type=password", { email, password });
  storeSession(j);
  setStatus({ state: "syncing", error: null });
  await syncNow({ preferRemote });
}

export function signOut() {
  setMeta({ session: null });
  setStatus({ state: "signedout" });
}

async function validToken() {
  const s = session();
  if (!s) return null;
  if (Date.now() < s.expires_at - 60_000) return s.access_token;
  const j = await authRequest("token?grant_type=refresh_token", { refresh_token: s.refresh_token });
  storeSession(j);
  return j.access_token;
}

/* ---------- data ---------- */
async function fetchRemote(token) {
  const res = await fetch(`${SUPABASE_URL}/rest/v1/app_state?select=data,updated_at`, { headers: headers(token) });
  if (!res.ok) throw new Error(`Pull failed (${res.status})`);
  const rows = await res.json();
  return rows[0] || null;
}

async function pushRemote(token, remoteData) {
  const s = session();
  const updated_at = new Date().toISOString();
  const res = await fetch(`${SUPABASE_URL}/rest/v1/app_state?on_conflict=user_id`, {
    method: "POST",
    headers: { ...headers(token), Prefer: "resolution=merge-duplicates,return=minimal" },
    // stores this app version does not know yet stay in the cloud
    body: JSON.stringify({ user_id: s.user_id, data: { ...remoteData, ...collectAll() }, schema_version: SCHEMA_VERSION, updated_at }),
  });
  if (!res.ok) throw new Error(`Push failed (${res.status})`);
  return updated_at;
}

let running = null;
export async function syncNow({ preferRemote = false } = {}) {
  if (!syncConfigured() || !session()) return "skip";
  if (running) return running;
  running = (async () => {
    setStatus({ state: "syncing" });
    try {
      const token = await validToken();
      const remote = await fetchRemote(token);
      const sent = preferRemote && remote ? {} : dirtyKeys();
      const plan = planSync({ dirty: sent, base: preferRemote ? null : getMeta().base, remoteTs: remote?.updated_at });
      if (plan.pull) replaceAll(remote.data || {}, sent);
      let base = remote?.updated_at;
      if (plan.push) base = await pushRemote(token, remote?.data);
      if (preferRemote && remote) setMeta({ dirty: {} }); else clearDirty(sent);
      setMeta({ base, updatedAt: base });
      const lastSync = new Date().toISOString();
      setMeta({ lastSync });
      setStatus({ state: "ok", lastSync, error: null });
      return plan.push ? "push" : plan.pull ? "pull" : "insync";
    } catch (e) {
      setStatus({ state: navigator.onLine ? "error" : "offline", error: e.message });
      return "error";
    } finally {
      running = null;
    }
  })();
  return running;
}

/* ---------- wiring: debounce pushes, pull on focus/online ---------- */
let timer = null;
export function startSync() {
  if (!syncConfigured()) return;
  if (session()) syncNow();
  onAnyChange(() => {
    if (!session()) return;
    clearTimeout(timer);
    timer = setTimeout(syncNow, 2500);
  });
  window.addEventListener("online", () => syncNow());
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible") syncNow();
  });
}

export const currentEmail = () => session()?.email || null;
export const currentUserId = () => session()?.user_id || null;
/** Fresh access token for other Supabase calls (push subscriptions, edge functions). */
export const authToken = () => validToken();
