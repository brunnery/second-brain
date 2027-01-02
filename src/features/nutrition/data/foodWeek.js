/* ================================================================
   FOOD WEEK — what to eat and what to prepare on each day.
   Cut version = Cut-Plan 2027 sheet (22 Dec 2026), portions raised on
   2 Jan 2027: the sheet never added up the kcal and was far too low.
   Each meal lists its ingredients { grocery id: grams } (raw / dry), so
   kcal and protein follow the values entered on the Groceries page.
   est = { kcal, p } for what is not on the shopping list.
   ================================================================ */
const e = (when, name, amount, items = {}, est = null) => ({ when, name, amount, items, est });
/* t = when on the timeline: am, shop, uni, prep (Sunday block), cook (before dinner), pm (evening) */
const c = (name, detail = "", t = "pm") => ({ name, detail, t });

const OATS = e("Breakfast", "Overnight oats", "80 g oats, 250 g skyr, 15 g whey, frozen berries. On the bus", { oats: 80, skyr: 250, whey: 15, berries: 80 });
const TOAST = e("Breakfast", "Toast and banana", "2 wholegrain toast, 200 g cottage cheese, 8 slices chicken cold cuts, 1 egg, 1 banana", { toast: 70, cottage: 200, coldcuts: 80, eggs: 60, bananas: 120 });
const CLEAR = e("After gym", "Clear whey", "30 g in 300–400 ml cold water", { clearwhey: 30 });
const BANANA = e("Before run", "Banana", "and water", { bananas: 120 });
const SNACK = e("Snack", "Quark or skyr with nuts", "250 g, 30 g nuts, cinnamon, 1 tsp honey", { quark: 250, nuts: 30 }, { kcal: 20, p: 0 });
const QUARK = e("Evening", "Quark or skyr", "250 g, cinnamon, 1 tsp honey", { quark: 250 }, { kcal: 20, p: 0 });
const OPEN = e("Dinner", "Open dinner", "Not on the shopping list. Meat or fish first, normal portion, with carbs", {}, { kcal: 900, p: 40 });

export const BOXES = {
  chicken: { name: "Chicken, rice, veg", amount: "250 g chicken, 150 g rice, 200 g frozen veg, 1 tbsp olive oil", items: { chicken: 250, rice: 150, broccolimix: 200, oil: 10 }, boxes: 3, where: "All 3 in the fridge: Mon lunch, Tue dinner, Wed lunch" },
  wok: { name: "Chicken wok", amount: "250 g chicken, 150 g rice, 200 g Asia mix, 1 tbsp oil, 1–2 tbsp teriyaki or soy", items: { chicken: 250, rice: 150, asiamix: 200, oil: 10 }, est: { kcal: 30, p: 0 }, boxes: 3, where: "1 in the fridge: Tue lunch. 2 in the freezer: Thu and Fri lunch" },
  mince: { name: "Mince pasta", amount: "200 g lean mince (5 %), 150 g pasta, 125 g passata, 150 g frozen veg, 1 tbsp olive oil", items: { mince: 200, pasta: 150, passata: 125, medmix: 150, oil: 10 }, boxes: 4, where: "2 in the fridge: Mon and Wed dinner. 2 in the freezer: Thu and Fri dinner" },
};
const box = (when, k) => e(when, `${BOXES[k].name} box`, BOXES[k].amount, BOXES[k].items, BOXES[k].est);
const HEAT = c("Heat up a box", "", "cook");
const PASTA = c("Cook 150 g pasta", "Fresh, for tonight's box", "cook");
const SHAKER = c("Fill the shaker", "30 g clear whey, dry");
const oatsFor = (d) => c(`Mix oats for ${d}`, "80 g oats, 250 g skyr, 15 g whey, berries");
const thawFor = (d) => c("Move 1 mince box to the fridge", `From the freezer, for dinner on ${d}`);
const WOK = c("Morning: pack the frozen wok box", "The rice is already in it. It thaws until noon", "am");

export const CUT_WEEK = [
  { eat: [BANANA, OATS, CLEAR, box("Lunch", "chicken"), SNACK, box("Dinner", "mince")], prep: [HEAT, PASTA, c("Cook 150 g rice", "For lunch on Tue, into the fridge within 1 h", "cook"), SHAKER] },
  { eat: [TOAST, CLEAR, box("Lunch", "wok"), SNACK, box("Dinner", "chicken")], prep: [HEAT, c("Cook 300 g rice", "Half for tonight, half for lunch on Wed, into the fridge within 1 h", "cook"), oatsFor("Wed"), SHAKER] },
  { eat: [BANANA, OATS, CLEAR, box("Lunch", "chicken"), SNACK, box("Dinner", "mince")], prep: [HEAT, PASTA, oatsFor("Thu"), SHAKER, thawFor("Thu")] },
  { eat: [BANANA, OATS, CLEAR, box("Lunch", "wok"), SNACK, box("Dinner", "mince")], prep: [WOK, c("Buy a skyr cup at uni", "No fridge there", "uni"), HEAT, PASTA, SHAKER, thawFor("Fri")] },
  { eat: [TOAST, CLEAR, box("Lunch", "wok"), SNACK, box("Dinner", "mince")], prep: [WOK, c("Buy a skyr cup at uni", "No fridge there", "uni"), HEAT, PASTA, SHAKER] },
  { eat: [TOAST, CLEAR, e("Lunch", "Eggs and cottage cheese", "3 eggs, 150 g cottage cheese, 3 slices of toast, leftover frozen veg, 1 tbsp oil", { eggs: 180, cottage: 150, toast: 105, medmix: 150, oil: 10 }), SNACK, OPEN], prep: [c("Weekly shopping", "After the gym, about 45 min. Meat goes straight into the coldest part of the fridge", "shop")] },
  { eat: [e("Before run", "Toast and banana", "coffee", { toast: 35, bananas: 120 }), { ...CLEAR, when: "After run" }, e("Brunch", "Eggs, skyr and oats", "3 eggs, 3 slices of toast, 250 g skyr with 100 g oats", { eggs: 180, toast: 105, skyr: 250, oats: 100 }), SNACK, OPEN, QUARK],
    cook: true, prep: [c("Meal prep: 10 boxes", "3 chicken, 3 wok, 4 mince, all with veg. About 2 h", "prep"), c("Cook 450 g rice", "For lunch on Mon and the 2 frozen wok boxes. The rest is cooked fresh in the evening", "prep"), c("6 boxes in the fridge, 4 in the freezer", "Fridge: Mon–Wed. Freezer: Thu and Fri", "prep"), c("Boil 4 eggs", "3 for the toast on Tue, Fri and Sat, 1 spare", "prep"), oatsFor("Mon"), SHAKER, c("Pack for work", "Lunch boxes and quark for Mon–Wed. Rice: only for Mon")] },
];

const BULK_BOX = "250 g chicken or 175 g mince, 125 g rice or pasta, vegetables";
const bulkBox = (when) => e(when, "Box", BULK_BOX, { chicken: 250, rice: 125, broccolimix: 200, oil: 10 });
const bulkDay = [
  e("Breakfast", "Toast", "2 wholegrain toast, cottage cheese, 4 slices chicken cold cuts, 1 egg", { toast: 70, cottage: 100, coldcuts: 40, eggs: 60 }),
  bulkBox("Lunch"),
  e("Shake", "Protein shake", "300 ml milk, 1 banana, 50 g oats, 30 g whey", { bananas: 120, oats: 50, whey: 30 }, { kcal: 180, p: 10 }),
  bulkBox("Dinner"),
];
export const BULK_WEEK = [0, 1, 2, 3, 4, 5, 6].map((d) => ({
  eat: bulkDay, prep: d === 6 ? [c("Cook the boxes for the week", `Per box: ${BULK_BOX}`, "prep")] : [], cook: d === 6,
}));

export const COOK_STEPS = [
  "Oven to 200 °C. Season 1.5 kg chicken, 20–25 min on a tray.",
  "At the same time cook 450 g rice: Monday's lunch and the 2 frozen wok boxes. Pasta and the other rice are cooked fresh.",
  "Brown 800 g mince, add 500 g passata, simmer 10 min.",
  "Frozen veg straight into the pan or oven. Fry the Asia mix briefly with part of the chicken.",
  "Boil 4 eggs hard.",
  "Cool the rice within 1 h: spread it flat on a tray, don't leave it in the pot.",
  "Portion and label. 6 boxes (Mon–Wed, without rice) into the fridge, 4 boxes (2 wok with rice, 2 mince) into the freezer right away.",
  "Reheat once, until steaming hot all the way through.",
];

/* Where everything goes and how long it keeps (sources checked 2 Jan 2027: BfR, SRF/ZHAW, Food Standards Scotland, NSW Food Authority). */
export const STORAGE = [
  ["Fridge, below 5 °C", [
    ["Skyr, quark, cottage cheese", "Sealed: until the date on the pack, a week is no problem. Opened: 2–3 days, so buy 500 g packs and open one at a time"],
    ["Raw chicken and mince", "Coldest spot (glass shelf above the drawer), cook on Sunday. Cooking later? Freeze it on Saturday"],
    ["Chicken cold cuts", "Two small packs: open one on Tuesday, the other on Friday"],
    ["Meat and veg boxes, no rice", "3 days at most, so Monday to Wednesday. At work they stay in the fridge there"],
    ["Cooked rice", "Only overnight: cook in the evening, cool within 1 h, eat the next day"],
    ["Eggs", "Raw: until the date. Hard-boiled, in the shell: up to a week"],
    ["Overnight oats", "Mix the evening before"],
  ]],
  ["Freezer", [
    ["4 boxes for Thu and Fri", "2 wok with rice, 2 mince. Straight after cooling. Eat within a day once thawed, don't refreeze"],
    ["All vegetables and berries", "Cook from frozen. There are no fresh vegetables in the plan"],
    ["Half of the toast", "Toast it straight from frozen"],
  ]],
  ["Cupboard", [
    ["Rice, pasta, oats, passata, nuts, oil, whey, gels", "Opened passata goes into the fridge"],
    ["Bananas", "Outside the fridge. Buy some of them green, they have to last a week"],
  ]],
];
export const TAKE_OUT = [
  ["Sun evening", "Pack the 3 lunch boxes and quark for work, they go into the fridge there on Monday. Rice for Monday goes with them"],
  ["Mon evening", "Cook 150 g pasta for dinner and 150 g rice for Tue lunch"],
  ["Tue evening", "Cook 300 g rice: dinner and Wed lunch"],
  ["Wed evening", "1 mince box: freezer to fridge, for Thu dinner. Cook 150 g pasta for tonight"],
  ["Thu morning", "Frozen wok box into the bag, for lunch"],
  ["Thu evening", "1 mince box: freezer to fridge, for Fri dinner. Cook 150 g pasta for tonight"],
  ["Fri morning", "Frozen wok box into the bag, for lunch"],
  ["Fri evening", "Cook 150 g pasta for tonight"],
];
