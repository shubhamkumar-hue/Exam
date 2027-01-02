import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { api } from '#api';
import { SKIP } from '../../../shared/engine.js';
import { clock, go, letter, Link, num, say, shortTitle, spell, store, useApp, useLoad } from '../lib.jsx';
import { themeStyle } from '../themes.js';
import { Dawn } from '../ui/dawn.jsx';
import { Busy, Dialog, Figure, Group, LangSwitch, State, Text } from '../ui/parts.jsx';

const words = {
  en: { question: 'Question', next: 'Save and next', mark: 'Mark for review and next', clear: 'Clear answer', back: 'Previous', submit: 'Submit paper', left: 'Time left', sectionLeft: 'Section time left', palette: 'Questions', type: 'Type your answer', answered: 'Answered', not: 'Not answered', unseen: 'Not visited', marked: 'For review', both: 'Answered, for review', right: 'Right', wrong: 'Wrong', sure: 'I am sure', guess: 'I am guessing', how: 'How sure are you? (optional)' },
  hi: { question: 'प्रश्न', next: 'सेव करें और अगला', mark: 'रिव्यू के लिए रखें और अगला', clear: 'उत्तर हटाएँ', back: 'पिछला', submit: 'पेपर जमा करें', left: 'शेष समय', sectionLeft: 'सेक्शन का शेष समय', palette: 'प्रश्न सूची', type: 'अपना उत्तर लिखें', answered: 'उत्तर दिया', not: 'उत्तर नहीं दिया', unseen: 'नहीं देखा', marked: 'रिव्यू के लिए', both: 'उत्तर दिया, रिव्यू के लिए', right: 'सही', wrong: 'गलत', sure: 'पक्का है', guess: 'अंदाज़ा है', how: 'कितना पक्का है? (वैकल्पिक)' },
};
const full = {
  can: () => !!(document.documentElement.requestFullscreen || document.documentElement.webkitRequestFullscreen),
  on: () => !!(document.fullscreenElement || document.webkitFullscreenElement),
  async enter() { const e = document.documentElement; try { await (e.requestFullscreen ? e.requestFullscreen({ navigationUI: 'hide' }) : e.webkitRequestFullscreen()); return true; } catch { return false; } },
  async leave() { try { if (full.on()) await (document.exitFullscreen?.() ?? document.webkitExitFullscreen()); } catch {} },
};

export function Test({ mockId }) {
  const app = useApp();
  const [run, setRun] = useState(null), [err, setErr] = useState('');
  const cover = useLoad(() => (app.me.user ? api.cover(mockId) : Promise.reject(new Error('Please log in first.'))), [mockId, !!app.me.user]);
  async function begin(again) {
    setErr('');
    const fs = await full.enter(); // must come first, while the click still counts
    try { const r = await api.start(mockId, again); setRun({ ...r, fs, skew: r.now - Date.now() }); } catch (e) { full.leave(); setErr(e.message); }
  }
  if (!app.me.user) return <main class="wrap pad narrow"><h1>Sign in to open this paper</h1><p>Your answers and result are saved in your account.</p><div class="row"><button class="btn" onClick={() => go('login', 'test', mockId)}>Sign in</button><button class="btn ghost" onClick={() => go('signup', 'test', mockId)}>Sign up</button></div></main>;
  if (run) return <Paper run={run} mockId={mockId} />;
  return <State s={cover}>{(c) => c.done ? <Taken c={c} app={app} err={err} again={() => begin(true)} /> : <Cover c={c} err={err} back={() => { if (window.opener) window.close(); go('exam', c.exam_id); }} start={() => begin()} />}</State>;
}

/** The first sitting is the one that counts. After it there are the answers, and practice rounds. */
const Taken = ({ c, app, again, err }) => <main class="wrap pad narrow"><h1>You have taken this paper</h1><p>{app.exam(c.exam_id)?.name}, {shortTitle(app.exam(c.exam_id), c)}. Your first sitting is the one that counts, like the real exam. {/^daily-/.test(c.id) ? 'Your result and every worked answer stay open.' : 'You can practise the same paper again. A practice round never changes your rank or your gap.'}</p>{err && <p class="error" role="alert">{err}</p>}<div class="row"><Link class="btn" to={['result', c.done]}>See my result</Link>{!api.preview && !/^daily-/.test(c.id) && <Busy class="btn ghost" run={again}>Practise again</Busy>}<Link class="btn ghost" to={['today']}>Today's plan</Link></div></main>;

function Cover({ c, start, back, err }) {
  const app = useApp();
  const [ok, setOk] = useState(false), [busy, setBusy] = useState(false);
  const exam = app.exam(c.exam_id), locked = c.section_mode === 'locked';
  const list = (v) => [...new Set(v.map((x) => num(x)))].join(' or ');
  return <main class="cover" style={themeStyle(exam?.category)}><header class="hero"><Dawn sun={1250} /><div class="wrap"><p>{exam?.name}</p><h1>{shortTitle(exam, c)}</h1></div></header>
    <div class="wrap band two"><div><h2>The paper</h2><div class="scroll"><table class="data"><thead><tr><th>Section</th><th>Questions</th><th>Marks each</th><th>Off if wrong</th>{locked && <th>Minutes</th>}</tr></thead><tbody>{c.sections.map((s) => <tr key={s.id}><td>{s.name}{s.max_attempts ? ` (first ${s.max_attempts} answers count)` : ''}</td><td>{s.count}</td><td>{list(s.marks)}</td><td>{list(s.negative)}</td>{locked && <td>{s.duration_min ?? 'Shared'}</td>}</tr>)}</tbody></table></div>
      <h2>Before you begin</h2><ul class="rules"><li>{c.duration_min} minutes. {locked ? 'Each section closes when its time ends, and the next one opens by itself.' : c.sections.length > 1 ? 'Move between sections as you like.' : 'Answer in any order.'}</li>{c.skip_option && <li>To skip a question, choose the last option, "{say(c.skip_option.text, 'en')}". It scores 0. A question with nothing chosen loses {num(c.skip_option.blank_negative)} marks.</li>}<li><strong>Your first sitting is the one that counts.</strong> {api.preview || /^daily-/.test(c.id) ? 'You take it once.' : 'After you submit, you can only practise it again, without a rank.'}</li><li>The clock keeps running if you close this window. You can come back while time is left.</li><li>After you answer, you can tap "I am sure" or "I am guessing". It does not change your marks. Your result then shows what guessing cost or earned you.</li><li>Answers save by themselves, and the paper submits itself when time ends.</li><li>Keep your phone on silent and some rough paper beside you.</li></ul></div>
      <div class="ready"><h2>{c.resume ? 'Your paper is running' : 'Ready?'}</h2><p>The paper fills your screen. Press Esc to leave full screen. Your result shows how often you left.</p>
        {!c.resume && <label class="check"><input id="ready" type="checkbox" checked={ok} onChange={(e) => setOk(e.currentTarget.checked)} /><span>I have read this and my time is free.</span></label>}
        {err && <p class="error" role="alert">{err}</p>}
        <div class="row"><button class="btn" disabled={busy || (!ok && !c.resume)} onClick={async () => { setBusy(true); await start(); setBusy(false); }}>{busy ? 'Opening' : c.resume ? 'Continue the paper' : 'Start the paper'}</button><button class="btn ghost" onClick={back}>Not now</button></div></div></div></main>;
}

function Paper({ run, mockId }) {
  const app = useApp();
  const { paper, windows } = run;
  const exam = app.exam(paper.exam_id);
  const key = `paper-${run.id}`;
  const st = useRef(null);
  if (!st.current) {
    const local = store.get(key), s = run.state;
    const base = { answers: {}, times: {}, sure: {}, marked: [], visited: [], exits: [], ...(local && Object.keys(local.times || {}).length >= Object.keys(s.times || {}).length ? local : s) };
    // A paper opened again was left: closed, reloaded or crashed.
    const seen = local?.seen, before = Object.keys(base.times).length || base.visited.length;
    if (before) { const at = seen || Date.now(); base.exits = [...base.exits, { kind: 'tab', at, away: Math.round((Date.now() - at) / 1000) }]; }
    st.current = base;
  }
  const s = st.current;
  const [, draw] = useState(0);
  const redraw = () => draw((n) => n + 1);
  const now = () => Date.now() + run.skew;
  const passed = () => now() - run.started;
  const liveGroup = () => (windows.find((w) => passed() >= w.start && passed() < w.end) || windows[windows.length - 1]).group;
  const firstOf = (g) => windows.findIndex((w) => w.group === g);
  const [pos, setPos] = useState(() => [firstOf(liveGroup()), 0]);
  const [lang, setLangRaw] = useState(() => (paper.languages.includes('en') ? store.get('lang') === 'hi' && paper.languages.includes('hi') ? 'hi' : 'en' : paper.languages[0]));
  const setLang = (l) => { setLangRaw(l); store.set('lang', l); };
  const [size, setSize] = useState(1), [pal, setPal] = useState(false), [ask, setAsk] = useState(false), [note, setNote] = useState(''), [out, setOut] = useState(false);
  const [net, setNet] = useState('ok'), [ending, setEnding] = useState(null), [calc, setCalc] = useState(false);
  const w = words[lang] || words.en;
  const sec = paper.sections[pos[0]], q = sec.questions[pos[1]], win = windows[pos[0]];
  const cur = useRef(); cur.current = { q, pos, win };
  const dirty = useRef(true), leftAt = useRef(null), closing = useRef(false), last = useRef(performance.now());

  const change = () => { dirty.current = true; store.set(key, s); redraw(); };
  if (!s.visited.includes(q.id)) { s.visited.push(q.id); dirty.current = true; }

  async function submit() {
    if (closing.current === 'done') return;
    closing.current = true; setAsk(false); setEnding({ busy: true });
    store.set(key, s);
    try {
      await api.submit(run.id, s);
      closing.current = 'done';
      store.del(key);
      await full.leave();
      await app.refresh().catch(() => {});
      go('result', run.id);
    } catch (e) { setEnding({ error: e.message }); }
  }

  async function save() {
    if (!dirty.current || closing.current) return;
    dirty.current = false;
    try { const r = await api.save(run.id, s); setNet('ok'); if (r.closed) { closing.current = 'done'; await full.leave(); go('result', run.id); } } catch { dirty.current = true; setNet('off'); }
  }

  useEffect(() => {
    const tick = setInterval(() => {
      if (closing.current) return;
      const t = performance.now(), sec = Math.min(5, (t - last.current) / 1000); last.current = t;
      const c = cur.current;
      if (now() >= run.ends) { submit(); return; }
      const g = liveGroup();
      if (g !== c.win.group) { const i = firstOf(g); setPos([i, 0]); setNote(`Time is over for ${paper.sections[c.pos[0]].name}. You are now in ${paper.sections[i].name}.`); setAsk(false); dirty.current = true; }
      else if (!document.hidden && !leftAt.current) { s.times[c.q.id] = (s.times[c.q.id] || 0) + sec; dirty.current = true; }
      s.seen = Date.now(); store.set(key, s);
      redraw();
    }, 1000);
    const saver = setInterval(() => { store.set(key, s); save(); }, 10000);
    const leave = (kind) => { if (!leftAt.current && !closing.current) { leftAt.current = { kind, at: Date.now() }; setOut(true); } };
    const back = () => { const l = leftAt.current; if (l) { s.exits.push({ kind: l.kind, at: l.at, away: Math.round((Date.now() - l.at) / 1000) }); leftAt.current = null; change(); } };
    const onFull = () => (full.on() ? (back(), setOut(false)) : leave('fullscreen'));
    const onHide = () => { if (document.hidden) { leave('tab'); store.set(key, s); save(); } else if (leftAt.current?.kind === 'tab') back(); };
    const onBlur = () => setTimeout(() => { if (!document.hasFocus()) leave('tab'); }, 200);
    const onFocus = () => { if (leftAt.current?.kind === 'tab') back(); };
    const stop = (e) => { if (!closing.current) { e.preventDefault(); e.returnValue = ''; } };
    const block = (e) => { if (!e.target.closest?.('input')) e.preventDefault(); };
    document.addEventListener('fullscreenchange', onFull); document.addEventListener('webkitfullscreenchange', onFull);
    document.addEventListener('visibilitychange', onHide); addEventListener('blur', onBlur); addEventListener('focus', onFocus); addEventListener('beforeunload', stop);
    for (const k of ['copy', 'cut', 'contextmenu', 'dragstart']) document.addEventListener(k, block);
    let lock; navigator.wakeLock?.request('screen').then((l) => { lock = l; }, () => {});
    return () => {
      clearInterval(tick); clearInterval(saver); lock?.release().catch(() => {});
      document.removeEventListener('fullscreenchange', onFull); document.removeEventListener('webkitfullscreenchange', onFull);
      document.removeEventListener('visibilitychange', onHide); removeEventListener('blur', onBlur); removeEventListener('focus', onFocus); removeEventListener('beforeunload', stop);
      for (const k of ['copy', 'cut', 'contextmenu', 'dragstart']) document.removeEventListener(k, block);
    };
  }, []);

  const open = (i) => windows[i].group === win.group;
  const move = (d) => {
    let [a, b] = pos; b += d;
    if (b >= sec.questions.length) { if (a + 1 < paper.sections.length && open(a + 1)) { a++; b = 0; } else if (a + 1 === paper.sections.length) { setPal(false); setAsk(true); return; } else { b = 0; setNote(`That was the last question of ${sec.name}. The next section opens when this one's time ends, so you can go over your answers.`); } }
    if (b < 0) { if (a > 0 && open(a - 1)) { a--; b = paper.sections[a].questions.length - 1; } else return; }
    setPos([a, b]); setPal(false); document.querySelector('.paper-q')?.scrollTo(0, 0);
  };
  const setAnswer = (v) => { if (v === undefined || v === '') { delete s.answers[q.id]; delete s.sure[q.id]; } else s.answers[q.id] = v; change(); };
  const setSure = (v) => { if (s.sure[q.id] === v) delete s.sure[q.id]; else s.sure[q.id] = v; change(); };
  const setMark = (on) => { s.marked = s.marked.filter((x) => x !== q.id); if (on) s.marked.push(q.id); change(); };
  const has = (id) => s.answers[id] !== undefined;
  const kind = (id) => (s.marked.includes(id) ? (has(id) ? 'both' : 'marked') : has(id) ? 'answered' : s.visited.includes(id) ? 'not' : 'unseen');
  const tally = (qs) => qs.reduce((o, x) => { o[kind(x.id)]++; return o; }, { answered: 0, not: 0, unseen: 0, marked: 0, both: 0 });
  const t = tally(sec.questions);
  const blanks = paper.sections.flatMap((x) => x.questions).filter((x) => !has(x.id)).length;
  const everyone = paper.sections.reduce((n, x) => n + x.questions.length, 0);
  const left = Math.ceil((win.end - passed()) / 1000);
  const group = sec.groups.find((g) => g.id === q.group_id);
  const resume = async () => { if (run.fs && full.can()) { await full.enter(); if (full.on()) return; } const l = leftAt.current; if (l) { s.exits.push({ kind: l.kind, at: l.at, away: Math.round((Date.now() - l.at) / 1000) }); leftAt.current = null; } setOut(false); change(); };

  if (ending) return <main class="cover ending" style={themeStyle(exam?.category)}><div class="wrap band narrow">{ending.busy ? <><h1>Marking your paper</h1><p role="status">Checking each answer. This takes a moment.</p></> : <><h1>Your paper is safe, but not sent yet</h1><p>{ending.error} Your answers are kept on this device. Send them within 30 minutes of the end of the paper.</p><button class="btn" onClick={submit}>Send my paper</button></>}</div></main>;

  return <div class="paper" style={{ ...themeStyle(exam?.category), '--q': `${1.06 * size}rem` }}>
    <header><div class="p-title"><strong>{exam?.name}</strong><span>{shortTitle(exam, paper)}</span></div>
      <div class={`p-clock ${left <= 300 ? 'low' : ''}`} role="timer"><span>{win.locked ? w.sectionLeft : w.left}</span><b>{clock(left)}</b></div>
      <button class="p-pal" onClick={() => setPal(!pal)} aria-expanded={pal}>{w.palette}</button></header>
    <div class="p-bar" aria-hidden="true"><i style={{ transform: `scaleX(${1 - blanks / everyone})` }} /></div>
    <div class="p-tabs" role="tablist">{paper.sections.map((x, i) => <button key={x.id} role="tab" aria-selected={i === pos[0]} disabled={!open(i)} onClick={() => setPos([i, 0])}>{x.name}{!open(i) && <small>{windows[i].start > passed() ? ' (later)' : ' (over)'}</small>}</button>)}</div>
    {note && <p class="p-note" role="status">{note}<button onClick={() => setNote('')}>OK</button></p>}
    {net === 'off' && <p class="p-note off" role="status">No internet. Keep going, your answers are safe on this device and will be sent when it returns.</p>}
    <div class="p-body">
      <section class={`paper-q ${group ? 'split' : ''}`}>
        <div class="p-tools"><h1>{w.question} {pos[1] + 1}<small> of {sec.questions.length}</small></h1><span class="p-marks">+{num(q.marks)}{q.negative ? `, −${num(q.negative)}` : ''}</span><LangSwitch langs={paper.languages} lang={lang} set={setLang} /><div class="seg" role="group" aria-label="Text size"><button onClick={() => setSize(Math.max(0.9, size - 0.12))} aria-label="Smaller text">A−</button><button onClick={() => setSize(Math.min(1.6, size + 0.12))} aria-label="Larger text">A+</button></div>{exam?.category === 'mba' && <button class="chip" aria-pressed={calc} onClick={() => setCalc(!calc)}>Calculator</button>}</div>
        {group && <Group g={group} lang={lang} />}
        <div class="p-ask" key={q.id}><Text t={q.text} lang={lang} class="q-text" /><Figure svg={q.svg} />
          {q.type === 'numeric' ? <Keypad key={q.id} label={w.type} value={s.answers[q.id] ?? ''} set={setAnswer} /> :
            <div class="opts" role="radiogroup" aria-label={`${w.question} ${pos[1] + 1}`}>{q.options.map((o, i) => <button key={i} type="button" role="radio" aria-checked={s.answers[q.id] === i} onClick={() => setAnswer(i)}><b>{letter(i)}</b><span lang={o[lang] ? lang : 'en'}>{say(o, lang)}</span></button>)}
              {paper.skip_option && <button type="button" role="radio" aria-checked={s.answers[q.id] === SKIP} onClick={() => setAnswer(SKIP)}><b>{letter(q.options.length)}</b><span>{say(paper.skip_option.text, lang)}</span></button>}</div>}
          {has(q.id) && s.answers[q.id] !== SKIP && <div class="p-sure" role="group" aria-label={w.how}><span>{w.how}</span><button type="button" aria-pressed={s.sure[q.id] === true} onClick={() => setSure(true)}>{w.sure}</button><button type="button" aria-pressed={s.sure[q.id] === false} onClick={() => setSure(false)}>{w.guess}</button></div>}</div>
      </section>
      <aside class={pal ? 'open' : ''} aria-label={w.palette}>
        <div class="legend">{['answered', 'not', 'unseen', 'marked', 'both'].map((k) => <span key={k}><i class={`cell ${k}`}>{t[k]}</i>{w[k]}</span>)}</div>
        <p class="p-done"><strong>{everyone - blanks}</strong> of {everyone} answered</p><h2>{sec.name}</h2><div class="cells">{sec.questions.map((x, i) => <button key={x.id} class={`cell ${kind(x.id)}`} aria-current={i === pos[1] ? 'true' : undefined} aria-label={`${w.question} ${i + 1}, ${w[kind(x.id)]}`} onClick={() => { setPos([pos[0], i]); setPal(false); }}>{i + 1}</button>)}</div>
        <button class="btn submit" onClick={() => setAsk(true)}>{w.submit}</button></aside>
    </div>
    <footer><button class="ghosty" onClick={() => { setMark(true); move(1); }}>{w.mark}</button><button class="ghosty" onClick={() => { setAnswer(undefined); setMark(false); }}>{w.clear}</button><span /><button class="ghosty" onClick={() => move(-1)} disabled={pos[1] === 0 && !(pos[0] > 0 && open(pos[0] - 1))}>{w.back}</button><button class="btn" onClick={() => { setMark(false); move(1); }}>{w.next}</button></footer>
    {calc && <Calc close={() => setCalc(false)} />}
    {ask && <Dialog title="Submit the paper?" wide onClose={() => setAsk(false)}><div class="scroll"><table class="data"><thead><tr><th>Section</th><th>Answered</th><th>For review</th><th>Not answered</th></tr></thead><tbody>{paper.sections.map((x) => { const y = tally(x.questions); return <tr key={x.id}><td>{x.name}</td><td>{y.answered + y.both}</td><td>{y.marked + y.both}</td><td>{y.not + y.unseen + y.marked}</td></tr>; })}</tbody></table></div>{paper.skip_option && blanks > 0 && <p class="error">{blanks} left unmarked. Each one costs {num(paper.skip_option.blank_negative)} marks. Choose "{say(paper.skip_option.text, lang)}" on a question you want to skip.</p>}<p>Answered questions marked for review still count. You have {spell(Math.max(0, (run.ends - now()) / 1000))} left and cannot come back after you submit.</p><div class="row"><button class="btn" onClick={submit}>Submit now</button><button class="btn ghost" onClick={() => setAsk(false)}>Keep working</button></div></Dialog>}
    {out && <Dialog title="You left the exam screen" onClose={resume}><p>The clock is still running. {clock(left)} left.</p><p>This is noted in your result, so you can see how steady your focus was.</p><div class="row"><button class="btn" autofocus onClick={resume}>Go back to the paper</button><button class="btn ghost" onClick={() => { const l = leftAt.current; if (l) { s.exits.push({ kind: l.kind, at: l.at, away: Math.round((Date.now() - l.at) / 1000) }); leftAt.current = null; } setOut(false); setAsk(true); }}>Submit instead</button></div></Dialog>}
  </div>;
}

function Keypad({ value, set, label }) {
  const v = String(value);
  const ok = (x) => /^-?\d{0,12}(\.\d{0,6})?$/.test(x);
  const [raw, setRaw] = useState(v);
  const put = (x) => { if (!ok(x)) return; setRaw(x); set(x === '' || x === '-' || x === '.' || x === '-.' ? undefined : x); };
  useEffect(() => { if (v === '' && raw !== '-' && raw !== '.' && raw !== '-.') setRaw(''); }, [v]);
  return <div class="keypad"><label>{label}<input id="typed" inputmode="decimal" autocomplete="off" value={raw} onInput={(e) => { const x = e.currentTarget.value.trim(); if (ok(x)) put(x); else e.currentTarget.value = raw; }} /></label><div>{['7', '8', '9', '4', '5', '6', '1', '2', '3', '0', '.', '-'].map((k) => <button key={k} type="button" onClick={() => put(k === '-' ? (raw.startsWith('-') ? raw.slice(1) : `-${raw}`) : raw + k)}>{k}</button>)}<button type="button" class="wide" onClick={() => put(raw.slice(0, -1))}>Backspace</button></div></div>;
}

/** The plain four-function calculator that CAT gives on screen. */
function Calc({ close }) {
  const [c, set] = useState({ a: null, op: null, cur: '0', fresh: true });
  const math = (a, op, b) => ({ '+': a + b, '−': a - b, '×': a * b, '÷': b === 0 ? NaN : a / b })[op];
  const show = (n) => (Number.isFinite(n) ? String(Number(n.toPrecision(12))) : 'Error');
  const press = (k) => set((s) => {
    if (/[\d.]/.test(k)) { if (k === '.' && !s.fresh && s.cur.includes('.')) return s; return { ...s, cur: s.fresh ? (k === '.' ? '0.' : k) : s.cur.length < 14 ? s.cur + k : s.cur, fresh: false }; }
    if (k === 'C') return { a: null, op: null, cur: '0', fresh: true };
    if (k === '√') return { ...s, cur: show(Math.sqrt(Number(s.cur))), fresh: true };
    const v = s.op && !s.fresh ? math(s.a, s.op, Number(s.cur)) : Number(s.cur);
    return { a: v, op: k === '=' ? null : k, cur: show(v), fresh: true };
  });
  return <div class="calc" role="dialog" aria-label="Calculator"><p>Calculator<button onClick={close}>Close</button></p><output>{c.cur}</output><div>{['7', '8', '9', '÷', '4', '5', '6', '×', '1', '2', '3', '−', '0', '.', '=', '+', '√', 'C'].map((k) => <button key={k} onClick={() => press(k)}>{k}</button>)}</div></div>;
}
