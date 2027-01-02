// Where a hosted copy keeps what must not be on GitHub: the exam content and the settings. Both sit in the database, packed.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import zlib from 'node:zlib';

const PART = 400000, FOLDERS = ['own', 'patterns', 'mocks', 'mocks-original', 'past'];
/** Vercel names the two values after the project's prefix, if it has one. */
export const turso = (env = process.env) => { const find = (end) => env[end] || Object.entries(env).find(([k, v]) => k.endsWith(`_${end}`) && v)?.[1] || ''; return { url: find('TURSO_DATABASE_URL'), token: find('TURSO_AUTH_TOKEN') }; };

export function readContent(dir) {
  const files = { 'exams.json': fs.readFileSync(path.join(dir, 'exams.json'), 'utf8') };
  for (const d of FOLDERS) if (fs.existsSync(path.join(dir, d))) for (const f of fs.readdirSync(path.join(dir, d))) if (/\.(mjs|json)$/.test(f)) files[`${d}/${f}`] = fs.readFileSync(path.join(dir, d, f), 'utf8');
  return files;
}
export function save(db, name, value) {
  const text = zlib.gzipSync(JSON.stringify(value)).toString('base64');
  db.tx(() => {
    db.run('DELETE FROM private_files WHERE name = ?', name);
    for (let i = 0; i * PART < text.length; i++) db.run('INSERT INTO private_files VALUES (?,?,?)', name, i, text.slice(i * PART, (i + 1) * PART));
  });
  return text.length;
}
export function load(db, name) {
  const parts = db.all('SELECT body FROM private_files WHERE name = ? ORDER BY part', name);
  return parts.length ? JSON.parse(zlib.gunzipSync(Buffer.from(parts.map((p) => p.body).join(''), 'base64'))) : null;
}
/** Writes the content to this machine's temporary folder, where the question bank can be run from. */
export function unpack(files) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'content-'));
  for (const [name, text] of Object.entries(files)) { const to = path.join(dir, name); fs.mkdirSync(path.dirname(to), { recursive: true }); fs.writeFileSync(to, text); }
  return dir;
}
