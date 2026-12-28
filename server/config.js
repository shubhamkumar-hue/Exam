import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const env = process.env;

export const config = {
  root,
  port: Number(env.PORT || 3000),
  production: env.NODE_ENV === 'production',
  contentDir: path.resolve(env.CONTENT_DIR || path.join(root, 'content')),
  dbFile: env.DB_FILE || path.join(root, 'data', 'site.db'),
  siteUrl: (env.SITE_URL || '').replace(/\/$/, ''),
  razorpay: { keyId: env.RAZORPAY_KEY_ID || '', keySecret: env.RAZORPAY_KEY_SECRET || '', webhookSecret: env.RAZORPAY_WEBHOOK_SECRET || '' },
  // Lets an order complete without money. Never on in production.
  testPayments: env.TEST_PAYMENTS === '1' && env.NODE_ENV !== 'production',
  adminMobiles: (env.ADMIN_MOBILES || '').split(',').map((s) => s.trim()).filter(Boolean),
  trustProxy: env.TRUST_PROXY === '1',
};
export const paymentProvider = () =>
  config.razorpay.keyId && config.razorpay.keySecret ? 'razorpay' : config.testPayments ? 'test' : null;
