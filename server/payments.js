import crypto from 'node:crypto';

const same = (a, b) => {
  const x = Buffer.from(String(a)), y = Buffer.from(String(b));
  return x.length === y.length && crypto.timingSafeEqual(x, y);
};
const hmac = (text, secret) => crypto.createHmac('sha256', secret).update(text).digest('hex');

export async function createRazorpayOrder({ keyId, keySecret }, { amount, receipt }) {
  const r = await fetch('https://api.razorpay.com/v1/orders', {
    method: 'POST',
    headers: { 'content-type': 'application/json', authorization: `Basic ${Buffer.from(`${keyId}:${keySecret}`).toString('base64')}` },
    body: JSON.stringify({ amount, currency: 'INR', receipt }),
    signal: AbortSignal.timeout(15000),
  });
  const body = await r.json().catch(() => ({}));
  if (!r.ok || !body.id) throw new Error(`Razorpay order failed: ${r.status} ${body.error?.description || ''}`);
  return body.id;
}

/** The signature covers our own stored order id, never the one the browser sends back. */
export const checkoutSignatureOk = (secret, providerOrder, paymentId, signature) =>
  !!secret && same(hmac(`${providerOrder}|${paymentId}`, secret), signature ?? '');

export const webhookSignatureOk = (secret, rawBody, signature) => !!secret && same(hmac(rawBody, secret), signature ?? '');
