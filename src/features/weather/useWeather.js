/* 7-day hourly forecast from Open-Meteo (free, no key): MeteoSwiss model for 5 days, general forecast after that. Cached on the device for 30 min. */
import { useEffect, useState } from "react";
import { useLocal } from "../../lib/storage.js";
import { useWeatherPlace } from "../hubStores.js";
import { byDay, mergeModels } from "./engine/ride.js";

const MAX_AGE = 30 * 60e3;
export async function searchPlace(name) {
  const res = await fetch(`https://geocoding-api.open-meteo.com/v1/search?${new URLSearchParams({ name, count: "6", language: "en", format: "json" })}`);
  if (!res.ok) throw new Error("Search failed");
  return ((await res.json()).results || []).map((r) => ({ name: r.name, sub: [r.admin1, r.country].filter(Boolean).join(", "), lat: r.latitude, lon: r.longitude }));
}

/** Forecast for the saved place, or for `other` (the city the laptop is in). */
export function useWeather(other = null) {
  const [{ place: home }] = useWeatherPlace();
  const place = other || home;
  const [cache, setCache] = useLocal(other ? "forecastHere" : "forecast", null);
  const [error, setError] = useState(null);
  const [opened] = useState(() => Date.now());
  const id = `ch,${place.lat},${place.lon}`;
  const hit = cache?.id === id ? cache : null;
  const at = hit?.at || 0;
  useEffect(() => {
    let off = false;
    const load = async () => {
      if (Date.now() - at < MAX_AGE || document.visibilityState === "hidden") return;
      try {
        const q = new URLSearchParams({ latitude: place.lat, longitude: place.lon, hourly: "temperature_2m,precipitation_probability,precipitation", timezone: other ? "auto" : "Europe/Zurich", forecast_days: "7", models: "meteoswiss_icon_seamless,best_match" });
        const res = await fetch(`https://api.open-meteo.com/v1/forecast?${q}`);
        if (!res.ok) throw new Error();
        const json = await res.json();
        if (!off) { setCache({ id, at: Date.now(), days: byDay(mergeModels(json.hourly)) }); setError(null); }
      } catch { if (!off) setError("Forecast could not be loaded."); }
    };
    load();
    document.addEventListener("visibilitychange", load);
    return () => { off = true; document.removeEventListener("visibilitychange", load); };
  }, [id, at, place.lat, place.lon, other, setCache]);
  return { place, days: hit?.days || {}, at, error: error && !hit ? error : null, stale: at > 0 && opened - at > 6 * 3600e3 };
}
