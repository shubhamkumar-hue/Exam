import { render } from 'preact';
import { useCallback, useEffect, useMemo, useState } from 'preact/hooks';
import '@fontsource-variable/anek-latin/standard.css';
import '@fontsource-variable/anek-devanagari/wght.css';
import './styles.css';
import { api } from '#api';
import { App, go, href, useRoute } from './lib.jsx';
import { Footer, Header, State } from './ui/parts.jsx';
import { Shop } from './ui/shop.jsx';
import { themeOf } from './themes.js';
import { Home, Exams, Category, Exam } from './pages/store.jsx';
import { Login, My, Mistakes, Help, Admin } from './pages/account.jsx';
import { Test } from './pages/test.jsx';
import { Result } from './pages/result.jsx';

const guest = { user: null, owned: [], schedules: {}, attempts: [] };

function Site() {
  const route = useRoute();
  const [cat, setCat] = useState({ loading: true });
  const [me, setMe] = useState(guest);
  const [shop, setShop] = useState(null);

  const load = useCallback(() => { setCat({ loading: true }); Promise.all([api.catalogue(), api.me()]).then(([c, m]) => { setMe({ ...guest, ...m }); setCat({ data: c }); }, (error) => setCat({ error })); }, []);
  const refresh = useCallback(() => api.me().then((m) => setMe({ ...guest, ...m })), []);
  useEffect(load, []);
  // The paper runs in its own window; this window catches up when it closes.
  useEffect(() => { const f = () => document.visibilityState === 'visible' && refresh().catch(() => {}); addEventListener('focus', f); return () => removeEventListener('focus', f); }, []);

  const value = useMemo(() => {
    const c = cat.data || { exams: [], mocks: [] };
    const exam = (id) => c.exams.find((e) => e.id === id), mock = (id) => c.mocks.find((m) => m.id === id);
    return {
      me, exams: c.exams, mocks: c.mocks, payments: c.payments, exam, mock, refresh,
      themeFor: (mockId) => themeOf(exam(mock(mockId)?.exam_id)?.category),
      owns: (m) => m.free || me.owned.includes(m.id),
      buy: (mocks) => setShop({ step: 'pay', mocks }), plan: (m) => setShop({ step: 'plan', mocks: [m] }),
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
  return <App.Provider value={value}>
    {api.demo && !bare && <p class="demo-bar">Demo site. No real payments. Please don't enter your real number or password.</p>}
    {!bare && <Header route={route} />}
    <State s={{ ...cat, retry: load }}>{() =>
      !page ? <Home /> : page === 'exams' ? <Exams /> : page === 'c' ? <Category id={a} /> : page === 'exam' ? <Exam id={a} key={a} /> :
      page === 'login' ? <Login back={route.slice(1)} /> : page === 'my' ? <My /> : page === 'mistakes' ? <Mistakes /> :
      page === 'result' ? <Result id={a} key={a} /> : page === 'test' ? <Test mockId={a} key={a} /> : page === 'help' ? <Help page={a} /> :
      page === 'admin' && me.user?.admin ? <Admin /> : <main class="wrap pad narrow"><h1>Page not found</h1><p>The link may be old. Start again from the exam list.</p><button class="btn" onClick={() => go('exams')}>See all exams</button></main>}
    </State>
    {!bare && !cat.loading && <Footer />}
    {shop && <Shop {...shop} set={setShop} />}
  </App.Provider>;
}
render(<Site />, document.getElementById('app'));
