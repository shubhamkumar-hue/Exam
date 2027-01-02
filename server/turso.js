// Talks to a Turso database (SQLite over the web) with the same calls as node:sqlite, so the rest of the server does not change.
// Those calls wait for their answer. A worker does the network part while this thread sleeps until the reply is there.
// Protocol: Turso's "SQL over HTTP", POST /v2/pipeline. A "baton" in a reply keeps one transaction on one connection.
import { MessageChannel, receiveMessageOnPort, Worker } from 'node:worker_threads';

const WORKER = `
const { workerData: { port, flag } } = require('node:worker_threads');
port.on('message', async ({ url, token, body }) => {
  let out;
  try {
    const r = await fetch(url, { method: 'POST', headers: { authorization: 'Bearer ' + token, 'content-type': 'application/json' }, body, signal: AbortSignal.timeout(20000) });
    out = { status: r.status, text: await r.text() };
  } catch (e) { out = { status: 0, text: e.message }; }
  port.postMessage(out); Atomics.add(flag, 0, 1); Atomics.notify(flag, 0);
});`;
const give = (v) => v === null || v === undefined ? { type: 'null' } : typeof v === 'bigint' || Number.isInteger(v) ? { type: 'integer', value: String(v) } : typeof v === 'number' ? { type: 'float', value: v } : { type: 'text', value: String(v) };
const take = (v) => (v.type === 'null' ? null : v.type === 'integer' ? Number(v.value) : v.value);

export function connect(address, token) {
  const home = address.replace(/^libsql:/, 'https:').replace(/\/$/, ''), flag = new Int32Array(new SharedArrayBuffer(4)), { port1, port2 } = new MessageChannel();
  const worker = new Worker(WORKER, { eval: true, workerData: { port: port2, flag }, transferList: [port2] });
  worker.unref(); port1.unref();
  let baton = null, base = home, inside = false;

  function send(requests) {
    const before = Atomics.load(flag, 0);
    port1.postMessage({ url: `${base}/v2/pipeline`, token, body: JSON.stringify({ baton, requests }) });
    if (Atomics.wait(flag, 0, before, 30000) === 'timed-out') throw new Error('The database did not answer.');
    const { status, text } = receiveMessageOnPort(port1).message;
    if (status !== 200) { baton = null; base = home; throw new Error(`Database error ${status}: ${text.slice(0, 200)}`); }
    const r = JSON.parse(text);
    baton = r.baton ?? null; base = r.base_url || home;
    const bad = r.results.find((x) => x.type === 'error');
    if (bad) throw Object.assign(new Error(bad.error.message), { code: bad.error.code });
    return r.results[0].response.result;
  }
  /** Outside a transaction each call stands alone and its connection is closed at once. */
  const ask = (request) => { if (!inside) { baton = null; base = home; } return send(inside ? [request] : [request, { type: 'close' }]); };
  const query = (sql, args) => ask({ type: 'execute', stmt: { sql, args: args.map(give), want_rows: true } });
  const rows = (r) => r.rows.map((row) => Object.fromEntries(row.map((v, i) => [r.cols[i].name, take(v)])));
  const busy = (e) => /BUSY|LOCKED/i.test(e.code || '') || /database is locked/i.test(e.message);

  return {
    prepare: (sql) => ({ get: (...a) => rows(query(sql, a))[0], all: (...a) => rows(query(sql, a)), run: (...a) => { const r = query(sql, a); return { changes: r.affected_row_count, lastInsertRowid: Number(r.last_insert_rowid ?? 0) }; } }),
    exec(sql) {
      const word = sql.trim().toUpperCase();
      if (word.startsWith('BEGIN')) {
        for (let t = 0; ; t++) {
          inside = true; baton = null; base = home;
          try { query(sql, []); return; } catch (e) { inside = false; if (!busy(e) || t > 20) throw e; Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 50 + Math.random() * 100); }
        }
      }
      if (word === 'COMMIT' || word === 'ROLLBACK') {
        // After a lost connection there is nothing left to undo: the database drops an unfinished transaction by itself.
        if (word === 'ROLLBACK' && !baton) { inside = false; return; }
        try { send([{ type: 'execute', stmt: { sql, args: [] } }, { type: 'close' }]); inside = false; } catch (e) { if (word === 'ROLLBACK') { inside = false; return; } throw e; }
        return;
      }
      ask({ type: 'sequence', sql });
    },
    close: () => worker.terminate(),
  };
}
