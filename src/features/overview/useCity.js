/* The city for the picture. "auto" asks the browser for the location; only the city's name is kept,
   on this device. Position data is never stored or synced. */
import { useEffect } from "react";
import { useLocal } from "../../lib/storage.js";
import { cityAt } from "./engine/city.js";

export function useCity() {
  const [mode, setMode] = useLocal("cityMode", "zurich"); // zurich | london | auto
  const [here, setHere] = useLocal("cityHere", null);
  useEffect(() => {
    if (mode !== "auto" || !navigator.geolocation) return undefined;
    let off = false;
    const find = () => {
      if (document.visibilityState === "hidden") return;
      navigator.geolocation.getCurrentPosition((p) => { if (!off) setHere(cityAt({ lat: p.coords.latitude, lon: p.coords.longitude }) || "elsewhere"); }, () => {}, { maximumAge: 30 * 60e3, timeout: 15e3 });
    };
    find();
    document.addEventListener("visibilitychange", find);
    return () => { off = true; document.removeEventListener("visibilitychange", find); };
  }, [mode, setHere]);
  /** Must run from a click, so the browser may ask. Resolves to an error text or null. */
  const choose = (m) => new Promise((ok) => {
    if (m !== "auto") { setMode(m); return ok(null); }
    if (!navigator.geolocation) return ok("This browser has no location.");
    navigator.geolocation.getCurrentPosition((p) => { setHere(cityAt({ lat: p.coords.latitude, lon: p.coords.longitude }) || "elsewhere"); setMode("auto"); ok(null); },
      () => ok("No location. Allow it for this app in Edge and in the Windows privacy settings."), { timeout: 15e3 });
    return undefined;
  });
  return { mode, choose, city: mode === "auto" ? here || "zurich" : mode };
}
