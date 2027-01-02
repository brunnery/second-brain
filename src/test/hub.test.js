/* Tests for the hub features (Dec 2026): weather, calendars, uni, travel, prices, money KPIs, progress. */
import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { byDay, mergeModels, rideDay } from "../features/weather/engine/ride.js";
import { readIcs } from "../features/week/engine/ics.js";
import { overlaps, endOf } from "../features/week/engine/overlap.js";
import { gradeStats, semLoad, semEcts, currentSemester } from "../features/uni/engine/uni.js";
import { thuToSun, priceFromHtml, parsePrice, alertFor, flightWindows } from "../features/travel/engine/track.js";
import { evalExpr, readMoneyDesk, currentPeriod } from "../features/money/engine/moneydesk.js";
import { cityAt } from "../features/overview/engine/city.js";
import { weekWeight, weightChange, weekTodos } from "../features/progress/engine/progress.js";
import { GROCERIES } from "../features/nutrition/data/groceries.js";
import { groceryWeek, labelCount, groupGroceries, toggleItem, toggleDone, resetWeek, isShoppingDay } from "../features/nutrition/engine/groceries.js";

describe("groceries", () => {
  const g0 = { items: GROCERIES, ticks: {}, done: {} };
  const sat = "2027-01-02", sun = "2027-01-03", mon = "2027-01-04";
  const all = GROCERIES.filter((i) => !i.staple).reduce((g, i) => toggleItem(g, sat, i.id), g0);
  it("ticks hold for the week and start fresh on Monday", () => {
    const g = toggleItem(g0, sat, "chicken");
    expect(groceryWeek(g, sun).ticks.chicken).toBe(true);
    expect(groceryWeek(g, mon).ticks.chicken).toBeUndefined();
    expect(groceryWeek(toggleItem(g, sun, "chicken"), sat).ticks.chicken).toBeUndefined();
  });
  it("done when all is ticked without staples, or by the one tick", () => {
    expect(groceryWeek(all, sat)).toMatchObject({ left: 0, done: true });
    expect(groceryWeek(toggleItem(all, sat, "eggs"), sat).done).toBe(false);
    const one = toggleDone(g0, sat);
    expect(groceryWeek(one, sun).done).toBe(true);
    expect(groceryWeek(toggleDone(one, sat), sat).done).toBe(false);
    expect(groceryWeek(resetWeek(all, sat), sat)).toMatchObject({ done: false, left: groceryWeek(g0, sat).total });
  });
  it("old weeks are dropped", () => expect(Object.keys(toggleItem(toggleItem(g0, sat, "eggs"), "2027-06-05", "eggs").ticks)).toEqual(["2027-05-31"]));
  it("counts label values", () => expect(labelCount([{ kcal: 100, exact: true }, { kcal: 50 }, { kcal: null }])).toEqual({ exact: 1, total: 2 }));
  it("groups by store, unknown last, nothing lost", () => {
    const items = GROCERIES.map((i) => (i.id === "eggs" ? { ...i, store: "Coop" } : i));
    expect(groupGroceries(items, "store").map((x) => x[0])).toEqual(["Coop", "No store yet"]);
    expect(groupGroceries(items).flatMap((x) => x[1])).toHaveLength(GROCERIES.length);
  });
  it("box only on the weekend", () => expect([sat, sun, mon].map(isShoppingDay)).toEqual([true, true, false]));
});

import { buildTimeline, nowIndex, toggleRow } from "../features/overview/engine/timeline.js";
import { foodDay } from "../features/nutrition/engine/foodWeek.js";
describe("day timeline", () => {
  const at = (t, k) => t.items.find((i) => i.key === k)?.at;
  const mon = buildTimeline({ d: 0, food: foodDay("2027-01-04", { goal: "cut" }), gym: { start: "07:00", minutes: 60, title: "Push A" },
    cardio: [{ key: "r", when: "am", start: "05:30", minutes: 30, title: "Run" }], routine: { start: "21:00", minutes: 8, title: "Back" },
    events: [{ key: "w", title: "Work", start: "08:30", end: "17:30", source: "work" }, { key: "s", title: "Read", start: null, source: "study" }] });
  it("meals sit around run and gym, in order", () => {
    expect([at(mon, "meal:Before run"), at(mon, "meal:Breakfast"), at(mon, "meal:After gym"), at(mon, "meal:Lunch"), at(mon, "meal:Dinner")]).toEqual(["05:15", "06:05", "08:05", "12:00", "18:15"]);
    expect(mon.items.map((i) => i.at)).toEqual([...mon.items.map((i) => i.at)].sort());
    expect(mon.allDay.map((e) => e.key)).toEqual(["s"]);
    expect(at(mon, "prep:cook") < at(mon, "meal:Dinner")).toBe(true);
  });
  it("cardio after lifting pushes the shake, a long run pushes brunch", () => {
    const tue = buildTimeline({ d: 1, food: foodDay("2027-01-05", { goal: "cut" }), gym: { start: "07:00", minutes: 38, title: "Legs" }, cardio: [{ key: "s", when: "post", start: "07:38", minutes: 22, title: "Stairs" }] });
    expect([at(tue, "meal:Breakfast"), at(tue, "meal:After gym")]).toEqual(["05:30", "08:05"]);
    const sun = buildTimeline({ d: 6, food: foodDay("2027-05-30", { goal: "cut" }), cardio: [{ key: "l", when: "long", start: "08:00", minutes: 204, title: "Run" }] });
    expect([at(sun, "meal:Before run"), at(sun, "meal:After run"), at(sun, "meal:Brunch")]).toEqual(["07:15", "11:35", "12:10"]);
  });
  it("weigh-in and creatine come first", () => {
    expect(mon.items.slice(0, 3).map((i) => `${i.at} ${i.key}`)).toEqual(["05:05 weight", "05:10 creatine", "05:15 meal:Before run"]);
  });
  it("now marker", () => { expect(nowIndex(mon.items, "04:00")).toBe(0); expect(nowIndex(mon.items, "23:00")).toBe(mon.items.length); });
  it("the last meal ticks Food logged, un-ticking clears it", () => {
    let n = toggleRow({}, "d", "a", ["a", "b"]); expect(n.foodLogged?.d).toBeUndefined();
    n = toggleRow(n, "d", "b", ["a", "b"]); expect(n.foodLogged.d).toBe(true);
    n = toggleRow(n, "d", "prep:pm", ["a", "b"]); expect(n.foodLogged.d).toBe(true);
    expect(toggleRow(n, "d", "a", ["a", "b"]).foodLogged.d).toBe(false);
  });
});

const day = (patch = {}) => Array.from({ length: 24 }, (_, h) => ({ h, temp: 8, prob: 5, mm: 0, ...(patch[h] || {}) }));
describe("motorbike rule", () => {
  it("yes when dry and above zero in both windows", () => expect(rideDay(day()).ok).toBe(true));
  it("rain outside the commute does not matter", () => expect(rideDay(day({ 12: { mm: 5, prob: 100 }, 6: { mm: 2, prob: 90 }, 9: { mm: 2, prob: 90 } })).ok).toBe(true));
  it("evening rain (17–18 h) is a no", () => { const r = rideDay(day({ 18: { mm: 0.4, prob: 60 } })); expect(r.ok).toBe(false); expect(r.why).toContain("Evening"); expect(r.parts[0].ok).toBe(true); });
  it("0 °C is a no, 1 °C a yes with ice warning", () => {
    expect(rideDay(day({ 6: { temp: 0 } })).ok).toBe(false);
    const r = rideDay(day({ 6: { temp: 1 } })); expect(r.ok).toBe(true); expect(r.ice).toBe(true);
  });
  it("missing hours are unknown, never a yes", () => { expect(rideDay([]).ok).toBe(null); expect(rideDay(day({ 18: { prob: null } })).ok).toBe(null); });
  it("uses MeteoSwiss first and never mixes models within an hour", () => {
    const h = mergeModels({ time: ["a", "b", "c"], temperature_2m_meteoswiss_icon_seamless: [1, 2, null], precipitation_meteoswiss_icon_seamless: [0, 0, null], precipitation_probability_meteoswiss_icon_seamless: [5, null, null], temperature_2m_best_match: [9, 9, 9], precipitation_best_match: [1, 1, 1], precipitation_probability_best_match: [50, 50, 50] });
    expect(h.temperature_2m).toEqual([1, 9, 9]); expect(h.precipitation_probability).toEqual([5, 50, 50]);
  });
  it("groups Open-Meteo hours by day", () => expect(byDay({ time: ["2026-12-30T06:00"], temperature_2m: [2], precipitation_probability: [10], precipitation: [0] })["2026-12-30"][0]).toEqual({ h: 6, temp: 2, prob: 10, mm: 0 }));
});

const cal = (...ev) => ["BEGIN:VCALENDAR", ...ev.flatMap((e) => ["BEGIN:VEVENT", ...e, "END:VEVENT"]), "END:VCALENDAR"].join("\r\n");
const R = { from: "2027-01-04", to: "2027-01-17" };
const short = (l) => l.map((e) => `${e.date} ${e.start || "all"}-${e.end || "day"} ${e.title}`);
describe("calendar reader", () => {
  it("UTC, Windows zone and all-day", () => {
    expect(short(readIcs(cal(
      ["UID:1", "DTSTART:20270104T080000Z", "DTEND:20270104T090000Z", "SUMMARY:Zoom\\, Team"],
      ["UID:2", 'DTSTART;TZID="W. Europe Standard Time":20270105T101500', "DTEND;TZID=W. Europe Standard Time:20270105T120000", "SUMMARY:Lecture"],
      ["UID:3", "DTSTART;VALUE=DATE:20270106", "DTEND;VALUE=DATE:20270108", "SUMMARY:Ski"],
    ), R))).toEqual(["2027-01-04 09:00-10:00 Zoom, Team", "2027-01-05 10:15-12:00 Lecture", "2027-01-06 all-day Ski", "2027-01-07 all-day Ski"]);
  });
  it("weekly series with exception, moved and cancelled occurrence", () => {
    const l = readIcs(cal(
      ["UID:s", "DTSTART;TZID=Europe/Zurich:20261005T130000", "DTEND;TZID=Europe/Zurich:20261005T140000", "RRULE:FREQ=WEEKLY;BYDAY=MO,WE,FR;UNTIL=20270115T120000Z", "EXDATE;TZID=Europe/Zurich:20270106T130000", "SUMMARY:Standup"],
      ["UID:s", "RECURRENCE-ID;TZID=Europe/Zurich:20270108T130000", "DTSTART;TZID=Europe/Zurich:20270109T150000", "DTEND;TZID=Europe/Zurich:20270109T160000", "SUMMARY:Standup moved"],
      ["UID:s", "RECURRENCE-ID:20270111T120000Z", "DTSTART:20270111T120000Z", "DTEND:20270111T130000Z", "STATUS:CANCELLED", "SUMMARY:Standup"],
    ), R);
    expect(short(l)).toEqual(["2027-01-04 13:00-14:00 Standup", "2027-01-09 15:00-16:00 Standup moved", "2027-01-13 13:00-14:00 Standup", "2027-01-15 13:00-14:00 Standup"]);
  });
  it("keeps the clock time across daylight saving and honours COUNT + INTERVAL", () => {
    const l = readIcs(cal(["UID:d", "DTSTART;TZID=Europe/Zurich:20270315T090000", "DURATION:PT1H30M", "RRULE:FREQ=WEEKLY;INTERVAL=2;COUNT=3", "SUMMARY:X"]), { from: "2027-03-01", to: "2027-06-30" });
    expect(short(l)).toEqual(["2027-03-15 09:00-10:30 X", "2027-03-29 09:00-10:30 X", "2027-04-12 09:00-10:30 X"]);
  });
  it("monthly by weekday, last weekday, yearly", () => {
    const l = (rule, s) => readIcs(cal(["UID:m", `DTSTART;VALUE=DATE:${s}`, `RRULE:${rule}`, "SUMMARY:M"]), { from: "2027-01-01", to: "2027-03-31" }).map((e) => e.date);
    expect(l("FREQ=MONTHLY;BYDAY=2TU", "20261208")).toEqual(["2027-01-12", "2027-02-09", "2027-03-09"]);
    expect(l("FREQ=MONTHLY;BYDAY=MO,TU,WE,TH,FR;BYSETPOS=-1", "20261231")).toEqual(["2027-01-29", "2027-02-26", "2027-03-31"]);
    expect(l("FREQ=YEARLY", "20010214")).toEqual(["2027-02-14"]);
    expect(l("FREQ=MONTHLY", "20261231")).toEqual(["2027-01-31", "2027-03-31"]);
  });
  it("splits an event across midnight, unfolds lines, ignores alarms", () => {
    const l = readIcs(cal(["UID:n", "DTSTART;TZID=Europe/Zurich:20270108T220000", "DTEND;TZID=Europe/Zurich:20270109T020000", "SUMMARY:Par\r\n ty", "BEGIN:VALARM", "SUMMARY:nope", "END:VALARM"]), R);
    expect(short(l)).toEqual(["2027-01-08 22:00-24:00 Party", "2027-01-09 00:00-02:00 Party"]);
  });
  it("finds overlaps", () => {
    expect([...overlaps([{ key: "a", start: "08:00", end: "10:00" }, { key: "b", start: "09:30", end: "11:00" }, { key: "c", start: "11:00", end: "12:00" }])]).toEqual(["a", "b"]);
    expect(endOf("23:30", 60)).toBe("24:00");
  });
});

describe("uni", () => {
  const sems = [{ from: "2026-09-14", to: "2027-02-19", work: 60, ects: 15, courses: [{ id: "a", ects: 4, grade: 5.5 }, { id: "b", ects: 8, grade: 4 }, { id: "c", ects: 8, passFail: true, passed: true }, { id: "d", ects: 4 }], blocks: [{ course: "a", start: "18:00", end: "20:00" }, { course: "work", start: "08:00", end: "12:00" }] }];
  it("weights grades by ECTS, leaves pass/fail out, says what is needed", () => {
    const g = gradeStats(sems, 5);
    expect(g.avg).toBeCloseTo(4.5); expect(g.earned).toBe(20); expect(g.openEcts).toBe(4); expect(g.needed).toBeCloseTo(6.5);
    expect(gradeStats([], 5).avg).toBe(null);
  });
  it("load = job + credits", () => { const l = semLoad(sems[0]); expect(semEcts(sems[0])).toBe(24); expect(l.job).toBeCloseTo(25.2); expect(l.courses[0].planned).toBe(2); expect(l.jobPlanned).toBe(4);
    const i = { ...sems[0], ects: 0, courses: [{ id: "x", ects: 8, atWork: true }] }; expect(semLoad(i).uni).toBe(0); });
  it("picks the running or next semester", () => expect(currentSemester([{ id: 1, from: "2026-09-01", to: "2027-02-01" }, { id: 2, from: "2027-02-22", to: "2027-08-31" }], "2027-02-10").id).toBe(2));
});

describe("flights + prices", () => {
  const f = (d, r, p, x = {}) => ({ departure_date: d, return_date: r, price: { amount: p, currency: "CHF" }, outbound_departure_local: `${d}T10:25:00+01:00`, ...x });
  it("keeps Thursday → Sunday only, cheapest per weekend", () => {
    const t = thuToSun([f("2027-03-05", "2027-03-08", 176), f("2027-03-04", "2027-03-07", 203), f("2027-03-04", "2027-03-07", 182), f("2027-03-11", "2027-03-14", 181), f("2027-03-18", "2027-03-21", 90, { price: { amount: 90, currency: "EUR" } })]);
    expect(t.map((x) => [x.out, x.price, x.outAt])).toEqual([["2027-03-11", 181, "10:25"], ["2027-03-04", 182, "10:25"]]);
  });
  it("windows cover every departure day without gaps", () => { const w = flightWindows("2027-01-01"); expect(w).toHaveLength(3); expect(w[1].earliest <= w[0].latest).toBe(true); });
  it("reads structured prices", () => {
    expect(priceFromHtml('<script type="application/ld+json">{"@graph":[{"@type":"Product","offers":{"@type":"Offer","price":"1\'299.90","priceCurrency":"CHF"}}]}</script>')).toEqual({ price: 1299.9, currency: "CHF" });
    expect(priceFromHtml('<meta content="49.95" property="product:price:amount"><meta property="product:price:currency" content="CHF">')).toEqual({ price: 49.95, currency: "CHF" });
    expect(priceFromHtml("<p>Only CHF 12.–</p>")).toBe(null);
    expect(parsePrice("1.299,00")).toBe(1299); expect(parsePrice("1,299.00")).toBe(1299); expect(parsePrice("89.-")).toBe(89);
  });
  it("alerts on a new low or a newly reached target only", () => {
    expect(alertFor([], 100)).toBe(null); expect(alertFor([100, 120], 99)).toBe("low"); expect(alertFor([100], 100)).toBe(null);
    expect(alertFor([100], 80, 85)).toBe("target"); expect(alertFor([80], 80, 85)).toBe(null); expect(alertFor([], 80, 85)).toBe("target");
  });
  it("edge function copies are identical", () => {
    for (const [a, b] of [["week/engine/ics.js", "ics.js"], ["travel/engine/track.js", "track.js"], ["notify/engine/webpush.js", "webpush.js"]])
      expect(readFileSync(new URL(`../../supabase/functions/hub/${b}`, import.meta.url), "utf8")).toBe(readFileSync(new URL(`../features/${a}`, import.meta.url), "utf8"));
  });
});

describe("money desk KPIs", () => {
  it("formulas", () => { expect(evalExpr("=(20+5)*2")).toBe(50); expect(evalExpr("1’082.35")).toBe(1082.35); expect(evalExpr("12,5+3")).toBe(15.5); expect(evalExpr("abc")).toBe(0); expect(evalExpr("5/0")).toBe(0); });
  const m = { start: "2026-12-28", end: "2027-01-27", spar: "1000", lohn: "500", lohnToSpar: "200", income: [{ expr: "2000" }], fixed: [{ expr: "100", proj: "50" }], weekends: { "2026-12-25": { expr: "", items: [] }, "2027-01-01": { expr: "80", items: [{ amount: 20 }] }, "2027-02-05": { expr: "999" } }, cats: [{ proj: "45" }], flex: [{ label: "secret gift", expr: "30" }] };
  it("totals like Money Desk, without single bookings", () => {
    const r = readMoneyDesk({ version: 3, months: { "2027-01": m } });
    const p = r.periods[0];
    expect([p.income, p.spent, p.open, p.leftNow, p.leftEnd, p.savings, p.total]).toEqual([2000, 230, 95, 1770, 1675, 1200, 3270]);
    expect(JSON.stringify(r)).not.toContain("secret");
    expect(currentPeriod(r.periods, "2027-01-02").key).toBe("2027-01");
  });
  it("rejects other files", () => { expect(readMoneyDesk({ a: 1 }).ok).toBe(false); expect(readMoneyDesk(null).ok).toBe(false); });
});

describe("weekly progress", () => {
  const w = [{ date: "2026-12-21", kg: 90 }, { date: "2026-12-23", kg: 91 }, { date: "2026-12-28", kg: 90 }];
  it("weight per week and change", () => { expect(weekWeight(w, "2026-12-21")).toEqual({ avg: 90.5, n: 2 }); expect(weightChange(w, "2026-12-28").kg).toBeCloseTo(-0.5); expect(weightChange(w, "2026-12-21")).toBe(null); });
  it("open to-dos roll into the running week only", () => {
    const t = [{ id: 1, done: null }, { id: 2, done: "2026-12-29" }, { id: 3, done: "2026-12-22" }];
    expect(weekTodos(t, "2026-12-28", "2026-12-30").total).toBe(2); expect(weekTodos(t, "2026-12-21", "2026-12-30").total).toBe(1);
  });
});

describe("city picture", () => {
  it("finds the drawn city, otherwise none", () => {
    expect(cityAt({ lat: 47.45, lon: 8.56 })).toBe("zurich"); expect(cityAt({ lat: 51.47, lon: -0.45 })).toBe("london"); expect(cityAt({ lat: 55.68, lon: 12.57 })).toBe(null);
  });
});
