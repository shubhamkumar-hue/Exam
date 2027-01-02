import { useEffect, useMemo, useState } from 'preact/hooks';
import { api } from '#api';
import { SKIP } from '../../../shared/engine.js';
import { clock, count, Link, letter, num, paperName, rupees, say, spell, useApp, useLoad, useTick } from '../lib.jsx';
import { Deep, DeepOffer } from '../ui/deep.jsx';
import { Reason, Verdict } from './road.jsx';
import { themeStyle } from '../themes.js';
import { Busy, Figure, Group, LangSwitch, State, Text } from '../ui/parts.jsx';

/** One question with its options, the right answer, the student's answer and the explanation. */
export function Solution({ q, s, given, lang, skip }) {
  const right = q.type === 'numeric' ? given !== null && given !== '' && Number(given) === Number(s.answer) : given === s.answer;
  const none = given === null || given === undefined || given === '' || given === SKIP;
  return <>
    <Text t={q.text} lang={lang} class="q-text" /><Figure svg={q.svg} />
    {q.type === 'numeric' ? <p class="typed">Correct answer <b class="ok">{s.answer}</b>{!none && !right && <>, you typed <b class="no">{given}</b></>}</p> :
      <ol class="opts shown">{q.options.map((o, i) => <li key={i} class={i === s.answer ? 'ok' : i === given ? 'no' : ''}><b>{letter(i)}</b><span>{say(o, lang)}</span>{i === s.answer ? <em>{i === given ? 'Correct, your answer' : 'Correct answer'}</em> : i === given ? <em>Your answer</em> : null}</li>)}</ol>}
    {given === SKIP && skip && <p>You chose "{say(skip.text, lang)}".</p>}
    <div class="why"><h4>Why</h4><Text t={s.explanation} lang={lang} />
      {s.tip && <><h4>Faster way</h4><Text t={s.tip} lang={lang} /></>}
      {s.past_year && <p class={/^Asked in/.test(s.past_year.note || '') ? 'real-note' : ''}><strong>{/^Asked in/.test(s.past_year.note || '') ? 'Real past question:' : 'Similar question type seen in:'}</strong> {s.past_year.exam} {s.past_year.year}.{s.past_year.note ? ` ${s.past_year.note}` : ''} {/^https:\/\//.test(s.past_year.url || '') && <a href={s.past_year.url} target="_blank" rel="noreferrer">Source</a>}</p>}
      {s.reference && <p><strong>Read more:</strong> {s.reference.book}{s.reference.author ? ` by ${s.reference.author}` : ''}{s.reference.chapter ? `, ${s.reference.chapter}` : ''}.</p>}
    </div></>;
}

function Report({ mock, q }) {
  const [open, setOpen] = useState(false), [v, setV] = useState(''), [msg, setMsg] = useState('');
  if (msg === 'sent') return <p class="muted" role="status">Thank you. We will check this question.</p>;
  if (!open) return <button class="link" onClick={() => setOpen(true)}>Something wrong with this question?</button>;
  return <div class="report"><label>What looks wrong?<textarea id={`rep-${q}`} rows="2" maxLength="500" value={v} onInput={(e) => setV(e.currentTarget.value)} /></label>{msg && <p class="error">{msg}</p>}<Busy class="btn small" disabled={!v.trim()} run={async () => { try { await api.report({ mock, question: q, reason: v }); setMsg('sent'); } catch (e) { setMsg(e.message); } }}>Send</Busy></div>;
}

export function Result({ id }) {
  const app = useApp();
  const s = useLoad(() => api.result(id), [id]);
  return <State s={s}>{(d) => (d.waiting ? <Waiting d={d} retry={s.retry} at={s.at} /> : <Sheet d={d} app={app} />)}</State>;
}

function Waiting({ d, retry, at }) {
  useTick(1000);
  const left = (d.waiting - d.now - (Date.now() - at)) / 1000;
  useEffect(() => { if (left <= 0) retry(); }, [left <= 0]);
  return <main class="wrap pad narrow"><h1>Your 5 AM paper is in</h1><p>{d.live ? 'Ranks and answers open at 5:35 am, when everyone has finished.' : 'Answers open at 5:35 am. You started after 5:15, so this one has no rank.'}</p><p class="big-time" role="timer">{clock(left)}</p><Link class="btn" to={['today']}>See today's plan</Link></main>;
}

/** What the guesses brought, and the answers that felt sure but were wrong. */
function Guesses({ g }) {
  if (!g || !(g.guessed + g.sure)) return <><h3>Your guesses</h3><p class="muted">Next time, tap "I am sure" or "I am guessing" after each answer. You will see here what guessing costs you.</p></>;
  const rate = g.guessed ? Math.round((g.right / g.guessed) * 100) : 0;
  return <><h3>Your guesses</h3>
    {g.guessed > 0 && <p class="guess"><b class={g.net < 0 ? 'no' : 'ok'}>{g.net > 0 ? '+' : g.net < 0 ? '−' : ''}{num(Math.abs(g.net))}</b><span>{count(g.guessed, 'guess').replace('guesss', 'guesses')}: {g.right} right, {g.wrong} wrong. {g.net < 0 ? `Leaving them blank would have given you ${num(-g.net)} more marks.` : g.net > 0 ? 'Your guesses earned marks this time.' : 'They neither cost nor earned marks.'}{g.breakEven > 0 && g.guessed >= 5 ? ` You need more than ${g.breakEven}% right for guessing to pay. You got ${rate}%.` : ''}{g.breakEven > 0 && g.guessed < 5 ? ' That is too few to judge a habit.' : ''}</span></p>}
    {g.sure > 0 && <p>{g.sureWrong ? `${count(g.sureWrong, 'answer')} you were sure of ${g.sureWrong === 1 ? 'was' : 'were'} wrong. Look at ${g.sureWrong === 1 ? 'it' : 'these'} first: you may have learnt something wrongly.` : 'Every answer you were sure of was right.'}</p>}</>;
}

const label = { right: 'Right', wrong: 'Wrong', sure: 'Sure but wrong', skipped: 'Not answered', blank: 'Left unmarked', notCounted: 'Not counted' };

/** What comes after a paper: the plan after day 1, and a full mock when there is one left to take. */
function After({ mock, app }) {
  const day1 = /^check-1-/.test(mock.id), full = app.mocks.filter((m) => m.exam_id === mock.exam_id && m.price > 0 && !app.sat(m.id)), mine = full.find((m) => app.owns(m)), buy = full[0], pass = app.passes.find((p) => p.exam_id === mock.exam_id);
  if (!app.me.user || /^(daily|drill)-/.test(mock.id)) return null;
  return <section class="wrap after"><div><strong>{day1 ? 'Your gap is ready' : 'Your plan is updated'}</strong><span>See how far the cutoff is and what to work on today.</span></div><div class="row"><Link class="btn" to={['today']}>{day1 ? 'See my gap' : 'Today\'s plan'}</Link>{mine ? <button class="btn ghost" onClick={() => app.sit(mine.id)}>Take your full mock</button> : buy && <Link class="btn ghost" to={['exam', mock.exam_id]}>{pass ? `All ${pass.mocks} full mocks, ${rupees(pass.price)}` : `Full mock, ${rupees(buy.price)}`}</Link>}</div></section>;
}

function Sheet({ d, app }) {
  const { mock, marks, attempt, standing, solutions, feedback: fb } = d;
  const exam = app.exam(mock.exam_id);
  const [show, setShow] = useState(marks.wrong ? 'wrong' : 'all'), [sec, setSec] = useState(''), [lang, setLang] = useState('en'), [n, setN] = useState(10), [only, setOnly] = useState(null);
  const qs = useMemo(() => { const m = new Map(marks.questions.map((q) => [q.id, q])); let i = 0; return mock.sections.flatMap((x) => x.questions.map((q) => ({ ...q, no: ++i, sec: x, r: m.get(q.id), group: x.groups.find((g) => g.id === q.group_id) }))); }, [d]);
  const list = qs.filter((q) => only ? only.ids.includes(q.id) : (show === 'all' || (show === 'sure' ? d.guess.wrongIds.includes(q.id) : q.r.status === show)) && (!sec || q.sec.id === sec));
  const pick = (k) => { setOnly(null); setShow(k); setN(10); };
  const pickIds = (ids, name) => { setOnly({ ids, name }); setN(20); document.getElementById('answers')?.scrollIntoView(); };
  return <main style={themeStyle(exam?.category)}>
    <section class="score"><div class="wrap">
      <div class="score-main"><p>{paperName(exam, mock)}</p><h1>{num(marks.score)}<small> of {num(marks.max)}</small></h1>
        <p>{api.open && /^daily-/.test(mock.id) ? 'Your next 5 AM test is tomorrow.' : d.board ? (d.board.mine ? `Rank ${num(d.board.mine.rank)} of ${num(d.board.count)} in the live test.` : 'Taken as practice, so it has no rank.') : standing?.percentile != null ? `Ahead of ${standing.percentile}% of ${num(standing.count)} students, rank ${num(standing.rank)}.` : standing ? `Your rank appears once ${standing.needed} students have taken this paper. ${num(standing.count)} so far.` : attempt.first ? 'This sitting counts. The answers stay open below.' : 'Practice round. Your rank and your gap do not change.'}</p></div>
      <dl><div><dt>Right</dt><dd>{marks.right}</dd></div><div><dt>Wrong</dt><dd>{marks.wrong}</dd></div><div><dt>{mock.skip_option ? 'Chose to skip' : 'Not answered'}</dt><dd>{marks.skipped}</dd></div>{mock.skip_option && <div><dt>Left unmarked</dt><dd>{marks.blank}</dd></div>}<div><dt>Accuracy</dt><dd>{marks.accuracy === null ? 'None' : `${marks.accuracy}%`}</dd></div><div><dt>Lost to negatives</dt><dd>{num(marks.lost)}</dd></div><div><dt>Time used</dt><dd>{spell(marks.time)}</dd></div></dl>
    </div></section>

    {d.past && <Verdict past={d.past} marks={marks} category={app.me.target?.exam_id === mock.exam_id ? app.me.target.category : null} />}
    {marks.score < marks.max * 0.4 && <div class="wrap"><Reason quiet /></div>}
    <After mock={mock} app={app} />

    <section class="wrap band two">
      <div><h2>Section by section</h2><div class="weights one">{marks.sections.map((x) => <div key={x.id} class="secrow"><p><strong>{x.name}</strong><b>{num(x.score)} of {num(x.max)}</b></p><div class="stack3" role="img" aria-label={`${x.right} right, ${x.wrong} wrong, ${x.skipped} not answered`}><i class="ok" style={{ flex: x.right }} /><i class="no" style={{ flex: x.wrong }} /><i style={{ flex: x.skipped + x.blank + x.notCounted }} /></div><p class="muted">{x.right} right, {x.wrong} wrong, {x.skipped + x.blank} not answered{x.notCounted ? `, ${x.notCounted} not counted` : ''}. {spell(x.time)}.</p></div>)}</div></div>
      <div class="feedback"><h2>Your personal feedback</h2><p class="muted">Only you can see this.</p>
        <p class="fb-head">{fb.head}</p>
        {fb.strong.length > 0 && <><h3>What you are good at</h3><ul class="fb-good">{fb.strong.map((t) => <li key={t.topic}><strong>{t.topic}</strong>, {t.text}</li>)}</ul></>}
        {fb.fix.length > 0 && <><h3>What to fix first</h3><ol class="fix">{fb.fix.map((t) => <li key={t.topic}><strong>{t.topic}</strong><span>{t.text}</span></li>)}</ol></>}
        {marks.right + marks.wrong > 0 && <Guesses g={d.guess} />}
        {fb.habits.length > 0 && <><h3>How you took the paper</h3><ul class="fb-list">{fb.habits.map((t) => <li key={t}>{t}</li>)}</ul></>}
        {fb.plan.length > 0 && <><h3>Your next steps</h3><ol class="fb-list num">{fb.plan.map((t) => <li key={t}>{t}</li>)}</ol></>}
        <p>{attempt.exits.length ? `You left the exam screen ${count(attempt.exits.length, 'time')}, for ${spell(attempt.exits.reduce((a, e) => a + e.away, 0))} in all.` : 'You never left the exam screen.'}</p>
      </div>
    </section>

    {d.deep ? <Deep d={d.deep} mock={mock} marks={marks} pick={pickIds} /> : d.deepOffer && <DeepOffer d={d.deepOffer} mock={mock} marks={marks} />}

    <section class={d.deep ? '' : 'soft'} id="answers"><div class="wrap band read"><h2>Answers and explanations</h2>
      <div class="toolbar"><div class="chips">{[['all', qs.length], ['wrong', marks.wrong], ...(d.guess?.sureWrong ? [['sure', d.guess.sureWrong]] : []), ['skipped', marks.skipped], ...(mock.skip_option ? [['blank', marks.blank]] : []), ['right', marks.right]].map(([k, c]) => <button key={k} aria-pressed={!only && show === k} onClick={() => pick(k)}>{k === 'all' ? 'All' : label[k]} ({c})</button>)}</div>
        {mock.sections.length > 1 && <select id="res-sec" aria-label="Section" value={sec} onChange={(e) => { setOnly(null); setSec(e.currentTarget.value); setN(10); }}><option value="">All sections</option>{mock.sections.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}</select>}
        <LangSwitch langs={mock.languages} lang={lang} set={setLang} /></div>
      {only && <p role="status"><strong>{only.name}</strong>, {count(only.ids.length, 'question')}. <button class="link" onClick={() => setOnly(null)}>Show all filters</button></p>}
      {!list.length && <p>No questions here.</p>}
      {list.slice(0, n).map((q, i) => <article key={q.id} class="q-card"><p class="q-meta"><strong>Question {q.no}</strong><span class={`pill ${q.r.status}`}>{label[q.r.status]}{q.r.got ? `, ${q.r.got > 0 ? '+' : q.r.got < 0 ? '−' : ''}${num(Math.abs(q.r.got))}` : ''}</span><span>{solutions[q.id].topic}</span>{q.r.time > 0 && <span>{spell(q.r.time)}</span>}</p>
        {q.group && list[i - 1]?.group?.id !== q.group.id && <Group g={q.group} lang={lang} />}
        <Solution q={q} s={solutions[q.id]} given={q.r.answer} lang={lang} skip={mock.skip_option} />{!api.open && <Report mock={mock.id} q={q.id} />}</article>)}
      {list.length > n && <button class="btn" onClick={() => setN(n + 20)}>Show more ({list.length - n} left)</button>}
      <div class="row end"><Link class="btn" to={['today']}>See my gap to the cutoff</Link>{!/^daily-/.test(mock.id) && !api.preview && <button class="btn ghost" onClick={() => app.sit(mock.id)}>Practise this paper again</button>}</div>
    </div></section>
  </main>;
}
