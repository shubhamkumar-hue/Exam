import { useEffect } from 'preact/hooks';
import { api } from '#api';
import { count, Link, paperName, rupees, useApp } from '../lib.jsx';
import { themeStyle } from '../themes.js';
import { BUNDLE_MIN, BUNDLE_OFF, priceFor } from '../../../shared/engine.js';
import { AddButton, perQuestion } from './store.jsx';

/** Everything picked so far, with the pack discount worked out by the same rule the server charges by. */
export function Cart() {
  const app = useApp(), { cart } = app;
  // A cart filled on the open site arrives in the address.
  useEffect(() => {
    const ids = new URLSearchParams(location.search).get('add')?.split(',') || [], mocks = ids.map(app.mock).filter((m) => m?.price > 0);
    if (!ids.length) return;
    history.replaceState(null, '', location.pathname + location.hash);
    if (mocks.length) app.addToCart(mocks);
  }, []);
  const { full, amount } = priceFor(cart.map((m) => m.price)), short = BUNDLE_MIN - cart.length;
  const more = app.mocks.filter((m) => m.price > 0 && !app.owns(m) && !cart.includes(m) && !app.me.checking?.some((o) => o.mocks.includes(m.id)));
  const near = [...more].sort((a, b) => cat(b) - cat(a) || a.price - b.price).slice(0, 3);
  function cat(m) { const c = app.exam(m.exam_id)?.category; return cart.some((x) => app.exam(x.exam_id)?.category === c) ? 1 : 0; }
  if (!cart.length) return <main class="wrap pad narrow"><h1>Your cart is empty</h1><p>Pick a full mock to sit the whole paper with the real clock. Or start with the free Day 1 test.</p><Link class="btn" to={['exams']}>Choose an exam</Link></main>;
  // When one exam's mocks cost close to its pass, the student should know.
  const better = app.passes.map((p) => ({ p, list: cart.filter((m) => m.exam_id === p.exam_id) })).filter((x) => x.list.length >= 2).sort((a, b) => b.list.length - a.list.length || a.p.price - b.p.price)[0];
  // What the mock that completes a pack really adds to the bill.
  const next = short === 1 && near[0], withNext = next && priceFor([...cart, next].map((m) => m.price)).amount;
  return <main class="wrap pad"><h1>Your cart</h1>{better && <div class="count better"><div><strong>{rupees(better.p.price)} opens all {better.p.mocks} {app.exam(better.p.exam_id).name} full mocks</strong><span>You have {better.list.length} of them here for {rupees(priceFor(better.list.map((m) => m.price)).amount)}.</span></div><Link class="btn" to={['exam', better.p.exam_id]}>See the pass</Link></div>}<div class="cartrow"><section>
    <ul class="mocks lines">{cart.map((m) => <li key={m.id} style={themeStyle(app.exam(m.exam_id)?.category)}><div><strong><i class="swatch" />{paperName(app.exam(m.exam_id), m)}</strong><span>{count(m.questions, 'question')}, {m.duration_min} minutes</span></div><b>{rupees(m.price)}</b><button class="link" onClick={() => app.dropFromCart(m)} aria-label={`Remove ${paperName(app.exam(m.exam_id), m)}`}>Remove</button></li>)}</ul>
  </section>
  <aside class="total"><h2>Total</h2><ul class="bill"><li><span>{count(cart.length, 'full mock')}</span><span>{rupees(full)}</span></li>{full > amount && <li class="saved"><span>Pack saving</span><span>−{rupees(full - amount)}</span></li>}<li class="sum"><span>You pay</span><span>{rupees(amount)}</span></li></ul>
    <p class="muted">{perQuestion(amount, cart.reduce((n, m) => n + m.questions, 0))}. Pay once by UPI, no subscription. Your first sitting counts, then you can practise again.</p>
    {!api.open ? <button class="btn" onClick={() => app.buy(cart)}>{app.me.user ? `Pay ${rupees(amount)}` : 'Sign up to pay'}</button> : api.site ? <a class="btn" href={`${api.site}/cart?add=${cart.map((m) => m.id).join(',')}`}>Create account and pay {rupees(amount)}</a> : <p class="opens">UPI payment opens here soon. Your cart is saved in this browser until then.</p>}
  </aside>
    {near.length > 0 && <div class="more"><h2>{short > 0 ? `Add ${short} more and ${BUNDLE_OFF * 100}% comes off everything` : 'Add another at 20% off'}</h2>
      <ul class="mocks lines">{near.map((m) => <li key={m.id}><div><strong>{paperName(app.exam(m.exam_id), m)}</strong><span>{count(m.questions, 'question')}, {m.duration_min} minutes</span></div><b>{rupees(m.price)}</b><AddButton small mocks={[m]} /></li>)}</ul>
      {next && <p class="muted">With {paperName(app.exam(next.exam_id), next)}, your total goes from {rupees(amount)} to {rupees(withNext)}.</p>}</div>}</div></main>;
}
