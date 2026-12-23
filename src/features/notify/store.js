import { registerStore, useStore } from "../../lib/storage.js";
import { defaultNotify } from "./engine/reminders.js";

/* Reminder settings — synced with app_state so the push server can read them. */
export const NOTIFY_KEY = "notify";
registerStore(NOTIFY_KEY, defaultNotify);
export const useNotify = () => useStore(NOTIFY_KEY);
