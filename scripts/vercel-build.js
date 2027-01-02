// Vercel runs this on every push. With the database connected and the content in it, it builds the full site, with accounts and payment.
// Before that it serves the page in docs, so a half-finished setup never reaches students.
import { execSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { openTurso } from '../server/db.js';
import { load, turso } from '../server/store.js';

const root = path.resolve(import.meta.dirname, '..'), out = path.join(root, 'vercel-out');
function missing() {
  const { url, token } = turso();
  if (!url || !token) return 'no database is connected to this project (Vercel, Storage)';
  // If the database does not answer, this stops the build, and Vercel keeps the site that is already live.
  const db = openTurso(url, token), ready = load(db, 'content') && load(db, 'settings')?.googleClientId;
  db.close();
  return ready ? null : 'the exam content is not in the database yet (npm run publish-site)';
}
const why = missing();
fs.rmSync(out, { recursive: true, force: true });
if (why) { console.log(`Serving the free page for now: ${why}.`); fs.cpSync(path.join(root, 'docs'), out, { recursive: true }); }
else { execSync('npx vite build web', { cwd: root, stdio: 'inherit' }); fs.cpSync(path.join(root, 'web/dist'), out, { recursive: true }); console.log('Serving the full site, with accounts and payment.'); }
