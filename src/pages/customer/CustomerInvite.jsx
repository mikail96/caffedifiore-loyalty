import { useState } from 'react';
import { useAuth } from '../../contexts/AuthContext.jsx';
import { T, HEAD, Header, Button, TextButton, Num, page, NAV_SPACE } from '../../ui/fiore.jsx';

export default function CustomerInvite() {
  const { userData } = useAuth();
  const [copied, setCopied] = useState(false);
  if (!userData) return null;
  const refCode = userData.referralCode || 'DAVET';
  const joined = userData.referralCount || 0, bonus = userData.referralBonusCount || 0;
  const handleCopy = async () => { try { await navigator.clipboard.writeText(refCode); setCopied(true); setTimeout(() => setCopied(false), 2000); } catch(e){} };
  const handleShare = async () => { if (navigator.share) { try { await navigator.share({ title: 'CaffeDiFiore', text: `CaffeDiFiore'da damga topla, ücretsiz kahve kazan! Davet kodum: ${refCode}` }); } catch(e){} } else handleCopy(); };

  return (
    <div style={{ ...page, paddingBottom: NAV_SPACE, display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
      <img src="/cup/pair.webp" alt="" style={{ position: 'absolute', top: 66, left: '50%', transform: 'translateX(-50%)', width: 'min(100vw, 430px)', display: 'block' }} />
      <Header />
      <div style={{ position: 'relative', zIndex: 2, marginTop: 'min(76vw, 320px)', padding: '0 20px', display: 'flex', flexDirection: 'column', gap: 18 }}>
        <h1 style={{ fontFamily: HEAD, fontWeight: 800, fontSize: 38, lineHeight: 1 }}>İlk kahvesi ondan, damgası sana</h1>
        <p style={{ fontSize: 17, lineHeight: 1.4, color: T.soft }}>Arkadaşın kodunla üye olup ilk kahvesini alınca bardağına 1 damga eklenir.</p>
        <section style={{ background: T.orange, color: T.ink, borderRadius: 22, padding: '16px 16px 16px 20px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12 }}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 3, minWidth: 0 }}>
            <span style={{ fontSize: 15, fontWeight: 600 }}>Davet kodun</span><Num size={34} color={T.ink}>{refCode}</Num>
          </div>
          <Button kind="dark" onClick={handleShare} style={{ width: 'auto', minHeight: 50 }}>Paylaş</Button>
        </section>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12 }}>
          <span style={{ fontSize: 16, lineHeight: 1.35 }}>{joined ? `${joined} arkadaşın katıldı${bonus ? `, ${bonus} damga kazandın` : ''}` : 'Henüz kodunla katılan yok'}</span>
          <TextButton onClick={handleCopy} color={copied ? T.green : T.orangeText} style={{ flex: 'none' }}>{copied ? 'Kopyalandı' : 'Kodu kopyala'}</TextButton>
        </div>
      </div>
    </div>
  );
}
