/* ================================================================
   WEEKLY GROCERIES — shopping list for the cut week (see foodWeek.js,
   whose meals refer to these ids). kcal + p per 100 g are typical label
   values until the real product is entered in the app.
   staple = only bought when nearly empty.
   ================================================================ */
const g = (id, name, cat, buy, kcal, p, staple = false) => ({ id, name, cat, buy, kcal, p, staple, exact: false, brand: "", store: "" });

export const GROCERY_CATS = { meat: "Meat", dairy: "Dairy and eggs", frozen: "Frozen", bread: "Bread and fruit", other: "Other", staple: "Only when nearly empty" };

export const GROCERIES = [
  g("chicken", "Chicken breast", "meat", "1.5 kg", 108, 23.5),
  g("mince", "Lean mince 5 %", "meat", "800 g", 125, 21),
  g("coldcuts", "Chicken cold cuts", "meat", "2 × 125 g", 100, 20),
  g("quark", "Quark or skyr for snacks", "dairy", "3 × 500 g, plus 2 cups at uni", 66, 11.5),
  g("skyr", "Skyr, plain", "dairy", "2 × 500 g", 62, 11),
  g("cottage", "Cottage cheese", "dairy", "4 × 200 g", 98, 12),
  g("eggs", "Eggs", "dairy", "12", 140, 12.5),
  g("asiamix", "Asia mix", "frozen", "1 kg", 35, 2),
  g("broccolimix", "Broccoli mix", "frozen", "750 g", 34, 2.8),
  g("medmix", "Mediterranean mix", "frozen", "750 g", 40, 1.5),
  g("toast", "Wholegrain toast", "bread", "1 pack (500 g)", 250, 9),
  g("bananas", "Bananas", "bread", "7", 89, 1.1),
  g("rice", "Rice", "staple", "900 g a week", 355, 7, true),
  g("pasta", "Pasta", "staple", "600 g a week", 355, 12.5, true),
  g("passata", "Passata", "staple", "500 g a week", 32, 1.5, true),
  g("oats", "Oats", "staple", "340 g a week", 370, 13, true),
  g("berries", "Frozen berries", "staple", "1 pack per 2 weeks", 45, 1, true),
  g("nuts", "Nuts, unsalted", "staple", "210 g a week", 620, 18, true),
  g("oil", "Olive oil", "staple", "1 tbsp per box", 884, 0, true),
  g("clearwhey", "Clear whey", "staple", "210 g a week", 360, 83, true),
  g("whey", "Whey for the oats", "staple", "45 g a week", 380, 78, true),
  g("gel", "Energy gels", "staple", "1–4 per long run from 12 km", 250, 0, true), // 40 g, 25 g carbs
  g("drink", "Carb drink powder", "staple", "30–60 g per long run from 12 km", 380, 0, true),
  g("extras", "Teriyaki or soy, spices, honey", "staple", "", null, null, true),
];
