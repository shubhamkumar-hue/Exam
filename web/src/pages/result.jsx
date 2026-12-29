import { useMemo, useState } from 'preact/hooks';
import { api } from '#api';
import { SKIP } from '../../../shared/engine.js';
import { count, Link, letter, num, paperName, say, spell, useApp, useLoad } from '../lib.jsx';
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
  return <State s={s}>{(d) => <Sheet d={d} app={app} />}</State>;
}

const label = { right: 'Right', wrong: 'Wrong', skipped: 'Not answered', blank: 'Left unmarked', notCounted: 'Not counted' };

function Sheet({ d, app }) {
  const { mock, marks, attempt, standing, solutions } = d;
  const exam = app.exam(mock.exam_id);
  const [show, setShow] = useState(marks.wrong ? 'wrong' : 'all'), [sec, setSec] = useState(''), [lang, setLang] = useState('en'), [n, setN] = useState(10);
  const qs = useMemo(() => { const m = new Map(marks.questions.map((q) => [q.id, q])); let i = 0; return mock.sections.flatMap((x) => x.questions.map((q) => ({ ...q, no: ++i, sec: x, r: m.get(q.id), group: x.groups.find((g) => g.id === q.group_id) }))); }, [d]);
  const list = qs.filter((q) => (show === 'all' || q.r.status === show) && (!sec || q.sec.id === sec));
  const lostMarks = (t) => t.max - t.score;
  const fix = marks.topics.filter((t) => lostMarks(t) > 0.001).sort((a, b) => (b.wrong > 0) - (a.wrong > 0) || lostMarks(b) - lostMarks(a)).slice(0, 4);
  const slow = qs.filter((q) => q.r.status === 'wrong' && q.r.time >= 90).sort((a, b) => b.r.time - a.r.time);
  const ifLeft = Math.round((marks.score + marks.lost) * 100) / 100;
  const pick = (k) => { setShow(k); setN(10); };
  const tested = marks.right + marks.wrong + marks.notCounted;
  return <main style={themeStyle(exam?.category)}>
    <section class="score"><div class="wrap">
      <div class="score-main"><p>{paperName(exam, mock)}</p><h1>{num(marks.score)}<small> of {num(marks.max)}</small></h1>
        <p>{standing?.percentile != null ? `Ahead of ${standing.percentile}% of ${num(standing.count)} students, rank ${num(standing.rank)}.` : standing ? `Your rank appears once ${standing.needed} students have taken this paper. ${num(standing.count)} so far.` : attempt.first ? 'Your first attempt at this paper.' : 'A repeat attempt, for practice.'}</p></div>
      <dl><div><dt>Right</dt><dd>{marks.right}</dd></div><div><dt>Wrong</dt><dd>{marks.wrong}</dd></div><div><dt>{mock.skip_option ? 'Chose to skip' : 'Not answered'}</dt><dd>{marks.skipped}</dd></div>{mock.skip_option && <div><dt>Left unmarked</dt><dd>{marks.blank}</dd></div>}<div><dt>Accuracy</dt><dd>{marks.accuracy === null ? 'None' : `${marks.accuracy}%`}</dd></div><div><dt>Lost to negatives</dt><dd>{num(marks.lost)}</dd></div><div><dt>Time used</dt><dd>{spell(marks.time)}</dd></div></dl>
    </div></section>

    <section class="wrap band two">
      <div><h2>Section by section</h2><div class="weights one">{marks.sections.map((x) => <div key={x.id} class="secrow"><p><strong>{x.name}</strong><b>{num(x.score)} of {num(x.max)}</b></p><div class="stack3" role="img" aria-label={`${x.right} right, ${x.wrong} wrong, ${x.skipped} not answered`}><i class="ok" style={{ flex: x.right }} /><i class="no" style={{ flex: x.wrong }} /><i style={{ flex: x.skipped + x.blank + x.notCounted }} /></div><p class="muted">{x.right} right, {x.wrong} wrong, {x.skipped + x.blank} not answered{x.notCounted ? `, ${x.notCounted} not counted` : ''}. {spell(x.time)}.</p></div>)}</div></div>
      <div><h2>What to work on next</h2>
        {tested === 0 ? <p>You did not answer any question, so there is nothing to compare yet. Sit it again when you have the full time.</p> : <>
        {fix.length ? <ol class="fix">{fix.map((t) => <li key={t.section + t.topic}><strong>{t.topic}</strong><span>{t.right} of {t.total} right. {num(Math.round(lostMarks(t) * 100) / 100)} marks to gain.{t.time >= t.total ? ` About ${spell(t.time / t.total)} each.` : ''}</span></li>)}</ol> : <p>Full marks. Take the next paper.</p>}
        {marks.lost > 0 && <p>{mock.skip_option ? `Choosing "${say(mock.skip_option.text, 'en')}" on your ${count(marks.wrong, 'wrong answer')} and ${count(marks.blank, 'unmarked question')} would have given you ${num(ifLeft)}.` : `Leaving your ${count(marks.wrong, 'wrong answer')} blank would have given you ${num(ifLeft)}.`}</p>}
        {slow.length > 0 && <p>You spent over a minute and a half on {count(slow.length, 'question')} that went wrong. The longest was question {slow[0].no}, {spell(slow[0].r.time)}. In the exam, leave such questions and come back.</p>}</>}
        <p>{attempt.exits.length ? `You left the exam screen ${count(attempt.exits.length, 'time')}, for ${spell(attempt.exits.reduce((a, e) => a + e.away, 0))} in all.` : 'You never left the exam screen.'}</p>
      </div>
    </section>

    <section class="soft"><div class="wrap band read"><h2>Answers and explanations</h2>
      <div class="toolbar"><div class="chips">{[['all', qs.length], ['wrong', marks.wrong], ['skipped', marks.skipped], ...(mock.skip_option ? [['blank', marks.blank]] : []), ['right', marks.right]].map(([k, c]) => <button key={k} aria-pressed={show === k} onClick={() => pick(k)}>{k === 'all' ? 'All' : label[k]} ({c})</button>)}</div>
        {mock.sections.length > 1 && <select id="res-sec" aria-label="Section" value={sec} onChange={(e) => { setSec(e.currentTarget.value); setN(10); }}><option value="">All sections</option>{mock.sections.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}</select>}
        <LangSwitch langs={mock.languages} lang={lang} set={setLang} /></div>
      {!list.length && <p>No questions here.</p>}
      {list.slice(0, n).map((q, i) => <article key={q.id} class="q-card"><p class="q-meta"><strong>Question {q.no}</strong><span class={`pill ${q.r.status}`}>{label[q.r.status]}{q.r.got ? `, ${q.r.got > 0 ? '+' : q.r.got < 0 ? '−' : ''}${num(Math.abs(q.r.got))}` : ''}</span><span>{solutions[q.id].topic}</span>{q.r.time > 0 && <span>{spell(q.r.time)}</span>}</p>
        {q.group && list[i - 1]?.group?.id !== q.group.id && <Group g={q.group} lang={lang} />}
        <Solution q={q} s={solutions[q.id]} given={q.r.answer} lang={lang} skip={mock.skip_option} />{!api.open && <Report mock={mock.id} q={q.id} />}</article>)}
      {list.length > n && <button class="btn" onClick={() => setN(n + 20)}>Show more ({list.length - n} left)</button>}
      <div class="row end"><button class="btn" onClick={() => app.sit(mock.id)}>Sit this paper again</button><Link class="btn ghost" to={['mistakes']}>Practise my mistakes</Link></div>
    </div></section>
  </main>;
}
