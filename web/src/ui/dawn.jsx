// The 5 am picture: a town before sunrise, a sun that is also a clock, and a student already at the desk.
// Drawn in code, so it stays sharp on every screen and needs no image download.
const rng = (seed) => () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
const W = 1600, H = 900;

function row(seed, base, low, high, wide) {
  const r = rng(seed), lit = [];
  let d = `M0 ${H}`, x = -20;
  while (x < W + 20) {
    const w = wide * (0.6 + r() * 0.9), top = base - low - r() * (high - low), kind = r();
    d += `L${x.toFixed(0)} ${top.toFixed(0)}`;
    if (kind < 0.3) { const a = x + w * 0.2, b = a + w * 0.34; d += `H${a.toFixed(0)}V${(top - wide * 0.3).toFixed(0)}H${b.toFixed(0)}V${top.toFixed(0)}`; } // stair room
    else if (kind < 0.55) { const a = x + w * 0.55, s = wide * 0.2; d += `H${a.toFixed(0)}v${(-s * 0.4).toFixed(0)}h${(s * 0.2).toFixed(0)}v${-s.toFixed(0)}q${(s * 0.5).toFixed(0)} ${(-s * 0.4).toFixed(0)} ${s.toFixed(0)} 0v${s.toFixed(0)}h${(s * 0.2).toFixed(0)}v${(s * 0.4).toFixed(0)}`; } // water tank
    else if (kind < 0.68) { const a = x + w * 0.4; d += `H${a.toFixed(0)}v${(-wide * 0.5).toFixed(0)}h3v${(wide * 0.5).toFixed(0)}`; } // aerial
    d += `H${(x + w).toFixed(0)}`;
    const g = wide * 0.24;
    for (let a = x + g * 0.7; a < x + w - g * 0.8; a += g) for (let b = top + g * 0.7; b < base + 30; b += g * 1.25) if (r() < 0.1) lit.push([a, b, g * 0.34, g * 0.5, r()]);
    x += w + (r() < 0.25 ? wide * 0.14 : 0);
    if (r() < 0.2) d += `V${(base - low * 0.5).toFixed(0)}`;
  }
  return { d: `${d}V${H}Z`, lit };
}
const rows = [
  { ...row(41, 650, 20, 90, 52), fill: '#b9a398', on: 0 },
  { ...row(97, 700, 20, 105, 82), fill: '#7d8f92', on: 0.5 },
  { ...row(233, 762, 15, 110, 122), fill: '#467080', on: 0.9 },
  { ...row(613, 850, 10, 100, 176), fill: '#285163', on: 1 },
];
const tree = (x, y, s, fill) => <g key={x} fill={fill} transform={`translate(${x} ${y}) scale(${s})`}><path d="M-5 0L-3-70H4L6 0Z" /><circle cx="-26" cy="-74" r="30" /><circle cx="6" cy="-98" r="36" /><circle cx="36" cy="-72" r="28" /><circle cx="4" cy="-64" r="28" /></g>;

const Clock = ({ x, y, r }) => <g transform={`translate(${x} ${y})`}><g class="d-sun">
  <circle r={r * 2.5} fill="url(#d-glow)" /><circle r={r} fill="#ffe9bd" />
  {Array.from({ length: 12 }, (_, i) => <rect key={i} x={-r * 0.012} y={-r * 0.9} width={r * 0.024} height={i % 3 ? r * 0.07 : r * 0.14} fill="#a85a32" transform={`rotate(${i * 30})`} />)}
  <g class="d-hour"><rect x={-r * 0.03} y={-r * 0.5} width={r * 0.06} height={r * 0.56} rx={r * 0.03} fill="#8a4526" transform="rotate(150)" /></g>
  <g class="d-min"><rect x={-r * 0.02} y={-r * 0.76} width={r * 0.04} height={r * 0.84} rx={r * 0.02} fill="#8a4526" /></g><circle r={r * 0.055} fill="#8a4526" />
</g></g>;

/** `sun` is where the clock stands across the 1600-wide picture. */
export function Town({ sun = 1080 }) {
  return <svg class="d-town" viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="xMidYMax slice" aria-hidden="true">
    <defs>
      <linearGradient id="d-sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#16344a" /><stop offset=".3" stop-color="#265369" /><stop offset=".5" stop-color="#5b8790" /><stop offset=".63" stop-color="#d9b295" /><stop offset=".74" stop-color="#f6c795" /></linearGradient>
      <radialGradient id="d-glow"><stop offset="0" stop-color="#ffdf9f" stop-opacity=".95" /><stop offset=".4" stop-color="#ffc98a" stop-opacity=".5" /><stop offset="1" stop-color="#ffc08a" stop-opacity="0" /></radialGradient>
      <linearGradient id="d-mist" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffd9ae" stop-opacity="0" /><stop offset="1" stop-color="#ffd9ae" stop-opacity=".5" /></linearGradient>
    </defs>
    <rect width={W} height={H} fill="url(#d-sky)" />
    <g fill="#ffd9b8" class="d-cloud"><path opacity=".35" d="M860 330q90-16 200-6 120-14 260 4-90 16-230 10-130 8-230-8Z" /><path opacity=".28" d="M1200 268q80-12 170-4 90-8 170 4-80 12-170 8-100 4-170-8Z" /><path opacity=".25" d="M330 455q120-14 260-5 110-10 230 5-120 13-240 8-150 6-250-8Z" /></g>
    <Clock x={sun} y={462} r={122} />
    {rows.map((s, i) => <g key={i}>{i === 2 && [180, 760, 1400].map((x) => tree(x, 748, 1, '#3d6572'))}{i === 3 && [420, 980].map((x) => tree(x, 850, 1.4, '#20485a'))}<path d={s.d} fill={s.fill} />
      {s.on > 0 && <g fill="#ffd27d">{s.lit.map(([x, y, w, h, t], k) => <rect key={k} class="d-win" style={{ animationDelay: `${(0.3 + t * 2.6).toFixed(2)}s` }} x={x.toFixed(1)} y={y.toFixed(1)} width={w.toFixed(1)} height={h.toFixed(1)} rx="1" opacity={s.on} />)}</g>}
      {i < 3 && <rect y={560 + i * 50} width={W} height="190" fill="url(#d-mist)" />}</g>)}
    <g class="d-birds" fill="none" stroke="#24495a" stroke-width="3" stroke-linecap="round"><path d="M900 400q9-10 17 0q9-10 17 0M948 378q8-9 15 0q8-9 15 0M960 416q7-8 13 0q7-8 13 0" /></g>
  </svg>;
}

/** Seen from behind, at a table on the terrace. */
export function Student() {
  return <svg class="d-student" viewBox="0 0 760 470" aria-hidden="true">
    <defs><radialGradient id="d-lamp"><stop offset="0" stop-color="#ffe2a0" stop-opacity=".95" /><stop offset=".45" stop-color="#ffd07a" stop-opacity=".35" /><stop offset="1" stop-color="#ffd07a" stop-opacity="0" /></radialGradient>
      <linearGradient id="d-shirt" x1="0" x2="1"><stop offset="0" stop-color="#8f3a26" /><stop offset=".75" stop-color="#b84c2f" /><stop offset="1" stop-color="#e08a55" /></linearGradient></defs>
    {/* terrace wall */}
    <path d="M-2400 318H3000V480H-2400Z" fill="#1b3f50" /><path d="M-2400 306H3000V322H-2400Z" fill="#2f6072" />
    {/* plant */}
    <path d="M62 306l8-44h44l8 44Z" fill="#9a4c30" /><g fill="#2e6a57"><path d="M92 264q-46-22-46-74 40 18 46 74ZM92 264q46-26 44-80-38 22-44 80ZM92 264q-10-56 4-102 18 48-4 102Z" /></g>
    {/* lamp */}
    <circle cx="520" cy="250" r="170" fill="url(#d-lamp)" class="d-lamp" />
    <g fill="none" stroke="#0f2a38" stroke-width="8" stroke-linecap="round" stroke-linejoin="round"><path d="M598 340L622 236L560 186" /></g><path d="M572 170l-52 26 14 38 60-34Z" fill="#0f2a38" /><path d="M524 206l-4 12 14 16 8-6Z" fill="#fff0c4" /><rect x="566" y="334" width="66" height="12" rx="6" fill="#0f2a38" />
    {/* table and what is on it */}
    <path d="M118 346H672V364H118Z" fill="#7a4a30" /><path d="M118 346H672V351H118Z" fill="#c98a55" /><path d="M140 364h16v106h-16ZM634 364h16v106h-16Z" fill="#5f3826" />
    <g><rect x="166" y="326" width="112" height="20" rx="3" fill="#2f6f7f" /><rect x="176" y="308" width="98" height="18" rx="3" fill="#d9a441" /><rect x="170" y="292" width="92" height="16" rx="3" fill="#e9e1d2" /><rect x="182" y="278" width="84" height="14" rx="3" fill="#a5452c" /></g>
    <path d="M486 345q34-18 62 0l-2-5q-28-16-60 1Z" fill="#fff6df" />
    {/* tea */}
    <path d="M296 316h26l-4 30h-18Z" fill="#b8683a" /><path d="M296 316h26l-1 6h-24Z" fill="#f1dcc0" /><g class="d-steam" fill="none" stroke="#fff4e2" stroke-width="3.5" stroke-linecap="round" opacity=".75"><path d="M304 306q-8-10 0-20t0-20" /><path d="M315 304q8-10 0-20t1-18" /></g>
    {/* student */}
    <path d="M394 214q-6 26-6 40h50q0-14-6-40Z" fill="#8c5a3c" />
    <path d="M316 366q-18-8-10-34 10-52 40-72 16-10 44-14 23 14 46 0 28 4 44 14 30 20 42 70 6 28-12 36l-26-6-4 110H346l-4-110Z" fill="url(#d-shirt)" />
    <path d="M346 366q-4-30 6-58M478 364q4-30-8-56" fill="none" stroke="#7c3120" stroke-width="4" stroke-linecap="round" />
    <path d="M388 247q24 18 50 0l-4-8q-20 13-42 0Z" fill="#7c3120" />
    <path d="M363 178q-6 14 6 22ZM463 176q8 12-4 24Z" fill="#8c5a3c" />
    <path d="M364 186q-6-66 48-68 54 0 50 66-2 34-18 50-30 12-62 0-16-18-18-48Z" fill="#14222c" /><path d="M447 142q14 18 12 44-1 28-14 44 6-46 2-88Z" fill="#2b414d" />
    {/* chair */}
    <g fill="#0f2a38"><rect x="340" y="352" width="13" height="118" rx="5" /><rect x="471" y="352" width="13" height="118" rx="5" /><rect x="340" y="368" width="144" height="17" rx="6" /><rect x="340" y="404" width="144" height="17" rx="6" /></g>
  </svg>;
}

export const Dawn = ({ sun, children }) => <div class="dawn"><Town sun={sun} />{children}<div class="d-night" /></div>;
