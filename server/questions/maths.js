// Maths questions. Numbers are chosen so the answer comes out clean, and the answer is always worked out, never typed.
import { frac, gcd, inr, lcm, mcq, near, tidy } from './util.js';

const unit = (u) => (x) => `${x} ${u}`;
const T = (topic, make) => (r, n) => make(r, n, topic);

export const maths = {
  number: T('Number System', (r, n, topic) => {
    const [a, b, c] = r.pick([[12, 15, 18], [8, 12, 20], [9, 12, 15], [10, 16, 24], [14, 21, 28], [15, 20, 24], [6, 14, 21], [18, 24, 32]]);
    const l = lcm(lcm(a, b), c), rem = r.int(1, 5), k = r.pick([1, 1, 2, 3]);
    const ans = l * k + rem;
    return k === 1
      ? mcq(r, n, { topic, en: `What is the smallest number above ${rem} that leaves a remainder of ${rem} when divided by ${a}, ${b} and ${c}?`, hi: `${rem} से बड़ी वह सबसे छोटी संख्या कौन-सी है जिसे ${a}, ${b} और ${c} से भाग देने पर हर बार ${rem} शेष बचता है?`, right: String(ans), wrong: near(r, ans, [l, l - rem, l * 2 + rem], { step: a }), why: `LCM of ${a}, ${b} and ${c} is ${l}. Add the remainder: ${l} + ${rem} = ${ans}.`, whyHi: `${a}, ${b} और ${c} का ल.स. ${l} है। शेषफल जोड़ें: ${l} + ${rem} = ${ans}।` })
      : (() => { const top = 10 ** r.int(3, 4) - 1, big = top - (top % l); return mcq(r, n, { topic, en: `What is the largest ${String(top).length}-digit number exactly divisible by ${a}, ${b} and ${c}?`, hi: `${String(top).length} अंकों की वह सबसे बड़ी संख्या कौन-सी है जो ${a}, ${b} और ${c} से पूर्णतः विभाज्य है?`, right: String(big), wrong: near(r, big, [big - l, big - a, big - 2 * l, big - b, big - c]).filter((x) => Number(x) <= top && Number(x) % l !== 0 || Number(x) < big), why: `LCM is ${l}. ${top} divided by ${l} leaves ${top % l}, so the number is ${top} − ${top % l} = ${big}.`, whyHi: `ल.स. ${l} है। ${top} को ${l} से भाग देने पर ${top % l} शेष बचता है, इसलिए संख्या ${top} − ${top % l} = ${big} है।` }); })();
  }),
  hcf: T('HCF and LCM', (r, n, topic) => {
    const h = r.int(4, 18), [x, y] = r.pick([[3, 4], [4, 5], [5, 7], [3, 7], [5, 8], [7, 9], [4, 9], [5, 6]]), a = h * x, b = h * y, l = h * x * y;
    return mcq(r, n, { topic, en: `The HCF of two numbers is ${h} and their LCM is ${l}. If one number is ${a}, what is the other?`, hi: `दो संख्याओं का म.स. ${h} और ल.स. ${l} है। यदि एक संख्या ${a} है, तो दूसरी क्या है?`, right: String(b), wrong: near(r, b, [b + h, b - h, h * (x + y)], { step: h }), why: `HCF × LCM = product of the numbers. ${h} × ${l} ÷ ${a} = ${b}.`, whyHi: `म.स. × ल.स. = संख्याओं का गुणनफल। ${h} × ${l} ÷ ${a} = ${b}।` });
  }),
  simplify: T('Simplification', (r, n, topic) => {
    const p = r.pick([15, 20, 25, 30, 35, 40, 45, 60, 75]), base = r.int(4, 24) * 20, s = r.int(11, 29), m = r.int(3, 9), k = r.int(12, 48), v = (p * base) / 100 + s * s - m * k;
    if (!Number.isInteger(v) || v <= 0) return null;
    return mcq(r, n, { topic, level: 'easy', en: `Find the value: ${p}% of ${base} + ${s}² − ${m} × ${k}`, hi: `मान ज्ञात कीजिए: ${base} का ${p}% + ${s}² − ${m} × ${k}`, right: String(v), wrong: near(r, v, [v + 10, v - 10, v + m, v + 2 * m], { step: 6 }), why: `${(p * base) / 100} + ${s * s} − ${m * k} = ${v}.`, whyHi: `${(p * base) / 100} + ${s * s} − ${m * k} = ${v}।` });
  }),
  percentage: T('Percentage', (r, n, topic) => {
    const up = r.pick([10, 20, 25, 30, 40, 50]), down = r.pick([10, 20, 25, 30, 40]), net = tidy(up - down - (up * down) / 100);
    if (net === 0 || up === down) return null;
    const w = (x) => `${Math.abs(x)}% ${x > 0 ? 'increase' : 'decrease'}`, h = (x) => `${Math.abs(x)}% ${x > 0 ? 'वृद्धि' : 'कमी'}`, o = (x) => ({ en: w(x), hi: h(x) });
    return mcq(r, n, { topic, en: `The price of an item is raised by ${up}% and then cut by ${down}%. What is the net change?`, hi: `किसी वस्तु का मूल्य पहले ${up}% बढ़ाया जाता है और फिर ${down}% घटाया जाता है। कुल परिवर्तन कितना है?`, right: o(net), wrong: [up - down, -net, net + 2, net - 2, net + 5, net - 5].filter((x) => x !== 0).map((x) => o(tidy(x))), why: `Net change = ${up} − ${down} − (${up} × ${down})/100 = ${net}%.`, whyHi: `कुल परिवर्तन = ${up} − ${down} − (${up} × ${down})/100 = ${net}%।` });
  }),
  profit: T('Profit, Loss and Discount', (r, n, topic) => {
    const cp = r.int(4, 40) * 100, mark = r.pick([20, 25, 30, 40, 50, 60]), off = r.pick([5, 10, 15, 20]), sp = (cp * (100 + mark) * (100 - off)) / 10000, g = tidy(((sp - cp) / cp) * 100);
    if (!Number.isInteger(sp) || g <= 0) return null;
    return mcq(r, n, { topic, en: `A shopkeeper marks an article ${mark}% above its cost of ${inr(cp)} and allows a discount of ${off}%. What is the profit?`, hi: `एक दुकानदार ${inr(cp)} लागत की वस्तु पर ${mark}% बढ़ाकर मूल्य अंकित करता है और ${off}% की छूट देता है। लाभ कितना है?`, right: inr(sp - cp), wrong: near(r, sp - cp, [(cp * (mark - off)) / 100, (cp * mark) / 100, (cp * off) / 100], { show: inr, step: Math.max(5, cp / 50) }), why: `Marked price ${inr((cp * (100 + mark)) / 100)}, selling price ${inr(sp)}. Profit = ${inr(sp)} − ${inr(cp)} = ${inr(sp - cp)}.`, whyHi: `अंकित मूल्य ${inr((cp * (100 + mark)) / 100)}, विक्रय मूल्य ${inr(sp)}। लाभ = ${inr(sp)} − ${inr(cp)} = ${inr(sp - cp)}।` });
  }),
  interest: T('Simple and Compound Interest', (r, n, topic) => {
    const p = r.int(4, 40) * 1000, rate = r.pick([5, 10, 20]), diff = (p * rate * rate) / 10000, ci = (p * ((100 + rate) ** 2 - 10000)) / 10000;
    if (r.next() < 0.5) return mcq(r, n, { topic, en: `What is the difference between compound and simple interest on ${inr(p)} for 2 years at ${rate}% a year, compounded yearly?`, hi: `${inr(p)} पर ${rate}% वार्षिक दर से 2 वर्ष के चक्रवृद्धि (वार्षिक) और साधारण ब्याज का अंतर कितना है?`, right: inr(diff), wrong: near(r, diff, [diff * 2, diff / 2, (p * rate) / 100], { show: inr }), why: `Difference for 2 years = P × (R/100)² = ${inr(diff)}.`, whyHi: `2 वर्ष का अंतर = P × (R/100)² = ${inr(diff)}।` });
    return mcq(r, n, { topic, en: `Find the compound interest on ${inr(p)} for 2 years at ${rate}% a year, compounded yearly.`, hi: `${inr(p)} पर ${rate}% वार्षिक दर से 2 वर्ष का चक्रवृद्धि ब्याज (वार्षिक संयोजन) ज्ञात कीजिए।`, right: inr(ci), wrong: near(r, ci, [(2 * p * rate) / 100, ci + diff, (p * rate) / 100], { show: inr }), why: `Amount = ${inr(p)} × (1 + ${rate}/100)² = ${inr(p + ci)}. Interest = ${inr(ci)}.`, whyHi: `मिश्रधन = ${inr(p)} × (1 + ${rate}/100)² = ${inr(p + ci)}। ब्याज = ${inr(ci)}।` });
  }),
  ratio: T('Ratio and Proportion', (r, n, topic) => {
    const [a, b, c] = r.pick([[2, 3, 5], [3, 4, 5], [4, 5, 7], [2, 5, 7], [3, 5, 8], [5, 6, 9], [4, 7, 9]]), k = r.int(6, 60) * 10, sum = k * (a + b + c), who = r.int(0, 2), v = [a, b, c][who] * k, name = 'ABC'[who];
    return mcq(r, n, { topic, level: 'easy', en: `${inr(sum)} is divided among A, B and C in the ratio ${a} : ${b} : ${c}. What is ${name}'s share?`, hi: `${inr(sum)} को A, B और C में ${a} : ${b} : ${c} के अनुपात में बाँटा जाता है। ${name} का हिस्सा कितना है?`, right: inr(v), wrong: near(r, v, [a * k, b * k, c * k, v + k], { show: inr, step: k }), why: `One part = ${inr(sum)} ÷ ${a + b + c} = ${inr(k)}. ${name} gets ${v / k} parts = ${inr(v)}.`, whyHi: `एक भाग = ${inr(sum)} ÷ ${a + b + c} = ${inr(k)}। ${name} के ${v / k} भाग = ${inr(v)}।` });
  }),
  average: T('Average', (r, n, topic) => {
    const c = r.int(8, 40), avg = r.int(12, 60), up = r.pick([1, 2, 3]), v = avg + up * (c + 1);
    return mcq(r, n, { topic, en: `The average age of ${c} people is ${avg} years. When one more person joins, the average rises by ${up} year${up > 1 ? 's' : ''}. How old is the new person?`, hi: `${c} व्यक्तियों की औसत आयु ${avg} वर्ष है। एक और व्यक्ति के आने पर औसत ${up} वर्ष बढ़ जाता है। नए व्यक्ति की आयु कितनी है?`, right: String(v), wrong: near(r, v, [avg + up * c, avg + up, v + up], { step: 2 }), why: `New age = ${avg} + ${up} × ${c + 1} = ${v} years.`, whyHi: `नई आयु = ${avg} + ${up} × ${c + 1} = ${v} वर्ष।` });
  }),
  ages: T('Ages', (r, n, topic) => {
    const [a, b] = r.pick([[3, 1], [4, 1], [5, 2], [7, 3], [5, 3], [7, 4]]), k = r.int(4, 11), t = r.int(4, 12), A = a * k, B = b * k, g = gcd(A + t, B + t);
    if (A > 75) return null;
    return mcq(r, n, { topic, en: `The present ages of a parent and a child are in the ratio ${a} : ${b}. After ${t} years the ratio will be ${(A + t) / g} : ${(B + t) / g}. What is the parent's present age in years?`, hi: `माता-पिता में से एक और बच्चे की वर्तमान आयु का अनुपात ${a} : ${b} है। ${t} वर्ष बाद यह अनुपात ${(A + t) / g} : ${(B + t) / g} होगा। बड़े की वर्तमान आयु (वर्ष में) कितनी है?`, right: String(A), wrong: near(r, A, [A + t, B, A + a, A - a], { step: a }), why: `Ages are ${a}x and ${b}x. (${a}x + ${t}) : (${b}x + ${t}) = ${(A + t) / g} : ${(B + t) / g} gives x = ${k}, so the age is ${A}.`, whyHi: `आयु ${a}x और ${b}x हैं। (${a}x + ${t}) : (${b}x + ${t}) = ${(A + t) / g} : ${(B + t) / g} से x = ${k}, इसलिए आयु ${A} वर्ष है।` });
  }),
  work: T('Time and Work', (r, n, topic) => {
    const [a, b, t] = r.pick([[10, 15, 6], [12, 24, 8], [20, 30, 12], [15, 30, 10], [12, 36, 9], [18, 36, 12], [20, 60, 15], [24, 48, 16], [30, 45, 18], [21, 28, 12], [40, 60, 24], [14, 35, 10]]);
    if (r.next() < 0.5) return mcq(r, n, { topic, en: `A can finish a job in ${a} days and B in ${b} days. In how many days will they finish it together?`, hi: `A किसी काम को ${a} दिन में और B ${b} दिन में पूरा कर सकता है। दोनों मिलकर उसे कितने दिन में पूरा करेंगे?`, right: String(t), wrong: near(r, t, [(a + b) / 2, b - a], { step: 1 }), why: `1/${a} + 1/${b} = 1/${t}, so ${t} days.`, whyHi: `1/${a} + 1/${b} = 1/${t}, अतः ${t} दिन।` });
    return mcq(r, n, { topic, en: `A and B together finish a job in ${t} days. A alone takes ${a} days. How many days will B alone take?`, hi: `A और B मिलकर एक काम ${t} दिन में पूरा करते हैं। A अकेला उसे ${a} दिन में करता है। B अकेला कितने दिन लेगा?`, right: String(b), wrong: near(r, b, [a + t, b - t, a + b], { step: 3 }), why: `B's one-day work = 1/${t} − 1/${a} = 1/${b}, so ${b} days.`, whyHi: `B का एक दिन का काम = 1/${t} − 1/${a} = 1/${b}, अतः ${b} दिन।` });
  }),
  pipes: T('Pipes and Cisterns', (r, n, topic) => {
    const [a, b] = r.pick([[10, 15], [12, 18], [6, 10], [8, 12], [20, 30], [12, 20], [15, 20], [9, 12], [4, 6], [18, 24]]), t = (a * b) / (b - a);
    return mcq(r, n, { topic, en: `Pipe A fills a tank in ${a} hours and pipe B empties it in ${b} hours. If both are open, how many hours will the empty tank take to fill?`, hi: `नल A एक टंकी को ${a} घंटे में भरता है और नल B उसे ${b} घंटे में खाली करता है। दोनों खुले हों तो खाली टंकी कितने घंटे में भरेगी?`, right: String(t), wrong: near(r, t, [a + b, tidy((a * b) / (a + b)), b - a], { step: 4 }), why: `Net work per hour = 1/${a} − 1/${b} = 1/${t}, so ${t} hours.`, whyHi: `प्रति घंटा कुल काम = 1/${a} − 1/${b} = 1/${t}, अतः ${t} घंटे।` });
  }),
  speed: T('Speed, Time and Distance', (r, n, topic) => {
    const [x, y] = r.pick([[40, 60], [30, 60], [20, 30], [60, 90], [45, 90], [36, 45], [24, 48], [50, 75], [30, 45], [12, 60]]), v = (2 * x * y) / (x + y);
    return mcq(r, n, { topic, en: `A person goes to a town at ${x} km/h and returns by the same road at ${y} km/h. What is the average speed for the whole trip?`, hi: `एक व्यक्ति ${x} किमी/घंटा की चाल से शहर जाता है और उसी रास्ते से ${y} किमी/घंटा की चाल से लौटता है। पूरी यात्रा की औसत चाल क्या है?`, right: `${tidy(v)} km/h`, wrong: near(r, v, [(x + y) / 2], { show: unit('km/h'), step: 2 }), why: `For equal distances, average speed = 2xy/(x + y) = ${tidy(v)} km/h.`, whyHi: `समान दूरी के लिए औसत चाल = 2xy/(x + y) = ${tidy(v)} किमी/घंटा।` });
  }),
  trains: T('Trains', (r, n, topic) => {
    const s = r.pick([36, 45, 54, 72, 90, 108]), ms = (s * 5) / 18, t = r.int(12, 36) * 2, train = r.int(8, 30) * 10, plat = ms * t - train;
    if (plat < 80 || plat > 700) return null;
    return mcq(r, n, { topic, en: `A train ${train} m long runs at ${s} km/h and crosses a platform in ${t} seconds. How long is the platform?`, hi: `${train} मीटर लंबी रेलगाड़ी ${s} किमी/घंटा की चाल से एक प्लेटफ़ॉर्म को ${t} सेकंड में पार करती है। प्लेटफ़ॉर्म की लंबाई कितनी है?`, right: `${plat} m`, wrong: near(r, plat, [ms * t, plat + train / 2], { show: unit('m'), step: 20 }), why: `${s} km/h = ${ms} m/s. Distance = ${ms} × ${t} = ${ms * t} m. Platform = ${ms * t} − ${train} = ${plat} m.`, whyHi: `${s} किमी/घंटा = ${ms} मी/से। दूरी = ${ms} × ${t} = ${ms * t} मी। प्लेटफ़ॉर्म = ${ms * t} − ${train} = ${plat} मी।` });
  }),
  boats: T('Boats and Streams', (r, n, topic) => {
    const b = r.int(8, 20), s = r.int(2, 5), t = r.int(2, 6), d = (b + s) * t;
    return mcq(r, n, { topic, en: `A boat moves at ${b} km/h in still water and the stream flows at ${s} km/h. How far does it go downstream in ${t} hours?`, hi: `शांत जल में नाव की चाल ${b} किमी/घंटा और धारा की चाल ${s} किमी/घंटा है। धारा की दिशा में ${t} घंटे में नाव कितनी दूर जाएगी?`, right: `${d} km`, wrong: near(r, d, [(b - s) * t, b * t, d + s], { show: unit('km'), step: 4 }), why: `Downstream speed = ${b} + ${s} = ${b + s} km/h. Distance = ${b + s} × ${t} = ${d} km.`, whyHi: `अनुप्रवाह चाल = ${b} + ${s} = ${b + s} किमी/घंटा। दूरी = ${b + s} × ${t} = ${d} किमी।` });
  }),
  mixture: T('Mixture', (r, n, topic) => {
    const [m, w] = r.pick([[3, 1], [4, 1], [5, 2], [7, 3], [5, 3], [7, 2]]), k = r.int(4, 16), add = r.int(1, k - 1), g = gcd(m * k, w * k + add);
    return mcq(r, n, { topic, en: `A ${(m + w) * k} litre mixture has milk and water in the ratio ${m} : ${w}. If ${add} litre${add > 1 ? 's' : ''} of water ${add > 1 ? 'are' : 'is'} added, what is the new ratio of milk to water?`, hi: `${(m + w) * k} लीटर मिश्रण में दूध और पानी का अनुपात ${m} : ${w} है। ${add} लीटर पानी मिलाने पर दूध और पानी का नया अनुपात क्या होगा?`, right: `${(m * k) / g} : ${(w * k + add) / g}`, wrong: [[m * k + add, w * k], [m * k, w * k + 2 * add], [m, w], [m * k, w * k + add + 1], [m * k + 1, w * k + add]].map(([p, q]) => { const h = gcd(p, q); return `${p / h} : ${q / h}`; }), why: `Milk ${m * k} L, water ${w * k} + ${add} = ${w * k + add} L. Ratio = ${(m * k) / g} : ${(w * k + add) / g}.`, whyHi: `दूध ${m * k} ली, पानी ${w * k} + ${add} = ${w * k + add} ली। अनुपात = ${(m * k) / g} : ${(w * k + add) / g}।` });
  }),
  partnership: T('Partnership', (r, n, topic) => {
    const a = r.int(3, 12) * 1000, b = r.int(3, 12) * 1000, m = r.pick([4, 6, 8, 9]), x = a * 12, y = b * m, g = gcd(x, y), parts = (x + y) / g, k = r.int(5, 40) * 20, total = parts * k, v = (x / g) * k;
    if (a === b || parts > 40) return null;
    return mcq(r, n, { topic, en: `A starts a business with ${inr(a)}. B joins with ${inr(b)} after ${12 - m} months. If the profit for the year is ${inr(total)}, what is A's share?`, hi: `A ${inr(a)} से व्यापार शुरू करता है। ${12 - m} महीने बाद B ${inr(b)} लगाकर शामिल होता है। वर्ष का लाभ ${inr(total)} हो तो A का हिस्सा कितना है?`, right: inr(v), wrong: near(r, v, [total - v, total / 2], { show: inr, step: k }), why: `Capital × time: ${inr(a)} × 12 and ${inr(b)} × ${m}, a ratio of ${x / g} : ${y / g}. A gets ${inr(v)}.`, whyHi: `पूँजी × समय: ${inr(a)} × 12 और ${inr(b)} × ${m}, अनुपात ${x / g} : ${y / g}। A को ${inr(v)} मिलेंगे।` });
  }),
  mensuration: T('Mensuration', (r, n, topic) => {
    if (r.next() < 0.5) { const R = r.pick([7, 14, 21, 28]), h = r.int(5, 25), v = (22 * R * R * h) / 7; return mcq(r, n, { topic, en: `Find the volume of a cylinder of radius ${R} cm and height ${h} cm. (Take π = 22/7)`, hi: `${R} सेमी त्रिज्या और ${h} सेमी ऊँचाई वाले बेलन का आयतन ज्ञात कीजिए। (π = 22/7 लें)`, right: `${v} cm³`, wrong: near(r, v, [2 * (22 / 7) * R * h, v / 2, v * 2], { show: unit('cm³') }), why: `πr²h = 22/7 × ${R}² × ${h} = ${v} cm³.`, whyHi: `πr²h = 22/7 × ${R}² × ${h} = ${v} सेमी³।` }); }
    const l = r.int(12, 40), b = r.int(6, l - 2), w = r.pick([1, 2, 3]), v = (l + 2 * w) * (b + 2 * w) - l * b;
    return mcq(r, n, { topic, en: `A rectangular garden is ${l} m by ${b} m. A path ${w} m wide runs around the outside. What is the area of the path?`, hi: `एक आयताकार बगीचा ${l} मी × ${b} मी है। इसके बाहर चारों ओर ${w} मी चौड़ा रास्ता है। रास्ते का क्षेत्रफल कितना है?`, right: `${v} m²`, wrong: near(r, v, [2 * w * (l + b), v + 4 * w * w, v - 4 * w * w], { show: unit('m²'), step: 6 }), why: `(${l + 2 * w} × ${b + 2 * w}) − (${l} × ${b}) = ${v} m².`, whyHi: `(${l + 2 * w} × ${b + 2 * w}) − (${l} × ${b}) = ${v} मी²।` });
  }),
  geometry: T('Geometry', (r, n, topic) => {
    if (r.next() < 0.5) { const s = r.pick([5, 6, 8, 9, 10, 12, 15, 18, 20]), a = tidy(180 - 360 / s); return mcq(r, n, { topic, en: `Each interior angle of a regular polygon is ${a}°. How many sides does it have?`, hi: `एक सम बहुभुज का प्रत्येक अंतः कोण ${a}° है। इसकी कितनी भुजाएँ हैं?`, right: String(s), wrong: near(r, s, [], { step: 1, min: 2 }), why: `Exterior angle = 180° − ${a}° = ${tidy(180 - a)}°. Sides = 360 ÷ ${tidy(180 - a)} = ${s}.`, whyHi: `बाह्य कोण = 180° − ${a}° = ${tidy(180 - a)}°। भुजाएँ = 360 ÷ ${tidy(180 - a)} = ${s}।` }); }
    const [p, q, h] = r.pick([[3, 4, 5], [5, 12, 13], [8, 15, 17], [7, 24, 25], [20, 21, 29]]).map((x) => x), k = r.int(1, 5);
    return mcq(r, n, { topic, en: `In a circle of radius ${h * k} cm, a chord is ${p * k} cm from the centre. How long is the chord?`, hi: `${h * k} सेमी त्रिज्या वाले वृत्त में एक जीवा केंद्र से ${p * k} सेमी दूर है। जीवा की लंबाई कितनी है?`, right: `${2 * q * k} cm`, wrong: near(r, 2 * q * k, [q * k, 2 * p * k, 2 * h * k], { show: unit('cm'), step: 2 }), why: `Half the chord = √(${h * k}² − ${p * k}²) = ${q * k} cm, so the chord is ${2 * q * k} cm.`, whyHi: `आधी जीवा = √(${h * k}² − ${p * k}²) = ${q * k} सेमी, अतः जीवा ${2 * q * k} सेमी है।` });
  }),
  trigonometry: T('Trigonometry', (r, n, topic) => {
    const [p, b, h] = r.pick([[3, 4, 5], [5, 12, 13], [8, 15, 17], [7, 24, 25], [4, 3, 5], [12, 5, 13], [15, 8, 17], [20, 21, 29]]), f = (x, y) => frac(x, y);
    const [en, right] = r.pick([[`sin θ + cos θ`, f(p + b, h)], [`tan θ + cot θ`, f(p * p + b * b, p * b)], [`sec θ + tan θ`, f(h + p, b)], [`cosec θ − cot θ`, f(h - b, p)]]);
    return mcq(r, n, { topic, en: `If tan θ = ${p}/${b} and θ is acute, find ${en}.`, hi: `यदि tan θ = ${p}/${b} और θ न्यून कोण है, तो ${en} का मान ज्ञात कीजिए।`, right, wrong: r.shuffle([f(p + b, h), f(p * p + b * b, p * b), f(h + p, b), f(h - b, p), f(h + b, p), f(h, p + b), f(p, h)]), why: `The sides are ${p}, ${b} and hypotenuse ${h}. Putting in the ratios gives ${right}.`, whyHi: `भुजाएँ ${p}, ${b} और कर्ण ${h} हैं। अनुपात रखने पर मान ${right} आता है।` });
  }),
  algebra: T('Algebra', (r, n, topic) => {
    const k = r.int(3, 12);
    if (r.next() < 0.5) return mcq(r, n, { topic, en: `If x + 1/x = ${k}, what is x² + 1/x²?`, hi: `यदि x + 1/x = ${k}, तो x² + 1/x² का मान क्या है?`, right: String(k * k - 2), wrong: near(r, k * k - 2, [k * k, k * k + 2, 2 * k], { step: 1 }), why: `Square both sides: x² + 1/x² + 2 = ${k * k}, so the value is ${k * k - 2}.`, whyHi: `दोनों पक्षों का वर्ग करें: x² + 1/x² + 2 = ${k * k}, अतः मान ${k * k - 2} है।` });
    return mcq(r, n, { topic, en: `If x + 1/x = ${k}, what is x³ + 1/x³?`, hi: `यदि x + 1/x = ${k}, तो x³ + 1/x³ का मान क्या है?`, right: String(k ** 3 - 3 * k), wrong: near(r, k ** 3 - 3 * k, [k ** 3, k ** 3 + 3 * k, k ** 3 - k], { step: 6 }), why: `x³ + 1/x³ = ${k}³ − 3 × ${k} = ${k ** 3 - 3 * k}.`, whyHi: `x³ + 1/x³ = ${k}³ − 3 × ${k} = ${k ** 3 - 3 * k}।` });
  }),
  quadratic: T('Quadratic Equations', (r, n, topic) => {
    const [a, b] = [r.int(2, 9), r.int(2, 9)], [c, d] = [r.int(2, 9), r.int(2, 9)], x = [a, b], y = [c, d], lo = Math.min, hi = Math.max;
    const O = [['x > y', 'x > y'], ['x < y', 'x < y'], ['x ≥ y', 'x ≥ y'], ['x ≤ y', 'x ≤ y'], ['x = y, or no relation can be fixed', 'x = y, या संबंध तय नहीं किया जा सकता']].map(([en, h]) => ({ en, hi: h }));
    const i = lo(...x) > hi(...y) ? 0 : hi(...x) < lo(...y) ? 1 : lo(...x) === hi(...y) && !(a === b && c === d) ? 2 : hi(...x) === lo(...y) && !(a === b && c === d) ? 3 : 4;
    if (n < 5) return null;
    return { ...mcq(r, n, { topic, en: `I. x² − ${a + b}x + ${a * b} = 0\nII. y² − ${c + d}y + ${c * d} = 0\nWhat is the relation between x and y?`, hi: `I. x² − ${a + b}x + ${a * b} = 0\nII. y² − ${c + d}y + ${c * d} = 0\nx और y में क्या संबंध है?`, right: O[i], wrong: O.filter((_, j) => j !== i), why: `x = ${a} or ${b}. y = ${c} or ${d}. Compare every pair.`, whyHi: `x = ${a} या ${b}। y = ${c} या ${d}। हर जोड़ी की तुलना करें।` }), options: O, answer: i };
  }),
  series: T('Number Series', (r, n, topic) => {
    const s = r.int(3, 30), kind = r.int(0, 3), a = [s];
    const add = r.int(2, 9), step = r.int(2, 5);
    for (let i = 1; i < 6; i++) a.push(kind === 0 ? a[i - 1] + add + step * (i - 1) : kind === 1 ? a[i - 1] * 2 + add : kind === 2 ? a[i - 1] + (i + 1) ** 2 : a[i - 1] + (i % 2 ? add * 2 : step));
    const how = [`the gap grows by ${step} each time`, `each term is twice the last plus ${add}`, 'the gaps are 2², 3², 4², 5², 6²', `add ${add * 2} and ${step} in turn`][kind], howHi = [`हर बार अंतर ${step} बढ़ता है`, `हर पद पिछले का दुगुना + ${add} है`, 'अंतर 2², 3², 4², 5², 6² हैं', `बारी-बारी से ${add * 2} और ${step} जोड़ें`][kind];
    if (kind === 3 && add * 2 === step) return null;
    return mcq(r, n, { topic, en: `Which number comes next?\n${a.slice(0, 5).join(', ')}, ?`, hi: `अगली संख्या कौन-सी है?\n${a.slice(0, 5).join(', ')}, ?`, right: String(a[5]), wrong: near(r, a[5], [a[4] + (a[4] - a[3]), a[5] + add, a[5] - step], { step: 2 }), why: `Rule: ${how}. Next is ${a[5]}.`, whyHi: `नियम: ${howHi}। अगली संख्या ${a[5]} है।` });
  }),
  probability: T('Probability', (r, n, topic) => {
    const a = r.int(3, 7), b = r.int(3, 7), t = a + b, num = a * (a - 1), den = t * (t - 1);
    return mcq(r, n, { topic, en: `A bag has ${a} red and ${b} blue balls. Two balls are drawn together at random. What is the probability that both are red?`, hi: `एक थैले में ${a} लाल और ${b} नीली गेंदें हैं। यादृच्छिक रूप से एक साथ दो गेंदें निकाली जाती हैं। दोनों के लाल होने की प्रायिकता क्या है?`, right: frac(num, den), wrong: [frac(a * a, t * t), frac(a, t), frac(b * (b - 1), den), frac(2 * a * b, den), frac(a, den), frac(1, t)], why: `${a}/${t} × ${a - 1}/${t - 1} = ${frac(num, den)}.`, whyHi: `${a}/${t} × ${a - 1}/${t - 1} = ${frac(num, den)}।` });
  }),
  counting: T('Permutations and Combinations', (r, n, topic) => {
    const c = (x, k) => { let v = 1; for (let i = 0; i < k; i++) v = (v * (x - i)) / (i + 1); return v; };
    const m = r.int(5, 8), w = r.int(4, 7), a = r.int(2, 3), b = r.int(1, 2), v = c(m, a) * c(w, b);
    return mcq(r, n, { topic, en: `In how many ways can a team of ${a} engineers and ${b} doctor${b > 1 ? 's' : ''} be chosen from ${m} engineers and ${w} doctors?`, hi: `${m} इंजीनियरों और ${w} डॉक्टरों में से ${a} इंजीनियर और ${b} डॉक्टर की टीम कितने तरीकों से चुनी जा सकती है?`, right: String(v), wrong: near(r, v, [c(m, a) + c(w, b), c(m + w, a + b), m * w]), why: `C(${m},${a}) × C(${w},${b}) = ${c(m, a)} × ${c(w, b)} = ${v}.`, whyHi: `C(${m},${a}) × C(${w},${b}) = ${c(m, a)} × ${c(w, b)} = ${v}।` });
  }),
};

/** One table with several questions on it. */
export function dataSet(r, n, count) {
  const [name, hiName, items] = r.pick([
    ['Books sold by five shops', 'पाँच दुकानों द्वारा बेची गई किताबें', ['P', 'Q', 'R', 'S', 'T']],
    ['Cycles made by five factories', 'पाँच कारखानों द्वारा बनाई गई साइकिलें', ['A', 'B', 'C', 'D', 'E']],
    ['Tickets sold at five counters', 'पाँच काउंटरों पर बिके टिकट', ['K', 'L', 'M', 'N', 'O']]]);
  const cols = r.pick([['January', 'February', 'March'], ['Monday', 'Tuesday', 'Wednesday'], ['2023', '2024', '2025']]);
  const v = items.map(() => cols.map(() => r.int(8, 48) * 10)), topic = 'Data Interpretation', list = [];
  const sum = (a) => a.reduce((x, y) => x + y, 0), col = (j) => sum(v.map((x) => x[j]));
  const j = r.int(0, 2), i = r.int(0, 4), i2 = (i + r.int(1, 4)) % 5, two = sum(v[i]) + sum(v[i2]);
  list.push(mcq(r, n, { topic, level: 'easy', en: `What is the total for all five in ${cols[j]}?`, hi: `${cols[j]} में पाँचों का कुल कितना है?`, right: String(col(j)), wrong: near(r, col(j), [col((j + 1) % 3), col((j + 2) % 3)], { step: 20 }), why: `Add the ${cols[j]} column: ${v.map((x) => x[j]).join(' + ')} = ${col(j)}.`, whyHi: `${cols[j]} का स्तंभ जोड़ें: ${v.map((x) => x[j]).join(' + ')} = ${col(j)}।` }));
  const g = gcd(sum(v[i]), sum(v[i2])), rat = (a, b) => { const h = gcd(a, b); return `${a / h} : ${b / h}`; };
  list.push(mcq(r, n, { topic, en: `What is the ratio of the total of ${items[i]} to the total of ${items[i2]}?`, hi: `${items[i]} के कुल और ${items[i2]} के कुल का अनुपात क्या है?`, right: `${sum(v[i]) / g} : ${sum(v[i2]) / g}`, wrong: [[sum(v[i2]), sum(v[i])], [sum(v[i]) + 10, sum(v[i2])], [sum(v[i]), sum(v[i2]) + 10], [sum(v[i]) + 20, sum(v[i2])], [sum(v[i]), sum(v[i2]) + 30]].map(([a, b]) => rat(a, b)), why: `${sum(v[i])} : ${sum(v[i2])} = ${sum(v[i]) / g} : ${sum(v[i2]) / g}.`, whyHi: `${sum(v[i])} : ${sum(v[i2])} = ${sum(v[i]) / g} : ${sum(v[i2]) / g}।` }));
  const tot = sum(v[i]);
  const avg = tidy(tot / 3);
  list.push(mcq(r, n, { topic, en: `What is the average for ${items[i]} over the three periods, to two decimal places?`, hi: `तीनों अवधियों में ${items[i]} का औसत (दो दशमलव तक) कितना है?`, right: String(avg), wrong: near(r, avg, [tidy(tot / 2), v[i][1]], { step: 10 }), why: `(${v[i].join(' + ')}) ÷ 3 = ${avg}.`, whyHi: `(${v[i].join(' + ')}) ÷ 3 = ${avg}।` }));
  list.push(mcq(r, n, { topic, en: `How many more did ${two >= 0 ? items[i] : ''} and ${items[i2]} together record than the total of all five in ${cols[j]}, in number? (Give the difference)`, hi: `${items[i]} और ${items[i2]} का कुल तथा ${cols[j]} में पाँचों के कुल का अंतर कितना है?`, right: String(Math.abs(two - col(j))), wrong: near(r, Math.abs(two - col(j)), [], { step: 10 }), why: `${two} and ${col(j)} differ by ${Math.abs(two - col(j))}.`, whyHi: `${two} और ${col(j)} का अंतर ${Math.abs(two - col(j))} है।` }));
  list[3].text.en = `What is the difference between the combined total of ${items[i]} and ${items[i2]}, and the total of all five in ${cols[j]}?`;
  return { group: { title: name, text: { en: 'Study the table and answer the questions.', hi: 'तालिका पढ़कर प्रश्नों के उत्तर दीजिए।' }, table: { headers: [`${name} / ${hiName}`, ...cols], rows: items.map((x, k) => [x, ...v[k].map(String)]) }, svg: null }, questions: list.filter(Boolean).slice(0, count) };
}
