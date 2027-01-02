import { useEffect, useState } from 'preact/hooks';
import { api } from '#api';
import { brand } from '../brand.js';
import { calendarLink, count, go, letter, Link, paperName, rupees, say, useApp, useLoad, useTick, when } from '../lib.jsx';
import { themeStyle } from '../themes.js';
import { Busy, Group, LangSwitch, State, Text } from '../ui/parts.jsx';
import { Dawn, Student } from '../ui/dawn.jsx';
import { GoogleButton } from '../ui/google.jsx';
import { Progress } from './leaders.jsx';
import { Steps } from './start.jsx';
import { Solution } from './result.jsx';

export function AccountForm({ done, admin, isNew = true }) {
  const app = useApp();
  const [mode, setMode] = useState(admin || !isNew ? 'old' : 'new'), [f, setF] = useState({ name: '', email: '', mobile: '', password: '' }), [err, setErr] = useState(''), [busy, setBusy] = useState(false);
  const bind = (k) => ({ id: `acc-${k}`, value: f[k], onInput: (e) => setF({ ...f, [k]: e.currentTarget.value }) });
  if (app.google && !admin) return <div class="form"><GoogleButton clientId={app.google} isNew={isNew} done={async () => { await app.refresh(); done(); }} />
    <p class="muted">{api.open ? 'We only read your name, and it stays on this device.' : 'No password to remember. Google gives us your name and email, nothing else. The leaderboard shows your first name and an initial, and you can hide yourself any time.'}</p></div>;
  // The open site has nowhere to keep an account, so it never asks for a number or password. The email keeps two students on one device apart.
  if (api.open) return <form class="form" onSubmit={async (e) => {
    e.preventDefault(); setErr('');
    if (f.name.trim().length < 2) return setErr('Please enter your name.');
    if (!/^\S+@\S+\.\S+$/.test(f.email.trim())) return setErr('Please enter your email address.');
    await api.register({ name: f.name, email: f.email }); await app.refresh(); done();
  }}><label>Your name<input {...bind('name')} autocomplete="name" required minLength="2" maxLength="60" /></label>
    <label>Your email<input {...bind('email')} type="email" autocomplete="email" required maxLength="100" placeholder="you@gmail.com" /></label>
    {err && <p class="error" role="alert">{err}</p>}<button class="btn">Continue</button><p class="muted">For now everything is saved on this device only, and nothing is sent to us.</p></form>;
  return <form class="form" onSubmit={async (e) => {
    e.preventDefault(); setErr('');
    if (mode === 'new' && f.password.length < 8) return setErr('Choose a password of at least 8 characters.');
    setBusy(true);
    try { await (mode === 'new' ? api.register(f) : api.login(f)); await app.refresh(); done(); } catch (x) { setErr(x.message); setBusy(false); }
  }}>
    {!admin && <div class="seg" role="group" aria-label="New or existing account"><button type="button" aria-pressed={mode === 'new'} onClick={() => setMode('new')}>I am new</button><button type="button" aria-pressed={mode === 'old'} onClick={() => setMode('old')}>I have an account</button></div>}
    {mode === 'new' && <label>Your name<input {...bind('name')} autocomplete="name" required minLength="2" maxLength="60" /></label>}
    <label>Mobile number<input {...bind('mobile')} type="tel" inputmode="numeric" autocomplete="username" required placeholder="10 digits" /></label>
    <label>Password<input {...bind('password')} type="password" autocomplete={mode === 'new' ? 'new-password' : 'current-password'} required maxLength="100" /></label>
    {api.preview && <p class="muted">Preview: type any made-up details. Nothing is sent anywhere.</p>}
    {err && <p class="error" role="alert">{err}</p>}
    <button class="btn" disabled={busy}>{busy ? 'Please wait' : mode === 'new' ? 'Create my account' : 'Log in'}</button>
    {mode === 'old' && !api.preview && <p class="muted">Forgot your password? <Link to={['help', 'contact']}>Contact us</Link> and we will reset it.</p>}
  </form>;
}

export function Login({ back, isNew }) {
  const app = useApp(), admin = back[0] === 'admin' && !!app.google;
  const paper = back[0] === 'test', to = back.length && !admin ? back : ['today'];
  // Someone already signed in has nothing to do here.
  useEffect(() => { if (app.me.user && !admin) go(...to); }, [!!app.me.user]);
  useEffect(() => { if (api.site) location.href = [api.site, 'login', ...back.map(encodeURIComponent)].join('/'); }, []);
  if (api.site) return <main class="wrap pad"><p class="muted" role="status">Opening sign-in</p></main>;
  return <main class="enter"><section><h1>{admin ? 'Admin' : isNew ? 'Sign up to begin' : 'Welcome back'}</h1><p>{admin ? 'For the owner of the site, with mobile number and password.' : app.google ? (isNew ? 'Use your Google account. Your papers, payments and results stay with that email.' : 'Sign in with the same Gmail you signed up with. Your papers, payments and results are there, on any device.') : api.open ? 'Use the same email each time.' : 'Your papers, payments and results stay with your account.'}</p><AccountForm key={String(admin)} admin={admin} isNew={isNew} done={() => go(...to)} />{!admin && <p>{isNew ? 'Already have an account? ' : 'New here? '}<Link to={[isNew ? 'login' : 'signup', ...back]}>{isNew ? 'Sign in' : 'Sign up'}</Link></p>}{!admin && isNew && <Steps at={1} />}</section><div class="hero" aria-hidden="true"><Dawn sun={800}><Student /></Dawn></div></main>;
}

function away(ms) {
  const m = Math.floor(ms / 60000), d = Math.floor(m / 1440), h = Math.floor((m % 1440) / 60);
  return d ? `${count(d, 'day')} ${count(h, 'hour')}` : h ? `${count(h, 'hour')} ${count(m % 60, 'minute')}` : count(Math.max(1, m), 'minute');
}

export function My() {
  const app = useApp(); useTick(20000);
  const { me } = app;
  if (!me.user) return <main class="wrap pad narrow"><h1>My mocks</h1><p>Sign in to see your papers, slots and results.</p><Link class="btn" to={['login', 'my']}>Sign in</Link></main>;
  const now = Date.now();
  const tried = new Set(me.attempts.map((a) => a.mock_id));
  const list = app.mocks.filter((m) => !app.sat(m.id) && (me.owned.includes(m.id) || me.schedules[m.id] || tried.has(m.id)));
  const open = me.attempts.find((a) => !a.submitted && a.ends > now);
  const next = list.filter((m) => me.schedules[m.id]).sort((a, b) => me.schedules[a.id] - me.schedules[b.id])[0];
  const focus = open ? app.mock(open.mock_id) : next;
  const at = next && me.schedules[next.id];
  const done = me.attempts.filter((a) => a.submitted && app.mock(a.mock_id));
  const nameOf = (m) => paperName(app.exam(m.exam_id), m);
  return <main>
    {focus && <section class="next" style={themeStyle(app.exam(focus.exam_id)?.category)}><div class="wrap">
      <div><p>{open ? 'Your paper is still running' : at > now ? `Your next paper is in ${away(at - now)}` : 'It is time for your paper'}</p><h1>{nameOf(focus)}</h1><p>{open ? `Ends at ${when(open.ends)}` : when(at)}</p></div>
      <div class="row"><button class="btn" onClick={() => app.sit(focus.id)}>{open ? 'Go back to the paper' : at > now ? 'Start early' : 'Start now'}</button>{!open && <><button class="btn ghost" onClick={() => app.plan(focus)}>Change time</button><a class="btn ghost" target="_blank" rel="noreferrer" href={calendarLink(nameOf(focus), at, focus.duration_min)}>Add to calendar</a></>}</div>
    </div></section>}
    <div class="wrap pad">{!focus && <h1>My mocks</h1>}
      {me.checking?.map((o) => <p key={o.id} class="checking">We are checking your payment of {rupees(o.amount / 100)}, reference {o.utr}. {count(o.mocks.length, 'mock')} will open when it is matched.</p>)}
      {!list.length ? <div class="empty"><p>{done.length ? 'You have taken every paper in your account.' : 'No papers yet. Start with the Day 1 test.'} Full mocks you buy open here.</p><div class="row"><Link class="btn" to={['today']}>Today's plan</Link>{me.target && <Link class="btn ghost" to={['exam', me.target.exam_id]}>See full mocks</Link>}</div></div> : <section><h2>Ready to take</h2><ul class="mocks">{list.map((m) => <li key={m.id} style={themeStyle(app.exam(m.exam_id)?.category)}><div><strong><i class="swatch" />{nameOf(m)}</strong><span>{me.schedules[m.id] ? `Booked for ${when(me.schedules[m.id])}` : `${count(m.questions, 'question')}, ${m.duration_min} minutes`}</span></div><b /><div class="row"><button class="btn" onClick={() => app.sit(m.id)}>{tried.has(m.id) ? 'Go back to the paper' : 'Start'}</button><button class="btn ghost" onClick={() => app.plan(m)}>{me.schedules[m.id] ? 'Change time' : 'Schedule'}</button></div></li>)}</ul></section>}
      {done.length > 0 && <Progress />}
      {done.length > 0 && <section><h2>Your results</h2><ul class="results">{done.map((a) => { const m = app.mock(a.mock_id); const pc = Math.max(0, Math.round((a.score / a.max) * 100)); return <li key={a.id} style={themeStyle(app.exam(m.exam_id)?.category)}><Link to={['result', a.id]}><span><strong>{nameOf(m)}</strong><span>{when(a.submitted)}</span></span><i><b style={{ width: `${pc}%` }} /></i><em>{a.score} of {a.max}</em></Link></li>; })}</ul></section>}
    </div></main>;
}

export function Mistakes({ top }) {
  const app = useApp();
  const s = useLoad(() => (app.me.user ? api.mistakes() : Promise.resolve({ items: [] })), [!!app.me.user]);
  const [topic, setTopic] = useState(''), [lang, setLang] = useState('en'), [shown, setShown] = useState(10);
  if (!app.me.user) return <main class="wrap pad narrow"><h1>Mistakes</h1><p>Sign in to practise the questions you got wrong.</p><Link class="btn" to={['login', 'mistakes']}>Sign in</Link></main>;
  return <State s={s}>{({ items }) => {
    const topics = Object.entries(items.reduce((o, i) => ({ ...o, [i.question.topic]: (o[i.question.topic] || 0) + 1 }), {})).sort((a, b) => b[1] - a[1]);
    const list = items.filter((i) => !topic || i.question.topic === topic);
    return <main class="wrap pad read"><h1>Your mistakes</h1>{top}{top && items.length > 0 && <h2>All your wrong answers</h2>}
      {!items.length ? <div class="empty"><p>Questions you get wrong in a mock collect here. They also come back to you after 1, 3 and 7 days.</p><Link class="btn" to={['exams']}>Choose an exam</Link></div> : <>
        <p>{count(items.length, 'question')} from your papers. Answer first, then open the explanation.</p>
        <div class="toolbar"><div class="chips"><button aria-pressed={!topic} onClick={() => setTopic('')}>All</button>{topics.map(([t, n]) => <button key={t} aria-pressed={topic === t} onClick={() => { setTopic(t); setShown(10); }}>{t} ({n})</button>)}</div><LangSwitch langs={['en', 'hi']} lang={lang} set={setLang} /></div>
        {list.slice(0, shown).map((i) => <Retry key={i.question.id} i={i} lang={lang} />)}
        {list.length > shown && <button class="btn ghost" onClick={() => setShown(shown + 10)}>Show more</button>}</>}
    </main>;
  }}</State>;
}

function Retry({ i, lang }) {
  const app = useApp();
  const [pick, setPick] = useState(null), [open, setOpen] = useState(false);
  const q = i.question;
  return <article class="q-card"><p class="q-meta">{app.exam(i.exam_id)?.name}, {i.section}, {q.topic}</p><Group g={i.group} lang={lang} />
    {open ? <Solution q={q} s={q} given={pick} lang={lang} /> : <><Text t={q.text} lang={lang} class="q-text" />
      {q.type === 'numeric' ? <label>Your answer<input id={`r-${q.id}`} inputmode="decimal" value={pick ?? ''} onInput={(e) => setPick(e.currentTarget.value)} /></label> : <div class="opts">{q.options.map((o, n) => <button key={n} type="button" aria-pressed={pick === n} onClick={() => setPick(n)}><b>{letter(n)}</b><span>{say(o, lang)}</span></button>)}</div>}
      <button class="btn" onClick={() => setOpen(true)}>{pick === null ? 'Show the answer' : 'Check my answer'}</button></>}
  </article>;
}

const mail = brand.supportEmail ? <a href={`mailto:${brand.supportEmail}`}>{brand.supportEmail}</a> : 'the support address, which will be shown here before the site opens';
/** With Google sign-in there is no mobile number and no password, so the pages do not speak of them. */
const ByAccount = ({ google, other }) => (useApp().google ? google : other);
const pages = {
  how: ['How it works', <>
    <h2>Your gap</h2><p>Choose your exam and category on the Today page. We estimate your marks in the full paper from your latest papers and compare them with a past cutoff. The estimate is a range, and it gets sharper with more papers.</p>
    <h2>Before the paper</h2><p>{api.open ? 'Sign up, choose your exam and take the Day 1 test. It is free and shows your gap to the cutoff. Each paper is taken once.' : 'Sign up, choose your exam and take the free Day 1 test. It shows your gap to the cutoff. When you want the whole paper, buy a full mock. It opens in your account, by your email, on any device. Each paper is taken once, and its answers stay open.'}</p>
    <h2>During the paper</h2><p>The paper opens in its own full-screen window. Press Esc to leave full screen. The clock keeps running, as it would in the exam hall, and your result shows how often you left. A website cannot switch off notifications from your phone or computer, so turn on Do Not Disturb before you begin.</p><p>Your answers are saved as you go. If your internet or power fails, open the paper again and continue with the time that is left.</p>
    <h2>After the paper</h2><p>You see your marks, the time you spent, and a worked answer for each question. Where we have checked it, we also name a book, or a year in which a similar type of question came.{!api.open && ' If an answer looks wrong to you, report it from the same page.'}</p></>],
  refunds: ['Refunds', <><p>If you paid and the mock did not open in your account within 24 hours, or you were charged twice, you get a full refund to the same payment method.</p><p>If a paper has a fault that stops you from finishing it, write to us within 7 days and choose a refund or another paper.</p><p>Once you have started a paper without a fault, it cannot be refunded.</p></>],
  terms: ['Terms', <><p>{brand.name} {api.open ? 'gives free practice sets' : 'sells practice papers'}. They follow the published pattern of each exam. Unless a question or paper names the official paper it came from, it is written by us for practice. We are not connected with any exam body, and we do not promise a score, a rank or a job.</p><p>{api.open ? 'The sets are' : 'Your purchase is'} for your own use. Please do not copy, share or resell the questions.</p>{!api.open && <p><ByAccount google="You are responsible for the details you give and for keeping your Google account safe." other="You are responsible for the details you give and for keeping your password private." /></p>}</>],
  privacy: ['Privacy', api.open ? <><p>You sign up with your name and email. They stay in this browser and are not sent to us. We do not ask for your mobile number, a password or payment details.</p><p>Your name, target, category, answers, daily plan, booked slots, results and cart are saved only in this browser. If you clear your browser data or change device, they are gone.</p><p>During a paper, the page notes when you leave the full-screen window, to show it in your result. It does not use your camera, microphone or screen.</p><p>The page is hosted on GitHub, which may record visits, such as your IP address, under its own privacy policy.</p></> : <><p>We keep your name, your <ByAccount google="email from Google" other="mobile number" />, and your purchases, booked slots and answers, so that your papers and results work. <ByAccount google="We do not ask for your mobile number, and we never see your Google password." other="Your password is stored in scrambled form." /></p><p>The leaderboard shows other students your first name, one initial, points, average marks and days practised. You can hide yourself on the Leaderboard page. Your feedback, target, category and answers are shown only to you. The 5 AM board shows your first name, one initial, marks and time.</p><p>Payments are handled by the payment company. We never see or keep your card or UPI PIN.</p><p>During a paper we note when you leave the full-screen window. We do not use your camera, microphone or screen.</p><p>We do not sell your details. To have your account deleted, write to {mail}.</p></>],
  contact: ['Contact', <><p>Write to {mail}. Include the <ByAccount google="email you signed up with" other="mobile number you signed up with" /> and the name of the paper.</p>{brand.legalName && <p>{brand.legalName}<br />{brand.address}</p>}</>],
};
export function Help({ page }) { const [title, body] = pages[page] || pages.how; return <main class="wrap pad read"><h1>{title}</h1>{body}</main>; }

export function Admin() {
  const app = useApp();
  const s = useLoad(api.admin, []);
  const [mobile, setMobile] = useState(''), [msg, setMsg] = useState('');
  return <State s={s}>{(d) => <main class="wrap pad"><h1>Sales</h1>{!d.provider && <p class="error">Payments are closed. Add your UPI ID or QR code to open them.</p>}
    {d.checking.length > 0 && <section><h2>UPI payments to check</h2><p>Find the reference number in your bank or UPI app and check the amount. Approve only if both match.</p><ul class="mocks">{d.checking.map((o) => <li key={o.id}><div><strong>₹{o.amount / 100}, reference {o.utr}</strong><span>{o.name}, {o.mobile}. {o.mocks.join(', ')}. {when(o.created)}</span></div><b /><div class="row"><Busy class="btn" run={async () => { await api.checkPayment(o.id, 'approve'); s.retry(); }}>Approve</Busy><Busy class="btn ghost" run={async () => { await api.checkPayment(o.id, 'reject'); s.retry(); }}>Reject</Busy></div></li>)}</ul></section>}
    <dl class="facts big"><div><dt>Last 24 hours</dt><dd>{rupees(d.revenue.day || 0) === 'Free' ? '₹0' : rupees(d.revenue.day)}</dd></div><div><dt>Last 7 days</dt><dd>₹{d.revenue.week}</dd></div><div><dt>All time</dt><dd>₹{d.revenue.all}</dd></div><div><dt>Students</dt><dd>{d.students}</dd></div><div><dt>Papers taken</dt><dd>{d.attempts}</dd></div></dl>
    <h2>By exam</h2><table class="data"><thead><tr><th>Exam</th><th>Mocks sold</th><th>Amount</th></tr></thead><tbody>{d.exams.map((e) => <tr key={e.exam}><td>{app.exam(e.exam)?.name || e.exam}</td><td>{e.sold}</td><td>₹{e.amount}</td></tr>)}</tbody></table>
    <h2>Questions students reported</h2>{d.reports.length ? <ul class="mocks">{d.reports.map((r) => <li key={r.id}><div><strong>{r.reason}</strong><span>{r.text || r.question_id}{r.answer != null ? ` (our answer: ${r.answer})` : ''}</span></div><b /><Busy class="btn ghost" run={async () => { await api.closeReport(r.id); s.retry(); }}>Mark as handled</Busy></li>)}</ul> : <p>None open.</p>}
    {d.problems.length > 0 && <><h2>Papers kept off the site</h2><ul>{d.problems.map((p) => <li key={p.file}><strong>{p.file}</strong>: {p.errors.slice(0, 5).join('; ')}</li>)}</ul></>}
    {!app.google && <><h2>Reset a student's password</h2><div class="row"><label>Mobile number<input id="reset-mobile" value={mobile} onInput={(e) => setMobile(e.currentTarget.value)} /></label><Busy class="btn" run={async () => { try { setMsg(`New password: ${(await api.resetPassword(mobile)).password}`); } catch (e) { setMsg(e.message); } }}>Reset</Busy></div><p role="status">{msg}</p></>}
  </main>}</State>;
}
