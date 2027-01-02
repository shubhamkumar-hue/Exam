// Vercel runs this on every push. Once the database, the content and Google sign-in are ready it builds the full site, with accounts and payment.
// Until then it serves the page in docs, so a half-finished setup never reaches students.
import { execSync } from 'node:child_process';
import fs from 'node:fs';
import https from 'node:https';
import path from 'node:path';
import { openTurso } from '../server/db.js';
import { load, turso } from '../server/store.js';

const root = path.resolve(import.meta.dirname, '..'), out = path.join(root, 'vercel-out');
/** What Google answers when its button is asked for on this site. fetch() leaves the Referer out, so this uses https. */
const googleSays = (id, host) => new Promise((ok) => https.get(`https://accounts.google.com/gsi/button?type=standard&client_id=${encodeURIComponent(id)}&iframe_id=gsi_1`, { headers: { referer: `https://${host}/` }, timeout: 10000 }, (r) => { r.resume(); ok(r.statusCode); }).on('timeout', function () { this.destroy(); }).on('error', () => ok(0)));

async function missing() {
  const { url, token } = turso();
  if (!url || !token) return 'no database is connected to this project (Vercel, Storage)';
  let set;
  try { const db = openTurso(url, token); set = load(db, 'content') && load(db, 'settings'); db.close(); } catch (e) { return `the database did not answer: ${e.message}`; }
  if (!set) return 'the exam content is not in the database yet (npm run publish-site)';
  const host = process.env.VERCEL_PROJECT_PRODUCTION_URL;
  if (host) {
    const status = await googleSays(set.googleClientId, host);
    if (status === 403) return `Google sign-in does not accept https://${host} yet (Google Cloud, Credentials, Authorised JavaScript origins)`;
  }
  return null;
}
const why = await missing();
fs.rmSync(out, { recursive: true, force: true });
if (why) { console.log(`Serving the free page for now: ${why}.`); fs.cpSync(path.join(root, 'docs'), out, { recursive: true }); }
else { execSync('npx vite build web', { cwd: root, stdio: 'inherit' }); fs.cpSync(path.join(root, 'web/dist'), out, { recursive: true }); console.log('Serving the full site, with accounts and payment.'); }
