import { useState } from 'preact/hooks';
import { api } from '#api';
import { brand } from '../brand.js';
import { priceFor } from '../../../shared/engine.js';
import { calendarLink, count, go, localInput, paperName, rupees, useApp, when } from '../lib.jsx';
import { BRAND_COLOR } from '../themes.js';
import { AccountForm } from '../pages/account.jsx';
import { Busy, Dialog } from './parts.jsx';

/** Buying and booking: account if needed, then payment, then a time to sit the paper. */
export function Shop({ step, mocks, set }) {
  const app = useApp();
  const close = () => set(null);
  if (!app.me.user) return <Dialog title={api.open ? 'Sign in first' : 'First, your account'} onClose={close}>{!api.open && !app.google && <p>Your mocks and results are kept against your mobile number.</p>}<AccountForm done={() => {}} /></Dialog>;
  return step === 'pay' ? <Pay mocks={mocks} close={close} next={() => set({ step: 'plan', mocks: [mocks[0]], bought: mocks.length })} /> : <Plan mock={mocks[0]} close={close} />;
}

function Pay({ mocks, close, next }) {
  const app = useApp();
  const [err, setErr] = useState(''), [upi, setUpi] = useState(null);
  const left = mocks.filter((m) => !app.owns(m));
  const { full, amount } = priceFor(left.map((m) => m.price));
  if (upi) return <Upi order={upi} close={close} />;
  const pass = left[0]?.pass && left[0], exam = pass && app.exam(pass.exam_id);
  if (!left.length) return <Dialog title="You already own this" onClose={close}><button class="btn" onClick={next}>Choose a time</button></Dialog>;
  return <Dialog key="pay" title={pass ? paperName(exam, pass) : left.length > 1 ? `${left.length} full mocks` : 'Buy this mock'} onClose={close}>
    <ul class="bill">{left.map((m) => <li key={m.id}><span>{paperName(app.exam(m.exam_id), m)}</span><span>{rupees(m.price)}</span></li>)}
      {amount < full && <li><span>Bundle saving</span><span>−{rupees(full - amount)}</span></li>}
      <li class="sum"><span>Total</span><span>{rupees(amount)}</span></li></ul>
    <ul class="rules">{pass && <li>Every {exam.name} full mock and 5 topic tests a day, {pass.kind === 'final' ? `until the exam day, ${new Date(`${exam.exam_on.date}T12:00`).toLocaleDateString('en-IN', { day: 'numeric', month: 'long' })}` : 'for 6 months from the day your payment is approved'}. A mock you have opened by then stays open with its answers.</li>}<li>{pass ? 'The pass opens' : left.length > 1 ? 'The papers open' : 'The paper opens'} in <strong>{app.me.user.email || 'this account'}</strong>, on any device where you sign in with it.</li><li>A Deep report after {pass ? 'every' : left.length > 1 ? 'each' : 'the'} paper: why each mark was lost, and a 7-day repair plan. It stays in your account with the answers.</li><li>Your first sitting of a paper is the one that counts. After it you can practise it again, without a rank. The worked answers stay open.</li><li>One payment. It never renews by itself.</li></ul>
    {err && <p class="error" role="alert">{err}</p>}
    <div class="row">{app.payments ? <Busy class="btn" run={async () => {
      setErr('');
      try {
        const ok = await api.buy(left.map((m) => m.id), { user: app.me.user, title: left.length > 1 ? `${left.length} full mocks` : paperName(app.exam(left[0].exam_id), left[0]), color: BRAND_COLOR, brand: brand.name });
        if (ok?.upi) setUpi({ ...ok, pass: !!pass });
        else if (ok) { await app.refresh(); if (pass) { close(); go('exam', pass.exam_id); } else next(); }
      } catch (e) { setErr(e.message); app.refresh().catch(() => {}); }
    }}>Pay {rupees(amount)}</Busy> : <p class="error">{app.paused ? 'Payments are closed for a short time. Please try again later.' : 'Payments open soon.'}</p>}<button class="btn ghost" onClick={close}>Not now</button></div>
  </Dialog>;
}

/** Pay to the UPI ID or QR code, then send the reference number so the payment can be matched. */
function Upi({ order, close }) {
  const app = useApp();
  const [utr, setUtr] = useState(''), [err, setErr] = useState(''), [sent, setSent] = useState(false);
  if (sent) return <Dialog key="sent" title="We have your payment details" onClose={close}><p>We match each payment with our bank account by hand. Your {order.pass ? 'pass' : 'mock'} then opens in My mocks{app.me.user.email ? <>, in the account <strong>{app.me.user.email}</strong></> : ''}.</p><p>Reference number: <strong>{utr}</strong></p><div class="row"><button class="btn" onClick={() => { close(); go('my'); }}>Go to My mocks</button></div></Dialog>;
  return <Dialog key="upi" title="Pay by UPI" onClose={close}><div class="upi"><b>{rupees(order.amount / 100)}</b><img src={order.upi.qr} alt={`QR code to pay ${order.upi.name}`} /><p>Scan with any UPI app{order.upi.id ? <> or pay to <strong>{order.upi.id}</strong></> : ''}. Pay exactly {rupees(order.amount / 100)}.</p>{order.upi.link && <a class="btn ghost" href={order.upi.link}>Open my UPI app</a>}</div>
    <label>After paying, enter the 12-digit UPI reference number (UTR)<input id="utr" inputmode="numeric" autocomplete="off" maxLength="16" value={utr} onInput={(e) => setUtr(e.currentTarget.value)} /></label>
    {err && <p class="error" role="alert">{err}</p>}
    <div class="row"><Busy class="btn" disabled={utr.replace(/\s/g, '').length < 12} run={async () => { setErr(''); try { await api.sendUtr(order.id, utr); await app.refresh().catch(() => {}); setSent(true); } catch (e) { setErr(e.message); } }}>I have paid</Busy><button class="btn ghost" onClick={close}>Cancel</button></div></Dialog>;
}

function presets() {
  const at = (days, h) => { const d = new Date(); d.setDate(d.getDate() + days); d.setHours(h, 0, 0, 0); return d; };
  const sunday = (7 - new Date().getDay()) % 7 || 7;
  return [['Today, 5 am', at(0, 5)], ['Tomorrow, 5 am', at(1, 5)], ['Tonight, 8 pm', at(0, 20)], ['Tomorrow, 8 pm', at(1, 20)], [sunday === 1 ? null : 'Sunday, 10 am', at(sunday, 10)]].filter(([n, d]) => n && d > Date.now() + 600000);
}

function Plan({ mock, close }) {
  const app = useApp();
  const exam = app.exam(mock.exam_id);
  const saved = app.me.schedules[mock.id];
  const [v, setV] = useState(saved ? localInput(new Date(saved)) : ''), [err, setErr] = useState(''), [done, setDone] = useState(null);
  const picked = v ? new Date(v) : null;
  const name = paperName(exam, mock);
  if (done) return <Dialog key="done" title="Your slot is booked" onClose={close}>
    <p class="big-time">{when(done)}</p><p>{name}. Keep {mock.duration_min} minutes free, your phone away, and rough paper beside you.</p>
    <div class="row"><a class="btn" target="_blank" rel="noreferrer" href={calendarLink(name, done, mock.duration_min)}>Add to Google Calendar</a><button class="btn ghost" onClick={() => { close(); go('my'); }}>See my mocks</button></div></Dialog>;
  return <Dialog key="plan" title="When will you sit it?" onClose={close}>
    <p>{name}. {count(mock.questions, 'question')} in {mock.duration_min} minutes.</p>
    <div class="chips">{presets().map(([n, d]) => <button key={n} type="button" aria-pressed={v === localInput(d)} onClick={() => setV(localInput(d))}>{n}</button>)}</div>
    <label>Or pick your own time<input id="slot" type="datetime-local" value={v} min={localInput(new Date())} onInput={(e) => setV(e.currentTarget.value)} /></label>
    {err && <p class="error" role="alert">{err}</p>}
    <div class="row"><Busy class="btn" disabled={!picked} run={async () => {
      if (!(picked > Date.now())) return setErr('Pick a time that is still ahead.');
      try { await api.schedule(mock.id, picked.getTime()); await app.refresh(); setDone(picked.getTime()); } catch (e) { setErr(e.message); }
    }}>{saved ? 'Move my slot' : 'Book this slot'}</Busy><button class="btn ghost" onClick={() => { close(); app.sit(mock.id); }}>Start now</button></div>
  </Dialog>;
}
