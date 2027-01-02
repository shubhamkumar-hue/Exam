// Puts the exam content and the settings into the site's own database, so the copy on Vercel can use them. Nothing goes to GitHub.
// Needs TURSO_DATABASE_URL and TURSO_AUTH_TOKEN in .env. Run it again after changing exams, prices or questions, then redeploy.
import { config } from '../server/config.js';
import { contentStore } from '../server/content.js';
import { openTurso } from '../server/db.js';
import { load, readContent, save, turso } from '../server/store.js';

const { url, token } = turso();
if (!url || !token) { console.error('Add TURSO_DATABASE_URL and TURSO_AUTH_TOKEN to .env first. Vercel shows both under Storage.'); process.exit(1); }
const store = contentStore(config.contentDir), problems = store.problems();
if (problems.length || !store.exams().length) { console.error('The content has problems, so nothing was sent:', problems); process.exit(1); }
if (!config.googleClientId) { console.error('GOOGLE_CLIENT_ID is missing in .env.'); process.exit(1); }
const db = openTurso(url, token), files = readContent(config.contentDir);
const size = save(db, 'content', files);
save(db, 'settings', { googleClientId: config.googleClientId, adminEmails: config.adminEmails.join(), upiId: config.upi.id, upiName: config.upi.name });
if (Object.keys(load(db, 'content')).length !== Object.keys(files).length) throw new Error('The content did not arrive whole. Run this again.');
console.log(`Sent ${Object.keys(files).length} files (${Math.round(size / 1024)} KB), ${store.exams().length} exams, ${store.mocks().length} mocks.`);
console.log(`Settings: Google sign-in on, UPI ${config.upi.id ? 'on' : 'OFF: add UPI_ID to .env'}, Sales page for ${config.adminEmails.length || 'NO'} email(s)${config.adminEmails.length ? '' : ': add ADMIN_EMAILS to .env'}.`);
db.close();
