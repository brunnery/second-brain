/* Latest checks + price history of flights and products (written by the server, read only here). */
import { useCallback, useEffect, useState } from "react";
import { useLocal } from "../../lib/storage.js";
import { hub, table, signedIn } from "../../lib/cloud.js";
import { syncNow } from "../../lib/sync.js";
import { toast } from "../../components/ui.jsx";

export function useWatch(kind) {
  const [cache, setCache] = useLocal(`watch.${kind}`, { state: [], points: [] });
  const [checking, setChecking] = useState([]);
  const load = useCallback(async () => {
    if (!signedIn()) return;
    try {
      const [state, points] = await Promise.all([table(`watch_state?select=item_id,status,data,checked_at&kind=eq.${kind}`), table(`watch_points?select=item_id,date,price&kind=eq.${kind}&order=date`)]);
      setCache({ state, points });
    } catch { /* offline: keep what we have */ }
  }, [kind, setCache]);
  useEffect(() => { load(); }, [load]);
  const check = async (id) => {
    if (!signedIn()) return toast("Sign in under Cloud sync first.");
    setChecking((c) => [...c, id]);
    try { await syncNow(); await hub({ action: "check", kind, id }); await load(); } catch (e) { toast(e.message); }
    setChecking((c) => c.filter((x) => x !== id));
    return undefined;
  };
  const of = (id) => ({
    latest: cache.state.find((s) => s.item_id === id) || null,
    points: cache.points.filter((p) => p.item_id === id).map((p) => ({ date: p.date, price: Number(p.price) })),
    checking: checking.includes(id),
  });
  return { of, check };
}
