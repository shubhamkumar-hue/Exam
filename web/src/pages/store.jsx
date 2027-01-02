import { useState } from 'preact/hooks';
import { api } from '#api';
import { count, Link, rupees, shortTitle, useApp, useSit } from '../lib.jsx';
import { daysTo } from '../../../shared/pass.js';
import { Busy } from '../ui/parts.jsx';
import { order, themeKey, themes, themeStyle } from '../themes.js';
import { priceFor, BUNDLE_MIN, BUNDLE_OFF } from '../../../shared/engine.js';
import { CutoffNote, GapBar } from './today.jsx';
import { Countdown, FinalPlan, Passes, Topics } from './road.jsx';
import { api as server } from '#api';
import { Dawn, Student } from '../ui/dawn.jsx';

const useCategories = () => {
  const { exams } = useApp();
  return order.map((k) => ({ key: k, ...themes[k], exams: exams.filter((e) => themeKey(e.category) === k) })).filter((c) => c.exams.length);
};
const total = (e) => e.sections.reduce((n, s) => n + s.questions, 0);

const nextFree = (app, id) => { const sets = app.mocks.filter((m) => m.exam_id === id && m.free && !m.past); return sets.find((m) => !app.me.attempts.some((a) => a.mock_id === m.id && a.submitted)); };

export function Home() {
  const { exams } = useApp();
  const cats = useCategories(), [cat, setCat] = useState('');
  return <main class="home">
    <section class="hero"><Dawn><Student /></Dawn><div class="wrap"><div class="say">
      <h1 lang="hi-Latn">Subah 5 baje, <span>sabse aage.</span></h1>
      <p>Know your gap to the cutoff. Spend 30 days closing it. Sign up, choose your exam, and take the Day 1 test free.</p>
      <Finder /></div></div></section>

    <section class="wrap band" id="exams"><h2>Choose your exam</h2>
      <div class="chips" role="group" aria-label="Type of exam"><button aria-pressed={!cat} onClick={() => setCat('')}>All exams</button>{cats.map((c) => <button key={c.key} aria-pressed={cat === c.key} onClick={() => setCat(cat === c.key ? '' : c.key)}>{c.name}</button>)}</div>
      <Cards key={cat} exams={cats.filter((c) => !cat || c.key === cat).flatMap((c) => c.exams)} />
    </section>

    <PassBand />

    <Feedback />

    <Thirty />

    <Offers />

    <section class="soft"><div class="wrap band mixrow rise"><div><h2>Study what your exam really asks</h2>
      <ol class="made">
        <li><strong>Weightage decides the count</strong><p>Topics your exam asks more get more questions in your set. Free sets are short, so they leave out reading passages and most current affairs.</p></li>
        <li><strong>Past papers set the pattern</strong><p>We study which types of question came in each year. About 4 in 10 questions follow those types, with half of them from the latest paper. The numbers and facts are new, so you practise the method, not the answer.</p></li>
        <li><strong>Our own questions fill the rest</strong><p>They follow the same topics and difficulty, with worked answers. Your first sitting counts, like the real exam, and its answers stay open to you.</p></li></ol></div>
      <Mix exams={exams} /></div></section>
  </main>;
}

/** What a student gets after the paper, free and paid. */
const Feedback = () => <section class="soft"><div class="wrap band"><h2>The paper ends. Our work begins.</h2><p class="lead">After every mock you know what went wrong and what to do tomorrow. Every paper you take stays in your account.</p>
  <div class="fbtiers"><div><h3>Free, after every paper</h3><ul class="ticks"><li>Marks, accuracy and time for each section</li><li>What you are good at, and what to fix first</li><li>What your guesses earned or cost</li><li>A worked answer for every question</li><li>Your mistakes come back until you get them right</li></ul></div>
    <div class="deep-card"><h3>Deep report, with full mocks</h3><ul class="ticks"><li>The reason behind every lost mark</li><li>Marks that were within your reach, next to your cutoff</li><li>Minutes that brought nothing, and what they could have bought</li><li>How you held up from the first question to the last</li><li>A 7-day repair plan with a topic test for each step</li></ul></div></div></div></section>;

/** The exam that is closest, and the passes. */
function PassBand() {
  const app = useApp(), near = app.exams.filter((e) => e.exam_on && daysTo(e.exam_on.date) >= 0).sort((a, b) => a.exam_on.date.localeCompare(b.exam_on.date))[0], low = app.passes.length && Math.min(...app.passes.map((p) => p.price));
  return <>{near && <section class="wrap near"><Countdown exam={near} link={<Link class="btn" to={['exam', near.id]}>See the last-days plan</Link>} /></section>}
    <section class="wrap band joinway"><div><h2>Mock se joining tak</h2><p>An exam is not won on exam day. We stay with you through the mocks, the real paper, the next stage, the documents and the wait, until you join.</p><div class="row"><Link class="btn" to={['road']}>See your road</Link>{low > 0 && <Link class="btn ghost" to={['exams']}>Exam passes from {rupees(low)}</Link>}</div></div>
      <ol class="mini-road" aria-hidden="true">{['Mock', 'Exam', 'Answer key', 'Next stage', 'Documents', 'Joining'].map((x, i) => <li key={x}><i>{i + 1}</i>{x}</li>)}</ol></section></>;
}

/** What 30 days look like, with a made-up student to show the gap. */
function Thirty() {
  const app = useApp(), eg = { aim: 118, now: { marks: 106, low: 95, high: 117, total: 200, questions: 120 } };
  return <section class="how30"><div class="wrap band"><div><h2>30 days, one clear gap</h2><ol>
    <li><b>Day 1</b><p>One test finds your likely marks, your gap to the cutoff, and the topics that can fill it.</p></li>
    <li><b>5:00 am</b><p>A free 15-minute live test every morning, with an all-India rank.</p></li>
    <li><b>Each day</b><p>Your mistakes come back after 1, 3 and 7 days until you get them right.</p></li>
    <li><b>Day 30</b><p>A second test of the same level shows what changed.</p></li></ol>
    <div class="row"><Link class="btn" to={[app.me.user ? 'today' : 'signup']}>{app.me.user ? 'Find my gap' : 'Sign up and find my gap'}</Link><Link class="btn ghost" to={['five']}>See the 5 AM test</Link></div></div>
    <div><p class="eg">Example student, SSC CGL</p><h3>12 marks short. These 3 topics can give 14.</h3><GapBar gap={eg} /></div></div></section>;
}

/** "39 paise a question": the price in a size that is easy to weigh. */
export const perQuestion = (price, questions) => { const p = Math.round((price * 100) / questions); return p < 100 ? `${p} paise a question` : `₹${(p / 100).toFixed(2)} a question`; };
const sum = (list, f) => list.reduce((n, x) => n + f(x), 0);
const off = `${BUNDLE_OFF * 100}%`;

export function AddButton({ mocks, children, small }) {
  const app = useApp(), inCart = mocks.every((m) => app.cart.includes(m));
  return inCart ? <Link class={`btn ghost${small ? ' small' : ''}`} to={['cart']}>In your cart</Link> : <button class={`btn${small ? ' small' : ''}`} onClick={() => app.addToCart(mocks)}>{children || 'Add to cart'}</button>;
}

/** Packs of every full mock in one field. The crossed price is what the same mocks cost one by one. */
function Offers() {
  const app = useApp(), open = (m) => m.price > 0 && !app.owns(m) && !app.me.checking?.some((o) => o.mocks.includes(m.id));
  const packs = useCategories().map((c) => ({ ...c, list: app.mocks.filter((m) => open(m) && c.exams.some((e) => e.id === m.exam_id)) })).filter((c) => c.list.length >= BUNDLE_MIN);
  const paid = app.mocks.filter(open);
  if (!paid.length) return null;
  const low = Math.min(...paid.map((m) => m.price));
  // A pass is always the better buy for one exam, so packs are only for a site without passes.
  if (app.passes.length) return <section class="offers" id="full"><div class="wrap band"><h2>Sit the full paper before the real one</h2><p class="lead">Same number of questions, same clock, same negative marking. One pass opens every full mock of your exam, from {rupees(Math.min(...app.passes.map((p) => p.price)))}. One mock alone costs from {rupees(low)}. Take the free Day 1 test first, then decide.</p><Link class="btn" to={['exams']}>Choose your exam</Link></div></section>;
  return <section class="offers" id="full"><div class="wrap band"><h2>Sit the full paper before the real one</h2>
    <p class="lead">Same number of questions, same clock, same negative marking. From {rupees(low)}. Take the free Day 1 test first, then decide.</p>
    {packs.length > 0 && <ul class="packs">{packs.map((c) => { const { full, amount } = priceFor(c.list.map((m) => m.price)), q = sum(c.list, (m) => m.questions); return <li key={c.key} style={themeStyle(c.key)}>
      <h3>{c.name} pack</h3><p>{count(c.list.length, 'full mock')}, {q} questions: {c.exams.map((e) => [e, c.list.filter((m) => m.exam_id === e.id).length]).filter((x) => x[1]).map(([e, n]) => (n > 1 ? `${e.name} × ${n}` : e.name)).join(', ')}</p>
      <div class="price"><b>{rupees(amount)}</b><s aria-label={`Bought one by one ${rupees(full)}`}>{rupees(full)}</s><em>You save {rupees(full - amount)}</em></div><small>{perQuestion(amount, q)}</small><AddButton mocks={c.list}>Add the pack</AddButton></li>; })}</ul>}
    <p class="mixnote"><strong>Make your own pack.</strong> Put any {BUNDLE_MIN} full mocks in your cart, from any exams, and {off} comes off.</p></div></section>;
}

/** Name an exam, press Start. The shortest way from the first screen into a paper. */
function Finder() {
  const app = useApp(), sit = useSit(), [find, setFind] = useState('');
  const words = find.toLowerCase().split(/\s+/).filter(Boolean), all = (text) => words.every((w) => text.toLowerCase().includes(w));
  const named = app.exams.filter((e) => all(e.name)), wide = named.length ? named : app.exams.filter((e) => all(`${e.name} ${themes[themeKey(e.category)].name} ${themes[themeKey(e.category)].short}`));
  const known = [...new Set([...['ssc-cgl-t1', 'bpsc-pre', 'ibps-po-pre'].map(app.exam).filter(Boolean), ...app.exams.filter((e) => nextFree(app, e.id))])].sort((a, b) => !nextFree(app, a.id) - !nextFree(app, b.id)).slice(0, 3);
  const list = words.length ? wide.slice(0, 3) : known.length === 3 ? known : app.exams.slice(0, 3);
  return <div class="finder"><label>Which exam are you preparing for?<input id="find" type="search" autocomplete="off" placeholder="SSC, Bank PO, BPSC, Railway" value={find} onInput={(e) => setFind(e.currentTarget.value)} /></label>
    <ul aria-live="polite">{list.map((e) => { const free = nextFree(app, e.id); return <li key={e.id}><Link to={['exam', e.id]}><strong>{e.name}</strong><span>{e.patterns ? `${e.patterns} question types from past papers` : `${total(e)} questions, ${e.duration_min} min`}</span></Link>{free && <button class="btn small" onClick={() => sit(free)} aria-label={`Start a free ${e.name} set`}>Start free</button>}</li>; })}
      {!list.length && <li><span>No exam matches "{find}".</span><button class="link" onClick={() => setFind('')}>Clear</button></li>}</ul></div>;
}

/** The real weightage of a few well-known exams, to show what the sets are built on. */
function Mix({ exams }) {
  const list = ['ssc-cgl-t1', 'ibps-po-pre', 'rrb-ntpc-cbt1', 'bpsc-pre'].map((id) => exams.find((e) => e.id === id && e.weightage?.length)).filter(Boolean);
  const [i, setI] = useState(0);
  const e = list[i];
  if (!e) return null;
  const top = [...e.weightage].sort((a, b) => b.min + b.max - a.min - a.max).slice(0, 7), most = Math.max(...top.map((w) => w.max));
  return <aside class="mix"><div class="seg" role="group" aria-label="Exam">{list.map((x, k) => <button key={x.id} aria-pressed={k === i} onClick={() => setI(k)}>{x.name.replace(/ (Tier 1|Prelims|CBT 1|CCE Prelims)$/, '').replace(/ CCE$/, '')}</button>)}</div>
    <h2>What {e.name} asks most</h2><Bars list={top} most={most} /><Link to={['exam', e.id]}>See the full weightage</Link></aside>;
}
const Bars = ({ list, most }) => <div class="bars">{list.map((w) => <div key={w.section + w.topic}><span>{w.topic}</span><b>{w.min === w.max ? w.max : `${w.min}–${w.max}`}</b><i><em style={{ width: `${(w.max / most) * 100}%` }} /></i></div>)}</div>;

function Cards({ exams }) {
  const app = useApp(), { mocks } = app, sit = useSit();
  return <ul class="cards">{exams.map((e) => { const mine = mocks.filter((m) => m.exam_id === e.id), sets = mine.filter((m) => m.free && !m.past), pass = app.passes.find((p) => p.exam_id === e.id), free = nextFree(app, e.id), paid = mine.filter((m) => !m.free); return <li key={e.id} style={themeStyle(e.category)}>
    <Link to={['exam', e.id]}><h3>{e.name}</h3><p>{total(e)} questions, {e.duration_min} min, {e.total_marks} marks</p>{e.patterns > 0 && <p class="real">{e.patterns} question types from past papers</p>}</Link>
    <div>{free && <button class="btn small ghost" onClick={() => sit(free)}>Start free set</button>}<span>{count(sets.length, 'free set')}{mine.some((m) => m.past) ? `, ${count(mine.filter((m) => m.past).length, 'real past paper')}` : ''}</span></div>
    <div class="card-buy">{pass && !paid.every((m) => app.owns(m)) ? <><span><b>{rupees(pass.price)}</b> all {pass.mocks} full mocks</span><Link class="btn small" to={['exam', e.id]}>See the pass</Link></> : paid.length ? <><span><b>{rupees(e.price_inr)}</b> {paid.length > 1 ? `each, ${paid.length} full mocks` : 'full mock'}</span>{paid.every((m) => app.owns(m)) ? <span class="pill good">Yours</span> : <AddButton small mocks={paid.filter((m) => !app.owns(m)).slice(0, 1)} />}</> : <span>Full mock coming soon</span>}</div></li>; })}</ul>;
}

export function Exams() { return <main class="wrap pad"><h1>All exams</h1>{useCategories().map((c) => <section key={c.key} class="group-of"><h2><Link to={['c', c.key]}>{c.name}</Link></h2><Cards exams={c.exams} /></section>)}</main>; }

export function Category({ id }) {
  const key = themeKey(id), c = useCategories().find((x) => x.key === key);
  return <main class="wrap pad"><Link class="up" to={['exams']}>All exams</Link><h1>{themes[key].name}</h1>{c ? <section class="group-of"><Cards exams={c.exams} /></section> : <p>Papers for this category are being prepared.</p>}</main>;
}

export function Exam({ id }) {
  const app = useApp();
  const e = app.exam(id);
  if (!e) return <main class="wrap pad narrow"><h1>Exam not found</h1><p>Pick one from the full list.</p><Link class="btn" to={['exams']}>See all exams</Link></main>;
  const key = themeKey(e.category), mocks = app.mocks.filter((m) => m.exam_id === id && !m.past), past = app.mocks.filter((m) => m.exam_id === id && m.past).sort((a, b) => b.past - a.past), paid = mocks.filter((m) => !m.free);
  const left = paid.filter((m) => !app.owns(m) && m.price > 0), hasPass = app.passes.some((p) => p.exam_id === id), deal = !hasPass && left.length >= BUNDLE_MIN ? priceFor(left.map((m) => m.price)) : null;
  const locked = e.section_mode === 'locked', n2 = (x) => Math.round(x * 100) / 100;
  const checked = e.sources?.map((s) => s.checked).filter(Boolean).sort().pop();
  return <main style={themeStyle(e.category)}>
    <section class="exam-top"><div class="wrap"><Link class="up" to={['c', key]}>{themes[key].name}</Link><h1>{e.name}</h1>
      <dl><div><dt>Questions</dt><dd>{total(e)}</dd></div><div><dt>Minutes</dt><dd>{e.duration_min}</dd></div><div><dt>Marks</dt><dd>{e.total_marks}</dd></div>{e.candidates && <div><dt>Candidates</dt><dd class="words">{e.candidates}</dd></div>}</dl></div></section>

    <div class="wrap band exam-first"><Countdown exam={e} /><Passes exam={e} /><FinalPlan exam={e} /></div>
    {past.length > 0 && <section class="soft"><div class="wrap band"><h2>Would you have cleared it?</h2><p class="lead">Sit the real paper of a past year. Then see if your marks would have crossed that year's cutoff. Free, with official answers.</p><ul class="mocks">{past.map((m) => <MockRow key={m.id} m={m} />)}</ul></div></section>}
    <Topics exam={e} />

    <div class="wrap band exam-main"><section id="mocks"><h2>Question sets</h2>
      <ul class="mocks">{[...mocks].sort((a, b) => b.free - a.free).map((m) => <MockRow key={m.id} m={m} />)}</ul>
      {!paid.length && <p class="muted">The full mock for this exam is coming soon. The free sets are ready now.</p>}
      {deal && <div class="deal"><div><strong>All {left.length} mocks for {rupees(deal.amount)}</strong><span><s>{rupees(deal.full)}</s> You save {rupees(deal.full - deal.amount)}</span></div><AddButton mocks={left}>Add all {left.length}</AddButton></div>}
      {paid.length > 0 && !deal && !hasPass && left.length > 0 && <p class="muted">Any {BUNDLE_MIN} full mocks in one cart, from any exams, cost {off} less.</p>}
      <MixBar e={e} mix={mocks.find((m) => m.free)?.mix} />
    </section>
    <section class="pattern"><h2>Paper pattern</h2><table class="data"><thead><tr><th>Section</th><th>Questions</th><th>Marks each</th><th>Wrong</th></tr></thead><tbody>{e.sections.map((s) => <tr key={s.id}><td>{s.name}{locked && s.duration_min ? <small>{s.duration_min} min</small> : null}</td><td>{s.questions}</td><td>{n2(s.marks_per_q)}</td><td>{s.negative ? `−${n2(s.negative)}` : '0'}</td></tr>)}</tbody></table>
      <p>{locked ? 'Each section has its own time. When it ends, the next one opens.' : 'One clock for the whole paper. Move between sections freely.'} {e.languages.includes('hi') ? 'Read it in English or Hindi.' : 'The paper is in English.'}</p>
      {e.skip_option && <p>To skip a question, choose "{e.skip_option.text.en}". A question left unmarked loses {n2(e.skip_option.blank_negative)}.</p>}
      <h2>Past cutoff</h2>{e.cutoff && <table class="data"><thead><tr>{Object.keys(e.cutoff.cutoffs).map((k) => <th key={k}>{k}</th>)}</tr></thead><tbody><tr>{Object.values(e.cutoff.cutoffs).map((v, i) => <td key={i}>{n2(v)}</td>)}</tr></tbody></table>}<CutoffNote e={e} /></section></div>

    {e.weightage?.length > 0 && <section class="soft"><div class="wrap band"><h2>Topic weightage</h2><p class="lead">Questions each topic brought in recent papers. Full mocks follow this mix. Free sets follow it too, except for reading passages and most current affairs.</p>
      <div class="weights">{e.sections.map((s) => { const w = e.weightage.filter((x) => x.section === s.id).sort((a, b) => b.min + b.max - a.min - a.max); return w.length ? <div key={s.id}><h3>{s.name}</h3><Bars list={w} most={Math.max(...w.map((x) => x.max))} /></div> : null; })}</div>
      {checked && <p class="muted">Pattern last checked on {new Date(`${checked}T12:00`).toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' })}. Always confirm with the official notification.</p>}</div></section>}
  </main>;
}

function MockRow({ m }) {
  const app = useApp(), [err, setErr] = useState(''), sit = useSit(), mine = app.owns(m), done = [app.sat(m.id)].filter(Boolean);
  const wait = app.me.checking?.some((o) => o.mocks.includes(m.id));
  return <li><div><strong>{shortTitle(app.exam(m.exam_id), m)}</strong>{done[0] && <span class="pill good">Taken: {done[0].score} of {done[0].max}</span>}
    <span>{count(m.questions, 'question')}, {m.duration_min} minutes{m.personal ? '. A new paper for every student' : m.languages.includes('hi') ? ', English and Hindi' : ', English'}{m.leaves_out ? `. Leaves out ${m.leaves_out}` : ''}</span></div>
    <b>{mine && !m.free ? 'Yours' : rupees(m.price ?? 0)}{!mine && <small>{perQuestion(m.price, m.questions)}</small>}</b>
    <div class="row">{mine ? <>{done.length ? <><Link class="btn ghost" to={['result', done[0].id]}>See result</Link>{!server.preview && <button class="btn ghost" onClick={() => sit(m)}>Practise again</button>}</> : <><button class="btn" onClick={() => sit(m)}>Start</button>{app.ready && <button class="btn ghost" onClick={() => app.plan(m)}>Schedule</button>}</>}</> : wait ? <span class="pill">Payment being checked</span> : app.me.credits > 0 ? <Busy class="btn" run={async () => { setErr(''); try { await server.useCredit(m.id); await app.refresh(); } catch (e) { setErr(e.message); } }}>Use my free mock</Busy> : <><AddButton small mocks={[m]} />{app.payments && <button class="btn ghost" onClick={() => app.buy([m])}>Buy now</button>}</>}{err && <p class="error" role="alert">{err}</p>}</div></li>;
}

/** What a set is made of: past types by year, then our own. */
function MixBar({ e, mix }) {
  if (!e.patterns || !mix?.years.length) return null;
  const [y1, y2] = e.pattern_years, sum = (test) => mix.years.filter((y) => test(y.year)).reduce((a, y) => a + y.count, 0);
  const parts = [[sum((y) => y === y1), `types asked in ${y1}`], [sum((y) => y === y2), `types asked in ${y2}`], [sum((y) => y < (y2 ?? y1)), 'types from older papers'], [mix.own, 'our own, same level']].filter((x) => x[0]);
  return <div class="mixbar"><h3>How your free set is made</h3><div class="mixbar-line" aria-hidden="true">{parts.map(([n, t]) => <i key={t} style={{ flexGrow: n }} />)}</div>
    <ul>{parts.map(([n, t]) => <li key={t}><strong>{n}</strong> {t}</li>)}</ul><p class="muted">Every question has new numbers or facts. Nothing is copied from a past paper.</p></div>;
}
