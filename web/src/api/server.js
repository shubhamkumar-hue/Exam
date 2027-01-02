// Talks to the real server.
async function call(method, url, body) {
  let r;
  try {
    r = await fetch(url, { method, headers: { 'x-app': '1', ...(body !== undefined && { 'content-type': 'application/json' }) }, body: body === undefined ? undefined : JSON.stringify(body) });
  } catch { throw Object.assign(new Error('No internet connection. Check your network and try again.'), { offline: true }); }
  const data = await r.json().catch(() => ({}));
  if (!r.ok) throw Object.assign(new Error(data.error || 'Something went wrong. Please try again.'), { status: r.status, offline: r.status >= 502 });
  return data;
}
const get = (u) => call('GET', u), post = (u, b = {}) => call('POST', u, b), put = (u, b) => call('PUT', u, b);

const loadCheckout = () => window.Razorpay ? Promise.resolve() : new Promise((ok, no) => {
  const s = document.createElement('script');
  s.src = 'https://checkout.razorpay.com/v1/checkout.js';
  s.onload = ok;
  s.onerror = () => no(new Error('The payment page did not load. Check your network and try again.'));
  document.head.append(s);
});

export const api = {
  preview: false,
  open: false,
  plan: true,
  catalogue: () => get('/api/catalogue'),
  me: () => get('/api/me'),
  register: (b) => post('/api/register', b),
  login: (b) => post('/api/login', b),
  google: (credential) => post('/api/google', { credential }),
  profile: (b) => put('/api/profile', b),
  leaders: (exams) => get(`/api/leaders?exams=${exams.map(encodeURIComponent).join()}`),
  progress: () => get('/api/progress'),
  today: () => get('/api/today'),
  target: (b) => put('/api/target', b),
  daily: (exam) => get(`/api/daily/${encodeURIComponent(exam)}`),
  journey: (exam) => post('/api/journey', { exam }),
  drill: (exam, topic) => post('/api/drill', { exam, topic }),
  reviews: () => get('/api/reviews'),
  review: (id, answer) => post(`/api/reviews/${id}`, { answer }),
  invite: () => get('/api/invite'),
  claim: (code) => post('/api/invite', { code }),
  useCredit: (mock) => post('/api/credits', { mock }),
  road: (exam) => get(`/api/road/${encodeURIComponent(exam)}`),
  saveRoad: (exam, b) => put(`/api/road/${encodeURIComponent(exam)}`, b),
  reason: (text) => put('/api/reason', { text }),
  proof: () => get('/api/proof'),
  logout: () => post('/api/logout'),
  /** Resolves to true once the mocks are the student's, or false if the student closed the payment window. */
  async buy(mocks, { user, title, color, brand }) {
    const o = await post('/api/orders', { mocks });
    if (o.provider === 'upi') return { ...o, upi: await get(`/api/orders/${o.id}/upi`) };
    await loadCheckout();
    const paid = await new Promise((ok) => {
      const rz = new window.Razorpay({
        key: o.key, order_id: o.providerOrder, amount: o.amount, currency: 'INR', name: brand, description: title,
        prefill: { name: user.name, ...(user.mobile && { contact: `+91${user.mobile}` }) }, theme: { color },
        handler: ok, modal: { ondismiss: () => ok(null) },
      });
      rz.open();
    });
    if (!paid) return false;
    await post(`/api/orders/${o.id}/confirm`, { payment: paid.razorpay_payment_id, signature: paid.razorpay_signature });
    return true;
  },
  cart: (mocks) => put('/api/cart', { mocks }),
  sendUtr: (id, utr) => post(`/api/orders/${id}/utr`, { utr }),
  checkPayment: (id, what) => post(`/api/admin/orders/${id}/${what}`),
  schedule: (mock, at) => put(`/api/schedules/${encodeURIComponent(mock)}`, { at }),
  cover: (mock) => get(`/api/papers/${encodeURIComponent(mock)}/cover`),
  start: (mock, again) => post('/api/attempts', { mock, again }),
  save: (id, state) => put(`/api/attempts/${id}`, state),
  submit: (id, state) => post(`/api/attempts/${id}/submit`, state),
  result: (id) => get(`/api/attempts/${id}/result`),
  mistakes: () => get('/api/mistakes'),
  report: (b) => post('/api/reports', b),
  admin: () => get('/api/admin'),
  students: (q) => get(`/api/admin/students?${new URLSearchParams(q)}`),
  student: (id) => get(`/api/admin/students/${encodeURIComponent(id)}`),
  giveMock: (id, mock) => post(`/api/admin/students/${id}/mocks`, { mock }),
  takeMock: (id, mock) => call('DELETE', `/api/admin/students/${id}/mocks/${encodeURIComponent(mock)}`),
  payments: (q) => get(`/api/admin/payments?${new URLSearchParams(q)}`),
  settings: () => get('/api/admin/settings'),
  saveSettings: (b) => put('/api/admin/settings', b),
  closeReport: (id) => post(`/api/admin/reports/${id}/close`),
  resetPassword: (mobile) => post('/api/admin/reset-password', { mobile }),
};
