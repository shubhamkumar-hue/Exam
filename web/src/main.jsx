import { render } from 'preact';
import { useCallback, useEffect, useMemo, useState } from 'preact/hooks';
import '@fontsource-variable/anek-latin/standard.css';
import '@fontsource-variable/anek-devanagari/wght.css';
import './styles.css';
import { api } from '#api';
import { App, go, href, Link, store, useRoute } from './lib.jsx';
import { Footer, Header, State } from './ui/parts.jsx';
import { Shop } from './ui/shop.jsx';
import { themeOf } from './themes.js';
import { Home, Exams, Category, Exam } from './pages/store.jsx';
import { Login, My, Mistakes, Help } from './pages/account.jsx';
import { Admin } from './pages/admin.jsx';
import { Comeback, Five, Proof, Today } from './pages/today.jsx';
import { Join, Road } from './pages/road.jsx';
import { passOf, passTitle } from '../../shared/pass.js';
import { Start } from './pages/start.jsx';
import { special } from '../../shared/coach.js';
import { Cart } from './pages/cart.jsx';
import { Leaders } from './pages/leaders.jsx';
import { Test } from './pages/test.jsx';
import { Result } from './pages/result.jsx';

const guest = { user: null, owned: [], cart: [], schedules: {}, attempts: [] };
const CART = 'pb-cart';
const unique = (a) => [...new Set(a)];
/** What was put in the cart before logging in moves into the account. */
async function loadMe() {
  const m = { ...guest, ...(await api.me()) }, here = store.get(CART) || [];
  if (!m.user) return { ...m, cart: here };
  const ref = store.get('pb-ref');
  if (ref && !api.preview) { store.del('pb-ref'); await api.claim(ref).catch(() => {}); }
  if (here.length) { m.cart = (await api.cart(unique([...m.cart, ...here]))).cart; store.del(CART); }
  return m;
}

function Site() {
  const route = useRoute();
  const [cat, setCat] = useState({ loading: true });
  const [me, setMe] = useState(guest);
  const [shop, setShop] = useState(null);

  const load = useCallback(() => { setCat({ loading: true }); Promise.all([api.catalogue(), loadMe()]).then(([c, m]) => { setMe(m); setCat({ data: c }); }, (error) => setCat({ error })); }, []);
  const refresh = useCallback(() => loadMe().then(setMe), []);
  useEffect(load, []);
  // The paper runs in its own window; this window catches up when it closes.
  useEffect(() => { const f = () => document.visibilityState === 'visible' && refresh().catch(() => {}); addEventListener('focus', f); return () => removeEventListener('focus', f); }, []);

  // While a payment is being checked, look again now and then, so the mock opens without a reload.
  const waiting = !!me.checking?.length;
  useEffect(() => { if (!waiting) return; const t = setInterval(() => document.visibilityState === 'visible' && refresh().catch(() => {}), 20000); return () => clearInterval(t); }, [waiting]);

  const value = useMemo(() => {
    const c = cat.data || { exams: [], mocks: [] };
    const exam = (id) => c.exams.find((e) => e.id === id), mock = (id) => c.mocks.find((m) => m.id === id) || special(id) || passMock(id) || undefined;
    function passMock(id) { const p = passOf(String(id)); return p ? { ...p, title: passTitle(p.kind), pass: true, price: c.passes?.find((x) => x.id === id)?.price ?? null } : null; }
    const setCart = async (ids) => {
      setMe((m) => ({ ...m, cart: ids }));
      if (!me.user) return store.set(CART, ids);
      try { await api.cart(ids); } catch { await refresh().catch(() => {}); }
    };
    const busy = new Set((me.checking || []).flatMap((o) => o.mocks));
    const cart = me.cart.map(mock).filter((m) => m && m.price > 0 && !me.owned.includes(m.id) && !busy.has(m.id));
    const ready = !!me.user && (!!me.target || !!me.user.admin);
    return {
      cart, addToCart: (mocks) => setCart(unique([...me.cart, ...mocks.map((m) => m.id)])), dropFromCart: (m) => setCart(me.cart.filter((x) => x !== m.id)),
      me, exams: c.exams, mocks: c.mocks, payments: c.payments, google: c.google, paused: c.paused, support: c.support, reload: () => api.catalogue().then((c) => setCat({ data: c })), exam, mock, refresh,
      themeFor: (mockId) => themeOf(exam(mock(mockId)?.exam_id)?.category),
      owns: (m) => m.free || me.owned.includes(m.id),
      // Account and exam come first. What they wanted to buy waits in the cart.
      passes: c.passes || [],
      // A pass is bought by itself, from the exam's page.
      buy(mocks) { if (!ready && mocks[0].pass) { store.set('pb-exam', mocks[0].exam_id); return go('signup', 'exam', mocks[0].exam_id); } if (ready) return setShop({ step: 'pay', mocks }); setCart(unique([...me.cart, ...mocks.map((m) => m.id)])); go('signup', 'cart'); },
      ready, sat: (id) => me.attempts.find((a) => a.mock_id === id && a.submitted && a.first) || me.attempts.find((a) => a.mock_id === id && a.submitted),
      plan: (m) => setShop({ step: 'plan', mocks: [m] }),
      sit(mockId) {
        if (!api.preview) {
          const w = window.open(href('test', mockId), 'exam', `popup,left=0,top=0,width=${screen.availWidth},height=${screen.availHeight}`);
          if (w) { w.focus(); return; }
        }
        go('test', mockId);
      },
      async signOut() { await api.logout(); await refresh(); go(); },
    };
  }, [cat, me]);

  const [page, a] = route;
  const bare = page === 'test';
  // Nobody gets past sign-up without choosing an exam: the plan, the papers and the gap all depend on it.
  const first = me.user && !me.target && !me.user.admin && page !== 'help' && page !== 'result';
  return <App.Provider value={value}>
    {!bare && <Header route={route} />}
    {!bare && cat.data?.notice && <p class="notice" role="status">{cat.data.notice}</p>}
    <State s={{ ...cat, retry: load }}>{() =>
      first || page === 'start' ? <Start /> : !page ? <Home /> : page === 'exams' ? <Exams /> : page === 'c' ? <Category id={a} /> : page === 'exam' ? <Exam id={a} key={a} /> :
      page === 'login' || page === 'signup' ? <Login key={page} isNew={page === 'signup'} back={route.slice(1)} /> : page === 'cart' ? <Cart /> : page === 'leaders' ? <Leaders /> : page === 'my' ? <My /> : page === 'mistakes' ? <Mistakes top={!api.plan ? null : <Comeback />} /> : page === 'today' ? <Today /> : page === 'five' ? <Five /> : page === 'proof' ? <Proof /> : page === 'road' ? <Road key={a} exam={a} /> : page === 'join' ? <Join code={a} /> :
      page === 'result' ? <Result id={a} key={a} /> : page === 'test' ? <Test mockId={a} key={a} /> : page === 'help' ? <Help page={a} /> :
      page === 'admin' && !me.user ? <main class="wrap pad narrow"><h1>Sign in to open this page</h1><Link class="btn" to={['login', ...route]}>Sign in</Link></main> : page === 'admin' && me.user.admin ? <Admin tab={route[1]} id={route[2]} /> : <main class="wrap pad narrow"><h1>Page not found</h1><p>The link may be old. Start again from the exam list.</p><button class="btn" onClick={() => go('exams')}>See all exams</button></main>}
    </State>
    {!bare && !cat.loading && <Footer />}
    {shop && <Shop {...shop} set={setShop} />}
  </App.Provider>;
}
if (!api.moved) render(<Site />, document.getElementById('app'));
