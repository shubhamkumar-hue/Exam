import { useEffect, useState } from 'preact/hooks';
import { api } from '#api';
import { BOARD, points, topicTable } from '../../../shared/progress.js';
import { count, Link, num, store, useApp, useLoad } from '../lib.jsx';
import { State } from '../ui/parts.jsx';

const Rules = () => <details class="rules"><summary>How points work</summary><ul>
  <li><strong>{BOARD.marksShare} points for marks:</strong> your average over your latest {BOARD.latest} papers. Longer papers weigh more.</li>
  <li><strong>{100 - BOARD.marksShare} points for practice:</strong> one day with a paper brings {num((100 - BOARD.marksShare) / BOARD.fullPractice)} points, up to {BOARD.fullPractice} days in the last {BOARD.days}.</li>
  <li>You join the board after {BOARD.minPapers} papers. Only the first sitting of a paper counts, with at least 40% of it answered.</li>
  <li>Others see your first name and one initial, never your email or your answers.</li></ul></details>;

export function Leaders() {
  const app = useApp(), [pick, setPick] = useState(() => store.get('pb-board') || []);
  const chosen = pick.filter((id) => app.exam(id));
  const s = useLoad(() => (app.me.user && !api.open ? api.leaders(chosen) : Promise.resolve(null)), [chosen.join(), !!app.me.user, app.me.user?.hidden]);
  useEffect(() => store.set('pb-board', pick), [pick]);
  if (api.open) return <main class="wrap pad read"><h1>Leaderboard</h1><p>The leaderboard opens when student accounts open here. Until then, your own progress is on My mocks.</p><Rules /></main>;
  if (!app.me.user) return <main class="wrap pad narrow"><h1>Leaderboard</h1><p>Sign in to see where you stand.</p><Link class="btn" to={['login', 'leaders']}>Sign in</Link></main>;
  const flip = (id) => setPick(chosen.includes(id) ? chosen.filter((x) => x !== id) : [...chosen, id]);
  return <main class="wrap pad"><h1>Leaderboard</h1><p class="lead board-lead">The last {BOARD.days} days. Regular practice counts, along with marks. Choose one exam or several.</p>
    <div class="chips" role="group" aria-label="Exams on the board"><button aria-pressed={!chosen.length} onClick={() => setPick([])}>All exams</button>{app.exams.map((e) => <button key={e.id} aria-pressed={chosen.includes(e.id)} onClick={() => flip(e.id)}>{e.name}</button>)}</div>
    <State s={s}>{(d) => <>
      <section class="mine"><div><strong>{d.me.rank ? `You are number ${num(d.me.rank)} of ${num(d.total)}` : app.me.user.hidden ? 'You are hidden from the board' : app.me.user.admin ? 'Admin accounts are not ranked' : 'You are not on the board yet'}</strong>
        <span>{d.me.points === null ? `${count(BOARD.minPapers - d.me.papers, 'more paper')} to join. ` : `${num(d.me.points)} points. `}{count(d.me.papers, 'paper')} on {count(d.me.days, 'day')}{d.me.papers ? `, ${num(d.me.marks)}% average marks` : ''}.</span></div>
        <button class="btn ghost small" onClick={async () => { await api.profile({ hidden: !app.me.user.hidden }); await app.refresh(); }}>{app.me.user.hidden ? 'Show me on the board' : 'Hide me'}</button></section>
      {d.top.length ? <table class="data board"><thead><tr><th>Rank</th><th>Student</th><th>Points</th><th>Average marks</th><th>Days practised</th></tr></thead><tbody>{d.top.map((x) => <tr key={x.rank + x.name + x.points + x.papers} class={x.me ? 'me' : ''}><td>{x.rank}</td><td>{x.name}{x.me ? ' (you)' : ''}</td><td><b>{num(x.points)}</b></td><td>{num(x.marks)}%</td><td>{x.days}</td></tr>)}</tbody></table> : <div class="empty"><p>Nobody has finished {BOARD.minPapers} papers here yet. The first name on this board can be yours.</p><Link class="btn" to={['exams']}>Choose an exam</Link></div>}
    </>}</State><Rules /></main>;
}

/** A student's own progress. Nobody else can open it. */
export function Progress() {
  const app = useApp(), s = useLoad(api.progress, [app.me.attempts.length]), [exam, setExam] = useState('');
  if (!s.data?.rows.length) return null;
  const { streak } = s.data, rows = s.data.rows.filter((x) => !/^drill-/.test(x.mock_id || '')), ids = [...new Set(rows.map((x) => x.exam_id))].filter(app.exam), id = ids.includes(exam) ? exam : ids[0], mine = rows.filter((x) => x.exam_id === id);
  const line = mine.slice(0, 12).reverse(), topics = topicTable(mine).filter((t) => t.total >= 3), p = points(mine);
  return <section class="progress"><h2>Your progress</h2><p class="muted">Only you can see this. {streak > 1 ? `You have practised ${streak} days in a row.` : 'Practise tomorrow too, to start a streak.'}</p>
    {ids.length > 1 && <div class="chips">{ids.map((x) => <button key={x} aria-pressed={x === id} onClick={() => setExam(x)}>{app.exam(x).name}</button>)}</div>}
    <div class="progress-grid"><div><h3>Marks, paper by paper</h3><ol class="trend">{line.map((x, i) => <li key={x.submitted}><span class="trend-n">{Math.round(x.pct)}%</span><i style={{ height: `${Math.max(3, x.pct)}%` }} class={i === line.length - 1 ? 'now' : ''} /></li>)}</ol><p class="muted">{p.papers ? `${count(p.papers, 'counted paper')} in ${BOARD.days} days, average ${num(p.marks)}%.` : `${count(mine.length, 'paper')} in all.`}</p></div>
      {topics.length > 0 && <div><h3>Weakest topics</h3><ul class="fix">{topics.slice(0, 4).map((t) => <li key={t.topic}><strong>{t.topic}</strong><span>{t.right} of {t.total} right</span></li>)}</ul></div>}</div></section>;
}
