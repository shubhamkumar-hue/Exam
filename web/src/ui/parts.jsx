import { useEffect, useRef, useState } from 'preact/hooks';
import { say, useApp, Link } from '../lib.jsx';
import { brand } from '../brand.js';
import { api } from '#api';

export function Text({ t, lang, class: c = '' }) { return <div class={`txt ${c}`} lang={t?.[lang] ? lang : undefined}>{say(t, lang)}</div>; }
/** Drawings are shown as images, so nothing inside them can run. */
export const Figure = ({ svg }) => (svg ? <img class="figure" alt="Figure for this question" src={`data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`} /> : null);
export function Table({ table, lang }) {
  if (!table) return null;
  return <div class="scroll"><table class="data"><thead><tr>{table.headers.map((h, i) => <th key={i}>{say(h, lang)}</th>)}</tr></thead><tbody>{table.rows.map((r, i) => <tr key={i}>{r.map((c, j) => <td key={j}>{say(c, lang)}</td>)}</tr>)}</tbody></table></div>;
}
export function Group({ g, lang }) {
  if (!g) return null;
  return <div class="group">{g.title && <strong>{say(g.title, lang)}</strong>}<Text t={g.text} lang={lang} /><Table table={g.table} lang={lang} /><Figure svg={g.svg} /></div>;
}
export function LangSwitch({ langs, lang, set }) {
  if (!langs || langs.length < 2) return null;
  return <div class="seg" role="group" aria-label="Language">{[['en', 'English'], ['hi', 'हिंदी']].map(([k, n]) => <button key={k} type="button" aria-pressed={lang === k} onClick={() => set(k)}>{n}</button>)}</div>;
}

export function Dialog({ title, onClose, children, wide }) {
  const ref = useRef();
  useEffect(() => { const d = ref.current; d.showModal(); return () => d.open && d.close(); }, []);
  return <dialog ref={ref} class={wide ? 'wide' : ''} aria-label={title} onCancel={(e) => { e.preventDefault(); onClose?.(); }} onClick={(e) => e.target === ref.current && onClose?.()}><div class="dialog-in"><h2>{title}</h2>{children}</div></dialog>;
}

export function Busy({ run, children, ...rest }) {
  const [busy, set] = useState(false);
  return <button type="button" {...rest} disabled={busy || rest.disabled} onClick={async (e) => { set(true); try { await run(e); } finally { set(false); } }}>{busy ? 'Please wait' : children}</button>;
}

export function State({ s, children }) {
  if (s.loading) return <main class="wrap pad"><p class="muted" role="status">Loading</p></main>;
  if (s.error) return <main class="wrap pad narrow"><h1>This did not load</h1><p>{s.error.message}</p><button class="btn" onClick={s.retry}>Try again</button></main>;
  return children(s.data);
}

/** The sun, at five o'clock. */
export function Mark() { return <svg viewBox="0 0 32 32" width="32" height="32" aria-hidden="true"><circle cx="16" cy="16" r="15" fill="#ffd98f" /><path d="M16 6v10l5 8.6" fill="none" stroke="#8a4526" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" /></svg>; }

export function Header({ route }) {
  const { me, cart, google } = useApp();
  const on = (k) => (route[0] === k ? 'page' : undefined);
  return <header class="top"><div class="wrap">
    <Link class="logo" to={[]}><Mark /><span>{brand.name}</span></Link>
    <nav aria-label="Main">
      {me.user && <Link to={['today']} aria-current={on('today')}>Today</Link>}
      <Link class={me.user && !me.user.admin ? '' : 'nav-exams'} to={['exams']} aria-current={on('exams')}>Exams</Link>
      <Link class="nav-board" to={['five']} aria-current={on('five')}>5 AM test</Link>
      <Link class="nav-board" to={['leaders']} aria-current={on('leaders')}>Leaderboard</Link>
      {me.user && <Link class="nav-my" to={['my']} aria-current={on('my')}>My mocks</Link>}
      {me.user?.admin && <Link to={['admin']} aria-current={on('admin')}>Admin</Link>}
      <Link class="cart-link" to={['cart']} aria-current={on('cart')} aria-label={`Cart, ${cart.length} ${cart.length === 1 ? 'mock' : 'mocks'}`}><svg viewBox="0 0 24 24" width="25" height="25" aria-hidden="true"><path d="M3 4h2.4l2.3 11h10.2l2.1-8H6.4" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" /><circle cx="9" cy="19.5" r="1.6" fill="currentColor" /><circle cx="16.5" cy="19.5" r="1.6" fill="currentColor" /></svg>{cart.length > 0 && <b>{cart.length}</b>}</Link>
      {me.user ? <Account key={route.join('/')} /> : <><Link to={['login']} aria-current={on('login')}>Sign in</Link><Link class="btn small" to={['signup']}>Sign up</Link></>}
    </nav></div></header>;
}

/** Who is signed in, and the way out. */
function Account() {
  const { me, signOut } = useApp(), box = useRef();
  useEffect(() => {
    const shut = (e) => { if (box.current?.open && (e.type === 'keydown' ? e.key === 'Escape' : !box.current.contains(e.target))) { box.current.open = false; if (e.type === 'keydown') box.current.firstChild.focus(); } };
    addEventListener('click', shut); addEventListener('keydown', shut);
    return () => { removeEventListener('click', shut); removeEventListener('keydown', shut); };
  }, []);
  return <details class="who" ref={box}><summary aria-label="Your account">{(me.user.name || '?').trim().charAt(0).toUpperCase()}</summary><div>
    <p><strong>{me.user.name}</strong>{me.user.email && <span>{me.user.email}</span>}</p>
    <Link to={['my']}>My mocks</Link>{!api.preview && <Link to={['road']}>Mock se joining tak</Link>}<Link to={['mistakes']}>Mistakes</Link><Link to={['leaders']}>Leaderboard</Link><button type="button" onClick={signOut}>Log out</button></div></details>;
}

export function Footer() {
  const { signOut, me } = useApp();
  return <footer><div class="wrap">
    <div><strong class="logo-text">{brand.name}</strong><p>{brand.line}.</p></div>
    <nav aria-label="Footer"><Link to={['exams']}>All exams</Link><Link to={['five']}>5 AM test</Link><Link to={['leaders']}>Leaderboard</Link>{me.user && <Link to={['mistakes']}>Mistakes</Link>}{!api.preview && <Link to={['road']}>Mock se joining tak</Link>}<Link to={['proof']}>Does it work?</Link><Link to={['help', 'how']}>How it works</Link>{!api.open && <Link to={['help', 'refunds']}>Refunds</Link>}<Link to={['help', 'terms']}>Terms</Link><Link to={['help', 'privacy']}>Privacy</Link>{!api.open && <Link to={['help', 'contact']}>Contact</Link>}{me.user ? <button class="link" onClick={signOut}>Log out</button> : <><Link to={['login']}>Sign in</Link><Link to={['signup']}>Sign up</Link></>}</nav>
    <p class="fine">Independent practice papers. Not connected with IBPS, SBI, SSC, the Railways, the Armed Forces, any Public Service Commission, the Consortium of NLUs or the IIMs.{api.open ? ' Your answers and results stay in this browser.' : api.preview && ' This is a preview: no money is taken, and what you do stays in this browser.'}</p>
  </div></footer>;
}
