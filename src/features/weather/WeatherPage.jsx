/* Weather by the hour with the motorbike verdict for the commute (06–08 and 16–18). */
import { useEffect, useRef, useState } from "react";
import { Motorbike as Bike, MapPin, Search, Snowflake } from "lucide-react";
import { PageHead, Sheet, Note, Empty, toast } from "../../components/ui.jsx";
import { useWeatherPlace } from "../hubStores.js";
import { useWeather, searchPlace } from "./useWeather.js";
import { rideDay, WINDOWS, DRY_PROB } from "./engine/ride.js";
import { fromISO, today, fmtDay } from "../../lib/dates.js";
import { go } from "../../app/router.js";

const wd = (iso) => fromISO(iso).toLocaleDateString("en-GB", { weekday: "short" });
const tone = (ok) => (ok == null ? "var(--faint)" : ok ? "var(--good)" : "var(--bad)");
const word = (ok) => (ok == null ? "–" : ok ? "Yes" : "No");
const deg = (t) => (t == null ? "–" : `${Math.round(t)}°`);
const inWindow = (h) => WINDOWS.some((w) => h >= w.from && h <= w.to);

function PlaceSheet({ onClose }) {
  const [, setWeather] = useWeatherPlace();
  const [q, setQ] = useState("");
  const [list, setList] = useState(null);
  const find = async (e) => {
    e.preventDefault();
    if (q.trim().length < 2) return;
    try { setList(await searchPlace(q.trim())); } catch (x) { toast(x.message); }
  };
  return (
    <Sheet title="Forecast location" onClose={onClose}>
      <form className="hstack" onSubmit={find}>
        <input className="input grow" autoFocus placeholder="Town or village" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Town" />
        <button className="btn primary"><Search size={16} /> Search</button>
      </form>
      {list && <div className="card flush list mt">
        {list.map((p) => <button key={`${p.lat}${p.lon}`} className="row" onClick={() => { setWeather((w) => ({ ...w, place: { name: p.name, lat: p.lat, lon: p.lon } })); onClose(); }}>
          <MapPin size={16} className="faint" /><div className="grow"><b>{p.name}</b><div className="meta">{p.sub}</div></div></button>)}
        {!list.length && <Empty>No place found.</Empty>}
      </div>}
    </Sheet>
  );
}

export default function WeatherPage() {
  const { place, days, at, error, stale } = useWeather();
  const [picked, setPicked] = useState(null);
  const [sheet, setSheet] = useState(false);
  const dates = Object.keys(days).filter((d) => d >= today());
  const d = dates.includes(picked) ? picked : dates[0];
  const r = d ? rideDay(days[d]) : null;
  // open the hourly view at 05:00 instead of midnight
  const hours = useRef(null);
  useEffect(() => { const el = hours.current; if (el) el.scrollLeft = el.children[5].offsetLeft - el.children[0].offsetLeft; }, [d]);
  return (
    <div className="stack area-money wx-page">
      <PageHead eyebrow={at ? `Updated ${new Date(at).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" })}` : "Forecast"} title="Weather"
        right={<button className="chip" onClick={() => setSheet(true)}><MapPin size={14} /> {place.name}</button>} />
      {error && <Note color="var(--bad)">{error}</Note>}
      {stale && <Note color="var(--warn)">This forecast is more than 6 hours old.</Note>}
      {!d && !error && <Empty>Loading the forecast…</Empty>}
      {d && <>
        <div className="day-strip" role="tablist" aria-label="Day">
          {dates.map((x) => { const v = rideDay(days[x]); return (
            <button key={x} type="button" role="tab" className="day-pill" aria-selected={x === d} data-on={x === d ? "1" : undefined} data-today="1" onClick={() => setPicked(x)}>
              <span className="xs">{wd(x)}</span><b>{fromISO(x).getDate()}</b><span className="xs" style={{ color: tone(v.ok), fontWeight: 700 }}>{word(v.ok)}</span>
            </button>); })}
        </div>
        <div className="card hero stack" style={{ "--accent": tone(r.ok) }}>
          <div className="hstack">
            <span className="icon-tile"><Bike size={18} /></span>
            <div className="grow"><div className="eyebrow">Motorbike · {fmtDay(d)}</div>
              <div className="h2">{r.ok == null ? "No verdict yet" : r.ok ? "Yes, take the bike" : "No, leave it at home"}</div>
              {r.why && <div className="small muted">{r.why}</div>}
            </div>
          </div>
          {r.ice && <div className="small hstack"><Snowflake size={16} color="var(--money)" /> Close to freezing. Watch out for ice.</div>}
          <div className="grid2">
            {r.parts.map((p) => (
              <div key={p.key} className="wx-window" style={{ "--v": tone(p.ok) }}>
                <div className="between"><b>{p.label}</b><span style={{ color: "var(--v)", fontWeight: 700 }}>{word(p.ok)}</span></div>
                <table><thead><tr><th>Time</th><th>Temp</th><th>Rain</th></tr></thead><tbody>
                  {days[d].filter((x) => x.h >= p.from && x.h <= p.to).map((x) => <tr key={x.h}><td>{String(x.h).padStart(2, "0")}:00</td><td>{deg(x.temp)}</td><td>{x.prob ?? "–"}%</td></tr>)}
                </tbody></table>
              </div>
            ))}
          </div>
        </div>
        <div className="card">
          <h2 className="h2" style={{ marginBottom: 10 }}>By the hour</h2>
          <div className="wx-hours" ref={hours}>
            {days[d].map((x) => (
              <div key={x.h} data-win={inWindow(x.h) ? "1" : undefined} aria-label={`${x.h}:00, ${deg(x.temp)}, ${x.prob}% rain`}>
                <b>{deg(x.temp)}</b><span className="wx-bar"><i style={{ height: `${x.prob || 0}%` }} /></span><span className="xs">{x.prob ?? "–"}%</span><span className="xs faint">{String(x.h).padStart(2, "0")}</span>
              </div>
            ))}
          </div>
          <div className="xs muted mt">Bars show the chance of rain. Highlighted hours are your commute.</div>
        </div>
        <div className="xs faint">Yes = no rain, rain chance under {DRY_PROB}% and above 0 °C from 06 to 08 and from 16 to 18. Data: MeteoSwiss for about 5 days, then the general forecast, via Open-Meteo.</div>
      </>}
      {sheet && <PlaceSheet onClose={() => setSheet(false)} />}
    </div>
  );
}

/* Today (phone): one line, tap for details */
export function RideCard() {
  const { days } = useWeather();
  const hours = days[today()];
  if (!hours) return null;
  const r = rideDay(hours);
  return (
    <button type="button" className="card tight hstack press" style={{ "--accent": tone(r.ok), color: "inherit", textAlign: "left", width: "100%" }} onClick={() => go("weather")}>
      <span className="icon-tile"><Bike size={18} /></span>
      <div className="grow"><div className="eyebrow">Motorbike today</div><div className="h3">{r.ok == null ? "No verdict yet" : r.ok ? (r.ice ? "Yes, but watch for ice" : "Yes") : "No"}</div>{r.why && <div className="xs muted">{r.why}</div>}</div>
      <span className="small muted">{r.parts.map((p) => deg(p.minTemp)).join(" / ")}</span>
    </button>
  );
}
