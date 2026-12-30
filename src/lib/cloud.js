/* Signed-in calls to Supabase besides the main sync: small tables + the "hub" edge function. */
import { SUPABASE_URL, SUPABASE_ANON_KEY } from "../config.js";
import { authToken, currentUserId } from "./sync.js";

export const signedIn = () => !!currentUserId();

async function call(path, init = {}) {
  const token = signedIn() ? await authToken() : null;
  if (!token) throw new Error("Sign in under Cloud sync first.");
  const res = await fetch(`${SUPABASE_URL}/${path}`, {
    ...init, headers: { apikey: SUPABASE_ANON_KEY, Authorization: `Bearer ${token}`, "Content-Type": "application/json", ...(init.headers || {}) },
  });
  const body = await res.json().catch(() => null);
  if (!res.ok) throw new Error(body?.error || `Server error (${res.status})`);
  return body;
}
export const table = (path, init) => call(`rest/v1/${path}`, init);
export const hub = (body) => call("functions/v1/hub", { method: "POST", body: JSON.stringify(body) });
export const calendarOwner = () => currentUserId();
