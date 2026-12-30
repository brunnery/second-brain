/* Which drawn city is the laptop in? Pure, unit-tested. */
export const CITIES = {
  zurich: { name: "Zürich", lat: 47.37, lon: 8.54, km: 45 },
  london: { name: "London", lat: 51.51, lon: -0.13, km: 35 },
};
export function distanceKm(a, b) {
  const r = Math.PI / 180, dLat = (b.lat - a.lat) * r, dLon = (b.lon - a.lon) * r;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * r) * Math.cos(b.lat * r) * Math.sin(dLon / 2) ** 2;
  return 12742 * Math.asin(Math.sqrt(h));
}
/** → "zurich" | "london" | null (somewhere without a drawing) */
export const cityAt = (pos) => Object.keys(CITIES).find((k) => distanceKm(CITIES[k], pos) <= CITIES[k].km) || null;
