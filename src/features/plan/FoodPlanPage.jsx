/* Laptop: the food week as a page — meals per day, Sunday cooking, shopping list. */
import { useState } from "react";
import { PageHead, Seg } from "../../components/ui.jsx";
import { useProfile } from "../profile/store.js";
import { BOXES, COOK_STEPS } from "../nutrition/data/foodWeek.js";
import { useGroceries } from "../nutrition/groceryStore.js";
import { groupGroceries } from "../nutrition/engine/groceries.js";
import { go } from "../../app/router.js";
import { foodDay, foodPhase, boxMacro, weekAverage } from "../nutrition/engine/foodWeek.js";
import StorageGuide from "../nutrition/StorageGuide.jsx";
import { useFoodWeek, useTargets } from "../coach.js";
import { num } from "../../lib/format.js";
import { today, addDays, dayIdx, fmtShort, WEEKDAYS_LONG } from "../../lib/dates.js";

export default function FoodPlanPage({ date }) {
  const [profile] = useProfile();
  const [groceries] = useGroceries();
  const now = foodPhase(profile);
  const iso = date || today();
  // cooking on the weekend before the cut is already for the cut
  const [phase, setPhase] = useState(foodDay(now.cutStart && iso >= addDays(now.cutStart, -2) ? now.cutStart : iso, now).phase);
  // the current (or clicked) day first and twice as wide, then the days after it: 3 cards + 4 cards
  // before the cut starts, show its first week (long run, targets)
  const shown = phase === "cut" && now.cutStart && iso < now.cutStart ? now.cutStart : iso;
  const week = useFoodWeek(shown, phase);
  const avg = weekAverage(week);
  const target = useTargets({ goal: phase, iso: shown });
  const first = dayIdx(iso);
  const days = Array.from({ length: 7 }, (_, i) => (first + i) % 7).map((wd) => ({ wd, ...week[wd] }));

  return (
    <div className="area-food">
      <PageHead eyebrow="What to eat and what to cook" title="Food plan" right={<Seg value={phase} onChange={setPhase} options={[["bulk", "Bulk"], ["cut", now.cutStart ? `Cut, from ${fmtShort(now.cutStart)}` : "Cut"]]} />} />
      <div className="stack" style={{ gap: 20 }}>
        <div className="food-avg"><div><b className="big">{num(avg.kcal)} kcal</b><span className="small muted">average a day, target {num(target.kcal)}</span></div><div><b className="big">{num(avg.protein)} g</b><span className="small muted">protein a day, target {num(target.protein)} g</span></div><p className="small muted">{phase === "cut" ? `Target = about ${num(target.tdee)} kcal burned a day minus ${num(-target.delta)}. ` : ""}Estimates until you enter the label values under Groceries.</p></div>
        {phase === "cut" ? (
          <>
            <section className="card">
              <h2 className="h2">Sunday: cook 10 boxes</h2>
              <div className="food-cook">
                <div>
                  {Object.entries(BOXES).map(([k, b]) => (
                    <div key={b.name} className="food-box"><b className="big">{b.boxes}</b><div><h3 className="h3">{b.name} <span className="small muted">{num(Math.round(boxMacro(k, groceries.items).kcal / 10) * 10)} kcal, {num(boxMacro(k, groceries.items).p)} g protein</span></h3><p className="small">Per portion: {b.amount}</p><p className="small muted">{b.where}</p></div></div>
                  ))}
                </div>
                <ol className="plan-ul">{COOK_STEPS.map((s) => <li key={s}>{s}</li>)}</ol>
              </div>
            </section>
            <section className="food-days">
              {days.map((f, i) => (
                <div key={f.wd} className="card" data-first={i === 0 ? "1" : undefined}>
                  <div className="card-head"><h2 className="h2">{WEEKDAYS_LONG[f.wd]}{i === 0 && iso === today() && <span className="accent small"> Today</span>}</h2><span className="small muted">{num(f.kcal)} kcal · {f.protein} g protein</span></div>
                  <dl className="food-list">{f.eat.map((m, k) => <div key={k}><dt>{m.when}</dt><dd><b>{m.name}</b><span>{m.amount}</span></dd></div>)}</dl>
                  <h3 className="h3 accent" style={{ margin: "14px 0 6px" }}>To do</h3>
                  <ul className="plan-ul" style={{ marginTop: 0 }}>{f.prep.map((p) => <li key={p.name}>{p.name}{p.detail && <span className="muted">. {p.detail}</span>}</li>)}</ul>
                </div>
              ))}
            </section>
            <section className="card">
              <div className="card-head"><h2 className="h2">Shopping, once a week</h2><button type="button" className="btn sm ghost" onClick={() => go("groceries")}>Open groceries</button></div>
              <div className="food-shop">
                {groupGroceries(groceries.items).map(([cat, items]) => (
                  <div key={cat}><h3 className="h3">{cat}</h3>{items.map((x) => <div key={x.id} className="between small"><span>{x.name}</span><span className="muted">{x.buy}</span></div>)}</div>
                ))}
              </div>
            </section>
            <StorageGuide />
          </>
        ) : (
          <section className="card">
            <h2 className="h2">Every day</h2>
            <p className="small muted" style={{ margin: "4px 0 0" }}>Weights are raw for meat, dry for rice and pasta. </p>
            <dl className="food-list" style={{ marginTop: 12 }}>{days[0].eat.map((m, k) => <div key={k}><dt>{m.when}</dt><dd><b>{m.name}</b><span>{m.amount}</span></dd></div>)}</dl>
          </section>
        )}
      </div>
    </div>
  );
}
