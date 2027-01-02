/* Carbs during a run (pure, tested). Agreed 2 Jan 2027: nothing below 12 km (under about 75–80 min),
   then gels + carb drink: about 40 g carbs an hour, 50 g from 24 km. 1 gel = 25 g, 500 ml drink = 30 g. */
export const FUEL_FROM_KM = 12;
export function runFuel(km, minutes) {
  if (!km || km < FUEL_FROM_KM) return null;
  const long = km >= 24, bottles = long ? 2 : 1;
  const gels = Math.max(1, Math.round(((minutes / 60) * (long ? 50 : 40) - bottles * 30) / 25));
  const carbs = gels * 25 + bottles * 30;
  return { gels, bottles, carbs, text: `${gels} gel${gels > 1 ? "s" : ""} and ${bottles * 500} ml carb drink, about ${carbs} g carbs` };
}
