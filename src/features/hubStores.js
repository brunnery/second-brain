/* Synced stores of the hub pages (Dec 2026). No personal defaults here: the repo is public. */
import { registerStore, useStore } from "../lib/storage.js";

registerStore("weather", () => ({ place: { name: "Zürich", lat: 47.37, lon: 8.54 } }));
registerStore("uni", () => ({ semesters: [], sessions: [], target: 5, totalEcts: 120 }));
registerStore("travel", () => ({ origin: "ZRH", destinations: [] }));
registerStore("buy", () => ({ items: [] }));
registerStore("todos", () => ({ items: [] }));
registerStore("moneykpi", () => ({ savedAt: null, importedAt: null, periods: [] }));

export const useWeatherPlace = () => useStore("weather");
export const useUni = () => useStore("uni");
export const useTravel = () => useStore("travel");
export const useBuy = () => useStore("buy");
export const useTodos = () => useStore("todos");
export const useMoneyKpi = () => useStore("moneykpi");
