// The server on Vercel. The same app as server/index.js, with its database on Turso and its private content read from there.
import { createApp } from '../server/app.js';
import { config, emails, paymentProvider } from '../server/config.js';
import { contentStore } from '../server/content.js';
import { openTurso } from '../server/db.js';
import { load, turso, unpack } from '../server/store.js';

let app;
function start() {
  const { url, token } = turso();
  if (!url) return null;
  const db = openTurso(url, token), files = load(db, 'content'), set = load(db, 'settings') || {};
  if (!files) return null;
  Object.assign(config, { googleClientId: set.googleClientId || config.googleClientId, adminEmails: set.adminEmails ? emails(set.adminEmails) : config.adminEmails });
  Object.assign(config.upi, { id: set.upiId || config.upi.id, name: set.upiName || config.upi.name });
  return createApp({ db, content: contentStore(unpack(files)), config, provider: paymentProvider() });
}
export default function handler(req, res) {
  try { app ??= start(); } catch (e) { console.error(e); }
  if (app) return app(req, res);
  res.statusCode = 503; res.setHeader('content-type', 'application/json'); res.end(JSON.stringify({ error: 'The site is being set up. Please try again in a few minutes.' }));
}
