import { useEffect, useState } from 'preact/hooks';
import { api } from '#api';
import { count, go, Link, num, paperName, useApp, useLoad, when } from '../lib.jsx';
import { Busy, Dialog, State } from '../ui/parts.jsx';
import { roadOf } from '../../../shared/path.js';
import { cats } from './today.jsx';

const money = (n) => `₹${num(n)}`;
const day = (t) => (t ? new Date(t).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }) : 'Never');
const ago = (t) => { if (!t) return 'Not yet'; const d = Math.floor((Date.now() - t) / 86400000); return d < 1 ? when(t) : d < 30 ? `${count(d, 'day')} ago` : day(t); };
const states = { review: 'To check', paid: 'Paid', rejected: 'Rejected', refunded: 'Refunded', created: 'Not finished' };
const useNames = () => { const app = useApp(); return { pass: (p) => `${app.exam(p.exam_id)?.name || p.exam_id}, ${p.kind === 'final' ? 'Final Pass' : 'Exam Pass'}`, exam: (id) => app.exam(id)?.name || id || 'Not chosen', paper: (id) => { const m = app.mock(id); return m ? paperName(app.exam(m.exam_id), m) : id; } }; };
const Badge = ({ of }) => <span class={`badge ${of}`}>{states[of] || of}</span>;

/** Asks before anything that cannot be undone with one click, and shows what went wrong. */
function Act({ ask, yes, run, children, ...rest }) {
  const [open, setOpen] = useState(false), [err, setErr] = useState('');
  return <><button type="button" class="btn ghost small" {...rest} onClick={() => { setErr(''); setOpen(true); }}>{children}</button>
    {open && <Dialog title={children} onClose={() => setOpen(false)}><p>{ask}</p>{err && <p class="error" role="alert">{err}</p>}
      <div class="row"><Busy class="btn" run={async () => { try { await run(); setOpen(false); } catch (e) { setErr(e.message); } }}>{yes}</Busy><button type="button" class="btn ghost" onClick={() => setOpen(false)}>Cancel</button></div></Dialog>}</>;
}

/** Saves a list as a file that Excel opens. A cell that starts like a formula is kept as plain text. */
function download(name, head, rows) {
  const cell = (v) => { const s = String(v ?? ''); return `"${(/^[=+\-@\t\r]/.test(s) ? `'${s}` : s).replace(/"/g, '""')}"`; };
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([`\ufeff${[head, ...rows].map((r) => r.map(cell).join(',')).join('\r\n')}`], { type: 'text/csv' }));
  a.download = `${name}-${new Date().toLocaleDateString('en-CA')}.csv`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 10000);
}
const stamp = (t) => (t ? new Date(t).toLocaleString('en-IN') : '');

const tabs = [['', 'Overview'], ['students', 'Students'], ['payments', 'Payments'], ['reports', 'Reports'], ['settings', 'Prices and settings']];
export function Admin({ tab = '', id }) {
  const Page = { '': Overview, students: id ? Student : Students, payments: Payments, reports: Reports, settings: Settings }[tab] || Overview;
  return <main class="wrap pad admin"><nav class="tabs" aria-label="Admin">{tabs.map(([k, n]) => <Link key={k} to={k ? ['admin', k] : ['admin']} aria-current={tab === k ? 'page' : undefined}>{n}</Link>)}</nav><Page key={`${tab}/${id}`} id={id} /></main>;
}

function PaymentRows({ rows, done, person = true }) {
  const names = useNames();
  return <div class="scroll"><table class="data"><thead><tr>{person && <th>Student</th>}<th>Amount</th><th>Mocks</th><th>UPI reference</th><th>Date</th><th>Status</th><th /></tr></thead><tbody>{rows.map((o) => <tr key={o.id}>
    {person && <td><Link to={['admin', 'students', String(o.user_id)]}>{o.name}</Link><small>{o.contact}</small></td>}
    <td>{money(o.amount)}</td><td>{o.mocks.map((m) => <div key={m}>{names.paper(m)}</div>)}</td><td>{o.utr || 'None'}</td><td>{when(o.paid || o.created)}</td><td><Badge of={o.status} /></td>
    <td><div class="row">{['review', 'rejected'].includes(o.status) && <Act yes="Approve" ask={`Approve only if ${money(o.amount)} with reference ${o.utr} is in your bank or UPI app. ${count(o.mocks.length, 'mock')} will open for ${o.name}.`} run={async () => { await api.checkPayment(o.id, 'approve'); done(); }}>Approve</Act>}
      {o.status === 'review' && <Act yes="Reject" ask={`Reject this payment of ${money(o.amount)} from ${o.name}? The mocks stay closed. You can still approve it later.`} run={async () => { await api.checkPayment(o.id, 'reject'); done(); }}>Reject</Act>}
      {o.status === 'paid' && <Act yes="Mark as refunded" ask={`First send ${money(o.amount)} back to ${o.name} yourself. This only records it: the mocks from this payment close, and the amount leaves your sales.`} run={async () => { await api.checkPayment(o.id, 'refund'); done(); }}>Refund</Act>}</div></td></tr>)}</tbody></table></div>;
}

function Overview() {
  const names = useNames(), s = useLoad(api.admin, []);
  const line = (x) => (x.what === 'joined' ? 'signed up' : x.what === 'bought' ? `paid ${money(x.score)} for ${JSON.parse(x.mock_id).map(names.paper).join(', ')}` : `${x.what} ${names.paper(x.mock_id)}${x.what === 'finished' ? `, ${num(x.score)} of ${num(x.max)}` : ''}`);
  return <State s={s}>{(d) => <><h1>Overview</h1>{!d.provider && <p class="error">Payments are closed. Add your UPI ID or QR code to open them.</p>}
    <section><h2>Payments to check{d.checking.length > 0 && ` (${d.checking.length})`}</h2>{d.checking.length ? <PaymentRows rows={d.checking} done={s.retry} /> : <p class="muted">None waiting.</p>}</section>
    <dl class="facts big"><div><dt>Sales today</dt><dd>{money(d.revenue.day)}</dd></div><div><dt>Last 7 days</dt><dd>{money(d.revenue.week)}</dd></div><div><dt>All sales</dt><dd>{money(d.revenue.all)}</dd></div>
      <div><dt>Students</dt><dd>{num(d.students)}</dd><small>{d.joined} joined today</small></div><div><dt>Came in the last 7 days</dt><dd>{num(d.active)}</dd></div><div><dt>Tests finished</dt><dd>{num(d.attempts)}</dd><small>{d.attemptsToday} today, {d.running} going on now</small></div></dl>
    <section><h2>Latest activity</h2>{d.recent.length ? <ul class="feed">{d.recent.map((x, i) => <li key={i}><span><Link to={['admin', 'students', String(x.user_id)]}>{x.name}</Link> {line(x)}</span><time>{when(x.at)}</time></li>)}</ul> : <p class="muted">Nothing yet. Sign-ups, tests and payments appear here.</p>}</section>
    {d.exams.length > 0 && <section><h2>Sales by exam</h2><table class="data"><thead><tr><th>Exam</th><th>Mocks sold</th><th>Amount</th></tr></thead><tbody>{d.exams.map((e) => <tr key={e.exam}><td>{names.exam(e.exam)}</td><td>{e.sold}</td><td>{money(e.amount)}</td></tr>)}</tbody></table></section>}
  </>}</State>;
}

/** Search, filter and pages, the same for both long lists. */
function useList(load, first) {
  const [text, setText] = useState(''), [f, setF] = useState({ q: '', page: 0, ...first });
  useEffect(() => { const t = setTimeout(() => setF((o) => (o.q === text ? o : { ...o, q: text, page: 0 })), 350); return () => clearTimeout(t); }, [text]);
  return { f, text, setText, set: (x) => setF({ ...f, page: 0, ...x }), s: useLoad(() => load(f), [JSON.stringify(f)]) };
}
const Pages = ({ d, f, set }) => d.total > d.size && <div class="row pages"><button class="btn ghost small" disabled={!f.page} onClick={() => set({ page: f.page - 1 })}>Newer</button><span>{f.page * d.size + 1} to {Math.min(d.total, (f.page + 1) * d.size)} of {num(d.total)}</span><button class="btn ghost small" disabled={(f.page + 1) * d.size >= d.total} onClick={() => set({ page: f.page + 1 })}>Older</button></div>;

function Students() {
  const app = useApp(), names = useNames(), l = useList(api.students, { exam: '', show: '' });
  return <><h1>Students</h1>
    <div class="filters"><label>Search<input id="a-q" type="search" placeholder="Name or email" value={l.text} onInput={(e) => l.setText(e.currentTarget.value)} /></label>
      <label>Exam<select id="a-exam" value={l.f.exam} onChange={(e) => l.set({ exam: e.currentTarget.value })}><option value="">All exams</option>{app.exams.map((e) => <option key={e.id} value={e.id}>{e.name}</option>)}</select></label>
      <label>Show<select id="a-show" value={l.f.show} onChange={(e) => l.set({ show: e.currentTarget.value })}><option value="">Everyone</option><option value="paid">Who paid</option><option value="untested">No test finished yet</option><option value="away">Not seen for 7 days</option></select></label>
      <Busy class="btn ghost" run={async () => { const { rows } = await api.students({ ...l.f, all: 1 }); download('students', ['Name', 'Email', 'Exam', 'Joined', 'Last visit', 'Tests finished', 'Last test', 'Full mocks', 'Paid (₹)'], rows.map((x) => [x.name, x.contact, names.exam(x.exam_id), stamp(x.created), stamp(x.seen), x.tests, stamp(x.last_test), x.mocks, x.paid])); }}>Download list</Busy></div>
    <State s={l.s}>{(d) => (d.rows.length ? <><p class="muted">{count(d.total, 'student')}</p><div class="scroll"><table class="data"><thead><tr><th>Student</th><th>Exam</th><th>Tests done</th><th>Full mocks</th><th>Paid</th><th>Last visit</th><th>Joined</th></tr></thead><tbody>{d.rows.map((x) => <tr key={x.id}>
      <td><Link to={['admin', 'students', String(x.id)]}>{x.name}</Link>{x.admin && ' (owner)'}<small>{x.contact}</small></td><td>{names.exam(x.exam_id)}</td><td>{x.tests}</td><td>{x.mocks}</td><td>{money(x.paid)}</td><td>{ago(x.seen)}</td><td>{day(x.created)}</td></tr>)}</tbody></table></div><Pages d={d} f={l.f} set={l.set} /></> : <p class="empty">{l.f.q || l.f.exam || l.f.show ? 'No student matches this.' : 'No students yet. They appear here as soon as they sign up.'}</p>)}</State></>;
}

function Student({ id }) {
  const app = useApp(), names = useNames(), s = useLoad(() => api.student(id), [id]), [give, setGive] = useState(''), [err, setErr] = useState('');
  return <State s={s}>{(d) => {
    const done = d.attempts.filter((a) => a.submitted), free = app.mocks.filter((m) => !m.free && !d.owned.some((o) => o.mock_id === m.id)), paid = d.orders.filter((o) => o.status === 'paid').reduce((n, o) => n + o.amount, 0);
    return <><p><Link to={['admin', 'students']}>All students</Link></p><h1>{d.name}</h1><p class="muted">{d.contact}{d.admin && ', owner'}</p>
      <dl class="facts"><div><dt>Exam</dt><dd>{names.exam(d.target?.exam_id)}{d.target?.category && `, ${cats[d.target.category] || d.target.category}`}</dd></div><div><dt>Joined</dt><dd>{day(d.created)}</dd></div><div><dt>Last visit</dt><dd>{ago(d.seen)}</dd></div><div><dt>Tests finished</dt><dd>{done.length}</dd></div><div><dt>Stage</dt><dd>{roadOf(d.target?.exam_id).find((x) => x.id === (d.road.find((r) => r.exam_id === d.target?.exam_id)?.stage || 'prepare'))?.name}</dd></div><div><dt>Friends who finished Day 1</dt><dd>{d.invited}</dd></div><div><dt>Total paid</dt><dd>{money(paid)}</dd></div></dl>
      {d.passes.length > 0 && <section><h2>Passes</h2><div class="scroll"><table class="data"><thead><tr><th>Pass</th><th>How they got it</th><th>Open until</th></tr></thead><tbody>{d.passes.map((p) => <tr key={p.created + p.kind}><td>{names.pass(p)}</td><td>{p.order_id ? 'Bought' : 'Given by you'}</td><td>{day(p.until - 1)}</td></tr>)}</tbody></table></div></section>}
      <section><h2>Full mocks</h2>{d.owned.length ? <div class="scroll"><table class="data"><thead><tr><th>Mock</th><th>Done?</th><th>How they got it</th><th>Since</th><th /></tr></thead><tbody>{d.owned.map((o) => <tr key={o.mock_id}><td>{names.paper(o.mock_id)}</td><td><span class={`badge ${o.state}`}>{{ new: 'Not started', running: 'Going on now', done: 'Done' }[o.state]}</span></td><td>{o.order_id === 'invite' ? 'Invited a friend' : o.order_id ? 'Bought' : 'Given by you'}</td><td>{day(o.created)}</td>
        <td>{!o.order_id && o.state === 'new' && <Act yes="Take back" ask={`${names.paper(o.mock_id)} will close for ${d.name}.`} run={async () => { await api.takeMock(d.id, o.mock_id); s.retry(); }}>Take back</Act>}</td></tr>)}</tbody></table></div> : <p class="muted">None yet.</p>}
        {free.length > 0 && <form class="filters" onSubmit={(e) => e.preventDefault()}><label>Give a mock or pass free<select id="a-give" value={give} onChange={(e) => setGive(e.currentTarget.value)}><option value="">Choose a mock or pass</option>{app.passes.map((p) => <option key={p.id} value={p.id}>{names.pass(p)}</option>)}{free.map((m) => <option key={m.id} value={m.id}>{names.paper(m.id)}</option>)}</select></label><Busy class="btn" disabled={!give} run={async () => { setErr(''); try { await api.giveMock(d.id, give); setGive(''); s.retry(); } catch (e) { setErr(e.message); } }}>Give</Busy></form>}{err && <p class="error" role="alert">{err}</p>}
        {d.cart.length > 0 && <p class="muted">In the cart, not bought: {d.cart.map(names.paper).join(', ')}</p>}</section>
      <section><h2>Tests</h2>{d.attempts.length ? <div class="scroll"><table class="data"><thead><tr><th>Test</th><th>Done?</th><th>Marks</th><th>Right, wrong, left</th><th>Started</th><th>Handed in</th></tr></thead><tbody>{d.attempts.map((a) => <tr key={a.id}><td>{names.paper(a.mock_id)}</td><td><span class={`badge ${a.submitted ? 'done' : 'running'}`}>{a.submitted ? (a.first ? 'Done' : 'Practice') : a.ends > d.now ? 'Going on now' : 'Time over'}</span></td><td>{a.submitted ? `${num(a.score)} of ${num(a.max)}` : ''}</td><td>{a.total ? `${a.right}, ${a.wrong}, ${a.total - a.right - a.wrong}` : ''}</td><td>{when(a.started)}</td><td>{a.submitted ? when(a.submitted) : ''}</td></tr>)}</tbody></table></div> : <p class="muted">No test started yet.</p>}</section>
      <section><h2>Payments</h2>{d.orders.length ? <PaymentRows rows={d.orders} done={s.retry} person={false} /> : <p class="muted">None yet.</p>}</section></>;
  }}</State>;
}

function Payments() {
  const names = useNames(), l = useList(api.payments, { status: '' });
  return <><h1>Payments</h1>
    <div class="filters"><label>Search<input id="a-q" type="search" placeholder="Name, email or UPI reference" value={l.text} onInput={(e) => l.setText(e.currentTarget.value)} /></label>
      <label>Status<select id="a-status" value={l.f.status} onChange={(e) => l.set({ status: e.currentTarget.value })}><option value="">All payments</option>{Object.entries(states).map(([k, n]) => <option key={k} value={k}>{n}</option>)}</select></label>
      <Busy class="btn ghost" run={async () => { const { rows } = await api.payments({ ...l.f, all: 1 }); download('payments', ['Student', 'Email', 'Amount (₹)', 'Mocks', 'UPI reference', 'Ordered', 'Approved', 'Status'], rows.map((o) => [o.name, o.contact, o.amount, o.mocks.map(names.paper).join('; '), o.utr, stamp(o.created), stamp(o.paid), states[o.status]])); }}>Download list</Busy></div>
    {l.f.status === 'created' && <p class="muted">These students opened the payment window but did not send a UPI reference.</p>}
    <State s={l.s}>{(d) => (d.rows.length ? <><p class="muted">{count(d.total, 'payment')}{l.f.status && `, ${money(d.amount)}`}</p><PaymentRows rows={d.rows} done={l.s.retry} /><Pages d={d} f={l.f} set={l.set} /></> : <p class="empty">{l.f.q || l.f.status ? 'No payment matches this.' : 'No payments yet.'}</p>)}</State></>;
}

function Reports() {
  const names = useNames(), s = useLoad(api.admin, []);
  return <State s={s}>{(d) => <><h1>Questions students reported</h1>{d.reports.length ? <ul class="mocks">{d.reports.map((r) => <li key={r.id}><div><strong>{r.reason}</strong><span>{r.text || r.question_id}{r.answer != null ? ` (our answer: ${r.answer})` : ''}</span><p class="muted"><Link to={['admin', 'students', String(r.user_id)]}>{r.name}</Link>, {names.paper(r.mock_id)}, {when(r.created)}</p></div><b /><Busy class="btn ghost" run={async () => { await api.closeReport(r.id); s.retry(); }}>Mark as handled</Busy></li>)}</ul> : <p class="muted">None open.</p>}
    {d.problems.length > 0 && <section><h2>Papers kept off the site</h2><ul>{d.problems.map((p) => <li key={p.file}><strong>{p.file}</strong>: {p.errors.slice(0, 5).join('; ')}</li>)}</ul></section>}</>}</State>;
}

function Settings() { const s = useLoad(api.settings, []); return <State s={s}>{(d) => <SettingsForm d={d} again={s.retry} />}</State>; }
function SettingsForm({ d, again }) {
  const app = useApp(), names = useNames(), [f, setF] = useState({ support: d.support, notice: d.notice }), [prices, setPrices] = useState(Object.fromEntries([...d.prices.map((p) => [p.exam, String(p.price)]), ...d.passes.map((p) => [p.id, String(p.price)])])), [msg, setMsg] = useState({});
  const save = (key, body, ok) => async () => { setMsg({}); try { await api.saveSettings(body); setMsg({ key, ok }); again(); app.reload().catch(() => {}); } catch (e) { setMsg({ key, err: e.message }); } };
  const Said = ({ k }) => (msg.key === k ? <p class={msg.err ? 'error' : 'muted'} role="status">{msg.err || msg.ok}</p> : null);
  const diff = (list, key) => Object.fromEntries(list.filter((p) => Number(prices[p[key]]) !== p.price).map((p) => [p[key], prices[p[key]].trim() === '' ? NaN : Number(prices[p[key]])])), changed = diff(d.prices, 'exam'), changedPass = diff(d.passes, 'id');
  const priceBox = (id, name) => <input id={`p-${id}`} class="price" aria-label={`Price for ${name}`} type="number" inputmode="numeric" min="1" max="9999" step="1" value={prices[id]} onInput={(e) => setPrices({ ...prices, [id]: e.currentTarget.value })} />;
  const field = (k, text, more) => <label>{text}<input id={`a-${k}`} value={f[k]} onInput={(e) => setF({ ...f, [k]: e.currentTarget.value })} {...more} /></label>;
  return <><h1>Prices and settings</h1><p class="muted">Changes go live at once. You do not need to publish the site again.</p>
    <section><h2>Price of a pass</h2><div class="scroll"><table class="data"><thead><tr><th>Pass</th><th>Full mocks in it</th><th>Price in ₹</th></tr></thead><tbody>{d.passes.map((p) => <tr key={p.id}><td>{names.pass({ exam_id: p.exam, kind: p.kind })}</td><td>{p.mocks}</td><td>{priceBox(p.id, names.pass({ exam_id: p.exam, kind: p.kind }))}</td></tr>)}</tbody></table></div><div class="row"><Busy class="btn" disabled={!Object.keys(changedPass).length} run={save('passes', { passes: changedPass }, 'Pass prices saved.')}>Save pass prices</Busy></div><Said k="passes" /></section>
    <section><h2>Price of one full mock</h2><div class="scroll"><table class="data"><thead><tr><th>Exam</th><th>Full mocks</th><th>Price in ₹</th></tr></thead><tbody>{d.prices.map((p) => <tr key={p.exam}><td>{names.exam(p.exam)}</td><td>{p.mocks}</td><td><input id={`p-${p.exam}`} class="price" aria-label={`Price for ${names.exam(p.exam)}`} type="number" inputmode="numeric" min="1" max="9999" step="1" value={prices[p.exam]} onInput={(e) => setPrices({ ...prices, [p.exam]: e.currentTarget.value })} /></td></tr>)}</tbody></table></div>
      <div class="row"><Busy class="btn" disabled={!Object.keys(changed).length} run={save('prices', { prices: changed }, 'Prices saved.')}>Save prices</Busy></div><Said k="prices" /></section>
    <section><h2>Support email</h2><p>Shown on the Contact, Privacy and other help pages. Everyone can see it.</p><div class="filters">{field('support', 'Email', { type: 'email', maxLength: 100, placeholder: 'help@example.com' })}<Busy class="btn" run={save('support', { support: f.support }, 'Support email saved.')}>Save</Busy></div><Said k="support" /></section>
    <section><h2>Message for everyone</h2><p>A short line at the top of every page, such as a new mock or a delay. Leave it empty to remove it.</p><div class="filters">{field('notice', 'Message', { maxLength: 200 })}<Busy class="btn" run={save('notice', { notice: f.notice }, 'Message saved.')}>Save</Busy></div><Said k="notice" /></section>
    <section><h2>Payments</h2><p>{d.paused ? 'New payments are closed. Students can still take the mocks they have.' : 'New payments are open.'}</p><div class="row"><Busy class="btn ghost" run={async () => { await save('paused', { paused: !d.paused }, 'Saved.')(); }}>{d.paused ? 'Open payments' : 'Close payments for now'}</Busy></div><Said k="paused" /></section></>;
}
