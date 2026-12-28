// Reasoning questions. Puzzles are solved by trying every arrangement, so each has exactly one answer.
import { mcq, near, tidy } from './util.js';

const AZ = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
const shift = (w, f) => [...w].map((c, i) => AZ[(AZ.indexOf(c) + f(i) + 260) % 26]).join('');
const words = 'PLANET MARKET GARDEN BRIDGE SILVER WINDOW FOREST CANDLE ORANGE TEMPLE SCHOOL DOCTOR FLOWER BASKET CAMERA JUNGLE POCKET TICKET WINTER SUMMER LETTER ROCKET MIRROR PENCIL HARBOR DESERT ISLAND MONKEY RABBIT TURTLE COTTON BOTTLE BUTTER FATHER GINGER HAMMER INSECT JACKET KETTLE LADDER MAGNET NEEDLE PARROT SADDLE TIMBER VALLEY WALNUT'.split(' ');
const O = (en, hi) => ({ en, hi });
const T = (topic, make) => (r, n) => make(r, n, topic);
const permute = (a) => (a.length < 2 ? [a] : a.flatMap((x, i) => permute([...a.slice(0, i), ...a.slice(i + 1)]).map((p) => [x, ...p])));

export const reasoning = {
  coding: T('Coding-Decoding', (r, n, topic) => {
    const [a, b] = r.some(words, 2), k = r.int(1, 4), kind = r.int(0, 2);
    const f = [(w) => shift(w, () => k), (w) => shift([...w].reverse().join(''), () => k), (w) => shift(w, (i) => (i % 2 ? -k : k))][kind];
    const how = [`move each letter ${k} ahead`, `reverse the word, then move each letter ${k} ahead`, `move letters ${k} ahead and ${k} back in turn`][kind], hh = [`हर अक्षर को ${k} आगे बढ़ाएँ`, `शब्द उलटें, फिर हर अक्षर को ${k} आगे बढ़ाएँ`, `अक्षरों को बारी-बारी से ${k} आगे और ${k} पीछे करें`][kind];
    return mcq(r, n, { topic, en: `In a code, ${a} is written as ${f(a)}. How is ${b} written in that code?`, hi: `एक कूट भाषा में ${a} को ${f(a)} लिखा जाता है। उसी कूट में ${b} को कैसे लिखा जाएगा?`, right: f(b), wrong: r.shuffle([shift(b, () => k + 1), shift(b, () => -k), shift(b, (i) => (i % 2 ? k : -k)), shift([...b].reverse().join(''), () => k + 1), shift([...b].reverse().join(''), () => -k), shift(b, (i) => k + (i === 5 ? 1 : 0))]), why: `Rule: ${how}. ${b} becomes ${f(b)}.`, whyHi: `नियम: ${hh}। ${b} का कूट ${f(b)} है।` });
  }),
  letters: T('Letter Series', (r, n, topic) => {
    const s = [r.int(0, 8), r.int(0, 8), r.int(0, 8)], d = [r.int(1, 3), r.int(1, 4), r.int(2, 3)], at = (i, e = [0, 0, 0]) => s.map((x, j) => AZ[(x + d[j] * i + e[j] + 26) % 26]).join('');
    return mcq(r, n, { topic, en: `Which group of letters comes next?\n${[0, 1, 2, 3].map((i) => at(i)).join(', ')}, ?`, hi: `अगला अक्षर-समूह कौन-सा है?\n${[0, 1, 2, 3].map((i) => at(i)).join(', ')}, ?`, right: at(4), wrong: r.shuffle([[1, 0, 0], [0, 1, 0], [0, 0, 1], [-1, 0, 0], [0, -1, 1], [1, 1, 0]]).map((e) => at(4, e)), why: `The three letters move ahead by ${d[0]}, ${d[1]} and ${d[2]} each time. Next is ${at(4)}.`, whyHi: `तीनों अक्षर हर बार क्रमशः ${d[0]}, ${d[1]} और ${d[2]} आगे बढ़ते हैं। अगला ${at(4)} है।` });
  }),
  analogy: T('Analogy', (r, n, topic) => {
    const [name, f] = r.pick([['n² + n', (x) => x * x + x], ['n² − 1', (x) => x * x - 1], ['n² + 1', (x) => x * x + 1], ['n² − n', (x) => x * x - x], ['n³', (x) => x ** 3], ['n³ + 1', (x) => x ** 3 + 1], ['n² + 2n', (x) => x * x + 2 * x]]);
    const [a, b] = r.some([4, 5, 6, 7, 8, 9, 11, 12, 13], 2);
    return mcq(r, n, { topic, en: `Choose the number related to the third in the same way as the second is related to the first.\n${a} : ${f(a)} :: ${b} : ?`, hi: `वह संख्या चुनिए जिसका तीसरी संख्या से वही संबंध है जो दूसरी का पहली से है।\n${a} : ${f(a)} :: ${b} : ?`, right: String(f(b)), wrong: near(r, f(b), [f(b) + 1, f(b) - 1, f(b) + b, f(b) - b]), why: `The rule is ${name}. For ${b} it gives ${f(b)}.`, whyHi: `नियम ${name} है। ${b} के लिए मान ${f(b)} है।` });
  }),
  oddOne: T('Classification', (r, n, topic) => {
    const k = r.pick([7, 11, 13, 17, 19]), good = r.some(Array.from({ length: 14 }, (_, i) => k * (i + 3)), n - 1), odd = k * r.int(4, 15) + r.int(1, k - 1);
    return mcq(r, n, { topic, en: `All but one of these numbers are multiples of the same prime number greater than 5. Which is the odd one out?`, hi: `इनमें से एक को छोड़कर सभी संख्याएँ 5 से बड़ी किसी एक अभाज्य संख्या की गुणज हैं। भिन्न कौन-सी है?`, right: String(odd), wrong: good.map(String), why: `All the others are multiples of ${k}. ${odd} is not.`, whyHi: `बाकी सभी ${k} के गुणज हैं, ${odd} नहीं है।` });
  }),
  direction: T('Direction Sense', (r, n, topic) => {
    const [a, b, h] = r.pick([[3, 4, 5], [6, 8, 10], [5, 12, 13], [8, 15, 17], [9, 12, 15], [12, 16, 20], [7, 24, 25]]), extra = r.int(2, 9), [d1, d2, h1, h2] = r.pick([['north', 'east', 'उत्तर', 'पूर्व'], ['north', 'west', 'उत्तर', 'पश्चिम'], ['south', 'east', 'दक्षिण', 'पूर्व'], ['south', 'west', 'दक्षिण', 'पश्चिम']]), opp = { north: ['south', 'दक्षिण'], south: ['north', 'उत्तर'] }[d1];
    return mcq(r, n, { topic, en: `Ravi walks ${a + extra} m ${d1}, then ${b} m ${d2}, then ${extra} m ${opp[0]}. How far is he from the start, in a straight line?`, hi: `रवि ${a + extra} मी ${h1}, फिर ${b} मी ${h2}, फिर ${extra} मी ${opp[1]} चलता है। वह आरंभ से सीधी रेखा में कितनी दूर है?`, right: `${h} m`, wrong: near(r, h, [a + b, h + extra, b + extra], { show: (x) => `${x} m`, step: 1 }), why: `Net move: ${a} m ${d1} and ${b} m ${d2}. Distance = √(${a}² + ${b}²) = ${h} m.`, whyHi: `कुल विस्थापन: ${a} मी ${h1} और ${b} मी ${h2}। दूरी = √(${a}² + ${b}²) = ${h} मी।` });
  }),
  ranking: T('Ranking', (r, n, topic) => {
    const a = r.int(7, 24), b = r.int(8, 28), t = a + b - 1;
    return mcq(r, n, { topic, level: 'easy', en: `In a row, Meena is ${a}th from the left and ${b}th from the right. How many people are in the row?`.replace(/\b(\d*)(1|2|3)th/g, (m, x, y) => (x.endsWith('1') ? m : `${x}${y}${{ 1: 'st', 2: 'nd', 3: 'rd' }[y]}`)), hi: `एक पंक्ति में मीना बाएँ से ${a}वें और दाएँ से ${b}वें स्थान पर है। पंक्ति में कुल कितने लोग हैं?`, right: String(t), wrong: near(r, t, [t + 1, t + 2, t - 1], { step: 1 }), why: `Total = ${a} + ${b} − 1 = ${t}.`, whyHi: `कुल = ${a} + ${b} − 1 = ${t}।` });
  }),
  operations: T('Mathematical Operations', (r, n, topic) => {
    const s = ['+', '−', '×', '÷'], L = r.some(['P', 'Q', 'R', 'S', 'T'], 4), c = r.int(2, 9), q = r.int(3, 12), b = c * q, a = r.int(12, 40), d = r.int(2, 6), e = r.int(3, 9), v = a + q * d - e;
    return mcq(r, n, { topic, en: `If ${L.map((x, i) => `${x} means ${s[i]}`).join(', ')}, find the value of\n${a} ${L[0]} ${b} ${L[3]} ${c} ${L[2]} ${d} ${L[1]} ${e}`, hi: `यदि ${L.map((x, i) => `${x} का अर्थ ${s[i]}`).join(', ')} हो, तो मान ज्ञात कीजिए\n${a} ${L[0]} ${b} ${L[3]} ${c} ${L[2]} ${d} ${L[1]} ${e}`, right: String(v), wrong: near(r, v, [(a + q) * d - e, a + q * (d - e), v + e, v - e], { step: 2 }), why: `${a} + ${b} ÷ ${c} × ${d} − ${e} = ${a} + ${q * d} − ${e} = ${v}.`, whyHi: `${a} + ${b} ÷ ${c} × ${d} − ${e} = ${a} + ${q * d} − ${e} = ${v}।` });
  }),
  syllogism: T('Syllogism', (r, n, topic) => {
    const [A, B, C] = r.some([['pens', 'कलम'], ['books', 'किताब'], ['trees', 'पेड़'], ['chairs', 'कुर्सी'], ['roads', 'सड़क'], ['boats', 'नाव'], ['cups', 'कप'], ['lamps', 'दीपक'], ['stones', 'पत्थर'], ['clocks', 'घड़ी'], ['keys', 'चाबी'], ['bags', 'थैला']], 3);
    const say = { all: (x, y) => O(`All ${x[0]} are ${y[0]}.`, `सभी ${x[1]}, ${y[1]} हैं।`), some: (x, y) => O(`Some ${x[0]} are ${y[0]}.`, `कुछ ${x[1]}, ${y[1]} हैं।`), no: (x, y) => O(`No ${x[0]} are ${y[0]}.`, `कोई ${x[1]}, ${y[1]} नहीं है।`), not: (x, y) => O(`Some ${x[0]} are not ${y[0]}.`, `कुछ ${x[1]}, ${y[1]} नहीं हैं।`) };
    const p = [r.pick(['all', 'some', 'no']), r.pick(['all', 'some', 'no'])];
    // Check each conclusion against every way the three groups can overlap. Each group has at least one member.
    const holds = (t, s, x, y) => { const both = s.some((z) => z >> x & 1 && z >> y & 1), only = s.some((z) => z >> x & 1 && !(z >> y & 1)); return t === 'all' ? !only : t === 'some' ? both : t === 'no' ? !both : only; };
    const worlds = Array.from({ length: 127 }, (_, m) => [1, 2, 3, 4, 5, 6, 7].filter((z) => (m + 1) >> (z - 1) & 1)).filter((s) => [0, 1, 2].every((i) => s.some((z) => z >> i & 1)) && holds(p[0], s, 0, 1) && holds(p[1], s, 1, 2));
    const con = r.some([['some', 0, 2], ['all', 0, 2], ['no', 0, 2], ['some', 2, 0], ['not', 0, 2], ['not', 2, 0], ['some', 1, 0], ['all', 2, 0]], 2), [t1, t2] = con.map(([t, x, y]) => worlds.every((s) => holds(t, s, x, y)));
    // "Either I or II" only applies when one of them must hold though neither is certain.
    if (!t1 && !t2 && worlds.every((s) => con.some(([t, x, y]) => holds(t, s, x, y)))) return null;
    const G = [A, B, C], s1 = say[p[0]](A, B), s2 = say[p[1]](B, C), [c1, c2] = con.map(([t, x, y]) => say[t](G[x], G[y]));
    const opts = [O('Only I follows', 'केवल I निकलता है'), O('Only II follows', 'केवल II निकलता है'), O('Both follow', 'दोनों निकलते हैं'), O('Neither follows', 'कोई नहीं निकलता'), O('Either I or II follows', 'या तो I या II निकलता है')].slice(0, n), i = t1 && t2 ? 2 : t1 ? 0 : t2 ? 1 : 3;
    const w = (t) => (t ? 'must be true' : 'need not be true'), wh = (t) => (t ? 'अवश्य सत्य है' : 'आवश्यक रूप से सत्य नहीं है');
    return { ...mcq(r, n, { topic, en: `Statements: ${s1.en} ${s2.en}\nConclusions:\nI. ${c1.en}\nII. ${c2.en}\nWhich conclusion follows?`, hi: `कथन: ${s1.hi} ${s2.hi}\nनिष्कर्ष:\nI. ${c1.hi}\nII. ${c2.hi}\nकौन-सा निष्कर्ष निकलता है?`, right: opts[i], wrong: opts.filter((_, j) => j !== i), why: `Draw every possible diagram of the statements. Conclusion I ${w(t1)}. Conclusion II ${w(t2)}.`, whyHi: `कथनों के सभी संभव आरेख बनाएँ। निष्कर्ष I ${wh(t1)}। निष्कर्ष II ${wh(t2)}।` }), options: opts, answer: i };
  }),
  inequality: T('Inequality', (r, n, topic) => {
    const L = r.some(['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'K', 'M'], 4), s = [r.pick(['>', '≥', '<', '≤']), r.pick(['>', '≥', '<', '≤']), r.pick(['>', '≥', '<', '≤'])], ok = (a, t, b) => ({ '>': a > b, '≥': a >= b, '<': a < b, '≤': a <= b, '=': a === b })[t];
    const all = []; for (let i = 0; i < 256; i++) { const v = [i & 3, i >> 2 & 3, i >> 4 & 3, i >> 6 & 3]; if (s.every((t, j) => ok(v[j], t, v[j + 1]))) all.push(v); }
    const con = r.some([[0, 2], [1, 3], [0, 3], [3, 1], [2, 0]], 2).map(([x, y]) => [x, r.pick(['>', '<', '≥', '≤']), y]), t = con.map(([x, q, y]) => all.every((v) => ok(v[x], q, v[y])));
    if (!t[0] && !t[1] && all.every((v) => con.some(([x, q, y]) => ok(v[x], q, v[y])))) return null;
    const opts = [O('Only I is true', 'केवल I सत्य है'), O('Only II is true', 'केवल II सत्य है'), O('Both are true', 'दोनों सत्य हैं'), O('Neither is true', 'कोई सत्य नहीं है'), O('Either I or II is true', 'या तो I या II सत्य है')].slice(0, n), i = t[0] && t[1] ? 2 : t[0] ? 0 : t[1] ? 1 : 3, st = L.map((x, j) => x + (s[j] ? ` ${s[j]} ` : '')).join(''), c = con.map(([x, q, y]) => `${L[x]} ${q} ${L[y]}`);
    return { ...mcq(r, n, { topic, en: `Statement: ${st}\nConclusions:\nI. ${c[0]}\nII. ${c[1]}`, hi: `कथन: ${st}\nनिष्कर्ष:\nI. ${c[0]}\nII. ${c[1]}`, right: opts[i], wrong: opts.filter((_, j) => j !== i), why: `Read the signs along the chain ${st}. A link holds only if every sign between the two letters points the same way.`, whyHi: `शृंखला ${st} में चिह्न पढ़ें। संबंध तभी निश्चित है जब दोनों अक्षरों के बीच सभी चिह्न एक ही दिशा में हों।` }), options: opts, answer: i };
  }),
  blood: T('Blood Relation', (r, n, topic) => {
    const M = [['the only son of my grandfather', 'मेरे दादा के इकलौते पुत्र', 'father', 'पिता'], ["my father's sister", 'मेरे पिता की बहन', 'aunt', 'बुआ'], ["my mother's mother", 'मेरी माँ की माँ', 'grandmother', 'नानी'], ["my father's father", 'मेरे पिता के पिता', 'grandfather', 'दादा'], ["my sister's son", 'मेरी बहन के पुत्र', 'nephew', 'भांजा'], ["my brother's daughter", 'मेरे भाई की पुत्री', 'niece', 'भतीजी'], ["my mother's brother", 'मेरी माँ के भाई', 'uncle', 'मामा'], ["my son's daughter", 'मेरे पुत्र की पुत्री', 'granddaughter', 'पोती']];
    const [en, hi, a, b] = r.pick(M.slice(1)), who = r.pick(['Anil', 'Vikas', 'Suresh', 'Mohan']), H = { Anil: 'अनिल', Vikas: 'विकास', Suresh: 'सुरेश', Mohan: 'मोहन' }[who];
    return mcq(r, n, { topic, level: 'easy', en: `Pointing to a photograph, ${who} says, "This is ${en}." How is the person in the photograph related to ${who}?`, hi: `एक तस्वीर की ओर इशारा करते हुए ${H} कहता है, "ये ${hi} हैं।" तस्वीर वाला व्यक्ति ${H} का क्या लगता है?`, right: O(a[0].toUpperCase() + a.slice(1), b), wrong: r.shuffle(M.filter((m) => m[2] !== a)).map((m) => O(m[2][0].toUpperCase() + m[2].slice(1), m[3])), why: `${en[0].toUpperCase()}${en.slice(1)} is one's ${a}.`, whyHi: `${hi} यानी ${b}।` });
  }),
  clock: T('Clock', (r, n, topic) => {
    const h = r.int(1, 11), m = r.pick([10, 20, 30, 40, 50]), x = Math.abs(30 * h - 5.5 * m), a = tidy(Math.min(x, 360 - x));
    if (a < 5) return null;
    return mcq(r, n, { topic, en: `What is the smaller angle between the hands of a clock at ${h}:${m}?`, hi: `${h}:${m} बजे घड़ी की सुइयों के बीच छोटा कोण कितना होता है?`, right: `${a}°`, wrong: near(r, a, [Math.abs(30 * h - 6 * m) % 180, a + 5, a - 5, a + 10], { show: (v) => `${v}°`, step: 5 }), why: `Angle = |30 × ${h} − 5.5 × ${m}| = ${x}°${x > 180 ? `, and 360° − ${x}° = ${a}°` : ''}.`, whyHi: `कोण = |30 × ${h} − 5.5 × ${m}| = ${x}°${x > 180 ? `, और 360° − ${x}° = ${a}°` : ''}।` });
  }),
  calendar: T('Calendar', (r, n, topic) => {
    const D = [['Sunday', 'रविवार'], ['Monday', 'सोमवार'], ['Tuesday', 'मंगलवार'], ['Wednesday', 'बुधवार'], ['Thursday', 'गुरुवार'], ['Friday', 'शुक्रवार'], ['Saturday', 'शनिवार']].map(([a, b]) => O(a, b)), s = r.int(0, 6), k = r.int(40, 200), e = (s + k) % 7;
    return mcq(r, n, { topic, level: 'easy', en: `If today is ${D[s].en}, what day will it be after ${k} days?`, hi: `यदि आज ${D[s].hi} है, तो ${k} दिन बाद कौन-सा दिन होगा?`, right: D[e], wrong: r.shuffle(D.filter((_, i) => i !== e)), why: `${k} ÷ 7 leaves ${k % 7}. Count ${k % 7} days on from ${D[s].en}: ${D[e].en}.`, whyHi: `${k} ÷ 7 का शेष ${k % 7} है। ${D[s].hi} से ${k % 7} दिन आगे: ${D[e].hi}।` });
  }),
};

/** People in a row, with clues that allow only one order, and several questions on it. */
export function seating(r, n, count) {
  const P = r.some(['Asha', 'Bimal', 'Charu', 'Deepak', 'Esha', 'Farhan', 'Gauri', 'Harish', 'Isha', 'Jatin'], 6), order = r.shuffle(P), at = (o, x) => o.indexOf(x);
  const ord = (k) => ['', 'first', 'second', 'third', 'fourth', 'fifth', 'sixth'][k], oh = (k) => ['', 'पहले', 'दूसरे', 'तीसरे', 'चौथे', 'पाँचवें', 'छठे'][k];
  const pool = [];
  for (const a of P) for (const b of P) if (a !== b) {
    const d = at(order, b) - at(order, a);
    if (d === 1) pool.push({ en: `${a} sits immediately to the left of ${b}.`, hi: `${a}, ${b} के ठीक बाएँ बैठा/बैठी है।`, ok: (o) => at(o, b) - at(o, a) === 1 });
    if (d > 1) pool.push({ en: `${a} sits ${ord(d)} to the left of ${b}.`, hi: `${a}, ${b} के बाएँ ${oh(d)} स्थान पर है।`, ok: (o) => at(o, b) - at(o, a) === d });
    if (Math.abs(d) > 1 && a < b) pool.push({ en: `${a} and ${b} are not neighbours.`, hi: `${a} और ${b} पड़ोसी नहीं हैं।`, ok: (o) => Math.abs(at(o, b) - at(o, a)) > 1 });
  }
  for (const a of P) if ([0, 5].includes(at(order, a))) pool.push({ en: `${a} sits at one end.`, hi: `${a} एक छोर पर है।`, ok: (o) => [0, 5].includes(at(o, a)) });
  let left = permute(P); const clues = [];
  for (const c of r.shuffle(pool)) { const next = left.filter(c.ok); if (next.length < left.length) { clues.push(c); left = next; } if (left.length === 1) break; }
  if (left.length !== 1 || clues.length > 6) return null;
  const topic = 'Seating Arrangement', row = order.join(', '), others = (x) => r.shuffle(P.filter((p) => p !== x)), why = { why: `Left to right the row is ${row}.`, whyHi: `बाएँ से दाएँ क्रम: ${row}।` }, list = [];
  const i = r.int(0, 5), j = r.int(1, 4), k = r.int(0, 3);
  list.push(mcq(r, n, { topic, en: `Who sits ${ord(i + 1)} from the left?`, hi: `बाएँ से ${oh(i + 1)} स्थान पर कौन है?`, right: order[i], wrong: others(order[i]), ...why }));
  list.push(mcq(r, n, { topic, en: `Who sits between ${order[j - 1]} and ${order[j + 1]}?`, hi: `${order[j - 1]} और ${order[j + 1]} के बीच कौन बैठा/बैठी है?`, right: order[j], wrong: others(order[j]).filter((x) => x !== order[j - 1] && x !== order[j + 1]).concat(order[j - 1]), ...why }));
  list.push(mcq(r, n, { topic, en: `Who sits second to the right of ${order[k]}?`, hi: `${order[k]} के दाएँ दूसरे स्थान पर कौन है?`, right: order[k + 2], wrong: others(order[k + 2]).filter((x) => x !== order[k]), ...why }));
  list.push(mcq(r, n, { topic, en: 'Which pair sits at the two ends?', hi: 'दोनों छोरों पर कौन-सी जोड़ी है?', right: `${order[0]} and ${order[5]}`, wrong: [[0, 4], [1, 5], [1, 4], [2, 5], [0, 3]].map(([a, b]) => `${order[a]} and ${order[b]}`), ...why }));
  return { group: { title: 'Six people in a row', text: { en: `Six people sit in a row facing north: ${P.join(', ')}.\n${clues.map((c) => c.en).join('\n')}`, hi: `छह लोग उत्तर की ओर मुँह करके एक पंक्ति में बैठे हैं: ${P.join(', ')}।\n${clues.map((c) => c.hi).join('\n')}` }, table: null, svg: null }, questions: list.filter(Boolean).slice(0, count) };
}
