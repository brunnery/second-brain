/* ================================================================
   WEEKLY GROCERIES — starting list for the cut week (see foodWeek.js).
   buy = what goes in the basket, use = grams actually eaten per week
   (that is what the kcal / protein estimate counts). kcal + p per 100 g
   are typical label values until the real product is entered in the app.
   staple = only bought when nearly empty.
   ================================================================ */
const g = (id, name, cat, buy, use, kcal, p, staple = false) => ({ id, name, cat, buy, use, kcal, p, staple, exact: false, brand: "", store: "" });

export const GROCERY_CATS = { meat: "Meat", dairy: "Dairy and eggs", frozen: "Frozen", bread: "Bread and fruit", other: "Other", staple: "Only when nearly empty" };

export const GROCERIES = [
  g("chicken", "Chicken breast", "meat", "2 kg", 2000, 108, 23.5),
  g("mince", "Lean mince 5 %", "meat", "800 g", 800, 125, 21),
  g("coldcuts", "Chicken cold cuts", "meat", "250 g", 250, 100, 20),
  g("quark", "Quark or skyr for snacks", "dairy", "4 × 500 g", 2000, 66, 11.5),
  g("skyr", "Skyr, plain", "dairy", "1 kg", 1000, 62, 11),
  g("cottage", "Cottage cheese", "dairy", "4 × 200 g", 750, 98, 12),
  g("eggs", "Eggs", "dairy", "12", 540, 140, 12.5), // 9 eggs of 60 g
  g("asiamix", "Asia mix", "frozen", "1 kg", 600, 35, 2),
  g("broccolimix", "Broccoli mix", "frozen", "750 g", 600, 34, 2.8),
  g("medmix", "Mediterranean mix", "frozen", "750 g", 600, 40, 1.5),
  g("toast", "Wholegrain toast", "bread", "1 pack", 400, 250, 9),
  g("bananas", "Bananas", "bread", "1 kg", 480, 89, 1.1),
  g("rice", "Rice", "staple", "600 g a week", 600, 355, 7, true), // 6 boxes + 2 fresh dinners
  g("pasta", "Pasta", "staple", "300 g a week", 300, 355, 12.5, true),
  g("passata", "Passata", "staple", "500 g a week", 500, 32, 1.5, true),
  g("oats", "Oats", "staple", "150 g a week", 150, 370, 13, true),
  g("berries", "Frozen berries", "staple", "1 pack per 2 weeks", 240, 45, 1, true),
  g("clearwhey", "Clear whey", "staple", "210 g a week", 210, 360, 83, true),
  g("whey", "Whey for the oats", "staple", "45 g a week", 45, 380, 78, true),
  g("extras", "Teriyaki or soy, spices, honey", "staple", "", 100, 200, 2, true),
];
