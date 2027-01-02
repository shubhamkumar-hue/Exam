// Runs the whole site inside one browser, with no server and no money: the private preview, and the open site on GitHub Pages.
import { allQuestions, attemptLength, buildResult, checkMock, cleanState, mark, publicPaper, sectionWindows, withExamRules } from '../../../shared/engine.js';
import { gapTo, guessReport, special } from '../../../shared/coach.js';
import { feedback, streak, summary } from '../../../shared/progress.js';
import { browserPlan } from './plan.js';
import { brand } from '../brand.js';

const open = import.meta.env.MODE === 'demo';
const KEY = open ? 'paanch-baje-open-1' : 'paanch-baje-preview-1';
const fresh = () => ({ user: null, owned: [], schedules: {}, attempts: [] });
let mem = fresh();
try { mem = { ...mem, ...JSON.parse(localStorage.getItem(KEY) || '{}') }; } catch {}
const keep = () => { try { localStorage.setItem(KEY, JSON.stringify(mem)); } catch {} };
/** Two students on one device each have their own papers, plan and cart, kept by email. Signing in swaps them. */
const spot = (email) => `${KEY}:${email}`;
function enter(name, email) {
  const id = email.trim().toLowerCase(), old = mem.user;
  if (old?.email === id) { old.name = name; return keep(); }
  // Work done here before sign-up asked for an email goes to the first sign-up with the same name.
  const mine = old && !old.email && old.name.trim().toLowerCase() === name.trim().toLowerCase();
  if (!mine) {
    if (old?.email) leave();
    let saved = null;
    try { saved = JSON.parse(localStorage.getItem(spot(id))); } catch {}
    for (const k of Object.keys(mem)) delete mem[k];
    Object.assign(mem, fresh(), { reviews: null, journeys: {}, drills: [] }, saved);
  }
  mem.user = { name: mem.user?.name || name.trim(), email: id }; keep();
}
function leave() {
  if (mem.user?.email) try { localStorage.setItem(spot(mem.user.email), JSON.stringify(mem)); } catch {}
  for (const k of Object.keys(mem)) delete mem[k];
  Object.assign(mem, fresh(), { reviews: null, journeys: {}, drills: [] }); keep();
}
/** The GitHub address only passes people on to the real site, to the same page. */
const moved = open && /\.github\.io$/.test(location.hostname);
if (moved) {
  const to = location.hash.slice(1).split('--').filter((x) => x && x !== 'home');
  // Results and half-done papers were kept in this browser only, so their addresses mean nothing there.
  location.replace(`${brand.site}/${to[0] === 'result' ? '' : to.join('/')}${to[0] === 'cart' && mem.cart?.length ? `?add=${mem.cart.join(',')}` : ''}`);
}
const signedIn = () => (open ? (mem.user?.email ? mem.user : null) : mem.user);
let content;
async function load() {
  if (!content) content = fetch('./content.json').then((r) => { if (!r.ok) throw new Error('The question sets did not load. Please reload.'); return r.json(); }).catch((e) => { content = null; throw e; });
  return content;
}
const find = async (id) => { const c = await load(); if (open && special(id)) { const m = await plan.paper(id); return withExamRules(m, c.exams.find((e) => e.id === m.exam_id)); } const m = c.mocks.find((x) => x.id === id); if (!m) throw new Error('This mock is not available.'); return withExamRules(m, c.exams.find((e) => e.id === m.exam_id)); };
const attempt = (id) => { const a = mem.attempts.find((x) => x.id === id); if (!a) throw new Error('Attempt not found.'); return a; };
const finish = (a, m, now) => { const r = mark(m, a.state.answers, a.state.times); Object.assign(a, { submitted: Math.min(now, a.ends), score: r.score, max: r.max }); plan?.after(a, m, r); keep(); };

/** This browser's marked papers, newest first. */
async function rows() {
  const out = [];
  for (const a of mem.attempts.filter((x) => x.submitted)) { const m = await find(a.mock_id).catch(() => null); if (m) out.push({ id: a.id, mock_id: a.mock_id, ...summary(m, mark(m, a.state.answers, a.state.times), a) }); }
  return out.sort((a, b) => b.submitted - a.submitted);
}
/** The daily plan runs on the open site, from its own question packs. */
const plan = open ? browserPlan({ mem, keep, find, rows, exam: async (id) => (await load()).exams.find((e) => e.id === id) }) : null;

export const api = {
  preview: true,
  moved,
  plan: open,
  ...(plan && { daily: plan.daily, journey: plan.journey, drill: plan.drill, reviews: plan.reviews, review: plan.review, async proof() { return { finished: 0, started: 0, needed: 30 }; } }),
  // The open site has free sets only. Sign-in is a name kept in the student's own browser, until the real site has an address.
  open,
  /** The address of the real site, once it has one. The cart is paid for there. */
  site: (import.meta.env.VITE_SITE_URL || '').replace(/\/$/, ''),
  async catalogue() {
    const c = await load();
    const mocks = c.mocks.filter((m) => !checkMock(m, c.exams).length);
    // Full mocks are listed with their price. Their questions are never in this file.
    const listed = (c.listed || []).map((m) => ({ ...m, price: c.exams.find((e) => e.id === m.exam_id)?.price_inr ?? null }));
    return { payments: open ? null : 'preview', google: open ? import.meta.env.VITE_GOOGLE_CLIENT_ID || null : null, exams: c.exams, mocks: mocks.map((m) => ({
      id: m.id, exam_id: m.exam_id, title: m.title, languages: m.languages, duration_min: m.duration_min, free: !!m.free, sample: !!m.sample, mix: m.mix, leaves_out: m.leaves_out || undefined,
      questions: allQuestions(m).length, marks: allQuestions(m).reduce((n, q) => n + q.marks, 0),
      price: m.free ? 0 : c.exams.find((e) => e.id === m.exam_id)?.price_inr ?? null })).concat(listed) };
  },
  async me() {
    for (const a of mem.attempts) if (!a.submitted && a.ends < Date.now()) { try { finish(a, await find(a.mock_id), a.ends); } catch {} }
    return { user: open && api.site ? null : signedIn(), owned: mem.owned, cart: mem.cart || [], schedules: mem.schedules, target: mem.target || null, now: Date.now(), attempts: mem.attempts.map(({ state, ...a }) => a).sort((a, b) => b.started - a.started) };
  },
  async register({ name, mobile, email }) { if (open) return enter(String(name), String(email)); mem.user = { name: String(name).trim() || 'Student', ...(!open && { mobile: String(mobile) }) }; keep(); },
  async login({ mobile }) { mem.user = { name: mem.user?.name || 'Student', mobile: String(mobile) }; keep(); },
  /** With no server, Google's token only gives the name to show. Nothing private depends on it. */
  async google(token) { const body = JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0)))); if (open) enter(body.name || 'Student', body.email || 'student'); else { mem.user = { name: body.name || 'Student' }; keep(); } },
  async profile({ name }) { if (name) mem.user.name = String(name).trim(); keep(); },
  async progress() { const list = await rows(); return { rows: list, streak: streak(list) }; },
  async target({ exam, category, marks }) { mem.target = { exam_id: exam, category: category || null, marks: marks ?? null }; keep(); return { target: mem.target }; },
  async today() { if (plan) return plan.today(); const list = await rows(), c = await load(), e = mem.target && c.exams.find((x) => x.id === mem.target.exam_id); return { target: e ? mem.target : null, now: Date.now(), streak: streak(list), ...(e && { gap: gapTo(e, list, mem.target) }) }; },
  async logout() { if (open) leave(); else { mem.user = null; keep(); } },
  async buy(mocks) {
    mem.owned = [...new Set([...mocks, ...mem.owned])]; keep();
    return true;
  },
  async cart(mocks) { mem.cart = mocks; keep(); return { cart: mocks }; },
  async schedule(mock, at) { if (at === null) delete mem.schedules[mock]; else mem.schedules[mock] = at; keep(); },
  async cover(id) {
    plan?.gate(id);
    const m = await find(id), p = publicPaper(m);
    return { ...p, done: mem.attempts.some((a) => a.mock_id === id && !a.submitted && a.ends > Date.now()) ? null : mem.attempts.find((a) => a.mock_id === id && a.submitted)?.id || null, resume: mem.attempts.some((a) => a.mock_id === id && !a.submitted && a.ends > Date.now()), sections: p.sections.map(({ questions, groups, ...s }) => ({ ...s, count: questions.length, marks: [...new Set(questions.map((q) => q.marks))], negative: [...new Set(questions.map((q) => q.negative))], numeric: questions.some((q) => q.type === 'numeric') })) };
  },
  async start(id) {
    plan?.gate(id); await plan?.ready();
    const m = await find(id), now = Date.now();
    let a = mem.attempts.find((x) => x.mock_id === id && !x.submitted);
    if (a && a.ends <= now) { finish(a, m, a.ends); a = null; }
    if (!a) {
      if (mem.attempts.some((x) => x.mock_id === id)) throw new Error('You have already taken this paper. Each paper can be taken once. Your result and the answers are in My mocks.');
      a = { id: `p${now}`, mock_id: id, started: now, ends: now + attemptLength(m), submitted: null, state: cleanState(m), first: !mem.attempts.some((x) => x.mock_id === id), ...(plan?.liveNow(id, now) && !mem.attempts.some((x) => x.mock_id === id) && { live: true }) };
      mem.attempts.push(a); delete mem.schedules[id]; keep();
    }
    return { id: a.id, started: a.started, ends: a.ends, now, state: cleanState(m, a.state), windows: sectionWindows(m), paper: publicPaper(m) };
  },
  async save(id, state) { const a = attempt(id); if (a.submitted) return { closed: true }; a.state = cleanState(await find(a.mock_id), state); keep(); return { ok: true, now: Date.now() }; },
  async submit(id, state) { const a = attempt(id), m = await find(a.mock_id); if (!a.submitted) { a.state = cleanState(m, state); finish(a, m, Date.now()); } return { id }; },
  async result(id) { const a = attempt(id); const m = await find(a.mock_id), before = (await rows()).filter((x) => x.exam_id === m.exam_id && x.submitted < a.submitted);
    return buildResult(m, a, { standing: null, guess: guessReport(m, mark(m, a.state.answers, a.state.times), a.state.sure), feedback: feedback({ marks: mark(m, a.state.answers, a.state.times), minutes: m.duration_min, skip: m.skip_option?.text.en, before }) }); },
  async mistakes() {
    const seen = new Set(), items = [];
    for (const a of mem.attempts.filter((x) => x.submitted).sort((x, y) => y.submitted - x.submitted)) {
      const m = await find(a.mock_id).catch(() => null);
      if (!m) continue;
      const st = new Map(mark(m, a.state.answers).questions.map((q) => [q.id, q.status]));
      for (const q of allQuestions(m)) {
        if (seen.has(q.id) || !['right', 'wrong'].includes(st.get(q.id))) continue;
        seen.add(q.id);
        const s = m.sections[q.sectionIndex];
        if (st.get(q.id) === 'wrong') items.push({ mock_id: m.id, exam_id: m.exam_id, section: s.name, your: a.state.answers[q.id], question: q, group: (s.groups || []).find((g) => g.id === q.group_id) || null });
      }
    }
    return { items };
  },
  async report() {},
};
