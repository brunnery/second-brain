/* Start page picture: lake and mountains drawn from the real time of day and forecast.
   The motorbike is on the road when today's verdict is yes, otherwise it stays parked under the roof. */
const SKY = { night: ["--sky-night-1", "--sky-night-2"], dawn: ["--sky-dawn-1", "--sky-dawn-2"], day: ["--sky-day-1", "--sky-day-2"], dusk: ["--sky-dusk-1", "--sky-dusk-2"], grey: ["--sky-grey-1", "--sky-grey-2"] };
export const phaseOf = (h) => (h < 6 || h >= 20 ? "night" : h < 9 ? "dawn" : h < 16 ? "day" : "dusk");
const dots = (n, w, h, seed = 7) => Array.from({ length: n }, (_, i) => [((i * 97 + seed * 31) % 1000) / 1000 * w, ((i * 57 + seed * 13) % 1000) / 1000 * h]);

function Motorbike({ x, y, s = 1 }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`} fill="none" stroke="var(--scene-ink)" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="0" cy="0" r="17" /><circle cx="78" cy="0" r="17" />
      <path d="M0 0 L26 -8 L52 -6 M78 0 L62 -36 L52 -40" />
      <path d="M8 -26 L30 -24 L36 -34 L58 -34 L62 -20 L50 -4 L26 -6 Z" fill="var(--train)" stroke="none" />
      <path d="M2 -28 L30 -28" strokeWidth="7" />
      <circle cx="68" cy="-30" r="5" fill="var(--food)" stroke="none" />
    </g>
  );
}
const Rider = ({ x, y, s }) => (
  <g transform={`translate(${x} ${y}) scale(${s})`} stroke="var(--scene-ink)" strokeLinecap="round" strokeLinejoin="round" fill="none">
    <path d="M20 -32 L34 -66 L52 -42" strokeWidth="13" /><path d="M20 -32 L42 -22 L36 -4" strokeWidth="9" />
    <circle cx="42" cy="-82" r="12" fill="var(--cardio)" stroke="none" /><path d="M45 -83 L53 -81" strokeWidth="5" />
  </g>
);

export default function Scene({ hour, temp, wet, ride }) {
  const phase = phaseOf(hour), snow = wet && temp != null && temp <= 1;
  const [a, b] = SKY[wet && phase !== "night" ? "grey" : phase];
  const t = Math.min(1, Math.max(0, (hour - 6) / 14)), sx = 800 + t * 540, sy = 170 - Math.sin(t * Math.PI) * 110;
  return (
    <svg className="scene" viewBox="0 0 1440 340" preserveAspectRatio="xMaxYMax slice" role="img" aria-label={`${wet ? (snow ? "Snow" : "Rain") : "Dry"}, ${phase}. ${ride ? "The motorbike is on the road." : "The motorbike stays parked."}`}>
      <defs>
        <linearGradient id="sky" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stopColor={`var(${a})`} /><stop offset="1" stopColor={`var(${b})`} /></linearGradient>
        <linearGradient id="lake" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stopColor={`var(${b})`} stopOpacity=".75" /><stop offset="1" stopColor="var(--scene-lake)" /></linearGradient>
      </defs>
      <rect width="1440" height="340" fill="url(#sky)" />
      {phase === "night" && !wet && dots(60, 1440, 170).map(([x, y], i) => <circle key={i} cx={x} cy={y} r={i % 5 ? 1 : 1.8} fill="var(--text)" opacity={0.35 + (i % 4) / 7} />)}
      {!wet && (phase === "night" ? <g><circle cx="1130" cy="72" r="26" fill="var(--text)" /><circle cx="1119" cy="65" r="23" fill={`var(${a})`} /></g> : <><circle cx={sx} cy={sy} r="62" fill="var(--food)" opacity=".18" /><circle cx={sx} cy={sy} r="32" fill="var(--food)" /></>)}
      {/* far range with snow caps */}
      <path d="M380 236 L520 150 L596 188 L716 92 L806 164 L872 128 L984 62 L1092 158 L1168 118 L1290 190 L1360 158 L1440 200 V250 H380 Z" fill="var(--scene-far)" />
      <path d="M716 92 L750 120 L728 126 L716 116 L700 130 L680 121 Z M984 62 L1027 101 L1004 104 L988 92 L966 112 L936 99 Z M1168 118 L1194 133 L1172 138 L1148 129 Z M520 150 L540 161 L520 166 L504 160 Z" fill="var(--text)" opacity=".85" />
      <path d="M0 250 L160 186 L300 226 L440 190 L600 236 L780 196 L940 238 L1110 188 L1270 232 L1440 196 V262 H0 Z" fill="var(--scene-mid)" />
      {/* lake with light on the water */}
      <rect y="246" width="1440" height="60" fill="url(#lake)" />
      {dots(16, 1300, 40, 3).map(([x, y], i) => <path key={i} d={`M${x + 60} ${256 + y} h${26 + (i % 4) * 14}`} stroke="var(--text)" strokeWidth="1.5" opacity=".18" />)}
      <g fill="var(--text)" opacity=".9"><path d="M640 262 L640 226 L664 260 Z" /><path d="M630 266 H672 L664 273 H638 Z" /></g>
      {/* shore, trees, road */}
      <path d="M0 296 C260 276 520 300 760 290 S1230 272 1440 288 V340 H0 Z" fill="var(--scene-near)" />
      {[70, 118, 158, 818, 856, 1330, 1372, 1404].map((x, i) => <path key={x} d={`M${x} ${246 - (i % 3) * 10} l15 48 h-30 Z`} fill="var(--scene-tree)" />)}
      <path d="M0 324 C300 312 700 326 1440 312" stroke="var(--scene-road)" strokeWidth="20" fill="none" />
      <path d="M0 324 C300 312 700 326 1440 312" stroke="var(--text)" strokeWidth="1.5" strokeDasharray="22 22" fill="none" opacity=".5" />
      {ride ? <><Motorbike x={1000} y={300} s={0.95} /><Rider x={1000} y={300} s={0.95} /></>
        : <g><path d="M1060 226 L1140 192 L1220 226 Z" fill="var(--scene-roof)" /><path d="M1080 226 V306 M1200 226 V306" stroke="var(--scene-ink)" strokeWidth="7" /><Motorbike x={1108} y={294} s={0.8} /></g>}
      {wet && dots(110, 1500, 330, 5).map(([x, y], i) => (snow ? <circle key={i} cx={x} cy={y} r={1.5 + (i % 3)} fill="var(--text)" opacity=".7" /> : <path key={i} d={`M${x} ${y} l-6 17`} stroke="var(--money)" strokeWidth="1.6" opacity=".5" />))}
    </svg>
  );
}
