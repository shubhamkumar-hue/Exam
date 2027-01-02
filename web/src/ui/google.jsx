import { useEffect, useRef, useState } from 'preact/hooks';
import { api } from '#api';

let ready;
const load = () => (ready ??= new Promise((ok, no) => {
  const s = document.createElement('script');
  s.src = 'https://accounts.google.com/gsi/client'; s.async = true; s.onload = ok;
  s.onerror = () => { ready = null; no(new Error('Google sign-in did not load. Check your internet and reload the page.')); };
  document.head.append(s);
}));

/** Google's own button. It hands back a signed token, which the server checks. */
export function GoogleButton({ clientId, done, isNew }) {
  const box = useRef(), [err, setErr] = useState('');
  useEffect(() => {
    let live = true;
    load().then(() => {
      if (!live || !box.current) return;
      window.google.accounts.id.initialize({ client_id: clientId, callback: async ({ credential }) => { setErr(''); try { await api.google(credential); await done(); } catch (e) { setErr(e.message); } } });
      window.google.accounts.id.renderButton(box.current, { type: 'standard', theme: 'filled_blue', size: 'large', text: isNew ? 'signup_with' : 'signin_with', shape: 'rectangular', width: Math.min(360, box.current.clientWidth || 320) });
    }, (e) => live && setErr(e.message));
    return () => { live = false; };
  }, [clientId, isNew]);
  return <div class="google"><div ref={box} class="google-box" />{err && <p class="error" role="alert">{err}</p>}</div>;
}
