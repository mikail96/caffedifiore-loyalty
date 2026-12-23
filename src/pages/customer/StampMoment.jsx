import { useEffect } from 'react';
import { T, HEAD, BODY, Header, Button, u, SAFE_BOTTOM } from '../../ui/fiore.jsx';
import { CupRise } from '../../ui/Cup.jsx';

// Kasada QR okutulunca açılan ekran: bardak yeni seviyeye dolar
export default function StampMoment({ from, to, name, gold, onClose }) {
  useEffect(() => { const t = setTimeout(onClose, 9000); return () => clearTimeout(t); }, [from, to]);
  const first = (name || '').trim().split(/\s+/)[0];
  const full = to >= 7;
  return (
    <div role="dialog" aria-label="Damgan eklendi" style={{ position: 'fixed', inset: 0, zIndex: 300, background: T.bg, color: T.text, fontFamily: BODY }}>
      <div style={{ position: 'relative', maxWidth: 480, height: '100%', margin: '0 auto', overflow: 'hidden', display: 'flex', flexDirection: 'column' }}>
        <CupRise from={from} to={to} gold={gold} size={506} style={{ top: 84, left: '50%', marginLeft: `calc(${u(506)} * -0.69)` }} />
        <Header color={gold ? T.gold : T.orange} />
        <div style={{ position: 'relative', zIndex: 2, marginTop: 'auto', padding: `70px 24px calc(28px + ${SAFE_BOTTOM})`, background: `linear-gradient(to bottom, rgba(10,9,8,0), ${T.bg} 26%)`, display: 'flex', flexDirection: 'column', gap: 10 }}>
          <div style={{ display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between', gap: 16 }}>
            <h1 style={{ fontFamily: HEAD, fontWeight: 800, fontSize: 42, lineHeight: 1, minWidth: 0, overflowWrap: 'anywhere' }}>{full ? 'Bardağın doldu' : `Afiyet olsun${first ? `, ${first}` : ''}`}</h1>
            <span style={{ flex: 'none', fontFamily: HEAD, fontWeight: 800, fontSize: 64, lineHeight: 0.85 }}>{to}<span style={{ fontSize: 32, color: T.muted }}>/7</span></span>
          </div>
          <p style={{ fontSize: 18, lineHeight: 1.35, color: T.soft, marginBottom: 14 }}>{full ? 'Bir sonraki kahven bizden. Kasada kodunu göstermen yeterli.' : `Damgan eklendi. ${7 - to} kahve daha, sonraki bizden.`}</p>
          <Button onClick={onClose}>Tamam</Button>
        </div>
      </div>
    </div>
  );
}
