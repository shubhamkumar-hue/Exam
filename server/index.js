import { config, paymentProvider } from './config.js';
import { contentStore } from './content.js';
import { createApp } from './app.js';
import { openDb } from './db.js';

const db = openDb(config.dbFile);
const content = contentStore(config.contentDir);
const provider = paymentProvider();
const server = createApp({ db, content, config, provider }).listen(config.port, () => {
  console.log(`Site on http://localhost:${config.port}`);
  console.log(`${content.exams().length} exams, ${content.mocks().length} mocks, payments: ${provider ?? 'closed'}`);
  if (provider === 'razorpay' && !config.razorpay.webhookSecret) console.warn('RAZORPAY_WEBHOOK_SECRET is not set: a payment is lost if the student closes the page too early.');
});
for (const s of ['SIGINT', 'SIGTERM']) process.on(s, () => server.close(() => { db.close(); process.exit(0); }));
