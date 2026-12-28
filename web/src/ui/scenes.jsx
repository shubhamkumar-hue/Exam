// Every scene is drawn on an 800 by 600 stage with its subject in the middle.
// Ground shapes run far past the stage so a wide banner can show them edge to edge.
const L = -2400, R = 3200;
const range = (n) => Array.from({ length: n }, (_, i) => i);
const Ground = ({ y, fill, h = 900 }) => <rect x={L} y={y} width={R - L} height={h} fill={fill} />;

function rosette(cx, cy, r, waves, depth, turns = 1) {
  let d = '';
  for (let i = 0; i <= 720; i++) {
    const a = (i / 720) * Math.PI * 2 * turns;
    const q = r * (1 - depth + depth * Math.cos(waves * a));
    d += `${i ? 'L' : 'M'}${(cx + q * Math.cos(a)).toFixed(1)} ${(cy + q * Math.sin(a)).toFixed(1)}`;
  }
  return d + 'Z';
}

function Banking() {
  return <>
    <g fill="none" stroke="#2f8a72" stroke-width="1.6">
      {range(7).map((i) => <path key={i} d={rosette(400, 270, 300 - i * 14, 9.5, 0.17, 2)} opacity={0.95 - i * 0.09} />)}
    </g>
    <circle cx="400" cy="250" r="168" fill="#e0a92f" />
    <circle cx="400" cy="242" r="168" fill="#ffcf56" />
    <circle cx="400" cy="242" r="142" fill="none" stroke="#e0a92f" stroke-width="7" />
    <path d="M340 172h122M340 212h122M340 172h36c58 0 58 80 0 80h-36l90 84" fill="none" stroke="#a36f0c" stroke-width="21" stroke-linejoin="round" stroke-linecap="round" />
    <Ground y={520} fill="#083f32" />
    <path d="M150 400 400 300l250 100v26H150z" fill="#f4efe1" />
    <path d="M400 300l250 100v26H400z" fill="#d8cfb6" />
    <rect x="172" y="426" width="456" height="94" fill="#0a4a3a" />
    {range(6).map((i) => <g key={i}><rect x={184 + i * 80} y="426" width="32" height="94" fill="#f4efe1" /><rect x={204 + i * 80} y="426" width="12" height="94" fill="#d8cfb6" /></g>)}
    <rect x="140" y="516" width="520" height="16" fill="#f4efe1" /><rect x="116" y="532" width="568" height="18" fill="#d8cfb6" />
    <g fill="#ffcf56">{range(5).map((i) => <rect key={i} x="40" y={510 - i * 11} width="66" height="8" rx="3" />)}{range(8).map((i) => <rect key={i} x="694" y={530 - i * 11} width="66" height="8" rx="3" />)}</g>
  </>;
}

function Ssc() {
  return <>
    <circle cx="400" cy="300" r="250" fill="#bd4a2e" /><circle cx="400" cy="300" r="180" fill="#cf6241" />
    <Ground y={530} fill="#6f2010" />
    <rect x="60" y="400" width="680" height="130" fill="#f0c49a" /><rect x="400" y="400" width="340" height="130" fill="#dba577" />
    <rect x="44" y="388" width="712" height="14" fill="#fbe0c0" />
    {range(14).map((i) => <path key={i} d={`M${80 + i * 48} 530v-78a11 11 0 0 1 22 0v78z`} fill="#7c2814" />)}
    <rect x="290" y="330" width="220" height="200" fill="#f7d3ab" /><rect x="400" y="330" width="110" height="200" fill="#e5b588" />
    <path d="M365 530V420a35 35 0 0 1 70 0v110z" fill="#6f2010" />
    <rect x="276" y="318" width="248" height="14" fill="#fff0dc" />
    <rect x="322" y="268" width="156" height="50" fill="#f0c49a" />
    {range(6).map((i) => <rect key={i} x={332 + i * 24} y="276" width="12" height="42" fill="#7c2814" />)}
    <path d="M312 268c0-110 176-110 176 0z" fill="#fbe0c0" /><path d="M400 186c50 0 88 30 88 82h-88z" fill="#e5b588" />
    <rect x="394" y="140" width="6" height="50" fill="#fff0dc" /><path d="M400 142h46v10h-46z" fill="#ff9a3c" /><path d="M400 152h46v10h-46z" fill="#fff" /><path d="M400 162h46v10h-46z" fill="#2f8f4e" />
    {[92, 650].map((x) => <g key={x}><rect x={x} y="340" width="58" height="50" fill="#f7d3ab" /><path d={`M${x - 6} 340c0-52 70-52 70 0z`} fill="#fbe0c0" /></g>)}
    <path d={`M330 600 372 530h56l42 70z`} fill="#e8b487" />
  </>;
}

function Defence() {
  return <>
    <circle cx="570" cy="190" r="74" fill="#f6a56a" />
    <path d={`M${L} 420 -300 300-100 360 60 240 170 300 300 150 410 270 500 210 640 330 760 260 960 360 1300 250 ${R} 380V600H${L}z`} fill="#b3c08f" />
    <path d="M300 150 356 211 322 226 300 206 276 230 240 203z" fill="#f6f8ea" />
    <path d={`M${L} 470-200 380 40 430 180 350 330 440 520 360 700 440 900 380 ${R} 460V640H${L}z`} fill="#82945a" />
    <path d={`M${L} 500C-400 440 0 470 200 450s300 40 600 20 500-10 ${R - 800} 30V660H${L}z`} fill="#46562a" />
    <Ground y={512} fill="#2f6f86" /><Ground y={556} fill="#245a6e" />
    <g><path d="M232 512h390l-34 48H262z" fill="#5d6b74" /><path d="M430 512h192l-34 48H430z" fill="#48545c" />
      <path d="M330 512v-36h60v-34h70v34h70v36z" fill="#87959e" /><path d="M430 442h30v34h70v36H430z" fill="#6b7982" />
      <path d="M420 442V366M402 384h36M408 400h24" stroke="#48545c" stroke-width="6" /><rect x="398" y="452" width="54" height="10" fill="#26343d" />
      <path d="M262 512v-16h36v16zM296 500h-62" stroke="#87959e" stroke-width="7" fill="#87959e" />
      <path d="M560 512v-46" stroke="#48545c" stroke-width="4" /><path d="M560 466h34v7h-34z" fill="#ff9a3c" /><path d="M560 473h34v7h-34z" fill="#fff" /><path d="M560 480h34v7h-34z" fill="#2f8f4e" /></g>
    <path d="M180 560h500M80 582h300M480 586h260" stroke="#8fc0cf" stroke-width="4" stroke-linecap="round" />
    <path d="M150 150c14-14 24-4 30 4 6-8 16-18 30-4M210 196c10-10 18-3 22 3 4-6 12-13 22-3" fill="none" stroke="#46562a" stroke-width="5" stroke-linecap="round" />
  </>;
}

function StatePsc() {
  const temple = (x, w, h, c, d) => <g key={x}><path d={`M${x} 470V${470 - h * 0.45}q${w * 0.08} ${-h * 0.42} ${w / 2} ${-h * 0.55}q${w * 0.42} ${h * 0.13} ${w / 2} ${h * 0.55}V470z`} fill={c} /><path d={`M${x + w / 2} 470V${470 - h}q${w * 0.42} ${h * 0.13} ${w / 2} ${h * 0.55}V470z`} fill={d} /><path d={`M${x + w / 2} ${470 - h}v-26`} stroke={d} stroke-width="5" /><path d={`M${x + w / 2} ${444 - h}l26 8-26 9z`} fill="#8c1c2b" /></g>;
  return <>
    <circle cx="400" cy="300" r="150" fill="#ffd46b" /><circle cx="400" cy="300" r="108" fill="#fff0bd" />
    {temple(120, 90, 190, '#d56b26', '#b9521a')}{temple(230, 120, 290, '#c2541d', '#a03f14')}{temple(560, 104, 230, '#d56b26', '#b9521a')}
    <rect x="352" y="380" width="200" height="90" fill="#e58a3a" /><rect x="452" y="380" width="100" height="90" fill="#c96a22" />
    {range(5).map((i) => <path key={i} d={`M${366 + i * 38} 470v-44a11 11 0 0 1 22 0v44z`} fill="#6b1c1c" />)}
    {range(5).map((i) => <rect key={i} x={L} y={468 + i * 13} width={R - L} height="13" fill={i % 2 ? '#a8451a' : '#8f3414'} />)}
    <Ground y={533} fill="#5c1a2a" />
    <g fill="#f3a81f" opacity=".85"><rect x="300" y="546" width="200" height="5" rx="2" /><rect x="340" y="562" width="120" height="5" rx="2" /><rect x="368" y="578" width="66" height="5" rx="2" /></g>
    <path d="M520 548c50 22 130 22 190-6-10 40-40 50-90 50s-88-14-100-44z" fill="#2c0c14" /><path d="M590 556c0-30 60-34 66-2z" fill="#d56b26" />
    <circle cx="560" cy="520" r="9" fill="#2c0c14" /><path d="M548 556c0-32 26-32 26 0zM540 500l30 74" stroke="#2c0c14" stroke-width="4" fill="#2c0c14" />
  </>;
}

function Law() {
  const pan = (x, y) => <g><path d={`M${x} ${y - 120}l-62 120M${x} ${y - 120}l62 120`} stroke="#d99a83" stroke-width="4" /><path d={`M${x - 76} ${y}h152c-10 48-142 48-152 0z`} fill="#f0b9a0" /><path d={`M${x} ${y}h76c-6 30-40 36-76 36z`} fill="#d18e76" /></g>;
  return <>
    <g fill="#6f1b34">{range(17).map((i) => <rect key={i} x={-780 + i * 140} y="0" width="66" height="600" />)}</g>
    <g fill="#7f2540">{range(17).map((i) => <rect key={i} x={-780 + i * 140} y="0" width="20" height="600" />)}</g>
    <Ground y={530} fill="#38091a" />
    <rect x="386" y="140" width="28" height="350" fill="#f0b9a0" /><rect x="400" y="140" width="14" height="350" fill="#d18e76" />
    <circle cx="400" cy="126" r="22" fill="#ffd9c4" />
    <path d="M190 204Q400 130 610 176" fill="none" stroke="#f0b9a0" stroke-width="15" stroke-linecap="round" />
    {pan(194, 330)}{pan(606, 300)}
    <g><rect x="152" y="314" width="84" height="16" fill="#fff" /><rect x="146" y="298" width="92" height="16" fill="#e5533d" /><rect x="156" y="282" width="78" height="16" fill="#fff3ea" /></g>
    <path d="M572 300v-52h50l16 16v36z" fill="#fff" /><path d="M622 248v16h16z" fill="#d18e76" /><path d="M582 268h30M582 280h44" stroke="#b98" stroke-width="4" />
    <path d="M330 490h140l22 40H308z" fill="#ffd9c4" /><path d="M400 490h70l22 40h-92z" fill="#d18e76" />
    <rect x="230" y="530" width="340" height="20" fill="#22040f" />
  </>;
}

function Mba() {
  const tower = (x, w, h, a, b, cols) => <g key={x}><rect x={x} y={540 - h} width={w} height={h} fill={a} /><rect x={x + w * 0.62} y={540 - h} width={w * 0.38} height={h} fill={b} />{range(Math.floor(h / 30) - 1).map((r) => range(cols).map((c) => ((r * 7 + c * 5 + x) % 4 ? <rect key={`${r}-${c}`} x={x + 10 + c * ((w - 14) / cols)} y={552 - h + r * 30} width={(w - 14) / cols - 7} height="16" fill={(r + c * 3 + x) % 7 === 0 ? '#ffd9a8' : '#cfdbff'} opacity=".85" /> : null)))}</g>;
  return <>
    <circle cx="470" cy="260" r="160" fill="#ff8d6b" /><circle cx="470" cy="260" r="160" fill="#ffb08f" clip-path="inset(0 0 55% 0)" />
    <g fill="#3355de">{range(22).map((i) => <rect key={i} x={-900 + i * 122} y={380 - ((i * 53) % 110)} width="104" height="300" />)}</g>
    {tower(120, 96, 250, '#4f74f2', '#3557d6', 3)}{tower(560, 110, 300, '#4f74f2', '#3557d6', 3)}
    {tower(230, 120, 400, '#7f9cff', '#5476ea', 4)}{tower(370, 90, 320, '#a9bdff', '#7c98f7', 3)}{tower(476, 74, 210, '#7f9cff', '#5476ea', 2)}{tower(684, 70, 180, '#7f9cff', '#5476ea', 2)}
    <path d="M290 140V84" stroke="#a9bdff" stroke-width="6" />
    <Ground y={540} fill="#0e2487" />
    <path d="M60 520 200 470l100 26 130-90 110 30 180-150" fill="none" stroke="#fff" stroke-width="9" stroke-linejoin="round" stroke-linecap="round" /><path d="M682 276l50 0-6 50z" fill="#fff" stroke="#fff" stroke-width="8" stroke-linejoin="round" />
    {[[200, 470], [300, 496], [430, 406], [540, 436]].map(([x, y]) => <circle key={x} cx={x} cy={y} r="11" fill="#ff8d6b" stroke="#fff" stroke-width="5" />)}
  </>;
}

function Railway() {
  return <>
    <circle cx="180" cy="150" r="56" fill="#fff3cf" />
    <path d={`M${L} 420C-300 340 0 400 160 370s240 20 420-10 420 10 ${R - 580} 60V620H${L}z`} fill="#8cc0b0" />
    <Ground y={440} fill="#d9b98a" />
    <path d="M330 440h140l330 260H0z" fill="#8a6a4d" />
    {range(9).map((i) => { const t = (i / 8) ** 1.8; const y = 446 + t * 170, w = 90 + t * 420; return <rect key={i} x={400 - w / 2} y={y} width={w} height={5 + t * 13} fill="#55402f" />; })}
    <path d="M366 440 160 640M434 440l206 200" stroke="#dfe6ea" stroke-width="9" />
    <path d="M250 470V210q0-60 60-66l90-8 90 8q60 6 60 66v260l-24 34H274z" fill="#c4152f" />
    <path d="M400 136l90 8q60 6 60 66v260l-24 34H400z" fill="#9f0f25" />
    <path d="M250 330h300v62H250z" fill="#fff6e6" /><path d="M400 330h150v62H400z" fill="#e8dcc6" />
    <path d="M280 220q0-32 34-35l74-6v96H280zM412 179l74 6q34 3 34 35v55H412z" fill="#16323d" /><path d="M292 224q0-22 24-25l22-2-34 72h-12z" fill="#4d7a8a" />
    <circle cx="400" cy="156" r="13" fill="#ffe79a" />
    <circle cx="298" cy="361" r="18" fill="#ffe79a" stroke="#9f0f25" stroke-width="6" /><circle cx="502" cy="361" r="18" fill="#ffe79a" stroke="#9f0f25" stroke-width="6" />
    <path d="M268 470h264l-26 44H294z" fill="#2b3338" /><path d="M300 484h200M304 500h192" stroke="#70808a" stroke-width="5" />
    <path d="M330 136l70-54 70 54M366 108h68M310 82h180" fill="none" stroke="#2b3338" stroke-width="6" />
    <path d={`M${L} 80H${R}`} stroke="#5b7480" stroke-width="3" /><path d="M690 80v380M690 120h-90" stroke="#5b7480" stroke-width="9" />
    <g><rect x="90" y="250" width="12" height="230" fill="#33464f" /><rect x="74" y="220" width="44" height="98" rx="20" fill="#1f2c33" /><circle cx="96" cy="244" r="13" fill="#5a2a2a" /><circle cx="96" cy="294" r="14" fill="#5fe08d" /></g>
  </>;
}

function Teaching() {
  return <>
    <rect x="70" y="70" width="660" height="370" rx="6" fill="#b98352" /><rect x="70" y="250" width="660" height="190" rx="6" fill="#a06d40" /><rect x="92" y="92" width="616" height="326" fill="#24463f" />
    <g fill="none" stroke="#f4f7f2" stroke-width="6" stroke-linecap="round" stroke-linejoin="round">
      <path d="M150 340 290 160v180z" /><path d="M272 340v-18h18" stroke-width="4" /><circle cx="600" cy="220" r="66" stroke="#ffb3c1" /><path d="M600 220h66M600 220l-42-51" stroke="#ffb3c1" stroke-width="4" />
      <path d="M350 180h110M350 214h80" stroke="#ffe08a" /><path d="M356 300c30-40 50 40 80 0s50 40 80 0" stroke="#9fd8ef" />
    </g>
    <text x="350" y="376" font-family="'Anek Devanagari Variable',sans-serif" font-size="46" font-weight="600" fill="#f4f7f2">अ आ इ ई</text>
    <Ground y={520} fill="#1f2830" />
    <rect x="180" y="470" width="440" height="22" fill="#d9a066" /><path d="M200 492h400v70H200z" fill="#a06d40" /><path d="M400 492h200v70H400z" fill="#8a5a31" />
    <rect x="250" y="448" width="130" height="22" fill="#ffb3c1" /><rect x="262" y="428" width="112" height="20" fill="#f4f7f2" /><rect x="256" y="410" width="120" height="18" fill="#5fb0c9" />
    <circle cx="500" cy="444" r="26" fill="#e5533d" /><path d="M500 420q4-16 18-18" stroke="#5a3a1c" stroke-width="5" fill="none" />
    <rect x="410" y="432" width="60" height="8" rx="3" fill="#fff" />
  </>;
}

/** Home: the one lit window on a small-town roofline before sunrise. */
export function Dawn() {
  const house = (x, y, w, c, extra) => <g key={x}><rect x={x} y={y} width={w} height={700 - y} fill={c} />{extra}</g>;
  const tank = (x, y, c, d) => <g><rect x={x + 4} y={y} width="5" height="24" fill={d} /><rect x={x + 41} y={y} width="5" height="24" fill={d} /><rect x={x} y={y - 42} width="50" height="44" rx="6" fill={c} /><rect x={x + 30} y={y - 42} width="20" height="44" rx="6" fill={d} /><rect x={x + 14} y={y - 50} width="22" height="9" rx="3" fill={d} /></g>;
  return <svg class="scene" viewBox="0 0 800 600" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
    <defs><linearGradient id="dawn" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#0f4c5c" /><stop offset=".5" stop-color="#4f9a9b" /><stop offset=".78" stop-color="#ffd3ae" /><stop offset="1" stop-color="#ff9468" /></linearGradient></defs>
    <rect x={L} y="-600" width={R - L} height="700" fill="#0f4c5c" /><rect x={L} y="0" width={R - L} height="480" fill="url(#dawn)" />
    <g class="stars" fill="#e6f5f3">{[[60, 60], [170, 120], [250, 40], [330, 96], [470, 50], [690, 44], [750, 130], [610, 104], [-120, 80], [-300, 40], [-460, 130], [900, 70], [1060, 120]].map(([x, y], i) => <circle key={i} cx={x} cy={y} r={i % 3 ? 2 : 3} />)}</g>
    <path class="stars" d="M640 60a36 36 0 1 0 34 50 30 30 0 1 1-34-50z" fill="#fff1d9" />
    <g fill="#d98a78">{range(26).map((i) => <rect key={i} x={-1300 + i * 126} y={404 - ((i * 37) % 60)} width="112" height="300" />)}</g>
    <path d="M96 404V262l16-30 16 30v142zM100 262h24" fill="#c97767" /><path d="M560 404c0-70 100-70 100 0zM606 350v-34h8v34z" fill="#c97767" />
    <g fill="#8d5c63">{range(24).map((i) => <rect key={i} x={-1400 + i * 146} y={446 - ((i * 61) % 74)} width="128" height="300" />)}</g>
    {tank(640, 402, '#6d434e', '#5c3743')}{tank(34, 416, '#6d434e', '#5c3743')}
    <g fill="#174a57">{[-1240, -1010, -780, -560, -330, 800, 1010, 1250, 1500].map((x, i) => <rect key={x} x={x} y={450 + ((i * 47) % 60)} width="214" height="300" />)}</g>
    {house(-110, 470, 230, '#174a57')}{tank(-60, 470, '#1f6272', '#123c47')}
    {house(590, 440, 220, '#174a57', <><rect x="590" y="430" width="220" height="12" fill="#1f6272" /><rect x="630" y="490" width="44" height="56" fill="#0e333d" /><rect x="720" y="490" width="44" height="56" fill="#0e333d" /></>)}{tank(720, 430, '#1f6272', '#123c47')}
    {house(150, 300, 400, '#0d3742', <><rect x="136" y="288" width="428" height="16" fill="#175160" /><rect x="430" y="304" width="120" height="396" fill="#0a2c35" /></>)}
    {tank(180, 288, '#1f6272', '#123c47')}
    <path d="M470 288v-90M446 212h48M452 228h36" stroke="#0a2c35" stroke-width="5" /><path d="M300 288v-44M420 288v-44M300 250q60 22 120 0" stroke="#175160" stroke-width="4" fill="none" /><path d="M318 256l4 34h20l2-32zM366 260v26h24l2-30z" fill="#e5533d" />
    <g><rect x="202" y="344" width="216" height="172" fill="#ffd98f" /><rect x="202" y="344" width="216" height="60" fill="#ffe9b8" />
      <circle cx="246" cy="380" r="26" fill="#c5683a" /><circle cx="246" cy="380" r="21" fill="#fff8ea" /><path d="M246 380V364M246 380l5.5 9.5" stroke="#29454d" stroke-width="4" stroke-linecap="round" /><path d="M372 366h36M372 384h36" stroke="#c98a3c" stroke-width="5" /><path d="M376 366v-14h8v14zM388 366v-18h7v18zM398 366v-12h6v12zM378 384v-12h9v12zM391 384v-14h7v14z" fill="#b3402e" />
      <path d="M262 516v-34c0-34 20-46 46-46s46 12 46 46v34z" fill="#e5533d" /><path d="M308 436c26 0 46 12 46 46v34h-46z" fill="#c23f2c" />
      <circle cx="306" cy="414" r="27" fill="#a8653c" /><path d="M278 412c-4-38 58-42 56-2-12-12-34-14-44-8-2 6-6 10-12 10z" fill="#2a1a18" />
      <path d="M292 476l-28 26h54z" fill="#a8653c" /><rect x="202" y="500" width="216" height="16" fill="#8a4a2c" /><path d="M246 500l24-14 28 14zM298 500l26-14 26 14z" fill="#fff" />
      <path d="M392 500v-46l-26-20" stroke="#29454d" stroke-width="6" fill="none" /><path d="M376 422l-30 22 18 14z" fill="#29454d" /><rect x="378" y="494" width="28" height="7" fill="#29454d" />
      <path d="M202 344h216v172H202zM310 344v0" fill="none" stroke="#f7efe0" stroke-width="9" /><rect x="190" y="516" width="240" height="13" fill="#f7efe0" /><rect x="190" y="332" width="240" height="8" fill="#175160" /></g>
    <rect x="466" y="372" width="48" height="66" fill="#071f26" /><rect x="466" y="480" width="48" height="66" fill="#071f26" />
    <path d={`M${L} 300C-600 380-100 320 150 330M564 330C900 400 1500 330 ${R} 380`} stroke="#0a2c35" stroke-width="3" fill="none" />
    <Ground y={572} fill="#08252d" />
  </svg>;
}

const map = { banking: Banking, ssc: Ssc, defence: Defence, 'state-psc': StatePsc, law: Law, mba: Mba, railway: Railway, teaching: Teaching };
/** `whole` keeps the full drawing in view, for wide banners. */
export function Scene({ of, whole }) {
  const S = map[of];
  if (!S) return <Dawn />;
  return <svg class="scene" viewBox="0 0 800 600" preserveAspectRatio={`xMidYMax ${whole ? 'meet' : 'slice'}`} aria-hidden="true"><S /></svg>;
}
