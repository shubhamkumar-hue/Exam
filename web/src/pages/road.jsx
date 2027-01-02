import { useEffect, useState } from 'preact/hooks';
import { api } from '#api';
import { daysTo, endOfDay, finalDays, INVITE_MAX, PASS_MONTHS, topicsOf } from '../../../shared/pass.js';
import { marksFrom, otherDoors, roadOf } from '../../../shared/path.js';
import { count, go, Link, num, rupees, store, useApp, useLoad } from '../lib.jsx';
import { themeStyle } from '../themes.js';
import { Busy, State } from '../ui/parts.jsx';

const day = (t) => new Date(t).toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'Asia/Kolkata' });

/** "14 days to go", for an exam whose date is known. */
export function Countdown({ exam, link }) {
  const on = exam?.exam_on, left = on ? daysTo(on.date) : -1;
  if (left < 0) return null;
  return <div class="count"><b>{left || 'Today'}</b><div><strong>{left ? `${left === 1 ? 'day' : 'days'} to the ${on.what}` : on.what}</strong><span>{day(endOfDay(on.date) - 1)}, {on.time}. Check your admit card and the official notice.</span></div>{link}</div>;
}

/** The passes on sale for one exam, and the pass the student already has. */
export function Passes({ exam }) {
  const app = useApp(), mine = app.me.passes?.find((p) => p.exam_id === exam.id), list = app.passes.filter((p) => p.exam_id === exam.id);
  if (mine) return <section class="pass have"><div><h3>Your pass is open</h3><p>Every {exam.name} full mock is yours until {day(mine.until - 1)}. Pick any topic below, up to 5 tests a day.</p></div></section>;
  if (!list.length) return null;
  return <section class="passes" id="pass">{list.map((p) => { const final = p.kind === 'final', wait = app.me.checking?.some((o) => o.mocks.includes(p.id)), one = exam.price_inr; return <article key={p.id} class={`pass${final ? ' final' : ''}`}><div>
    <h3>{final ? `${exam.exam_on.what}: Final Pass` : `${exam.name}: Exam Pass`}</h3>
    <p class="price"><b>{rupees(p.price)}</b><span>{final ? `until the exam on ${day(endOfDay(exam.exam_on.date) - 1)}` : `for ${PASS_MONTHS} months`}</span></p>
    <ul class="ticks"><li><strong>{p.mocks} full mocks</strong>, with no question repeated between them</li><li><strong>Deep report</strong> on every paper: why each mark was lost, and a 7-day repair plan</li><li><strong>5 topic tests a day</strong> on any topic you choose</li><li>Practise any paper again after the first sitting</li></ul>
    {p.price < one * p.mocks && <p class="muted">One mock costs {rupees(one)}. This is about {rupees(Math.round(p.price / p.mocks))} each.</p>}</div>
    {wait ? <span class="pill">Payment being checked</span> : <button class="btn" onClick={() => app.buy([app.mock(p.id)])}>Get the {final ? 'Final Pass' : 'Exam Pass'}</button>}</article>; })}
    <p class="muted">One payment. It never renews by itself. The Day 1 test, the daily plan, the 5 AM test and real past papers stay free.</p></section>;
}

/** When to sit the mocks that are left, up to two days before the exam. */
export function FinalPlan({ exam }) {
  const app = useApp(), left = app.mocks.filter((m) => m.exam_id === exam.id && !m.free && app.owns(m) && !app.sat(m.id)), days = exam.exam_on && daysTo(exam.exam_on.date) > 0 ? finalDays(exam.exam_on.date, left.length) : [];
  if (!days.length) return null;
  return <section class="final-plan"><h2>Your mocks before the exam</h2><ol>{days.map((t, i) => <li key={t}><b>{day(t)}</b><span>{left[i].title.replace(`${exam.name} `, '')}</span></li>)}<li class="rest"><b>Last two days</b><span>No new mock. Win back mistakes, pack your bag, sleep.</span></li></ol><p class="muted">Sit each one at the exam's own hour, {exam.exam_on.time}. Use the day after to fix what went wrong.</p></section>;
}

/** Any topic of the exam, whenever the student wants it. */
export function Topics({ exam }) {
  const app = useApp(), [err, setErr] = useState(''), pass = app.me.passes?.some((p) => p.exam_id === exam.id);
  if (api.preview) return null;
  const start = (topic) => async () => { setErr(''); if (!app.ready) { store.set('pb-exam', exam.id); return go('signup', 'exam', exam.id); } try { app.sit((await api.drill(exam.id, topic)).mock); } catch (e) { setErr(e.message); } };
  return <section class="wrap band" id="topics"><h2>Choose a topic</h2><p class="lead">10 new questions on what you pick. {pass ? 'Your pass gives you 5 tests a day.' : 'One a day is free. A pass gives you 5.'}</p>{err && <p class="error" role="alert">{err}</p>}
    <div class="topics">{topicsOf(exam).map((t) => <Busy key={t.section + t.topic} class="chip" run={start(t.topic)}>{t.topic}</Busy>)}</div></section>;
}

/** Would these marks have cleared the real exam that year? */
export function Verdict({ past, marks, category }) {
  const got = Math.round((marks.score / marks.max) * past.of * 10) / 10, rows = Object.entries(past.cutoffs), mine = past.cutoffs[category], ok = mine !== undefined ? got >= mine : null;
  return <section class="wrap verdict"><h2>{ok === null ? `Where you would have stood in ${past.year}` : ok ? `You would have cleared the ${past.name}` : `${num(Math.ceil((mine - got) * 10) / 10)} marks short of the ${past.name}`}</h2>
    <p>Your marks, counted out of {past.of}: <strong>{num(got)}</strong>. {ok === false ? 'That year is over. Yours is not.' : ok ? 'Now hold this level until your own day.' : ''}</p>
    <ul>{rows.map(([k, v]) => <li key={k} class={`${got >= v ? 'ok' : 'no'}${k === category ? ' me' : ''}`}><span>{k}</span><b>{num(v)}</b><em>{got >= v ? 'Cleared' : 'Not cleared'}</em></li>)}</ul>
    <p class="muted">Prelims cutoffs for male candidates. Cutoffs for women were lower in most categories. <a href={past.source} target="_blank" rel="noreferrer">Cutoff source</a>, <a href={past.paper} target="_blank" rel="noreferrer">official paper</a>.</p></section>;
}

/** In the student's own words. Shown back to them early in the morning and after a bad paper. */
export function Reason({ quiet }) {
  const app = useApp(), now = app.me.reason, [edit, setEdit] = useState(false), [text, setText] = useState(now || '');
  if (api.preview || !app.me.user) return null;
  if (now && !edit) return <blockquote class="reason"><p>{now}</p><footer>Your reason{!quiet && <>. <button class="link" onClick={() => { setText(now); setEdit(true); }}>Change</button></>}</footer></blockquote>;
  if (quiet) return null;
  return <form class="reason write" onSubmit={async (e) => { e.preventDefault(); await api.reason(text); await app.refresh(); setEdit(false); }}><label>Why are you doing this? Write it for the days you want to stop.<input id="why" maxLength="140" placeholder="For my mother. For my village. For me." value={text} onInput={(e) => setText(e.currentTarget.value)} /></label><div class="row"><button class="btn small">Keep it</button>{edit && <button type="button" class="btn ghost small" onClick={() => setEdit(false)}>Cancel</button>}<span class="muted">Only you can see this.</span></div></form>;
}

export function Invite() {
  const app = useApp(), s = useLoad(() => api.invite(), []), [copied, setCopied] = useState(false);
  if (!s.data) return null;
  const d = s.data, url = `${location.origin}/join/${d.code}`, text = `I am preparing on Paanch Baje. Take the free Day 1 test and we both get a full mock free: ${url}`;
  return <section class="invite"><div><h2>Bring a friend, study together</h2><p>When your friend finishes the Day 1 test, you both get one full mock free. Up to {INVITE_MAX} friends.</p>
    <p class="muted">{d.joined ? `${count(d.joined, 'friend')} joined, ${d.finished} finished the test. ` : ''}{d.credits > 0 && <strong>You have {count(d.credits, 'free mock')} to use. Open any exam and choose one.</strong>}</p></div>
    <div class="row"><a class="btn" target="_blank" rel="noreferrer" href={`https://wa.me/?text=${encodeURIComponent(text)}`}>Send on WhatsApp</a><button class="btn ghost" onClick={async () => { try { await navigator.clipboard.writeText(url); setCopied(true); } catch { prompt('Copy this link', url); } }}>{copied ? 'Copied' : 'Copy link'}</button></div></section>;
}

/** Keeps who sent them, then goes to sign-up. */
export function Join({ code }) { useEffect(() => { if (code) store.set('pb-ref', code); go('signup'); }, []); return <main class="wrap pad"><p class="muted" role="status">Opening sign-up</p></main>; }

/** From the first mock to the day of joining. */
export function Road({ exam: id }) {
  const app = useApp(), [pick, setPick] = useState(id || app.me.target?.exam_id || app.exams[0]?.id), exam = app.exam(pick) || app.exams[0], user = app.me.user && !api.preview;
  const s = useLoad(() => (user ? api.road(exam.id) : Promise.resolve({ stage: 'prepare', done: [] })), [exam.id, !!user]);
  const [look, setLook] = useState(null), list = roadOf(exam.id);
  useEffect(() => setLook(null), [exam.id]);
  return <main style={themeStyle(exam.category)}><section class="exam-top road-top"><div class="wrap"><h1>Mock se joining tak</h1><p>We stay with you from the first test to the joining letter. Tap the stage you are at.</p>
      <label>Your exam<select id="road-exam" value={exam.id} onChange={(e) => setPick(e.currentTarget.value)}>{app.exams.map((e) => <option key={e.id} value={e.id}>{e.name}</option>)}</select></label></div></section>
    <State s={s}>{(d) => {
      const at = Math.max(0, list.findIndex((x) => x.id === d.stage)), shown = list.find((x) => x.id === look) || list[at], i = list.indexOf(shown), save = async (b) => { await api.saveRoad(exam.id, b); s.retry(); };
      return <div class="wrap pad"><ol class="road" aria-label="Stages">{list.map((x, n) => <li key={x.id} class={n < at ? 'done' : n === at ? 'now' : ''}><button aria-pressed={x === shown} onClick={() => setLook(x.id)}><i aria-hidden="true">{n < at ? '✓' : n + 1}</i><span>{x.name}</span></button></li>)}</ol>
        <div class="road-in"><section><h2>{shown.name}</h2><ol class="fb-list num">{shown.do.map((t) => <li key={t}>{t}</li>)}</ol>
            {user ? shown !== list[at] && <Busy class="btn" run={() => save({ stage: shown.id })}>{shown.go}</Busy> : <Link class="btn" to={['signup', 'road', exam.id]}>Sign up to save your road</Link>}
            {shown.id === 'joined' && d.stage === 'joined' && <p class="joined">You did it. Aaj subah aapki hai.</p>}</section>
          <section><h2>Keep ready</h2><ul class="keep">{shown.keep.map((t, n) => { const k = `${shown.id}-${n}`, on = d.done.includes(k); return <li key={k}><label class="check"><input type="checkbox" id={`k-${k}`} disabled={!user} checked={on} onChange={() => save({ done: on ? d.done.filter((x) => x !== k) : [...d.done, k] })} /><span>{t}</span></label></li>; })}</ul></section></div>
        {shown.id === 'key' && <After exam={exam} />}
        {i >= 2 && shown.id !== 'joined' && <Doors exam={exam} />}
        <p class="muted">General steps for this exam. Posts, dates, standards and documents change every year, so the official notice always decides.</p></div>;
    }}</State></main>;
}

/** The evening after the exam: marks from a rough count, next to past cutoffs. */
function After({ exam }) {
  const app = useApp(), [f, setF] = useState({ right: '', wrong: '', blank: '' }), all = exam.sections.reduce((a, s) => a + s.questions, 0), n = (k) => Math.max(0, Math.floor(Number(f[k])) || 0), sum = n('right') + n('wrong') + n('blank'), ok = f.right !== '' && sum <= all;
  const got = marksFrom(exam, n('right'), n('wrong'), n('blank')), cat = app.me.target?.exam_id === exam.id ? app.me.target.category : null, cuts = [...new Map(app.mocks.filter((m) => m.exam_id === exam.id && m.cutoffs).map((m) => [m.past, m.cutoffs]))].sort((a, b) => b[0] - a[0]), last = exam.cutoff?.cutoffs, aim = cat && last?.[cat];
  const box = (k, t) => <label>{t}<input id={`m-${k}`} type="number" inputmode="numeric" min="0" max={all} value={f[k]} onInput={(e) => setF({ ...f, [k]: e.currentTarget.value })} /></label>;
  return <section class="after-exam"><h2>How did it go?</h2><p>Match your answers with the official key when it comes, then count.</p><div class="filters">{box('right', 'Right')}{box('wrong', 'Wrong')}{exam.skip_option && box('blank', 'Left unmarked')}</div>
    {sum > all && <p class="error">The paper has {all} questions.</p>}
    {ok && <div class="likely"><b>{num(got)}</b><div><strong>likely marks of {num(exam.total_marks)}</strong>{last ? <span>{cat && aim !== undefined ? (got >= aim ? `Above the last cutoff for ${cat} (${num(aim)}). Start the next stage now.` : aim - got <= exam.total_marks * 0.04 ? `Within reach of the last cutoff for ${cat} (${num(aim)}). Cutoffs move, so start the next stage now.` : `Below the last cutoff for ${cat} (${num(aim)}). Rest for two days. Then look at the other doors below.`) : 'Compare it with the past cutoffs below.'}</span> : <span>Compare it with the official cutoff when it is out.</span>}</div></div>}
    {(cuts.length > 0 || last) && <div class="scroll"><table class="data"><thead><tr><th>Past cutoff</th>{Object.keys(last || cuts[0][1]).map((k) => <th key={k}>{k}</th>)}</tr></thead><tbody>{cuts.length ? cuts.map(([y, c]) => <tr key={y}><td>{y}</td>{Object.keys(last || c).map((k) => <td key={k}>{c[k] === undefined ? '' : num(c[k])}</td>)}</tr>) : <tr><td>{exam.cutoff.year}</td>{Object.values(last).map((v, i) => <td key={i}>{num(v)}</td>)}</tr>}</tbody></table></div>}
    <p class="muted">An estimate from past years, not a result.</p></section>;
}

/** One preparation opens more than one door. */
function Doors({ exam }) {
  const app = useApp(), list = otherDoors(exam, app.exams);
  if (!list.length) return null;
  return <section class="doors"><h2>Your preparation opens other doors</h2><p>Do not stop while you wait. What you have studied for {exam.name} also counts here.</p><ul class="mocks">{list.map((x) => <li key={x.id} style={themeStyle(app.exam(x.id).category)}><div><strong><i class="swatch" />{x.name}</strong><span>Shares {x.subjects.join(', ')}</span></div><b>{x.share}%<small>of the paper</small></b><Link class="btn ghost" to={['exam', x.id]}>See it</Link></li>)}</ul><p class="muted">Based on subjects in each paper. Level, age and education rules differ, so check if you can apply.</p></section>;
}
