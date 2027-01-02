import { createContext } from 'preact';
import { useContext, useEffect, useState } from 'preact/hooks';
import { api } from '#api';

const parse = () => (api.preview ? location.hash.slice(1).split('--') : location.pathname.slice(1).split('/')).map((s) => { try { return decodeURIComponent(s); } catch { return s; } }).filter(Boolean);
export const href = (...parts) => (api.preview ? `#${parts.length ? parts.join('--') : 'home'}` : `/${parts.map(encodeURIComponent).join('/')}`);
const listeners = new Set();
const tell = () => { const r = parse(); if (r[0] === 'home') r.shift(); listeners.forEach((f) => f(r)); };
export function go(...parts) {
  const u = href(...parts);
  if (api.preview) { if (location.hash === u) tell(); else location.hash = u; } else { history.pushState(null, '', u); tell(); }
  window.scrollTo(0, 0);
}
addEventListener('popstate', tell);
addEventListener('hashchange', () => { tell(); window.scrollTo(0, 0); });
export function useRoute() {
  const first = parse(); if (first[0] === 'home') first.shift();
  const [r, set] = useState(first);
  useEffect(() => { listeners.add(set); return () => listeners.delete(set); }, []);
  return r;
}
export function Link({ to = [], children, ...rest }) {
  return <a href={href(...to)} {...rest} onClick={(e) => { rest.onClick?.(e); if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.shiftKey || e.button) return; e.preventDefault(); go(...to); }}>{children}</a>;
}

export const App = createContext(null);
export const useApp = () => useContext(App);

/** Opens a paper, or the step that has to come before it: account, then exam. */
export const useSit = () => { const app = useApp(); return (m) => { if (app.ready) return app.sit(m.id); store.set('pb-exam', m.exam_id); go('signup'); }; };
export const rupees = (n) => (n === 0 ? 'Free' : `₹${Number(n).toLocaleString('en-IN')}`);
export const num = (n) => Number(n).toLocaleString('en-IN', { maximumFractionDigits: 2 });
export const clock = (s) => { s = Math.max(0, Math.floor(s)); const h = Math.floor(s / 3600), p = (x) => String(x).padStart(2, '0'); return `${h ? `${h}:` : ''}${p(Math.floor((s % 3600) / 60))}:${p(s % 60)}`; };
export const spell = (s) => (s < 60 ? `${Math.round(s)} sec` : `${Math.floor(s / 60)} min${s % 60 >= 1 ? ` ${Math.round(s % 60)} sec` : ''}`);
export const when = (t) => new Date(t).toLocaleString('en-IN', { weekday: 'short', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });
export const letter = (i) => 'ABCDEFGH'[i];
export const count = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;
export const localInput = (d) => { const p = (x) => String(x).padStart(2, '0'); return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`; };

/** "SSC CGL Tier 1, Full Mock 1", even when the title already starts with the exam's name. */
export const shortTitle = (exam, m) => (exam && m.title.startsWith(exam.name) ? m.title.slice(exam.name.length).replace(/^[\s,:.\-–]+/, '') || m.title : m.title);
export const paperName = (exam, m) => (exam ? `${exam.name}, ${shortTitle(exam, m)}` : m.title);

/** The student's language when we have it, otherwise the one we do have. */
/** For pages opened without logging in. */
export const say = (t, lang) => (t == null ? '' : typeof t === 'string' ? t : t[lang] || t.en || t.hi || '');
export function useTick(ms = 1000) { const [, set] = useState(0); useEffect(() => { const i = setInterval(() => set((n) => n + 1), ms); return () => clearInterval(i); }, [ms]); }
export function useLoad(fn, deps) {
  const [s, set] = useState({ loading: true });
  const run = () => { let live = true; set((o) => (o.data ? o : { loading: true })); fn().then((data) => live && set({ data, at: Date.now() }), (error) => live && set({ error })); return () => { live = false; }; };
  useEffect(run, deps);
  return { ...s, retry: run };
}
export const store = {
  get(k) { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} },
  del(k) { try { localStorage.removeItem(k); } catch {} },
};
export const calendarLink = (title, at, min) => {
  const f = (t) => new Date(t).toISOString().replace(/[-:]|\.\d+/g, '');
  return `https://calendar.google.com/calendar/render?action=TEMPLATE&text=${encodeURIComponent(title)}&dates=${f(at)}/${f(at + min * 60000)}`;
};
