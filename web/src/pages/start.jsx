import { useEffect, useState } from 'preact/hooks';
import { api } from '#api';
import { checkSize, PLAN_DAYS, total } from '../../../shared/coach.js';
import { go, Link, num, store, useApp } from '../lib.jsx';
import { Dawn, Student } from '../ui/dawn.jsx';
import { Busy } from '../ui/parts.jsx';
import { cats, CutoffNote } from './today.jsx';

const names = ['Sign up', 'Choose your exam', 'Take the Day 1 test', `Follow your ${PLAN_DAYS} days`];
/** Where a new student is on the way in. */
export const Steps = ({ at }) => <ol class="way" aria-label="Getting started">{names.map((n, i) => <li key={n} class={i + 1 < at ? 'done' : i + 1 === at ? 'now' : ''} aria-current={i + 1 === at ? 'step' : undefined}><i aria-hidden="true">{i + 1 < at ? '✓' : i + 1}</i>{n}</li>)}</ol>;

/** After sign-up: the exam, then the Day 1 test. */
export function Start() {
  const app = useApp(), { user, target } = app.me;
  useEffect(() => { if (!user) go('login'); }, [!!user]);
  if (!user) return null;
  return <main class="enter"><section>{target ? <DayOne /> : <Choose />}<Steps at={target ? 3 : 2} /></section><div class="hero" aria-hidden="true"><Dawn sun={800}><Student /></Dawn></div></main>;
}

function Choose() {
  const app = useApp(), { user } = app.me, [name, setName] = useState(user.name), [exam, setExam] = useState(app.exam(store.get('pb-exam')) ? store.get('pb-exam') : ''), [category, setCategory] = useState(''), [marks, setMarks] = useState(''), [err, setErr] = useState('');
  const e = app.exam(exam), list = Object.keys(e?.cutoff?.cutoffs || {});
  const save = async () => {
    setErr('');
    if (name.trim().length < 2) return setErr('Please enter your name.');
    if (!e) return setErr('Choose your exam.');
    try {
      if (name.trim() !== user.name) await api.profile({ name });
      await api.target({ exam, category, marks: marks === '' ? null : Number(marks) });
      store.del('pb-exam'); go('start'); await app.refresh();
    } catch (x) { setErr(x.message); }
  };
  return <><div><h1>Which exam are you preparing for?</h1>{user.email && <p>Signed in as {user.email}. Used a different Gmail here before? <Busy class="link" run={async () => { await api.logout(); go('login'); await app.refresh(); }}>Switch account</Busy></p>}</div>
    <form class="form" onSubmit={(ev) => { ev.preventDefault(); save(); }}>
      <label>Your name<input id="s-name" autocomplete="name" required minLength="2" maxLength="60" value={name} onInput={(x) => setName(x.currentTarget.value)} /></label>
      <label>Your exam<select id="s-exam" required value={exam} onChange={(x) => { setExam(x.currentTarget.value); setCategory(''); setMarks(''); }}><option value="" disabled>Choose one</option>{app.exams.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}</select></label>
      {list.length > 0 && <label>Your category, to find your cutoff<select id="s-cat" value={category} onChange={(x) => setCategory(x.currentTarget.value)}><option value="">Skip for now</option>{list.map((k) => <option key={k} value={k}>{cats[k] || k}, {num(e.cutoff.cutoffs[k])}</option>)}</select></label>}
      {e && !list.length && <label>The cutoff you are aiming at, if you know it<input id="s-marks" type="number" inputmode="decimal" min="1" max={total(e)} step="any" value={marks} onInput={(x) => setMarks(x.currentTarget.value)} placeholder={`Marks out of ${num(total(e))}`} /></label>}
      {e && <CutoffNote e={e} />}
      {err && <p class="error" role="alert">{err}</p>}
      <button class="btn">Continue</button>
    </form></>;
}

function DayOne() {
  const app = useApp(), { target, cart } = app.me, exam = app.exam(target.exam_id), id = `check-1-${target.exam_id}`, size = checkSize(exam), all = exam.sections.reduce((a, s) => a + s.questions, 0), [err, setErr] = useState('');
  const taken = app.sat(id);
  useEffect(() => { if (taken) go('today'); }, [!!taken]);
  return <><div><h1>Your Day 1 test</h1><p>{exam.name}: {size} questions in {Math.round((exam.duration_min * size) / all)} minutes. Free.</p></div>
    <ul class="rules"><li>It shows your likely marks and your gap to the cutoff.</li><li>It finds the topics that can add the most marks.</li><li>You take it once, and a test like it again on day {PLAN_DAYS}.</li></ul>
    {err && <p class="error" role="alert">{err}</p>}
    <div class="row"><Busy class="btn" run={async () => { setErr(''); try { app.sit((await api.journey(exam.id)).mock); } catch (x) { setErr(x.message); } }}>Start the Day 1 test</Busy>
      {cart.length > 0 ? <Link class="btn ghost" to={['cart']}>Go to my cart</Link> : <Link class="btn ghost" to={['today']}>Do it later</Link>}</div></>;
}
