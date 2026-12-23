/* ================================================================
   TRAINING FRAMEWORK — cut plan 2027 (from the "Kraft" sheet).
   Not a prescription: each block is a slot with sets × reps, RIR and
   rest. Pick any exercise that fits the slot (machine busy, mood) —
   the options are just ideas. No weights, nothing to log.
   Back care: no loaded spinal flexion, chest-supported rows, barbell
   back squat is the one squat that is well tolerated.
   ================================================================ */

// one line of a block: sets × reps at RIR, rest in minutes
const L = (sets, reps, rir, rest, label = "") => ({ label, sets, reps, rir, rest });

export const EFFORT = [
  { rir: 0, text: "Last rep to failure — no clean rep left. Only on isolation exercises." },
  { rir: 1, text: "One more clean rep would have been possible. Hard, technique stays perfect." },
  { rir: 2, text: "Two reps left. Heavy compound lifts and all leg work in the cut." },
  { rir: 3, text: "Deload: everything feels almost too easy." },
];

export const PRINCIPLES = [
  "Swap freely: keep the slot (sets, reps, RIR), choose any exercise that fits.",
  "More reps possible than written at that RIR? Go heavier next time.",
  "Top set = heaviest set of the day. Back-off sets about 10 % lighter.",
  "SS = superset: do both exercises back to back, rest after the pair.",
  "Core fillers go into rests you take anyway — not between heavy squats.",
];

export const FRAMEWORK = {
  pushA: {
    kind: "push", name: "Push A", focus: "Chest heavy",
    blocks: [
      { title: "Warm-up", text: "Rotator cuff + band pull-aparts, then 2–3 ramp-up sets of the main press (8 · 4 · 2 reps)." },
      { title: "Main press · heavy", lines: [L(1, 5, 1, 3, "Top set"), L(2, 8, 2, 2.5, "Back-off")], options: ["Barbell bench", "Machine chest press", "DB bench"] },
      { title: "Core filler", filler: true, lines: [L(3, 12, 1, 0)], options: ["Hanging knee raises", "Reverse crunch"], note: "During the back-off rests. Roll the pelvis up, don't swing." },
      { title: "Second press · incline", lines: [L(3, 8, 1, 2)], options: ["Incline DB press", "Incline machine", "Low-incline Smith"] },
      { title: "SS · chest isolation + side delts", lines: [L(3, 12, 1, 0, "Chest"), L(3, 15, 0, 1, "Side delts")], options: ["Cable fly (high/low)", "Pec deck", "Cable or DB lateral raise"] },
      { title: "SS · triceps", lines: [L(2, 10, 1, 0), L(2, 12, 0, 1)], options: ["Pushdown", "One-arm pushdown", "Overhead cable"] },
    ],
  },
  legsA: {
    kind: "legs", name: "Legs A", focus: "Knee focus",
    blocks: [
      { title: "Warm-up", text: "5 min bike, balance pad 2 × 30 s per leg, then ramp-up sets (6 · 4 · 2 reps)." },
      { title: "Main squat · heavy", lines: [L(1, 5, 2, 3, "Top set"), L(2, 6, 2, 2.5, "Back-off")], options: ["Barbell back squat", "Hack squat (rack busy)", "Leg press (rack busy)"], note: "Never to failure. Back squat is the squat your back tolerates best." },
      { title: "SS · knee extension + leg curl", lines: [L(2, 10, 1, 0, "Extension"), L(2, 10, 1, 1, "Curl")], options: ["Leg extension", "Seated or lying leg curl"] },
      { title: "SS · calves (soleus) + shins", lines: [L(3, 12, 1, 0, "Soleus"), L(2, 15, 1, 1, "Tib bar")], options: ["Bent-knee calf raise on the leg press", "Seated calf raise", "Tib bar"], note: "Slow, 1 s pause at the bottom — for running." },
      { title: "Hip stability", lines: [L(2, 15, 1, 1)], options: ["Abductor machine", "Cable hip abduction", "Band side walks"] },
    ],
  },
  pullA: {
    kind: "pull", name: "Pull A", focus: "Vertical pull heavy",
    blocks: [
      { title: "Warm-up", text: "Band pull-aparts, scapula pull-ups, 2 ramp-up sets." },
      { title: "Main vertical pull · heavy", lines: [L(1, 5, 1, 3, "Top set"), L(2, 8, 2, 2.5, "Back-off")], options: ["Weighted pull-ups", "Heavy lat pulldown"] },
      { title: "Row · chest supported", lines: [L(3, 8, 1, 2)], options: ["Chest-supported row machine", "Chest-supported T-bar", "Seal row"], note: "Chest stays on the pad — spares the back." },
      { title: "Core filler", filler: true, lines: [L(3, 12, 1, 0)], options: ["Crunch machine", "Kneeling cable crunch"], note: "During the row rests. Moderate weight, controlled." },
      { title: "SS · posture + biceps", lines: [L(3, 15, 1, 0, "Rear delts"), L(3, 10, 0, 1, "Biceps")], options: ["Face pulls", "Reverse fly", "DB or cable curls"] },
      { title: "Core finisher", lines: [L(2, "12 / side", 1, 0.5)], options: ["Cable woodchopper (high → low)", "Pallof press"] },
    ],
  },
  pushB: {
    kind: "push", name: "Push B", focus: "Incline & shoulders",
    blocks: [
      { title: "Warm-up", text: "Rotator cuff + band pull-aparts, then ramp-up sets of the main press." },
      { title: "Main press · incline heavy", lines: [L(1, 5, 1, 3, "Top set"), L(2, 8, 2, 2.5, "Back-off")], options: ["Incline barbell", "Incline Smith", "Incline DB"] },
      { title: "Core filler", filler: true, lines: [L(3, 12, 1, 0)], options: ["Kneeling cable crunch", "Crunch machine"], note: "During the back-off rests. Ribs to pelvis, don't pull with the arms." },
      { title: "Shoulder press", lines: [L(3, 8, 1, 2)], options: ["Shoulder press machine (back rest)", "Seated DB press"] },
      { title: "Dips", lines: [L(2, 10, 1, 1.5)], options: ["Dip station", "Assisted dip", "Machine dip"], note: "Torso slightly forward." },
      { title: "SS · chest isolation + side delts", lines: [L(3, 12, 1, 0, "Chest"), L(3, 15, 0, 1, "Side delts")], options: ["Butterfly / pec deck", "Cable fly", "Cable lateral raise"] },
      { title: "Triceps", lines: [L(2, 10, 0, 1)], options: ["Overhead cable extension", "Pushdown"] },
      { title: "Core finisher", lines: [L(2, "10 / side", 1, 0.5)], options: ["Russian twist with plate", "Cable woodchopper"] },
    ],
  },
  legsB: {
    kind: "legs", name: "Legs B", focus: "Hips & single leg",
    blocks: [
      { title: "Warm-up", text: "5 min bike, hip mobility, ramp-up sets." },
      { title: "Pogo jumps (from week 5)", lines: [L(3, 20, null, 1)], options: ["Small, quick hops from the ankles"], note: "Springy, not high. For running economy." },
      { title: "Main hip · heavy", lines: [L(1, 6, 1, 2.5, "Top set"), L(2, 8, 2, 2, "Back-off")], options: ["Hip thrust machine", "Barbell hip thrust", "Glute bridge machine"] },
      { title: "Single-leg hinge", lines: [L(2, "8 / leg", 2, 1)], options: ["Single-leg DB RDL", "Single-leg cable RDL"], note: "Back straight, hips back." },
      { title: "Single-leg knee", lines: [L(2, "8 / leg", 2, 1)], options: ["Step-ups with DBs", "Reverse lunge"], note: "Instead of Bulgarian split squats." },
      { title: "SS · calves + shins", lines: [L(3, "10 / leg", 1, 0, "Calves"), L(2, 15, 1, 1, "Tib bar")], options: ["Standing single-leg calf raise (step + DB)", "Tib bar"] },
    ],
  },
  pullB: {
    kind: "pull", name: "Pull B", focus: "Width & posture",
    blocks: [
      { title: "Warm-up", text: "Band pull-aparts, 2 ramp-up sets." },
      { title: "Main vertical pull", lines: [L(1, 6, 1, 2.5, "Top set"), L(2, 10, 1, 2, "Back-off")], options: ["Lat pulldown close / neutral", "Pull-ups"] },
      { title: "Core filler", filler: true, lines: [L(3, 12, 1, 0)], options: ["Crunch machine", "Kneeling cable crunch"], note: "During the pulldown rests." },
      { title: "Row", lines: [L(3, 10, 1, 1.5)], options: ["Seated cable row", "Row machine"] },
      { title: "SS · rear delts + biceps", lines: [L(3, 15, 0, 0, "Rear delts"), L(3, 10, 0, 1, "Biceps")], options: ["Reverse fly machine", "Face pulls", "Hammer curls"] },
      { title: "Back extension", lines: [L(2, 12, 2, 1)], options: ["Hyperextension (glute focus)"], note: "Neutral spine — don't round or overarch." },
      { title: "Core finisher", lines: [L(2, 15, 1, 0.5)], options: ["Reverse crunch on the bench", "Hanging knee raises"] },
    ],
  },
};
