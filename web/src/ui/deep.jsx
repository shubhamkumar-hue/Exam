import { useState } from 'preact/hooks';
import { api } from '#api';
import { CAUSES } from '../../../shared/deep.js';
import { count, Link, num, rupees, spell, store, useApp } from '../lib.jsx';
import { Busy } from './parts.jsx';

const parts = ['First quarter', 'Second', 'Third', 'Last quarter'], levels = { easy: 'Easy', medium: 'Medium', hard: 'Hard' };
const s = (n, w) => `${num(n)} ${w}${n === 1 ? '' : 's'}`;

/** The marks that were close, as one picture: what you have, what you could have had, and the cutoff. */
function Reach({ score, could, aim, max }) {
  const at = (n) => `${Math.min(100, Math.max(0, (n / max) * 100))}%`;
  return <div class="reach"><div class="reach-bar" role="img" aria-label={`You scored ${num(score)}. Within reach: ${num(could)}.${aim !== null ? ` Cutoff: ${num(aim)}.` : ''} Out of ${num(max)}.`}><i class="could" style={{ width: at(could) }} /><i class="have" style={{ width: at(score) }} />{aim !== null && <i class="aim" style={{ left: at(aim) }} />}</div>
    <p class="reach-key"><span><i class="have" />You scored {num(score)}</span><span><i class="could" />Within reach {num(could)}</span>{aim !== null && <span><i class="aim" />Cutoff you aim at {num(aim)}</span>}</p></div>;
}
const verdict = (d, marks) => (d.aim === null ? '' : marks.score >= d.aim ? ' You are already above the cutoff you aim at. These marks are your safety.' : d.could >= d.aim ? ` That would have taken you past the cutoff you aim at, ${num(d.aim)}.` : ` The cutoff you aim at is ${num(d.aim)}, so the rest has to come from new topics.`);

/** After a free paper: what was within reach, in the student's own numbers, and what opens the rest. */
export function DeepOffer({ d, mock, marks }) {
  const app = useApp(), pass = app.passes.find((p) => p.exam_id === mock.exam_id), full = app.mocks.find((m) => m.exam_id === mock.exam_id && m.price > 0);
  if (!pass && !full) return null;
  return <section class="wrap band deep offer"><h2>{d.quick > 0 ? `${s(d.quick, 'mark')} ${d.quick === 1 ? 'was' : 'were'} within your reach` : 'You left no easy marks behind'}</h2>
    {d.quick > 0 ? <><p class="lead">They went on {count(d.questions, 'question')} that you answered in a hurry, or that were easy and got missed or left.{verdict(d, marks)}</p><Reach score={marks.score} could={d.could} aim={d.aim} max={marks.max} /></> : <p class="lead">What is left has to come from new topics and better use of time.</p>}
    <div class="offer-in"><div><h3>The Deep report shows you how to get them</h3><ul class="ticks"><li>Why each mark was lost, question by question</li><li>Minutes that brought you nothing, and what they could have bought</li><li>How your accuracy held from the first question to the last</li><li>A repair plan for your next 7 days, with a topic test for each step</li></ul></div>
      <div class="offer-buy"><p>{pass ? `It comes with the ${pass.kind === 'final' ? 'Final Pass' : 'Exam Pass'}: on this paper, and on all ${pass.mocks} full mocks.` : 'It comes with every full mock.'}</p><Link class="btn" to={['exam', mock.exam_id]}>{pass ? `See the pass, ${rupees(pass.price)}` : `See the full mock, ${rupees(full.price)}`}</Link><p class="muted">Your marks, feedback and all answers on this page stay free.</p></div></div></section>;
}

export function Deep({ d, mock, marks, pick }) {
  const app = useApp(), [err, setErr] = useState(''), nos = new Map(mock.sections.flatMap((x) => x.questions).map((q, i) => [q.id, i + 1])), total = d.causes.reduce((a, c) => a + c.marks, 0), time = d.used.right + d.used.wrong + d.used.left;
  const key = `pb-fix-${mock.id}`, [done, setDone] = useState(() => store.get(key) || []), next = app.mocks.find((m) => m.exam_id === mock.exam_id && !m.free && app.owns(m) && !app.sat(m.id));
  const tick = (day) => { const v = done.includes(day) ? done.filter((x) => x !== day) : [...done, day]; setDone(v); store.set(key, v); };
  return <section class="soft"><div class="wrap band deep"><h2>Your Deep report</h2>
    <p class="fb-head">{d.quick > 0 ? `${s(d.quick, 'mark')} ${d.quick === 1 ? 'was' : 'were'} within your reach.${verdict(d, marks)}` : `You left no easy marks behind.${verdict({ ...d, could: marks.score }, marks)}`}</p>
    <Reach score={marks.score} could={d.could} aim={d.aim} max={marks.max} />

    {d.causes.length > 0 && <><h3>Where every lost mark went</h3><div class="causes">{d.causes.map((c) => <article key={c.key}><p class="cause-top"><strong>{CAUSES[c.key][0]}</strong><b>{s(c.marks, 'mark')}</b></p><div class="cause-bar" aria-hidden="true"><i style={{ width: `${(c.marks / total) * 100}%` }} /></div><p>{CAUSES[c.key][1]}</p><button class="link" onClick={() => pick(c.ids, CAUSES[c.key][0])}>See {c.ids.length === 1 ? `question ${nos.get(c.ids[0])}` : `these ${c.ids.length} questions`}</button></article>)}</div></>}

    <div class="two"><div><h3>What your time bought</h3>{time > 0 ? <><div class="stack3" role="img" aria-label={`${spell(d.used.right)} on right answers, ${spell(d.used.wrong)} on wrong answers, ${spell(d.used.left)} on questions left`}><i class="ok" style={{ flex: d.used.right }} /><i class="no" style={{ flex: d.used.wrong }} /><i style={{ flex: d.used.left }} /></div><p>{spell(d.used.right)} on right answers, {spell(d.used.wrong)} on wrong ones, {spell(d.used.left)} on questions you left.</p></> : <p class="muted">No times were recorded.</p>}
        {d.swap && <p><strong>{num(d.swap.minutes)} minutes</strong> went into {count(d.swap.on, 'question')} that still came out wrong. In that time you could have tried about {d.swap.fits} of the {d.swap.open} easy or unopened questions.</p>}</div>
      <div><h3>By level</h3><div class="scroll"><table class="data"><thead><tr><th>Level</th><th>Right</th><th>Wrong</th><th>Left</th></tr></thead><tbody>{d.levels.map((x) => <tr key={x.level}><td>{levels[x.level]}</td><td>{x.right} of {x.total}</td><td>{x.wrong}</td><td>{x.total - x.right - x.wrong}</td></tr>)}</tbody></table></div></div></div>

    {d.stamina && <><h3>From the first question to the last</h3><ol class="stamina">{d.stamina.parts.map((p, i) => <li key={i}><div aria-hidden="true"><i style={{ height: `${p.pct ?? 0}%` }} /></div><b>{p.pct === null ? 'None' : `${p.pct}%`}</b><span>{parts[i]}</span><span class="muted">{p.right} of {p.done} right, {p.each} sec each</span></li>)}</ol><p>{d.stamina.text}</p></>}

    {d.moved.length > 0 && <><h3>Since your earlier papers</h3><ul class="moved">{d.moved.map((t) => <li key={t.topic}><strong>{t.topic}</strong><span class={t.now > t.was ? 'ok' : 'no'}>{t.now > t.was ? 'Up' : 'Down'} from {t.was}% to {t.now}%</span></li>)}</ul></>}

    <h3>Your repair plan</h3>{err && <p class="error" role="alert">{err}</p>}
    <ol class="repair">{d.plan.map((x) => <li key={x.day} class={done.includes(x.day) ? 'done' : ''}><label class="check"><input type="checkbox" id={`fix-${x.day}`} checked={done.includes(x.day)} onChange={() => tick(x.day)} /><span><b>Day {x.day}</b> {x.text}</span></label>
      {x.ids ? <button class="btn ghost small" onClick={() => pick(x.ids, `Day ${x.day}`)}>Open {count(x.ids.length, 'question')}</button> : x.topic ? <Busy class="btn ghost small" run={async () => { setErr(''); try { app.sit((await api.drill(mock.exam_id, x.topic)).mock); } catch (e) { setErr(e.message); } }}>Topic test</Busy> : x.mock && next ? <button class="btn ghost small" onClick={() => app.sit(next.id)}>{next.title}</button> : x.mock ? <Link class="btn ghost small" to={['exam', mock.exam_id]}>See full mocks</Link> : null}</li>)}</ol>
  </div></section>;
}
