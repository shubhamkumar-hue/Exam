import fs from 'node:fs';
import path from 'node:path';
import { makeAdmins } from './auth.js';
import { config, paymentProvider } from './config.js';
import { contentStore } from './content.js';
import { createApp } from './app.js';
import { openDb } from './db.js';

const db = openDb(config.dbFile);
const made = await makeAdmins(db, config.adminMobiles);
if (made.length) {
  const file = path.join(path.dirname(config.dbFile), 'admin-login.txt');
  fs.appendFileSync(file, made.map((a) => `Mobile ${a.mobile}  Password ${a.password}\n`).join(''), { mode: 0o600 });
  console.log(`Admin login saved in ${file}. Delete the file after you have noted the password.`);
}
const content = contentStore(config.contentDir);
const provider = paymentProvider();
const server = createApp({ db, content, config, provider }).listen(config.port, () => {
  console.log(`Site on http://localhost:${config.port}`);
  console.log(`${content.exams().length} exams, ${content.mocks().length} mocks, payments: ${provider ?? 'closed'}`);
  if (provider === 'razorpay' && !config.razorpay.webhookSecret) console.warn('RAZORPAY_WEBHOOK_SECRET is not set: a payment is lost if the student closes the page too early.');
});
for (const s of ['SIGINT', 'SIGTERM']) process.on(s, () => server.close(() => { db.close(); process.exit(0); }));
