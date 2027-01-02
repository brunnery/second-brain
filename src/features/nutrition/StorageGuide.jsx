/* Under the shopping list: where everything goes, how long it keeps, what to take out of the freezer when. */
import { STORAGE, TAKE_OUT } from "./data/foodWeek.js";

export default function StorageGuide() {
  return (
    <section className="card">
      <h2 className="h2">Storing and thawing</h2>
      <p className="small muted" style={{ margin: "4px 0 0" }}>One shopping trip a week is enough.</p>
      <div className="store-grid">
        {STORAGE.map(([place, rows]) => (
          <div key={place}><h3 className="h3">{place}</h3><dl>{rows.map(([what, how]) => <div key={what}><dt>{what}</dt><dd>{how}</dd></div>)}</dl></div>
        ))}
        <div><h3 className="h3">What to do when</h3><dl>{TAKE_OUT.map(([when, what]) => <div key={when}><dt>{when}</dt><dd>{what}</dd></div>)}</dl></div>
      </div>
    </section>
  );
}
