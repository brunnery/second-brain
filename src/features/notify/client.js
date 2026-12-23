/* Browser side of push: permission, subscription, saving it in Supabase, test send. */
import { SUPABASE_URL, SUPABASE_ANON_KEY, VAPID_PUBLIC_KEY, PUSH_FUNCTION_URL } from "../../config.js";
import { authToken, currentUserId } from "../../lib/sync.js";
import { b64u } from "./engine/webpush.js";

export function pushSupport() {
  const hasApi = typeof window !== "undefined" && "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;
  const standalone = typeof window !== "undefined" && (window.matchMedia?.("(display-mode: standalone)").matches || navigator.standalone === true);
  const ios = typeof navigator !== "undefined" && /iPhone|iPad|iPod/.test(navigator.userAgent);
  return { hasApi, standalone, ios, permission: hasApi ? Notification.permission : "unsupported" };
}

async function registration() {
  const existing = await navigator.serviceWorker.getRegistration();
  if (!existing) await navigator.serviceWorker.register("/sw.js");
  return navigator.serviceWorker.ready;
}

export async function currentSubscription() {
  if (!pushSupport().hasApi) return null;
  const reg = await navigator.serviceWorker.getRegistration();
  return reg ? reg.pushManager.getSubscription() : null;
}

const rest = async (path, init) => {
  const token = await authToken();
  if (!token) throw new Error("Sign in under Cloud sync first.");
  const res = await fetch(`${SUPABASE_URL}/rest/v1/${path}`, {
    ...init,
    headers: { apikey: SUPABASE_ANON_KEY, Authorization: `Bearer ${token}`, "Content-Type": "application/json", ...(init?.headers || {}) },
  });
  if (!res.ok) throw new Error(`Server error (${res.status})`);
  return res;
};

/** Must be called straight from a tap (iOS only asks for permission after a user gesture). */
export async function enablePush() {
  if (!currentUserId()) throw new Error("Sign in under Cloud sync first.");
  const perm = await Notification.requestPermission();
  if (perm !== "granted") throw new Error(perm === "denied" ? "Notifications are blocked — allow them in iPhone Settings → Notifications → Brain." : "Permission not given.");
  const reg = await registration();
  const sub = (await reg.pushManager.getSubscription())
    || await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64u.dec(VAPID_PUBLIC_KEY) });
  const { endpoint, keys } = sub.toJSON();
  await rest("push_subscriptions?on_conflict=endpoint", {
    method: "POST",
    headers: { Prefer: "resolution=merge-duplicates,return=minimal" },
    body: JSON.stringify({ endpoint, user_id: currentUserId(), p256dh: keys.p256dh, auth: keys.auth, device: navigator.userAgent.slice(0, 160) }),
  });
  return sub;
}

export async function disablePush() {
  const sub = await currentSubscription();
  if (!sub) return;
  await rest(`push_subscriptions?endpoint=eq.${encodeURIComponent(sub.endpoint)}`, { method: "DELETE" }).catch(() => {});
  await sub.unsubscribe();
}

export async function sendTestPush() {
  const token = await authToken();
  if (!token) throw new Error("Sign in under Cloud sync first.");
  const res = await fetch(PUSH_FUNCTION_URL, {
    method: "POST",
    headers: { apikey: SUPABASE_ANON_KEY, Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
    body: JSON.stringify({ action: "test" }),
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(json.error || `Test failed (${res.status})`);
  return json; // { sent, devices }
}
