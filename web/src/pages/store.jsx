import { api } from '#api';
import { count, go, Link, rupees, shortTitle, useApp } from '../lib.jsx';
import { Dawn, Scene } from '../ui/scenes.jsx';
import { order, themeKey, themeOf, themes, themeStyle } from '../themes.js';
import { priceFor, BUNDLE_MIN } from '../../../shared/engine.js';

const useCategories = () => {
  const { exams } = useApp();
  return order.map((k) => ({ key: k, ...themes[k], exams: exams.filter((e) => themeKey(e.category) === k) })).filter((c) => c.exams.length);
};
const lowest = (list) => Math.min(...list.map((e) => e.price_inr).filter((n) => n > 0));

export function Home() {
  const { exams, mocks } = useApp();
  const cats = useCategories();
  const free = mocks.find((m) => m.free);
  return <main>
    <section class="hero dawn"><Dawn /><div class="wrap"><div class="hero-text">
      <h1>Sit your exam before exam day</h1>
      <p>Full mock papers with the real timing and marking, from {rupees(lowest(exams))}. Then every answer, explained.</p>
      <div class="row"><Link class="btn" to={['exams']}>Choose your exam</Link>{free && <Link class="btn ghost" to={['exam', free.exam_id]}>Try a free paper</Link>}</div>
    </div></div></section>

    <section class="wrap band"><h2>Which exam are you preparing for?</h2>
      <div class="posters">{cats.map((c) => <Link key={c.key} class="poster" to={['c', c.key]} style={themeStyle(c.key)}><Scene of={c.key} /><span class="poster-text"><strong>{c.name}</strong><span>{c.short}</span><em>from {rupees(lowest(c.exams))}</em></span></Link>)}</div>
    </section>

    <section class="flow"><div class="wrap band">
      <h2>What you get with every paper</h2>
      <div class="steps">
        <article><Mini kind="book" /><h3>Book your own slot</h3><p>Buy one paper, no subscription. Fix a day and time, and treat it like the real thing.</p></article>
        <article><Mini kind="sit" /><h3>Sit it full screen</h3><p>Only the paper, the clock and the question palette. Leave the screen and the site notes it.</p></article>
        <article><Mini kind="learn" /><h3>Learn from every mark</h3><p>Correct marking with negatives, a worked answer for each question, and the topics to fix first.</p></article>
      </div></div></section>

    <section class="wrap band"><h2>Every exam and its price</h2><ExamList exams={[...exams].sort((a, b) => order.indexOf(themeKey(a.category)) - order.indexOf(themeKey(b.category)))} /></section>
  </main>;
}

function Mini({ kind }) {
  if (kind === 'book') return <div class="mini" aria-hidden="true"><div class="cal">{['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((d, i) => <b key={i}>{d}</b>)}{Array.from({ length: 21 }, (_, i) => <span key={i} class={i === 13 ? 'on' : i < 4 ? 'off' : ''}>{i + 3}</span>)}</div><p class="tag">Sunday, 10 am</p></div>;
  if (kind === 'sit') return <div class="mini sit" aria-hidden="true"><div class="bar"><i /><b>14:32</b></div><div class="cols"><div><u /><u class="s" /><s class="on" /><s /><s /><s /></div><div class="pal">{Array.from({ length: 20 }, (_, i) => <span key={i} class={'aaanaamaan'[i] ? { a: 'ans', n: 'not', m: 'mrk' }['aaanaamaan'[i]] : ''} />)}</div></div></div>;
  return <div class="mini learn" aria-hidden="true">{[['Percentage', 90], ['Number series', 72], ['Data interpretation', 34], ['Time and work', 58]].map(([n, v]) => <div key={n}><span>{n}</span><i><b class={v < 50 ? 'low' : ''} style={{ width: `${v}%` }} /></i></div>)}</div>;
}

function ExamList({ exams }) {
  const { mocks } = useApp();
  return <ul class="exams">{exams.map((e) => { const n = mocks.filter((m) => m.exam_id === e.id).length; return <li key={e.id} style={themeStyle(e.category)}><Link to={['exam', e.id]}>
    <i class="swatch" /><strong>{e.name}</strong><span class="c1">{e.sections.reduce((t, s) => t + s.questions, 0)} questions, {e.duration_min} min</span>
    <span class="c2">{e.candidates ? `${e.candidates} candidates` : ''}</span><span class="c3">{n ? count(n, 'mock') : 'First mock soon'}</span><b>{rupees(e.price_inr)}</b></Link></li>; })}</ul>;
}

export function Exams() {
  const cats = useCategories();
  return <main class="wrap pad"><h1>All exams</h1>{cats.map((c) => <section key={c.key} class="cat-list"><h2><Link to={['c', c.key]}>{c.name}</Link></h2><ExamList exams={c.exams} /></section>)}</main>;
}

export function Category({ id }) {
  const key = themeKey(id), t = themes[key];
  const c = useCategories().find((x) => x.key === key);
  return <main style={themeStyle(key)}>
    <section class="hero cat"><Scene of={key} whole /><div class="wrap"><div class="hero-text"><h1>{t.name}</h1><p>{t.line}</p></div></div></section>
    <section class="wrap band"><h2>Pick your paper</h2>{c ? <ExamList exams={c.exams} /> : <p>Papers for this category are being prepared.</p>}</section>
  </main>;
}

export function Exam({ id }) {
  const app = useApp();
  const e = app.exam(id);
  if (!e) return <main class="wrap pad narrow"><h1>Exam not found</h1><p>Pick one from the full list.</p><Link class="btn" to={['exams']}>See all exams</Link></main>;
  const key = themeKey(e.category), t = themeOf(e.category);
  const mocks = app.mocks.filter((m) => m.exam_id === id);
  const left = mocks.filter((m) => !app.owns(m) && m.price > 0);
  const deal = left.length >= BUNDLE_MIN ? priceFor(left.map((m) => m.price)) : null;
  const total = e.sections.reduce((n, s) => n + s.questions, 0);
  const locked = e.section_mode === 'locked';
  const negs = [...new Set(e.sections.map((s) => s.negative))];
  const neg = negs.length > 1 ? 'Differs by section' : negs[0] ? `${Math.round(negs[0] * 100) / 100} off for a wrong answer` : 'None';
  const checked = e.sources?.map((s) => s.checked).filter(Boolean).sort().pop();
  return <main style={themeStyle(e.category)}>
    <section class="hero exam"><Scene of={key} whole /><div class="wrap"><div class="hero-text"><Link class="up" to={['c', key]}>{t.name}</Link><h1>{e.name}</h1>
      <p>{total} questions in {e.duration_min} minutes, {e.total_marks} marks.{e.candidates ? ` ${e.candidates[0].toUpperCase()}${e.candidates.slice(1)} candidates.` : ''}</p>
      {mocks.length > 0 && <a class="btn" href="#mocks" onClick={(ev) => { ev.preventDefault(); document.getElementById('mocks').scrollIntoView({ behavior: 'smooth' }); }}>See the mocks, {rupees(e.price_inr)} each</a>}
    </div></div></section>

    <section class="wrap band" id="mocks"><h2>{mocks.length ? 'Mocks you can sit' : api.demo ? 'This paper is not in the demo' : 'The first mock is on its way'}</h2>
      {!mocks.length && <p>{api.demo ? 'Try the free SBI Clerk sample to see how a paper works.' : 'We are writing and checking this paper now.'} Its pattern and topic weightage are below, so you can start preparing.</p>}
      <ul class="mocks">{mocks.map((m) => <MockRow key={m.id} m={m} />)}</ul>
      {deal && <div class="deal"><div><strong>All {left.length} mocks for {rupees(deal.amount)}</strong><span>You save {rupees(deal.full - deal.amount)}</span></div><button class="btn" onClick={() => app.buy(left)}>Buy all {left.length}</button></div>}
    </section>

    <section class="soft"><div class="wrap band"><h2>How the {e.duration_min} minutes run</h2>
      <div class="ribbon" style={{ gridTemplateColumns: e.sections.map((s) => `minmax(0,${locked && s.duration_min ? s.duration_min : s.questions}fr)`).join(' ') }}>{e.sections.map((s) => <div key={s.id}><strong>{s.name}</strong><span>{s.questions} questions{s.duration_min ? `, ${s.duration_min} min` : ''}</span></div>)}</div>
      <dl class="facts"><div><dt>Clock</dt><dd>{locked ? 'Each section has its own time. When it ends, the next one opens.' : 'One clock for the whole paper. Move between sections freely.'}</dd></div><div><dt>Negative marking</dt><dd>{neg}</dd></div>{e.skip_option && <div><dt>Skipping a question</dt><dd>Choose "{e.skip_option.text.en}" to skip at no cost. A question left unmarked loses {Math.round(e.skip_option.blank_negative * 100) / 100}.</dd></div>}<div><dt>Paper language</dt><dd>{e.languages.includes('hi') ? 'English and Hindi, switch any time' : 'English'}</dd></div></dl>
    </div></section>

    {e.weightage?.length > 0 && <section class="wrap band"><h2>What the paper usually asks</h2><p class="lead">The number of questions each topic brought in recent papers. Our mocks follow the same mix.</p>
      <div class="weights">{e.sections.map((s) => { const w = e.weightage.filter((x) => x.section === s.id).sort((a, b) => b.min + b.max - a.min - a.max); const top = Math.max(...w.map((x) => x.max)); return w.length ? <div key={s.id}><h3>{s.name}</h3>{w.map((x) => <div key={x.topic} class="w"><span>{x.topic}</span><b>{x.min === x.max ? x.max : `${x.min} to ${x.max}`}</b><i><em style={{ width: `${(x.max / top) * 100}%` }} /><em class="in" style={{ width: `${(x.min / top) * 100}%` }} /></i></div>)}</div> : null; })}</div>
      {checked && <p class="muted">Pattern last checked on {new Date(`${checked}T12:00`).toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' })}. Always confirm with the official notification.</p>}
    </section>}
  </main>;
}

function MockRow({ m }) {
  const app = useApp();
  const mine = app.owns(m);
  const done = app.me.attempts.filter((a) => a.mock_id === m.id && a.submitted);
  const sit = () => (app.me.user ? app.sit(m.id) : go('login', 'exam', m.exam_id));
  return <li><div><strong>{shortTitle(app.exam(m.exam_id), m)}</strong>{m.sample && <span class="pill">Sample</span>}{done[0] && <span class="pill good">Last score {done[0].score} of {done[0].max}</span>}
    <span>{count(m.questions, 'question')}, {m.duration_min} minutes{m.languages.includes('hi') ? ', English and Hindi' : ', English'}</span></div>
    <b>{mine && !m.free ? 'Yours' : rupees(m.price ?? 0)}</b>
    <div class="row">{mine ? <><button class="btn" onClick={sit}>{done.length ? 'Sit again' : 'Start'}</button><button class="btn ghost" onClick={() => app.plan(m)}>Schedule</button></> : <button class="btn" onClick={() => app.buy([m])}>Buy for {rupees(m.price)}</button>}</div></li>;
}
