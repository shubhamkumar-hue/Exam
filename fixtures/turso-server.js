// A stand-in for Turso in tests: the same "SQL over HTTP" protocol, answered by node:sqlite.
import crypto from 'node:crypto';
import http from 'node:http';
import { DatabaseSync } from 'node:sqlite';

export async function tursoServer(file, token = 'secret', delay = 0) {
  const open = new Map(), give = (v) => (v === null ? { type: 'null' } : typeof v === 'number' && Number.isInteger(v) ? { type: 'integer', value: String(v) } : typeof v === 'number' ? { type: 'float', value: v } : { type: 'text', value: String(v) });
  const take = (a) => (a.type === 'null' ? null : a.type === 'integer' ? BigInt(a.value) : a.value);
  const server = http.createServer(async (req, res) => {
    let text = ''; for await (const c of req) text += c;
    if (req.headers.authorization !== `Bearer ${token}`) { res.writeHead(401); return res.end('no'); }
    if (delay) await new Promise((ok) => setTimeout(ok, delay));
    const { baton, requests } = JSON.parse(text);
    if (baton && !open.has(baton)) { res.writeHead(400); return res.end('stream not found'); }
    const db = baton ? open.get(baton) : new DatabaseSync(file); if (baton) open.delete(baton); else db.exec('PRAGMA busy_timeout = 0');
    let closed = false;
    const results = requests.map((r) => {
      try {
        if (r.type === 'close') { db.close(); closed = true; return { type: 'ok', response: { type: 'close' } }; }
        if (r.type === 'sequence') { db.exec(r.sql); return { type: 'ok', response: { type: 'sequence' } }; }
        const st = db.prepare(r.stmt.sql), cols = st.columns().map((c) => ({ name: c.name })), args = (r.stmt.args || []).map(take);
        if (cols.length) { const rows = st.all(...args); return { type: 'ok', response: { type: 'execute', result: { cols, rows: rows.map((x) => cols.map((c) => give(x[c.name]))), affected_row_count: 0, last_insert_rowid: null } } }; }
        const x = st.run(...args);
        return { type: 'ok', response: { type: 'execute', result: { cols: [], rows: [], affected_row_count: Number(x.changes), last_insert_rowid: String(x.lastInsertRowid) } } };
      } catch (e) { return { type: 'error', error: { message: e.message, code: e.errcode === 5 ? 'SQLITE_BUSY' : 'SQLITE_ERROR' } }; }
    });
    let next = null; if (!closed) { next = crypto.randomUUID(); open.set(next, db); }
    res.writeHead(200, { 'content-type': 'application/json' }); res.end(JSON.stringify({ baton: next, base_url: null, results }));
  });
  await new Promise((ok) => server.listen(0, ok));
  return { url: `http://127.0.0.1:${server.address().port}`, token, close: () => { for (const d of open.values()) d.close(); server.close(); } };
}

// The site waits for its database with the whole thread asleep, so this has to run in a thread of its own.
import { isMainThread, parentPort, workerData } from 'node:worker_threads';
if (!isMainThread && workerData?.file) parentPort.postMessage((await tursoServer(workerData.file, 'secret', workerData.delay)).url);
