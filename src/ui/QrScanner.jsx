import { useState, useRef, useEffect } from 'react';
import { Html5Qrcode } from 'html5-qrcode';
import { db } from '../config/firebase.js';
import { collection, getDocs, query, where } from 'firebase/firestore';
import { warmUp } from '../services/authService.js';
import { T, HEAD, BODY, Icon, Button, Message } from './fiore.jsx';

// Okutulan QR'dan müşteriyi bulur. Biçim: CDF:telefon:zaman:imza
async function findCustomer(text) {
  if (!text.startsWith('CDF:')) throw new Error("Bu CaffeDiFiore QR'ı değil. Müşterinin uygulamasındaki kodu okut.");
  const parts = text.split(':');
  if (parts.length < 4) throw new Error('QR kod okunamadı. Tekrar dene.');
  const snap = await getDocs(query(collection(db, 'customers'), where('phone', '==', parts[1])));
  if (snap.empty) throw new Error('Müşteri bulunamadı, kaydı yok.');
  return { id: snap.docs[0].id, ...snap.docs[0].data() };
}

export default function QrScanner({ onCustomer, onError, disabledText, minHeight = 280 }) {
  const [scanning, setScanning] = useState(false);
  const [finding, setFinding] = useState(false);
  const [error, setError] = useState('');
  const scannerRef = useRef(null);
  const alive = useRef(true);
  useEffect(() => { alive.current = true; return () => { alive.current = false; if (scannerRef.current) scannerRef.current.stop().catch(() => {}); }; }, []);

  const start = async () => {
    setError(''); setScanning(true);
    warmUp('addStamp'); // müşteri bulunana kadar sunucu hazır olsun
    let handled = false;
    try {
      const scanner = new Html5Qrcode('qr-reader');
      scannerRef.current = scanner;
      await scanner.start(
        { facingMode: 'environment' },
        { fps: 10, qrbox: { width: 220, height: 220 } },
        async (text) => {
          if (handled) return; // aynı kod üst üste okunmasın
          handled = true;
          await scanner.stop().catch(() => {});
          scannerRef.current = null;
          setScanning(false); setFinding(true);
          try { const c = await findCustomer(text); if ((c.currentCard || 0) >= 7) warmUp('redeemFree'); if (alive.current) onCustomer(c); }
          catch (e) { onError(e.code ? 'Müşteri bilgisi alınamadı. İnterneti kontrol edip tekrar okut.' : e.message); }
          if (alive.current) setFinding(false);
        },
        () => {}
      );
      if (!alive.current) scanner.stop().catch(() => {}); // kamera açılırken sayfadan çıkıldıysa
    } catch (err) {
      scannerRef.current = null;
      setScanning(false);
      setError('Kamera açılamadı. Kamera izni ver veya kamerayı kullanan başka uygulamayı kapat.');
    }
  };
  const stop = async () => {
    if (scannerRef.current) { await scannerRef.current.stop().catch(() => {}); scannerRef.current = null; }
    setScanning(false);
  };

  return (
    <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 12 }}>
      <div id="qr-reader" style={{ width: '100%', borderRadius: 28, overflow: 'hidden', background: scanning ? '#1D1713' : 'transparent' }} />
      {scanning ? (
        <><p style={{ fontSize: 17, fontWeight: 600, textAlign: 'center' }}>Müşterinin QR kodunu çerçeveye getir</p><Button kind="quiet" onClick={stop}>Kamerayı kapat</Button></>
      ) : (
        <button type="button" onClick={start} disabled={!!disabledText || finding} style={{ flex: 1, minHeight, border: 0, borderRadius: 28, background: disabledText ? T.raised : T.orange, color: disabledText ? T.muted : T.ink, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 16, padding: 20, fontFamily: BODY, cursor: disabledText ? 'default' : 'pointer' }}>
          <Icon name="scan" size={112} width={1.4} />
          <span style={{ fontFamily: HEAD, fontWeight: 800, fontSize: 37, lineHeight: 1 }}>{finding ? 'Müşteri aranıyor...' : 'Müşteri kodunu okut'}</span>
          <span style={{ fontSize: 17, fontWeight: 500, lineHeight: 1.35 }}>{disabledText || 'Kamera açılır, kod kendiliğinden okunur'}</span>
        </button>
      )}
      {error && <Message>{error}</Message>}
    </div>
  );
}
