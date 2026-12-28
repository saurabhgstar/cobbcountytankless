/** One drawing of a whole tankless system. Each service moves the view to the part it covers. */
const VIEW: Record<string, [number, number, number]> = { overview: [600, 400, 1], heater: [570, 320, 1.55], gas: [310, 560, 1.9], valves: [630, 590, 2.5], board: [500, 425, 2.7], exchanger: [572, 245, 2.5], pair: [735, 380, 1.3], tap: [1080, 440, 1.9] };
const NAMES: Record<string, string> = { overview: "a tankless water heater system", heater: "the inside of a tankless water heater", gas: "the gas meter and gas pipe", valves: "the service valves under the heater", board: "the control board", exchanger: "the heat exchanger", pair: "two linked heaters", tap: "hot water reaching the tap" };
function Unit({ x, id }: { x: number; id: string }) {
  return <g transform={`translate(${x} 0)`}>
    <rect x="125" y="58" width="60" height="54" className="d-metal" /><rect x="112" y="50" width="86" height="14" className="d-metal" />
    <rect x="0" y="110" width="300" height="410" rx="10" className="d-case" /><rect x="14" y="124" width="272" height="382" rx="5" className="d-inside" />
    <rect x="58" y="172" width="204" height="106" className="d-metal" />
    {Array.from({ length: 16 }, (_, i) => <path key={i} d={`M${66 + i * 12.6} 178V272`} className="d-fin" />)}
    <path d="M150 520V372H36V262H240V226H66V190H272V520" className="d-pipe" stroke={`url(#${id})`} strokeWidth="13" />
    <path d="M150 520V372H36V262H240V226H66V190H272V520" className="flow" strokeWidth="3" />
    <rect x="62" y="318" width="190" height="20" className="d-dark" />
    {Array.from({ length: 8 }, (_, i) => <path key={i} d={`M${80 + i * 22} 316c-9-10-2-17 0-28 5 9 10 17 0 28Z`} className="d-flame" />)}
    <rect x="28" y="394" width="92" height="84" className="d-board" /><rect x="38" y="404" width="44" height="18" className="d-screen" />
    <path d="M40 434h30M40 446h44M40 458h24M92 430h16v14H92zM92 454h16v10H92z" className="d-trace" />
    <circle cx="212" cy="428" r="38" className="d-metal" /><path d="M212 394v68M178 428h68M188 404l48 48M236 404l-48 48" className="d-fin" /><circle cx="212" cy="428" r="9" className="d-dark" />
  </g>;
}
function Valve({ x, y, hot, left }: { x: number; y: number; hot?: boolean; left?: boolean }) {
  const s = left ? -1 : 1;
  return <g transform={`translate(${x} ${y})`}><rect x="-15" y="-24" width="30" height="48" className="d-brass" /><rect x={s > 0 ? 15 : -39} y="-9" width="24" height="18" className="d-brass" /><rect x={-26} y="-33" width="52" height="9" rx="4" className={hot ? "d-hot" : "d-cold"} /></g>;
}
export function Drawing({ focus = "overview", id = "sys", label = true }: { focus?: string; id?: string; label?: boolean }) {
  const [cx, cy, s] = VIEW[focus] ?? VIEW.overview;
  return <svg viewBox="0 0 1200 800" className="drawing" preserveAspectRatio="xMidYMid slice" {...(label ? { role: "img", "aria-label": `Drawing of ${NAMES[focus] ?? NAMES.overview}` } : { "aria-hidden": true })}>
    <defs><linearGradient id={id} gradientUnits="userSpaceOnUse" x1="60" y1="420" x2="240" y2="180"><stop offset=".1" stopColor="var(--cold-line)" /><stop offset="1" stopColor="var(--hot-line)" /></linearGradient></defs>
    <g style={{ transform: `translate(600px,400px) scale(${s}) translate(${-cx}px,${-cy}px)` }} className="drawing-view">
      <path d="M-600 742H1800" className="d-ground" />
      <path d="M-600 700H930V520M570 700V520" className="d-pipe" stroke="var(--cold-line)" strokeWidth="16" /><path d="M-600 700H930V520M570 700V520" className="flow" strokeWidth="3" />
      <path d="M692 520V640H1120V330H1070V362M1052 520V640" className="d-pipe" stroke="var(--hot-line)" strokeWidth="16" /><path d="M692 520V640H1120V330H1070V362" className="flow" strokeWidth="3" />
      <path d="M-600 610H110M236 560H486V520M486 560H838V520" className="d-gas" />
      <g transform="translate(110 470)"><rect width="126" height="160" rx="8" className="d-metal" /><rect x="18" y="20" width="90" height="38" className="d-dark" />{[40, 63, 86].map((x) => <g key={x}><circle cx={x} cy="39" r="9" className="d-dial" /><path d={`M${x} 39l5-5`} className="d-fin" /></g>)}<path d="M22 82h82M22 98h60M22 114h72" className="d-trace" /></g>
      <rect x="292" y="546" width="34" height="28" className="d-brass" /><rect x="286" y="538" width="46" height="8" rx="3" className="d-gasfill" />
      <Unit x={420} id={id} /><g style={{ opacity: focus === "pair" ? 1 : 0.28 }} className="drawing-second"><Unit x={780} id={id} /></g>
      <Valve x={570} y={592} left /><Valve x={692} y={592} hot />
      <rect x="1048" y="358" width="44" height="14" className="d-metal" /><path d="M1070 392v40M1062 400v30M1078 400v30" className="d-drops" /><path d="M1034 452h72l-8 60h-56z" className="d-glass" />
    </g>
  </svg>;
}
/** The site's signature: five pipes that turn from cold to hot. */
export function Pipes({ className = "" }: { className?: string }) {
  const make = (n: number, x: number, y: number, gap: number, r: number) => Array.from({ length: n }, (_, i) => `M-60 ${y - i * gap}H${x - i * gap - (r - i * gap)}a${r - i * gap} ${r - i * gap} 0 0 0 ${r - i * gap} ${-(r - i * gap)}V-60`);
  const Set = ({ d, w, box, id, cls, clamps, flat }: { d: string[]; w: number; box: string; id: string; cls: string; clamps: [number, number, number, number][]; flat?: boolean }) => { const [, , bw, bh] = box.split(" "); return <svg viewBox={box} preserveAspectRatio="xMaxYMax slice" className={cls} aria-hidden>
    <defs><linearGradient id={id} gradientUnits="userSpaceOnUse" x1="0" y1={bh} x2={bw} y2={flat ? bh : "0"}><stop offset=".12" stopColor="#2f86cc" /><stop offset=".48" stopColor="#7b62a0" /><stop offset={flat ? ".95" : ".72"} stopColor="#dc3c2a" /></linearGradient></defs>
    {d.map((p, i) => <g key={i}><path d={p} fill="none" stroke={`url(#${id})`} strokeWidth={w} /><path d={p} className="flow" strokeWidth={w * 0.5} style={{ animationDuration: `${7 + (i * 7) % 4}s`, animationDelay: `${-i * 1.7}s` }} /></g>)}
    {clamps.map(([x, y, cw, ch], i) => <g key={i}><rect x={x} y={y} width={cw} height={ch} rx={Math.min(cw, ch) / 4} className="clamp" /><circle cx={x + Math.min(cw, ch) / 2} cy={y + Math.min(cw, ch) / 2} r={Math.min(cw, ch) / 6} className="clamp-screw" /><circle cx={x + cw - Math.min(cw, ch) / 2} cy={y + ch - Math.min(cw, ch) / 2} r={Math.min(cw, ch) / 6} className="clamp-screw" /></g>)}
  </svg>; };
  return <div className={`pipes ${className}`}><Set d={make(5, 1500, 850, 46, 260)} w={30} box="0 0 1600 900" id="pw" cls="pipes-wide" clamps={[[250, 630, 30, 256], [840, 630, 30, 256], [1280, 470, 256, 30]]} /><Set d={make(5, 470, 700, 17, 96)} w={11} box="0 0 400 780" id="pn" cls="pipes-tall" flat clamps={[[84, 620, 11, 92], [262, 620, 11, 92]]} /></div>;
}
