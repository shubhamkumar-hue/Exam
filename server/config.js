import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const env = process.env;
export const emails = (text) => String(text || '').split(',').map((s) => s.trim().toLowerCase()).filter(Boolean);

export const config = {
  root,
  port: Number(env.PORT || 3000),
  production: env.NODE_ENV === 'production' || !!env.VERCEL,
  contentDir: path.resolve(env.CONTENT_DIR || path.join(root, 'content')),
  dbFile: env.DB_FILE || path.join(root, 'data', 'site.db'),
  siteUrl: (env.SITE_URL || '').replace(/\/$/, ''),
  razorpay: { keyId: env.RAZORPAY_KEY_ID || '', keySecret: env.RAZORPAY_KEY_SECRET || '', webhookSecret: env.RAZORPAY_WEBHOOK_SECRET || '' },
  // Payment to your own UPI ID. You confirm each one on the Sales page.
  upi: { id: (env.UPI_ID || '').trim(), name: (env.UPI_NAME || 'Paanch Baje').trim(), qrFile: path.resolve(root, env.UPI_QR_FILE || 'data/upi-qr.png') },
  // With a client ID, every student signs in with Google. Without one, by mobile number and password.
  googleClientId: (env.GOOGLE_CLIENT_ID || '').trim(),
  adminMobiles: (env.ADMIN_MOBILES || '').split(',').map((s) => s.trim()).filter(Boolean),
  // The Google accounts that may see the Sales page.
  adminEmails: emails(env.ADMIN_EMAILS),
  trustProxy: env.TRUST_PROXY === '1' || !!env.VERCEL,
};
export const paymentProvider = () =>
  config.razorpay.keyId && config.razorpay.keySecret ? 'razorpay' : config.upi.id || fs.existsSync(config.upi.qrFile) ? 'upi' : null;
