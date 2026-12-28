import { useRef, useState } from 'preact/hooks';
import { api } from '#api';
import { brand } from '../brand.js';
import { priceFor } from '../../../shared/engine.js';
import { calendarLink, count, go, localInput, paperName, rupees, useApp, when } from '../lib.jsx';
import { themeOf } from '../themes.js';
import { AccountForm } from '../pages/account.jsx';
import { Busy, Dialog } from './parts.jsx';

/** Buying and booking: account if needed, then payment, then a time to sit the paper. */
export function Shop({ step, mocks, set }) {
  const app = useApp();
  const close = () => set(null);
  if (!app.me.user) return <Dialog title="First, your account" onClose={close}><p>Your mocks and results are kept against your mobile number.</p><AccountForm done={() => {}} /></Dialog>;
  return step === 'pay' ? <Pay mocks={mocks} close={close} next={() => set({ step: 'plan', mocks: [mocks[0]], bought: mocks.length })} /> : <Plan mock={mocks[0]} close={close} />;
}

function Pay({ mocks, close, next }) {
  const app = useApp();
  const [err, setErr] = useState(''), [ask, setAsk] = useState(null);
  const answer = useRef();
  const left = mocks.filter((m) => !app.owns(m));
  const { full, amount } = priceFor(left.map((m) => m.price));
  const exam = app.exam(mocks[0].exam_id);
  const confirmTest = (sum) => new Promise((ok) => { answer.current = (v) => { setAsk(null); ok(v); }; setAsk(sum); });
  if (!left.length) return <Dialog title="You already own this" onClose={close}><button class="btn" onClick={next}>Choose a time</button></Dialog>;
  if (ask !== null) return <Dialog key="ask" title="Test payment" onClose={() => answer.current(false)}>
    <p>The site is in test mode, so no money moves. On the live site the UPI, card and net banking window opens here.</p>
    <div class="row"><button class="btn" onClick={() => answer.current(true)}>Complete test payment of {rupees(ask)}</button><button class="btn ghost" onClick={() => answer.current(false)}>Cancel</button></div></Dialog>;
  return <Dialog key="pay" title={left.length > 1 ? `${left.length} mocks for ${exam?.name}` : 'Buy this mock'} onClose={close}>
    <ul class="bill">{left.map((m) => <li key={m.id}><span>{paperName(exam, m)}</span><span>{rupees(m.price)}</span></li>)}
      {amount < full && <li><span>Bundle saving</span><span>−{rupees(full - amount)}</span></li>}
      <li class="sum"><span>Total</span><span>{rupees(amount)}</span></li></ul>
    <p class="muted">One payment, no subscription. You can sit the paper again as often as you like, and read the explanations any time.</p>
    {err && <p class="error" role="alert">{err}</p>}
    <div class="row">{app.payments ? <Busy class="btn" run={async () => {
      setErr('');
      try {
        const ok = await api.buy(left.map((m) => m.id), { user: app.me.user, title: exam?.name, color: themeOf(exam?.category).deep, brand: brand.name, confirmTest, amount });
        if (ok) { await app.refresh(); next(); }
      } catch (e) { setErr(e.message); app.refresh().catch(() => {}); }
    }}>Pay {rupees(amount)}</Busy> : <p class="error">Payments open soon.</p>}<button class="btn ghost" onClick={close}>Not now</button></div>
  </Dialog>;
}

function presets() {
  const at = (days, h) => { const d = new Date(); d.setDate(d.getDate() + days); d.setHours(h, 0, 0, 0); return d; };
  const sunday = (7 - new Date().getDay()) % 7 || 7;
  return [['Tonight, 8 pm', at(0, 20)], ['Tomorrow, 6 am', at(1, 6)], ['Tomorrow, 8 pm', at(1, 20)], [sunday === 1 ? null : 'Sunday, 10 am', at(sunday, 10)]].filter(([n, d]) => n && d > Date.now() + 600000);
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
