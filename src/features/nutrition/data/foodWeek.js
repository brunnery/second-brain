/* ================================================================
   FOOD WEEK — what to eat and what to prepare on each day.
   Cut version = "Wochenroutine" + "Tagespläne" of the Cut-Plan 2027
   sheet (agreed 22 Dec 2026). Bulk version = the portions agreed in
   November. Raw / dry weights. p = protein in g (rough).
   ================================================================ */
const e = (when, name, amount, p) => ({ when, name, amount, p });
const c = (name, detail = "") => ({ name, detail });

const OATS = e("Breakfast, on the bus", "Overnight oats", "50 g oats, 250 g skyr, 15 g whey, frozen berries", 44);
const TOAST = e("Breakfast", "Toast", "2 wholegrain toast, 200 g cottage cheese, 8 slices chicken cold cuts, 1 egg", 52);
const CLEAR = e("After the gym", "Clear whey", "30 g in 300–400 ml cold water", 25);
const BANANA = e("Before the run", "Banana", "and water", 1);
const SNACK = e("Snack", "Quark or skyr", "250 g, cinnamon, 1 tsp honey", 25);
const FRESH = e("Dinner", "Chicken, cooked fresh", "250 g chicken, potatoes or rice, vegetables", 60);

export const BOXES = {
  chicken: { name: "Chicken, rice, veg", amount: "250 g chicken, 75 g rice, 200 g frozen veg", p: 62, boxes: 3, where: "All 3 in the fridge: Mon lunch, Tue dinner, Wed lunch" },
  wok: { name: "Chicken wok", amount: "250 g chicken, 75 g rice, 200 g Asia mix, 1–2 tbsp teriyaki or soy", p: 62, boxes: 3, where: "1 in the fridge: Tue lunch. 2 in the freezer: Thu and Fri lunch" },
  mince: { name: "Mince pasta", amount: "200 g lean mince (5 %), 75 g pasta, 125 g passata, 150 g frozen veg", p: 50, boxes: 4, where: "2 in the fridge: Mon and Wed dinner. 2 in the freezer: Thu and Fri dinner" },
};
const box = (when, k) => e(when, `${BOXES[k].name} box`, BOXES[k].amount, BOXES[k].p);
const HEAT = c("Heat up a box");
const SHAKER = c("Fill the shaker", "30 g clear whey, dry");
const oatsFor = (d) => c(`Mix oats for ${d}`, "50 g oats, 250 g skyr, 15 g whey, berries");

export const CUT_WEEK = [
  { eat: [BANANA, OATS, CLEAR, box("Lunch", "chicken"), SNACK, box("Dinner", "mince")], prep: [HEAT, SHAKER] },
  { eat: [TOAST, CLEAR, box("Lunch", "wok"), SNACK, box("Dinner", "chicken")], prep: [HEAT, oatsFor("Wed"), SHAKER] },
  { eat: [BANANA, OATS, CLEAR, box("Lunch", "chicken"), SNACK, box("Dinner", "mince")], prep: [HEAT, oatsFor("Thu"), SHAKER, c("Move 2 mince boxes to the fridge", "Dinner Thu and Fri. The 2 wok boxes stay frozen.")] },
  { eat: [BANANA, OATS, CLEAR, box("Lunch", "wok"), SNACK, box("Dinner", "mince")], prep: [c("Morning: pack a frozen wok box", "No fridge at uni, it stays cold until noon."), HEAT, SHAKER] },
  { eat: [TOAST, CLEAR, box("Lunch", "wok"), SNACK, box("Dinner", "mince")], prep: [c("Morning: pack a frozen wok box"), HEAT, SHAKER] },
  { eat: [TOAST, CLEAR, e("Lunch", "Eggs and cottage cheese", "3 eggs, 150 g cottage cheese, bread, vegetables", 38), SNACK, { ...FRESH, amount: `${FRESH.amount}. A bit more carbs before the long run` }], prep: [c("Weekly shopping", "After the gym, about 45 min"), c("Cook dinner fresh")] },
  { eat: [e("Before the long run", "Toast and banana", "coffee", 5), { ...CLEAR, when: "After the run" }, e("Brunch", "Eggs and skyr", "3 eggs, 250 g skyr, bread or fruit", 45), SNACK, FRESH, { ...SNACK, when: "Evening snack" }],
    cook: true, prep: [c("Meal prep: 10 boxes", "3 chicken rice, 3 wok, 4 mince pasta. About 2–2.5 h"), c("Boil 4 eggs", "For toast on Tue, Fri and Sat"), oatsFor("Mon"), SHAKER, c("Pack for work", "3 lunch boxes, 3 quark")] },
];

const BULK_BOX = "250 g chicken or 175 g mince, 125 g rice or pasta, vegetables";
const bulkDay = [
  e("Breakfast", "Toast", "2 wholegrain toast, cottage cheese, 4 slices chicken cold cuts, 1 egg", 36),
  e("Lunch", "Box", BULK_BOX, 55),
  e("Shake", "Protein shake", "milk, 1 banana, 50 g oats", 38),
  e("Dinner", "Box", BULK_BOX, 55),
];
export const BULK_WEEK = [0, 1, 2, 3, 4, 5, 6].map((d) => ({
  eat: bulkDay, prep: d === 6 ? [c("Cook the boxes for the week", `Per box: ${BULK_BOX}`)] : [], cook: d === 6,
}));

export const COOK_STEPS = [
  "Oven to 200 °C. Season 1.5 kg chicken, 20–25 min on a tray.",
  "At the same time cook 450 g rice and 300 g pasta.",
  "Brown 800 g mince, add 500 g passata, simmer 10 min.",
  "Frozen veg straight into the pan or oven. Fry the Asia mix briefly with part of the chicken.",
  "Boil 4 eggs hard.",
  "Cool down fast, rice above all. Portion, label, and within about 2 h into the fridge (6 boxes, Mon–Wed) and freezer (4 boxes, Thu–Fri).",
  "Reheat until steaming hot all the way through.",
];

export const SHOPPING = [
  ["Meat", [["Chicken breast", "2 kg"], ["Lean mince 5 %", "800 g"], ["Chicken cold cuts", "250 g"]]],
  ["Dairy and eggs", [["Quark or skyr for snacks", "4 × 500 g"], ["Skyr, plain", "1 kg"], ["Cottage cheese", "4 × 200 g"], ["Eggs", "12–15"]]],
  ["Frozen", [["Asia mix", "1 kg"], ["Broccoli mix", "750 g"], ["Mediterranean mix", "750 g"]]],
  ["Bread and fruit", [["Wholegrain toast", "1 pack"], ["Bananas", "1 kg"]]],
  ["Only when nearly empty", [["Rice", "450 g a week"], ["Pasta", "300 g a week"], ["Passata", "500 g a week"], ["Oats", "150 g a week"], ["Frozen berries", "1 pack per 2 weeks"], ["Clear whey", "180 g a week"], ["Teriyaki or soy, spices, honey", ""]]],
];
