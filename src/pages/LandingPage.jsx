import { useNavigate, Navigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext.jsx';
import { T, HEAD, Button, TextButton, Slogan, page, INSTAGRAM, SAFE_TOP, SAFE_BOTTOM, VH } from '../ui/fiore.jsx';

// Kısa ekranda bardak küçülür, logoya ve başlığa binmez
const CUP = `max(150px, min(100vw, 480px, (${VH} - 470px) * 1.04))`;

export default function LandingPage() {
  const navigate = useNavigate();
  const { role, sessionKicked } = useAuth();
  // Hesabı açık müşteri şifre sormadan bardağına gider
  if (role === 'customer' || sessionKicked) return <Navigate to="/musteri" replace />;
  return (
    <div style={{ ...page, minHeight: VH, display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
      <img src="/cup/hero.webp" alt="" style={{ position: 'absolute', left: '50%', transform: 'translateX(-50%)', top: `calc(165px + ${SAFE_TOP} - ${CUP} * 0.354)`, width: CUP, display: 'block' }} />
      <div style={{ position: 'relative', zIndex: 2, paddingTop: `calc(46px + ${SAFE_TOP})`, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 9 }}>
        <img src="/icons/logo-white.png" alt="CaffeDiFiore" style={{ width: 236, height: 'auto', display: 'block' }} />
        <Slogan size={32} />
      </div>
      <div style={{ position: 'relative', zIndex: 2, marginTop: 'auto', padding: `60px 24px calc(18px + ${SAFE_BOTTOM})`, background: `linear-gradient(to bottom, rgba(10,9,8,0), ${T.bg} 34%)`, display: 'flex', flexDirection: 'column', gap: 12 }}>
        <h1 style={{ fontFamily: HEAD, fontWeight: 800, fontSize: 34, lineHeight: 1.05, textAlign: 'center', marginBottom: 8, textWrap: 'balance' }}>Yedi kahve dolunca sekizincisi bizden</h1>
        <Button onClick={() => navigate('/musteri/giris')}>Giriş Yap</Button>
        <Button kind="quiet" onClick={() => navigate('/musteri/giris', { state: { mode: 'register' } })}>Kayıt Ol</Button>
        <div style={{ display: 'flex', justifyContent: 'space-between' }}>
          <TextButton color={T.muted} onClick={() => window.open(INSTAGRAM, '_blank')}>@caffedifiore.tr</TextButton>
          <TextButton color={T.muted} onClick={() => navigate('/isletme/giris')}>İşletme girişi</TextButton>
        </div>
      </div>
    </div>
  );
}
