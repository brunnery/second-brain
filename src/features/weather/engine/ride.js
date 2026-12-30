/* Motorbike verdict from an hourly forecast — pure, unit-tested.
   Rule (user, Dec 2026): ride = dry AND above 0 °C, for both commute windows.
   Open-Meteo's precipitation values describe the hour BEFORE the time stamp, so the
   window 06–08 reads temperature at 06, 07, 08 and rain at 07 and 08. */

export const WINDOWS = [
  { key: "am", label: "Morning", from: 6, to: 8 },
  { key: "pm", label: "Evening", from: 16, to: 18 },
];
export const DRY_PROB = 30;   // % — from this rain probability on, it does not count as dry
export const DRY_MM = 0.1;    // mm per hour — less is treated as nothing
export const ICE_TEMP = 3;    // °C — still a yes, but with a warning

/** Two models in one answer: MeteoSwiss ICON-CH (5 days, 1–2 km grid) first, the general forecast for later hours. */
export function mergeModels(hourly, first = "meteoswiss_icon_seamless", rest = "best_match") {
  const keys = ["temperature_2m", "precipitation_probability", "precipitation"];
  const out = { time: hourly?.time || [] };
  // an hour comes from one model only, never mixed
  const swiss = out.time.map((_, i) => keys.every((k) => hourly[`${k}_${first}`]?.[i] != null));
  for (const k of keys) out[k] = out.time.map((_, i) => hourly[`${k}_${swiss[i] ? first : rest}`]?.[i] ?? null);
  return out;
}

/** Open-Meteo "hourly" block → { "2026-12-30": [{ h, temp, prob, mm }] } */
export function byDay(hourly) {
  const out = {};
  (hourly?.time || []).forEach((t, i) => {
    const date = t.slice(0, 10);
    (out[date] = out[date] || []).push({ h: Number(t.slice(11, 13)), temp: hourly.temperature_2m?.[i] ?? null, prob: hourly.precipitation_probability?.[i] ?? null, mm: hourly.precipitation?.[i] ?? null });
  });
  return out;
}

export function rideWindow(hours, { from, to }) {
  const at = hours.filter((x) => x.h >= from && x.h <= to);
  const temps = at.map((x) => x.temp).filter((v) => v != null);
  const wet = at.filter((x) => x.h > from);
  const probs = wet.map((x) => x.prob).filter((v) => v != null);
  const mms = wet.map((x) => x.mm).filter((v) => v != null);
  if (temps.length < to - from + 1 || mms.length < to - from || probs.length < to - from) return { ok: null, reasons: ["No forecast yet"] };
  const minTemp = Math.min(...temps), prob = Math.max(...probs), mm = Math.round(mms.reduce((a, b) => a + b, 0) * 10) / 10;
  const reasons = [];
  if (mms.some((v) => v >= DRY_MM)) reasons.push(`${mm} mm rain or snow`);
  if (prob >= DRY_PROB) reasons.push(`${prob}% chance of rain`);
  if (minTemp <= 0) reasons.push(`${Math.round(minTemp * 10) / 10} °C`);
  return { ok: reasons.length === 0, reasons, minTemp, prob, mm, ice: reasons.length === 0 && minTemp <= ICE_TEMP };
}

/** Whole day: yes only if both windows are fine. ok = null → forecast missing. */
export function rideDay(hours = []) {
  const parts = WINDOWS.map((w) => ({ ...w, ...rideWindow(hours, w) }));
  const ok = parts.some((p) => p.ok === false) ? false : parts.some((p) => p.ok == null) ? null : true;
  const why = parts.filter((p) => p.ok === false).map((p) => `${p.label}: ${p.reasons.join(", ")}`).join(" · ");
  return { ok, parts, ice: parts.some((p) => p.ice), why };
}
