import { useEffect, useState } from 'preact/hooks';
import { api } from '#api';
import { aimOf, FIVE, fiveAm, PLAN_DAYS, RETURNS, total } from '../../../shared/coach.js';
import { istDay } from '../../../shared/progress.js';
import { count, clock, go, rupees, letter, Link, num, say, spell, useApp, useLoad, useTick } from '../lib.jsx';
import { Dawn } from '../ui/dawn.jsx';
import { Busy, Figure, Group, LangSwitch, State, Text } from '../ui/parts.jsx';
import { daysTo } from '../../../shared/pass.js';
import { Countdown, Reason } from './road.jsx';
import { Solution } from './result.jsx';

const five = (t) => new Date(t).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit', timeZone: 'Asia/Kolkata' });
export const lineOf = (g) => (g.short === null ? null : g.short > 0 ? `You are about ${count(g.short, 'mark')} short.` : `You are about ${count(g.over, 'mark')} above the cutoff.`);
/** "These 3 topics can give you 14." Never more than the student's own answers support. */
export const topicLine = (g) => { const n = g.topics.length, t = n === 1 ? 'This topic' : `These ${n} topics`; return !n ? null : g.short && g.gain < g.short ? `${t} can give you about ${g.gain} of them.` : `${t} can give you about ${count(g.gain, 'mark')}.`; };

/** Where the student stands on the full paper, and where the cutoff is. */
export function GapBar({ gap }) {
  const { now, aim } = gap, all = now.total, at = (x) => `${Math.min(100, Math.max(0, (x / all) * 100))}%`;
  if (now.marks === undefined) return null;
  return <figure class="gapbar"><div class="gap-track" role="img" aria-label={`Your likely marks ${now.low} to ${now.high}, best estimate ${now.marks}${aim === null ? '' : `, cutoff ${num(aim)}`}, out of ${num(all)}`}>
    <i class="gap-range" style={{ left: at(now.low), width: `${((now.high - now.low) / all) * 100}%` }} />
    {aim !== null && aim > now.marks && <i class="gap-need" style={{ left: at(now.marks), width: `${((aim - now.marks) / all) * 100}%` }} />}
    <span class={`gap-you${now.marks / all > 0.8 ? ' end' : now.marks / all < 0.15 ? ' start' : ''}`} style={{ left: at(now.marks) }}><b>{num(now.marks)}</b> you now</span>
    {aim !== null && <span class={`gap-aim${aim / all > 0.8 ? ' end' : aim / all < 0.15 ? ' start' : ''}`} style={{ left: at(aim) }}><b>{num(aim)}</b> cutoff</span>}</div>
    <figcaption>Likely {num(now.low)} to {num(now.high)} of {num(all)}, from your last {count(now.questions, 'question')}. More papers make this sharper.</figcaption></figure>;
}

export const cats = { UR: 'General (UR)', OBC: 'OBC', EWS: 'EWS', SC: 'SC', ST: 'ST' };
function Target({ now, done, close }) {
  const app = useApp(), [exam, setExam] = useState(now?.exam_id || ''), [category, setCategory] = useState(now?.category || ''), [marks, setMarks] = useState(now?.marks ?? ''), [err, setErr] = useState('');
  const e = app.exam(exam), c = e?.cutoff, list = Object.keys(c?.cutoffs || {});
  return <form class="form target" onSubmit={async (ev) => { ev.preventDefault(); setErr(''); try { await api.target({ exam, category, marks: marks === '' ? null : Number(marks) }); await app.refresh(); done(); } catch (x) { setErr(x.message); } }}>
    <label>Your exam<select id="t-exam" required value={exam} onChange={(x) => { setExam(x.currentTarget.value); setCategory(''); setMarks(''); }}><option value="" disabled>Choose one</option>{app.exams.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}</select></label>
    {list.length > 0 && <label>Your category<select id="t-cat" value={category} onChange={(x) => setCategory(x.currentTarget.value)}><option value="">Choose one</option>{list.map((k) => <option key={k} value={k}>{cats[k] || k}, {num(c.cutoffs[k])}</option>)}</select></label>}
    {e && <label>{list.length ? 'Know a better figure for your state or post? Type it' : 'The cutoff you are aiming at'}<input id="t-marks" type="number" inputmode="decimal" min="1" max={total(e)} step="any" value={marks} onInput={(x) => setMarks(x.currentTarget.value)} placeholder={`Marks out of ${num(total(e))}`} /></label>}
    {e && <CutoffNote e={e} />}
    {err && <p class="error" role="alert">{err}</p>}
    <div class="row"><button class="btn">Save</button>{close && <button type="button" class="btn ghost" onClick={close}>Cancel</button>}</div></form>;
}
/** Where a cutoff comes from. If none is published on this scale, the page says so. */
export function CutoffNote({ e }) {
  const c = e.cutoff;
  if (!c) return <p class="muted">There is no published cutoff for this paper that we could confirm. Use the figure for your own state or post.</p>;
  return <p class="muted">{c.what} {c.official ? '' : 'Reported by news and coaching sites, so check the official notice. '}{c.normalised ? 'These are normalised marks, so your raw marks can differ. ' : ''}A new cutoff can be higher or lower.{c.source && <> <a href={c.source} target="_blank" rel="noreferrer">Source</a></>}</p>;
}

const Step = ({ n, done, title, text, children }) => <li class={done ? 'done' : ''}><i aria-hidden="true">{done ? '✓' : n}</i><div><strong>{title}</strong><span>{text}</span></div><div class="row">{children}</div></li>;

export function Today() {
  const app = useApp(), [edit, setEdit] = useState(false), [err, setErr] = useState('');
  const s = useLoad(() => (app.me.user ? api.today() : Promise.resolve(null)), [!!app.me.user, app.me.attempts.length, app.me.attempts.filter((a) => a.submitted).length]);
  if (!app.me.user) return <main class="wrap pad narrow"><h1>Your plan for today</h1><p>Sign in to see your gap to the cutoff and today's work.</p><Link class="btn" to={['login', 'today']}>Sign in</Link></main>;
  return <State s={s}>{(d) => {
    if (!d.target || edit) return <main class="wrap pad narrow"><h1>{edit ? 'Change your target' : 'What are you aiming at?'}</h1><p>Your gap is measured against this cutoff.</p><Target now={d.target} done={() => { setEdit(false); s.retry(); }} close={edit ? () => setEdit(false) : null} /></main>;
    const exam = app.exam(d.target.exam_id), g = d.gap, j = d.journey, line = lineOf(g), sets = app.mocks.filter((m) => m.exam_id === exam.id && !m.past), pass = app.passes.find((p) => p.exam_id === exam.id), took = (m) => app.me.attempts.some((a) => a.mock_id === m.id && a.submitted);
    const offer = sets.find((m) => m.price > 0 && !app.owns(m) && !app.me.checking?.some((o) => o.mocks.includes(m.id))), next = sets.find((m) => !m.free && app.owns(m) && !took(m)) || sets.find((m) => m.free && !took(m)), begin = async () => { setErr(''); try { app.sit((await api.journey(exam.id)).mock); } catch (x) { setErr(x.message); } };
    const weak = api.open ? g.topics.find((t) => t.topic === d.practice) || (d.drilled && g.topics[0]) : g.topics[0], day = d.daily;
    let n = 0;
    return <main>
      <section class="today-top"><Dawn sun={1250} /><div class="wrap"><p>{exam.name}{j?.day ? `, day ${j.day} of ${PLAN_DAYS}` : ''}</p>
        <h1>{line || (g.now.marks === undefined ? 'Find your gap first' : `You are at about ${num(g.now.marks)} of ${num(g.now.total)}`)}</h1>
        {g.now.marks === undefined ? <p>One test shows where you stand and which topics to work on.</p> : topicLine(g) && <p>{topicLine(g)}</p>}
        <GapBar gap={g} />
        {g.aim === null && <p>Add your category or cutoff to see your gap. <button class="link" onClick={() => setEdit(true)}>Add it</button></p>}</div></section>
      <div class="wrap pad"><Reason /><Countdown exam={exam} link={<Link class="btn ghost" to={['exam', exam.id]}>Last-days plan</Link>} />{err && <p class="error" role="alert">{err}</p>}
        <section><h2>Today's work</h2><ol class="steps">
          {api.plan && !j?.started && <Step n={++n} title="Day 1 test" text={`Your starting point. You sit a test like it again on day ${PLAN_DAYS} and see the change.`}><button class="btn" onClick={begin}>Start day 1</button></Step>}
          {j?.open && <Step n={++n} title={`Day ${PLAN_DAYS} test`} text="Same size and level as day 1, with new questions."><button class="btn" onClick={() => app.sit(j.last)}>Start day {PLAN_DAYS}</button></Step>}
          {day && <Step n={++n} done={day.mine?.submitted} title="5 AM test" text={day.mine?.submitted ? (day.board?.mine ? (day.board.count > 1 ? `Rank ${num(day.board.mine.rank)} of ${num(day.board.count)} this morning.` : 'Done. You were the only one live today.') : api.open ? `Done: ${num(day.mine.score)} of ${num(day.mine.max)} marks.${day.mine.live ? ' You were up at five.' : ''}` : day.ranked ? 'Done as practice. Join by 5:15 am for a rank.' : `Done. Ranks open at ${five(day.ranks)}.`) : day.state === 'before' ? `Opens at 5:00 am. ${FIVE.minutes} minutes, ${day.questions} questions.` : day.state === 'live' ? (api.open ? 'Live now. Start by 5:15 am to count this morning.' : 'Live now. Join by 5:15 am for a rank.') : api.open ? 'Missed five? Sit the same paper as practice.' : 'Missed five? Sit the same paper as practice, without a rank.'}><Link class={`btn${day.open && !day.mine?.submitted ? '' : ' ghost'}`} to={['five']}>{day.mine?.submitted ? (api.open ? 'See details' : 'See the board') : day.open ? 'Open' : 'See details'}</Link></Step>}
          {d.reviews && <Step n={++n} done={!d.reviews.due} title={d.reviews.due ? `${count(d.reviews.due, 'mistake')} to win back` : 'No mistakes due today'} text={d.reviews.due ? 'The same types of question, with new numbers where we can.' : d.reviews.waiting ? `${d.reviews.waiting} will come back in the next days.` : 'Wrong answers come back here after 1, 3 and 7 days.'}>{d.reviews.due > 0 && <Link class="btn" to={['mistakes']}>Start</Link>}</Step>}
          {weak && api.plan && <Step n={++n} done={d.drilled} title={d.drilled ? 'Topic practice' : `10 questions on ${weak.topic}`} text={d.drilled ? 'Done for today. The next one opens tomorrow.' : `It can bring about ${num(weak.gain)} marks in the real paper.`}>{!d.drilled && <Busy class="btn" run={async () => { setErr(''); try { app.sit((await api.drill(exam.id, weak.topic)).mock); } catch (x) { setErr(x.message); } }}>Start</Busy>}</Step>}
          {next && (j?.started || !api.plan) && <Step n={++n} title={next.title} text={`${count(next.questions, 'question')}, ${next.duration_min} minutes. Each paper sharpens your estimate.`}><button class="btn ghost" onClick={() => app.sit(next.id)}>Start</button></Step>}
          {offer && j?.started && (!next || next.free) && <Step n={++n} title={pass ? `All ${pass.mocks} full mocks, ${rupees(pass.price)}` : `Full mock, ${rupees(offer.price)}`} text={`The whole paper: ${count(offer.questions, 'question')}, ${offer.duration_min} minutes. It opens in your account.`}>{api.open || pass ? <Link class="btn ghost" to={['exam', exam.id]}>See it</Link> : <button class="btn ghost" onClick={() => app.buy([offer])}>Buy</button>}</Step>}
        </ol>{api.open && <p class="muted">Your plan is saved in this browser only. Use the same phone or computer each day, and do not clear its data.</p>}</section>
        {g.topics.length > 0 && <section><h2>Where your marks are</h2><ul class="gains">{g.topics.map((t) => <li key={t.topic}><b>+{num(t.gain)}</b><div><strong>{t.topic}</strong><span>You got {t.right} of {t.seen} right. The exam asks about {t.asked}.</span></div></li>)}</ul><p class="muted">What each topic could add to a full paper if you got 3 in 4 right. An estimate from your own answers, not a promise.</p></section>}
        {j?.started && <section><h2>Your 30 days</h2><Month day={j.day} /><p>{j.finished ? `Day 1: ${num(j.base)}%. Day ${PLAN_DAYS}: ${num(j.final)}%. ${j.final > j.base ? `That is ${num(j.final - j.base)} points up.` : 'Your marks have not gone up yet. Work on the topics above and sit another paper.'}` : `Day 1: ${num(j.base)}%. ${j.open ? `Your day ${PLAN_DAYS} test is open.` : `Your day ${PLAN_DAYS} test opens in ${count(PLAN_DAYS - j.day, 'day')}.`}`} {d.streak > 1 ? `You have practised ${d.streak} days in a row.` : ''}</p></section>}
        {!api.preview && <section><h2>Your road to joining</h2><p>{exam.exam_on && daysTo(exam.exam_on.date) < 0 ? 'The exam is over. Work out your likely marks and start the next stage.' : 'What comes after the exam, and the papers to keep ready from now.'}</p><Link class="btn ghost" to={['road', exam.id]}>See your road</Link></section>}
        <section><h2>Your target</h2><p>{exam.name}{d.target.category ? `, ${cats[d.target.category] || d.target.category}` : ''}{aimOf(exam, d.target) !== null ? `: ${num(aimOf(exam, d.target))} marks` : ''}. <button class="link" onClick={() => setEdit(true)}>Change</button></p><CutoffNote e={exam} /></section>
      </div></main>;
  }}</State>;
}
const Month = ({ day }) => <div class="month" role="img" aria-label={`Day ${day} of ${PLAN_DAYS}`}>{Array.from({ length: PLAN_DAYS }, (_, i) => <i key={i} class={i + 1 < day ? 'past' : i + 1 === day ? 'now' : ''} />)}</div>;

const daily = () => { const t = fiveAm(istDay(Date.now()) + 1), f = (x) => new Date(x).toISOString().replace(/[-:]|\.\d+/g, ''); return `https://calendar.google.com/calendar/render?action=TEMPLATE&text=${encodeURIComponent('5 AM test, Paanch Baje')}&dates=${f(t)}/${f(t + FIVE.minutes * 60000)}&recur=RRULE:FREQ%3DDAILY`; };

/** The free live test, every morning. */
export function Five() {
  const app = useApp(), first = app.me.target?.exam_id || app.exams[0]?.id, [exam, setExam] = useState(first), e = app.exam(exam) || app.exam(first);
  const s = useLoad(() => (app.me.user && api.plan ? api.daily(e.id) : Promise.resolve(null)), [e?.id, !!app.me.user, app.me.attempts.filter((a) => a.submitted).length]);
  useTick(1000);
  const fits = s.data?.exam_id === e?.id;
  const skew = s.data ? s.data.now - s.at : 0, now = Date.now() + skew, d = fits ? s.data : null, day = istDay(now), open = fiveAm(day), next = now < open ? open : fiveAm(day + 1);
  const phase = now < open ? 'before' : now < open + FIVE.join * 60000 ? 'live' : now < open + FIVE.ranks * 60000 ? 'marking' : 'after';
  useEffect(() => { if (d) s.retry(); }, [phase]);
  const share = (b) => `https://wa.me/?text=${encodeURIComponent(`Rank ${b.mine.rank} of ${b.count} in today's 5 AM ${e.name} test on Paanch Baje. Kal subah 5 baje aa jao. ${api.site || location.origin}`)}`;
  return <main><section class="hero five"><Dawn sun={phase === 'before' ? 1100 : 1250} /><div class="wrap"><p>Free, every morning</p><h1>The 5 AM test</h1>
      <p class="five-clock" role="timer">{phase === 'live' ? <>Live now. Join within <b>{clock((open + FIVE.join * 60000 - now) / 1000)}</b></> : <>Next test in <b>{clock((next - now) / 1000)}</b></>}</p></div></section>
    <div class="wrap pad read"><p>One paper for everyone in your exam, {FIVE.minutes} minutes, at real exam speed. {api.open ? 'Start between 5:00 and 5:15 am to count the morning. Your marks and answers open as soon as you finish. There is no all-India rank on this page yet, because each student\'s marks stay in their own browser.' : 'Start between 5:00 and 5:15 am to get an all-India rank. Ranks and answers open at 5:35 am.'}</p>
      <label>Exam<select id="five-exam" value={e.id} onChange={(x) => setExam(x.currentTarget.value)}>{app.exams.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}</select></label>
      {!api.plan ? <p class="empty">The 5 AM test opens when student accounts open here.</p> : !app.me.user ? <Link class="btn" to={['login', 'five']}>Sign in to join</Link> : d && <>
        <section class="mine"><div><strong>{d.mine?.submitted ? (api.open ? (d.mine.live ? 'You were up at five' : 'Practice done') : d.board?.mine ? (d.board.count > 1 ? `You are number ${num(d.board.mine.rank)} of ${num(d.board.count)}` : 'You were the only one up at five today') : d.ranked ? 'Practice done' : 'Handed in') : phase === 'before' ? 'Opens at 5:00 am' : phase === 'live' ? 'Your paper is ready' : 'Today\'s live test is over'}</strong>
          <span>{d.mine?.submitted ? (api.open ? `${num(d.mine.score)} of ${num(d.mine.max)} marks.` : d.board?.mine ? `${num(d.board.mine.score)} of ${num(d.board.mine.max)} marks in ${spell(d.board.mine.took)}.` : d.ranked ? 'Only live starts get a rank.' : 'Ranks and answers open at 5:35 am.') : phase === 'before' || phase === 'live' ? `${d.questions} questions in ${FIVE.minutes} minutes.` : 'You can still sit the same paper as practice.'} {d.mornings > 0 ? `${count(d.mornings, 'live morning')} in a row.` : ''}</span></div>
          <div class="row">{d.mine?.submitted ? <Link class="btn" to={['result', d.mine.id]}>{d.ranked ? 'See answers' : 'Open'}</Link> : phase !== 'before' && <button class="btn" onClick={() => app.sit(d.id)}>{d.mine ? 'Go back to the paper' : phase === 'live' ? 'Start now' : 'Practise it'}</button>}{d.board?.mine && d.board.count > 1 && <a class="btn ghost" href={share(d.board)} target="_blank" rel="noreferrer">Share on WhatsApp</a>}</div></section>
        <Ranks title="Today's top 10" b={d.board} /><Ranks title={d.last?.title} b={!d.board?.count && d.last} /></>}
      <p><a href={daily()} target="_blank" rel="noreferrer">Add a 5 am reminder to Google Calendar</a></p></div></main>;
}
const Ranks = ({ title, b }) => (b?.top?.length ? <section><h2>{title}</h2><table class="data board"><thead><tr><th>Rank</th><th>Student</th><th>Marks</th><th>Time</th></tr></thead><tbody>{b.top.map((x, i) => <tr key={i} class={x.me ? 'me' : ''}><td>{x.rank}</td><td>{x.name}{x.me ? ' (you)' : ''}</td><td><b>{num(x.score)}</b></td><td>{spell(x.took)}</td></tr>)}</tbody></table><p class="muted">{count(b.count, 'student')} sat it live. Marks first, then the shorter time.</p></section> : null);

/** Wrong answers, back after 1, 3 and 7 days. */
export function Comeback() {
  const [d, setD] = useState(null), [i, setI] = useState(0), [pick, setPick] = useState(null), [r, setR] = useState(null), [lang, setLang] = useState('en'), [err, setErr] = useState('');
  const load = () => api.reviews().then((x) => { setD(x); setI(0); setPick(null); setR(null); }, (e) => setErr(e.message));
  useEffect(() => { load(); }, []);
  if (err && !d) return <p class="error" role="alert">{err}</p>;
  if (!d) return null;
  const x = d.items[i], left = r || d;
  if (!x) return d.won + d.waiting + d.due === 0 ? null : <section class="comeback"><h2>{d.items.length ? 'Done for now' : 'Nothing is due today'}</h2><p>{count(left.won, 'mistake')} won back. {left.waiting ? `${left.waiting} more will come back in the next days.` : ''}</p>{left.due > 0 && <button class="btn" onClick={load}>{left.due} more are due</button>}</section>;
  const q = x.question;
  return <section class="comeback"><div class="toolbar"><h2>Due today: {i + 1} of {d.items.length}</h2><LangSwitch langs={['en', 'hi']} lang={lang} set={setLang} /></div>
    <article class="q-card" key={x.id}><p class="q-meta"><strong>{x.topic || q.topic}</strong><span>{x.fresh ? 'Same type, new question' : 'The same question again'}</span><span>Return {x.stage + 1} of {RETURNS.length}</span></p><Group g={x.group} lang={lang} />
      {r ? <><p class={`verdict ${r.right ? 'ok' : 'no'}`} role="status">{r.right ? (r.closed ? 'Right, three times now. This mistake is closed.' : `Right. It comes back in ${count(r.days, 'day')}.`) : 'Not yet. It comes back tomorrow.'}</p><Solution q={q} s={r.solution} given={q.type === 'numeric' ? pick : pick} lang={lang} />
        <button class="btn" onClick={() => { setD({ ...d, ...r, items: d.items }); setR(null); setPick(null); setI(i + 1); }}>{i + 1 < d.items.length ? 'Next question' : 'Finish'}</button></>
        : <><Text t={q.text} lang={lang} class="q-text" /><Figure svg={q.svg} />
          {q.type === 'numeric' ? <label>Your answer<input id="rev" inputmode="decimal" value={pick ?? ''} onInput={(e) => setPick(e.currentTarget.value)} /></label> : <div class="opts" role="radiogroup">{q.options.map((o, n) => <button key={n} type="button" role="radio" aria-checked={pick === n} onClick={() => setPick(n)}><b>{letter(n)}</b><span>{say(o, lang)}</span></button>)}</div>}
          {err && <p class="error">{err}</p>}<div class="row"><Busy class="btn" disabled={pick === null || pick === ''} run={async () => { setErr(''); try { setR(await api.review(x.id, pick)); } catch (e) { setErr(e.message); } }}>Check</Busy><Busy class="btn ghost" run={async () => { setErr(''); try { setPick(null); setR(await api.review(x.id, null)); } catch (e) { setErr(e.message); } }}>I don't know</Busy></div></>}
    </article></section>;
}

/** The average change over 30 days, counted over everyone who finished. */
export function Proof() {
  const s = useLoad(() => (api.plan ? api.proof() : Promise.resolve({ finished: 0, started: 0, needed: 30 })), []);
  return <State s={s}>{(p) => <main class="wrap pad read"><h1>Does it work?</h1>{p.average === undefined ? <><p class="lead-in">We do not know yet, so we will not claim it.</p><p>{api.open ? `Your own day 1 and day ${PLAN_DAYS} marks are on your Today page. This page cannot see other students' marks, so it has no average to show.` : `${count(p.finished, 'student')} finished both tests so far. The average appears here once ${p.needed} have, whatever it turns out to be.`}</p></> :
    <><p class="proof-n"><b>{p.average > 0 ? '+' : ''}{num(p.average)}</b> percentage points, on average, from day 1 to day {PLAN_DAYS}</p><p>{num(p.finished)} students finished both tests. {p.better}% of them scored higher on day {PLAN_DAYS}. The middle student changed by {num(p.middle)} points.</p></>}
    <h2>How we count</h2><ul class="rules"><li>Each student sits one test on day 1 and one on day {PLAN_DAYS}. Both have the same size, topics and mix of difficulty, with new questions.</li><li>Everyone who finishes both is counted, including those whose marks fell.</li><li>{p.started ? `${num(p.started)} students started at least ${PLAN_DAYS} days ago. ` : ''}Those who stopped midway are not in the average, so it says nothing about them.</li><li>Only the first sitting counts, with at least 40% answered.</li></ul>
    <p class="muted">Marks here are for our practice tests. They do not promise a result in the real exam.</p></main>}</State>;
}
