/* Uni maths — pure, unit-tested. Swiss grades 1–6, average weighted by ECTS. */
export const FULL_TIME_H = 42;      // hours of a 100 % week
export const HOURS_PER_ECTS = 30;   // rule of thumb: 1 credit ≈ 30 h of work

export const semEcts = (s) => {
  const listed = (s.courses || []).reduce((a, c) => a + (c.ects || 0), 0);
  return Math.max(listed, s.ects || 0);
};
/** ECTS already in the bag: passed grade (≥ 4) or ticked as passed. */
export const isPassed = (c) => (c.grade != null ? c.grade >= 4 : !!c.passed);

export function gradeStats(semesters, target = null) {
  const all = semesters.flatMap((s) => s.courses || []);
  const graded = all.filter((c) => c.grade != null && c.ects > 0 && !c.passFail);
  const w = graded.reduce((a, c) => a + c.ects, 0);
  const avg = w ? graded.reduce((a, c) => a + c.grade * c.ects, 0) / w : null;
  const open = all.filter((c) => c.grade == null && c.ects > 0 && !c.passFail).reduce((a, c) => a + c.ects, 0);
  // average needed over everything still open to land on the target
  const needed = target && open ? (target * (w + open) - (avg || 0) * w) / open : null;
  return { avg, gradedEcts: w, openEcts: open, needed, earned: all.filter(isPassed).reduce((a, c) => a + (c.ects || 0), 0), missingEcts: all.filter((c) => c.grade != null && !c.ects && !c.passFail).length };
}

const min = (t) => { const [h, m] = (t || "0:0").split(":").map(Number); return h * 60 + m; };
export const blockHours = (b) => Math.max(0, (min(b.end) - min(b.start)) / 60);

/** Weekly load of a semester: job + credits, and what the timetable already covers per course. */
export function semLoad(s) {
  const weeks = Math.max(1, Math.round((Date.parse(s.to) - Date.parse(s.from)) / (7 * 86400000)) || 1);
  const job = ((s.work || 0) / 100) * FULL_TIME_H;
  // an internship brings credits, but its hours are the job itself
  const atWork = (s.courses || []).filter((c) => c.atWork).reduce((a, c) => a + (c.ects || 0), 0);
  const uniH = ((semEcts(s) - atWork) * HOURS_PER_ECTS) / weeks;
  const need = (ects) => (ects * HOURS_PER_ECTS) / weeks;
  const planned = (id) => (s.blocks || []).filter((b) => b.course === id).reduce((a, b) => a + blockHours(b), 0);
  return {
    weeks, job, uni: uniH, total: job + uniH, jobPlanned: planned("work"),
    courses: (s.courses || []).map((c) => ({ id: c.id, need: c.ects && !c.atWork ? need(c.ects) : null, planned: planned(c.id) })),
  };
}
export const currentSemester = (list, now) => list.find((s) => s.from <= now && now <= s.to) || list.find((s) => s.from > now) || list[list.length - 1] || null;
