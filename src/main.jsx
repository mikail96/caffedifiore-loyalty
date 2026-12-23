import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App.jsx';

const style = document.createElement('style');
style.textContent = `
  :root { --vh: 100vh; }
  @supports (height: 1svh) { :root { --vh: 100svh; } }
  * { margin: 0; padding: 0; box-sizing: border-box; -webkit-tap-highlight-color: transparent; -webkit-touch-callout: none; -webkit-user-select: none; user-select: none; }
  html, body { overscroll-behavior: none; -webkit-user-select: none; user-select: none; touch-action: manipulation; }
  input, textarea { -webkit-user-select: text; user-select: text; }
  body { background: #0A0908; -webkit-font-smoothing: antialiased; -moz-osx-font-smoothing: grayscale; }
  input, textarea, select { outline: none; -webkit-tap-highlight-color: transparent; }
  button, a, div { -webkit-tap-highlight-color: transparent; outline: none; }
  ::-webkit-scrollbar { width: 0; height: 0; }
  ::selection { background: rgba(236,103,26,0.2); }
  input:-webkit-autofill, input:-webkit-autofill:hover, input:-webkit-autofill:focus {
    -webkit-box-shadow: 0 0 0px 1000px #1E1A17 inset !important;
    -webkit-text-fill-color: #F5F0EB !important;
    caret-color: #F5F0EB;
  }
  input:focus, textarea:focus { outline: none; }
  button:focus-visible { outline: 2px solid #F58A48; outline-offset: 2px; }
  input::placeholder { color: #94867A; }
  canvas { color-scheme: light !important; filter: none !important; -webkit-filter: none !important; mix-blend-mode: normal !important; }
  [data-qr] { color-scheme: light !important; forced-color-adjust: none !important; }
`;
document.head.appendChild(style);

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);

// Service Worker — sadece firebase-messaging-sw.js kullan
if ('serviceWorker' in navigator) {
  window.addEventListener('load', async () => {
    // Eski sw.js varsa sil
    const regs = await navigator.serviceWorker.getRegistrations();
    for (const reg of regs) {
      if (reg.active?.scriptURL?.includes('sw.js') && !reg.active.scriptURL.includes('firebase-messaging')) {
        await reg.unregister();
        console.log('Old SW unregistered');
      }
    }
    // Sadece Firebase messaging SW
    navigator.serviceWorker.register('/firebase-messaging-sw.js')
      .then(reg => {
        console.log('FCM SW registered:', reg.scope);
        // Her 60 saniyede güncelleme kontrolü
        setInterval(() => reg.update(), 60000);
      })
      .catch(err => console.log('FCM SW failed:', err));

    // Yeni sürüm hazır: işlem ortasında yenileme yapma, uygulama arka plana geçince yenile.
    // Personel/admin panelinde ve giriş-kayıt formunda hiç yenileme (açık oturum veya form kaybolmasın).
    const canReload = () => { const p = window.location.pathname; return p === '/' || (p.startsWith('/musteri') && !p.startsWith('/musteri/giris')); };
    let pending = false;
    const tryReload = () => { if (pending && document.visibilityState === 'hidden' && canReload()) { pending = false; window.location.reload(); } };
    document.addEventListener('visibilitychange', tryReload);
    navigator.serviceWorker.addEventListener('message', (event) => {
      if (event.data?.type === 'SW_READY') { pending = true; tryReload(); }
    });
  });
}
