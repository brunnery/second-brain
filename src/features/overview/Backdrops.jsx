/* City backdrops for the start page picture (viewBox 1440 × 340, water line at y = 246).
   Main landmarks sit between x = 620 and 1420: the left side carries the text.
   At night the windows light up. */
const grid = (x, y, cols, rows, dx, dy) => Array.from({ length: cols * rows }, (_, i) => [x + (i % cols) * dx, y + Math.floor(i / cols) * dy, (i * 7 + x) % 5 !== 0]);
function Windows({ at, night, w = 4, h = 7 }) {
  return at.map(([x, y, lit], i) => <rect key={i} x={x} y={y} width={w} height={h} fill={night && lit ? "var(--food)" : "var(--scene-ink)"} opacity={night && lit ? 0.9 : 0.38} />);
}
const Block = ({ x, y, w, fill, children }) => <><rect x={x} y={y} width={w} height={250 - y} fill={fill} />{children}</>;
const Roof = ({ x, y, w, h, fill }) => <path d={`M${x - 3} ${y} L${x + w * 0.2} ${y - h} H${x + w * 0.8} L${x + w + 3} ${y} Z`} fill={fill} />;

export function Mountains() {
  return <>
      
    <path d="M380 236 L520 150 L596 188 L716 92 L806 164 L872 128 L984 62 L1092 158 L1168 118 L1290 190 L1360 158 L1440 200 V250 H380 Z" fill="var(--scene-far)" />
    <path d="M716 92 L750 120 L728 126 L716 116 L700 130 L680 121 Z M984 62 L1027 101 L1004 104 L988 92 L966 112 L936 99 Z M1168 118 L1194 133 L1172 138 L1148 129 Z M520 150 L540 161 L520 166 L504 160 Z" fill="var(--text)" opacity=".85" />
    <path d="M0 250 L160 186 L300 226 L440 190 L600 236 L780 196 L940 238 L1110 188 L1270 232 L1440 196 V262 H0 Z" fill="var(--scene-mid)" />
  </>;
}

/* Zürich from the Quaibrücke: Fraumünster, St. Peter, Grossmünster, Limmat, Uetliberg and the Alps */
export function Zurich({ night }) {
  const far = "var(--scene-far)", stone = "var(--city-stone)", stone2 = "var(--city-stone-2)", roof = "var(--scene-roof)", copper = "var(--city-copper)";
  return <>
    <path d="M300 214 L430 150 L520 182 L640 116 L742 172 L838 130 L960 84 L1070 150 L1172 112 L1290 168 L1372 140 L1440 170 V250 H300 Z" fill={far} opacity=".8" />
    <path d="M640 116 L672 134 L652 140 L638 132 L618 140 L606 135 Z M960 84 L998 107 L976 112 L960 103 L940 114 L920 104 Z M1172 112 L1204 128 L1180 134 L1160 126 L1144 124 Z" fill="var(--text)" opacity=".85" />
    {/* Uetliberg with its two towers */}
    <path d="M0 250 V206 C140 166 250 150 352 168 C470 190 560 214 700 226 S980 236 1440 232 V250 Z" fill="var(--scene-mid)" />
    <path d="M330 166 V124 M324 142 H336 M352 168 V140" stroke="var(--scene-mid)" strokeWidth="4" /><circle cx="330" cy="122" r="2.5" fill="var(--bad)" />
    {/* houses along the Limmat, left bank */}
    {[[610, 204, 42, 0], [654, 196, 38, 1], [694, 206, 40, 0], [846, 200, 40, 1], [888, 208, 36, 0], [926, 198, 42, 1], [970, 206, 38, 0], [1010, 200, 36, 1]].map(([x, y, w, k]) => <Block key={x} x={x} y={y} w={w} fill={k ? stone2 : stone}><Roof x={x} y={y} w={w} h={15} fill={roof} /><Windows night={night} at={grid(x + 6, y + 8, 3, 3, 12, 13)} /></Block>)}
    {/* Fraumünster: slim green spire */}
    <Block x={742} y={186} w={62} fill={stone2}><Roof x={742} y={186} w={62} h={24} fill={roof} /><Windows night={night} at={grid(752, 198, 4, 1, 13, 1)} w={5} h={24} /></Block>
    <rect x="806" y="150" width="24" height="100" fill={stone} /><path d="M803 150 L818 54 L833 150 Z" fill={copper} /><path d="M818 54 V42 M814 47 H822" stroke="var(--food)" strokeWidth="2" />
    <circle cx="818" cy="164" r="7" fill="var(--text)" /><path d="M818 164 V159 M818 164 H822" stroke="var(--scene-ink)" strokeWidth="1.5" />
    {/* St. Peter: the big clock */}
    <rect x="1052" y="132" width="36" height="118" fill={stone2} /><path d="M1048 132 L1070 62 L1092 132 Z" fill={roof} />
    <circle cx="1070" cy="152" r="14" fill="var(--text)" /><circle cx="1070" cy="152" r="14" fill="none" stroke="var(--food)" strokeWidth="2.5" /><path d="M1070 152 V142 M1070 152 L1077 156" stroke="var(--scene-ink)" strokeWidth="2.2" strokeLinecap="round" />
    <Windows night={night} at={grid(1062, 180, 2, 2, 12, 24)} w={4} h={12} />
    {/* Grossmünster: the twin towers */}
    <Block x={1210} y={176} w={112} fill={stone2}><Roof x={1210} y={176} w={112} h={26} fill={roof} /><Windows night={night} at={grid(1262, 192, 4, 1, 14, 1)} w={6} h={22} /></Block>
    {[1166, 1212].map((x) => <g key={x}><rect x={x} y="106" width="38" height="144" fill={stone} />
      <path d={`M${x - 2} 106 L${x + 6} 94 L${x + 12} 106 L${x + 19} 90 L${x + 26} 106 L${x + 32} 94 L${x + 40} 106 Z`} fill={stone} />
      <path d={`M${x + 4} 98 V82 C${x + 4} 66 ${x + 12} 62 ${x + 16} 52 H${x + 22} C${x + 26} 62 ${x + 34} 66 ${x + 34} 82 V98 Z`} fill={copper} />
      <path d={`M${x + 19} 52 V34`} stroke={copper} strokeWidth="3" /><circle cx={x + 19} cy="33" r="3" fill="var(--food)" />
      <Windows night={night} at={grid(x + 8, 118, 2, 3, 15, 34)} w={7} h={20} /></g>)}
    {[[1330, 202, 40, 0], [1372, 194, 40, 1], [1414, 204, 34, 0]].map(([x, y, w, k]) => <Block key={x} x={x} y={y} w={w} fill={k ? stone2 : stone}><Roof x={x} y={y} w={w} h={15} fill={roof} /><Windows night={night} at={grid(x + 6, y + 8, 3, 3, 12, 13)} /></Block>)}
    <rect x="600" y="240" width="840" height="8" fill="var(--scene-ink)" opacity=".45" />
  </>;
}

/* London along the Thames: Elizabeth Tower, Parliament, London Eye, St Paul's, the Shard, Tower Bridge */
export function London({ night }) {
  const far = "var(--scene-far)", stone = "var(--city-stone)", stone2 = "var(--city-stone-2)", mid = "var(--scene-mid)";
  const spokes = Array.from({ length: 16 }, (_, i) => (i * Math.PI) / 8);
  return <>
    {[[380, 196, 60], [446, 180, 40], [494, 200, 70], [570, 186, 46], [800, 176, 40], [846, 192, 58], [1010, 168, 34], [1050, 186, 50], [1160, 178, 44], [1330, 190, 50], [1390, 176, 50]].map(([x, y, w]) => <rect key={x} x={x} y={y} width={w} height={250 - y} fill={far} opacity=".55" />)}
    {/* City towers far away */}
    <path d="M1096 250 V146 C1096 118 1108 104 1114 96 C1120 104 1132 118 1132 146 V250 Z" fill={far} opacity=".8" /><path d="M1016 250 V128 L1044 112 V250 Z" fill={far} opacity=".8" />
    {/* Parliament and Elizabeth Tower */}
    <rect x="678" y="196" width="122" height="54" fill={stone2} />
    {Array.from({ length: 9 }, (_, i) => <path key={i} d={`M${680 + i * 14} 196 V186 L${683 + i * 14} 178 L${686 + i * 14} 186 V196 Z`} fill={stone2} />)}
    <Windows night={night} at={grid(684, 204, 9, 2, 13, 20)} w={5} h={13} />
    <rect x="636" y="96" width="34" height="154" fill={stone} /><rect x="632" y="92" width="42" height="40" fill={stone2} />
    <path d="M632 92 L642 74 H664 L674 92 Z" fill="var(--city-slate)" /><path d="M644 74 V66 H662 V74 Z" fill={stone} /><path d="M641 66 L653 28 L665 66 Z" fill="var(--city-slate)" />
    <circle cx="653" cy="112" r="14" fill={night ? "var(--food)" : "var(--text)"} /><circle cx="653" cy="112" r="14" fill="none" stroke="var(--scene-ink)" strokeWidth="1.5" /><path d="M653 112 V102 M653 112 L660 115" stroke="var(--scene-ink)" strokeWidth="2.2" strokeLinecap="round" />
    <Windows night={night} at={grid(643, 144, 3, 3, 8, 30)} w={4} h={20} />
    {/* London Eye */}
    <g stroke="var(--text)" fill="none"><circle cx="886" cy="160" r="78" strokeWidth="3.5" opacity=".9" /><circle cx="886" cy="160" r="71" strokeWidth="1" opacity=".6" />
      {spokes.map((a) => <path key={a} d={`M886 160 L${(886 + Math.cos(a) * 77).toFixed(1)} ${(160 + Math.sin(a) * 77).toFixed(1)}`} strokeWidth=".8" opacity=".5" />)}
      <path d="M886 160 L852 250 M886 160 L920 250" strokeWidth="5" /></g>
    {spokes.map((a) => <circle key={a} cx={886 + Math.cos(a) * 83} cy={160 + Math.sin(a) * 83} r="4.5" fill={night ? "var(--protein)" : "var(--money)"} />)}
    <circle cx="886" cy="160" r="6" fill="var(--text)" />
    {/* St Paul's */}
    <rect x="982" y="208" width="92" height="42" fill={stone} /><rect x="1010" y="184" width="36" height="26" fill={stone2} /><path d="M1006 184 C1006 152 1050 152 1050 184 Z" fill="var(--city-slate)" /><path d="M1023 158 V146 H1033 V158 M1028 146 V134 M1024 139 H1032" stroke="var(--food)" strokeWidth="2.5" fill="none" />
    <Windows night={night} at={[...grid(1014, 190, 5, 1, 7, 1), ...grid(990, 218, 7, 1, 12, 1)]} w={4} h={14} />
    {/* The Shard */}
    <path d="M1150 250 L1176 46 L1180 56 L1184 42 L1212 250 Z" fill="var(--city-glass)" /><path d="M1184 42 L1190 250 H1212 Z" fill="var(--scene-ink)" opacity=".22" />
    <Windows night={night} at={Array.from({ length: 14 }, (_, i) => [1172 - i * 1 + (i % 3) * 7, 96 + i * 11, i % 4 !== 1])} w={8} h={2.5} />
    {/* Tower Bridge */}
    <path d="M1206 232 C1230 226 1244 200 1258 158 M1400 158 C1412 200 1426 222 1440 230" stroke="var(--money)" strokeWidth="4" fill="none" />
    {[1216, 1230, 1244].map((x, i) => <path key={x} d={`M${x} ${[227, 214, 190][i]} V236`} stroke="var(--money)" strokeWidth="1.8" />)}{[1412, 1426].map((x, i) => <path key={x} d={`M${x} ${[192, 218][i]} V236`} stroke="var(--money)" strokeWidth="1.8" />)}
    <path d="M1290 146 H1368 M1290 156 H1368" stroke="var(--money)" strokeWidth="5" />
    {[1254, 1364].map((x) => <g key={x}><rect x={x} y="126" width="40" height="126" fill={stone} /><path d={`M${x + 4} 126 L${x + 20} 74 L${x + 36} 126 Z`} fill="var(--city-slate)" />
      {[x - 1, x + 33].map((t) => <path key={t} d={`M${t} 132 V112 L${t + 4} 96 L${t + 8} 112 V132 Z`} fill={stone2} />)}<path d={`M${x + 20} 74 V64`} stroke="var(--food)" strokeWidth="2.5" />
      <Windows night={night} at={grid(x + 9, 138, 3, 3, 9, 24)} w={5} h={14} /><path d={`M${x + 10} 252 V230 C${x + 10} 214 ${x + 30} 214 ${x + 30} 230 V252 Z`} fill="var(--scene-ink)" opacity=".55" /></g>)}
    <rect x="1200" y="232" width="240" height="7" fill={mid} /><rect x="1200" y="230" width="240" height="3" fill="var(--money)" />
    <rect x="360" y="242" width="850" height="8" fill="var(--scene-ink)" opacity=".45" />
    {/* red double-decker on the bridge */}
    <g transform="translate(1306 208)"><rect width="42" height="22" rx="3" fill="var(--bad)" /><Windows night={night} at={grid(4, 3, 5, 2, 7, 9)} w={5} h={5} /><circle cx="9" cy="23" r="3.6" fill="var(--scene-ink)" /><circle cx="33" cy="23" r="3.6" fill="var(--scene-ink)" /></g>
  </>;
}
