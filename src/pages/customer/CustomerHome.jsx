import { useState, useEffect, useLayoutEffect, useRef } from 'react';
import { QRCodeCanvas } from 'qrcode.react';
import { useAuth } from '../../contexts/AuthContext.jsx';
import { db } from '../../config/firebase.js';
import { collection, getDocs, query, where } from 'firebase/firestore';
import { calculateLevel, stampsToNextLevel, generateQRToken } from '../../utils/helpers.js';
import { T, HEAD, Header, Icon, IconButton, LevelChip, page, u, INSTAGRAM, NAV_SPACE } from '../../ui/fiore.jsx';
import { CupScene, cupSrc } from '../../ui/Cup.jsx';

const Strip = ({ title, text, color, icon }) => (
  <section style={{ background: color, color: T.ink, borderRadius: 18, padding: '11px 16px', display: 'flex', gap: 14, alignItems: 'center' }}>
    <Icon name={icon} size={26} width={2} />
    <div style={{ display: 'flex', flexDirection: 'column', gap: 1, minWidth: 0 }}>
      <span style={{ fontSize: 17, fontWeight: 700 }}>{title}</span>
      {text && <span style={{ fontSize: 15, fontWeight: 500, lineHeight: 1.35 }}>{text}</span>}
    </div>
  </section>
);

// En yeni kampanya logonun altında durur. Uzun metin kısalır, dokununca açılır.
// Yüksekliğini bildirir ki bardak o kadar küçülsün, kasa QR'ı ekrandan taşmasın.
function TopCampaign({ campaign, onHeight }) {
  const [open, setOpen] = useState(false);
  const [cut, setCut] = useState(false);
  const box = useRef(null), title = useRef(null), text = useRef(null);
  useLayoutEffect(() => {
    if (open) return;
    const measure = () => {
      const over = (el) => !!el && el.scrollHeight > el.clientHeight + 1;
      setCut(over(title.current) || over(text.current));
      onHeight(box.current ? box.current.offsetHeight + 12 : 0);
    };
    measure();
    if (typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(measure);
    ro.observe(box.current);
    return () => ro.disconnect();
  }, [campaign, open, onHeight]);
  useEffect(() => () => onHeight(0), [onHeight]);
  const clamp = (cls) => (open ? undefined : cls);
  return (
    <div style={{ position: 'relative', zIndex: 3, padding: '0 16px 12px' }}>
      <style>{`.cdf-k1, .cdf-k2 { display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: 2; overflow: hidden; }
        @media (max-height: 700px) { .cdf-k1, .cdf-k2 { -webkit-line-clamp: 1; } }`}</style>
      <button ref={box} type="button" aria-expanded={cut || open ? open : undefined} onClick={() => { if (cut || open) setOpen(o => !o); }} style={{ width: '100%', border: 0, textAlign: 'left', fontFamily: 'inherit', background: T.orange, color: T.ink, borderRadius: 16, padding: '9px 14px', display: 'flex', gap: 12, alignItems: 'center', cursor: cut || open ? 'pointer' : 'default' }}>
        <Icon name="horn" size={24} width={2} />
        <span style={{ flex: 1, minWidth: 0 }}>
          <span ref={title} className={clamp('cdf-k1')} style={{ display: open ? 'block' : undefined, fontSize: 17, lineHeight: 1.25, fontWeight: 700, overflowWrap: 'anywhere' }}>{campaign.title}</span>
          {campaign.description && <span ref={text} className={clamp('cdf-k2')} style={{ display: open ? 'block' : undefined, fontSize: 15, lineHeight: 1.3, fontWeight: 500, overflowWrap: 'anywhere' }}>{campaign.description}</span>}
        </span>
        {(cut || open) && <span style={{ display: 'flex', transform: open ? 'rotate(-90deg)' : 'rotate(90deg)' }}><Icon name="chev" size={20} width={2} /></span>}
      </button>
    </div>
  );
}

export default function CustomerHome() {
  const { userData } = useAuth();
  const [qrTimer, setQrTimer] = useState(60);
  const [qrToken, setQrToken] = useState('');
  const [campaigns, setCampaigns] = useState([]);
  const [topHeight, setTopHeight] = useState(0);

  useEffect(() => {
    const gen = () => { setQrToken(generateQRToken(userData?.phone || 'x', userData?.qrSecret || 'd')); };
    gen();
    const t = setInterval(() => { setQrTimer(p => { if (p<=1) { gen(); return 60; } return p-1; }); }, 1000);
    return () => clearInterval(t);
  }, [userData]);

  useEffect(() => {
    getDocs(query(collection(db, 'campaigns'), where('active', '==', true))).then(s => setCampaigns(s.docs.map(d => ({ id: d.id, ...d.data() })))).catch(() => {});
  }, []);

  // Sıradaki dolu bardağı önceden indir, kasada anında açılsın
  const nextCup = userData && cupSrc(Math.min((userData.currentCard || 0) + 1, 7), (userData.level || calculateLevel(userData.totalStamps || 0)) === 'goat');
  useEffect(() => { if (nextCup) new Image().src = nextCup; }, [nextCup]);

  if (!userData) return null;
  const stamps = userData.totalStamps || 0;
  const level = userData.level || calculateLevel(stamps);
  const isGoat = level === 'goat';
  const card = Math.min(userData.currentCard || 0, 7);
  const full = card >= 7;
  const accent = isGoat ? T.gold : T.orange;
  const next = stampsToNextLevel(stamps);
  const goal = next.next === 'mudavim' ? 16 : 40;
  const mine = campaigns.filter(c => !c.target || c.target === 'all' || c.target === level).sort((a, b) => (b.createdAt?.seconds || 0) - (a.createdAt?.seconds || 0));
  const progress = isGoat ? 100 : Math.min((stamps / goal) * 100, 100);

  return (
    <div style={{ ...page, paddingBottom: NAV_SPACE, overflow: 'hidden', ...(topHeight ? { '--ust': `${topHeight}px`, '--enaz': '190px' } : {}) }}>
      <Header color={accent} left={<IconButton name="insta" label="Instagram" onClick={() => window.open(INSTAGRAM, '_blank')} />} />

      {mine[0] && <TopCampaign key={mine[0].id} campaign={mine[0]} onHeight={setTopHeight} />}

      <section style={{ position: 'relative', height: u(382) }}>
        <CupScene level={card} gold={isGoat} style={{ right: 0, top: topHeight ? 8 : -22 }} />
        <div style={{ position: 'relative', zIndex: 2, padding: '4px 20px 0', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12 }}>
          <h1 style={{ fontFamily: HEAD, fontWeight: 800, fontSize: 30, lineHeight: 1.1, minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{userData.name}</h1>
          <LevelChip level={level} />
        </div>
        {full ? (
          <div style={{ position: 'absolute', zIndex: 2, left: 20, top: u(94), width: `max(132px, ${u(150)})` }}>
            <p style={{ fontFamily: HEAD, fontWeight: 800, fontSize: u(52), lineHeight: 0.94 }}>Bu kahve bizden</p>
            <p style={{ marginTop: 16, fontSize: 17, lineHeight: 1.3, fontWeight: 500, color: T.soft }}>Bardağın doldu, dilediğin kahveyi seç</p>
          </div>
        ) : (
          <div style={{ position: 'absolute', zIndex: 2, left: 20, top: u(76), width: `max(132px, ${u(150)})` }}>
            <div role="img" aria-label={`7 damganın ${card} tanesi tamam`} style={{ display: 'flex', alignItems: 'baseline', fontFamily: HEAD, fontWeight: 800, lineHeight: 0.82 }}>
              <span style={{ fontSize: u(132), letterSpacing: '-0.03em' }}>{card}</span><span style={{ fontSize: u(44), color: T.muted, marginLeft: 6 }}>/7</span>
            </div>
            <p style={{ marginTop: u(20), fontSize: 18, lineHeight: 1.25, fontWeight: 600 }}>{7 - card} kahve daha, sonraki bizden</p>
            <div aria-hidden="true" style={{ marginTop: u(18), width: u(118), height: 5, borderRadius: 3, background: T.track }}><div style={{ width: `${progress}%`, height: 5, borderRadius: 3, background: accent }} /></div>
            <p style={{ marginTop: 6, fontSize: 15, lineHeight: 1.3, color: T.muted }}>{isGoat ? `${stamps} damga toplandı` : `${next.next === 'goat' ? 'GOAT' : 'Müdavim'} için ${next.remaining} damga`}</p>
          </div>
        )}
      </section>

      <div style={{ position: 'relative', zIndex: 3, padding: '0 16px', display: 'flex', flexDirection: 'column', gap: 12 }}>
        <section style={{ background: '#FFFFFF', color: T.ink, borderRadius: 24, padding: 16, display: 'flex', gap: 16, alignItems: 'center' }}>
          <div data-qr="true" style={{ flex: 'none', background: '#ffffff', colorScheme: 'light', filter: 'none', isolation: 'isolate' }}>
            <QRCodeCanvas value={qrToken} size={168} level="H" fgColor="#000000" bgColor="#ffffff" style={{ display: 'block' }} />
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8, minWidth: 0 }}>
            <h2 style={{ fontFamily: HEAD, fontWeight: 800, fontSize: 25, lineHeight: 1.05 }}>{full ? 'Kodunu göster, kahveni al' : isGoat ? 'Ödemeden önce göster' : 'Kasada bu kodu göster'}</h2>
            <span style={{ fontSize: 15, lineHeight: 1.35, color: '#5A4C42' }}>{qrTimer} saniye sonra yenilenir</span>
            {isGoat && <span style={{ alignSelf: 'flex-start', background: T.ink, color: T.gold, fontSize: 15, fontWeight: 700, borderRadius: 9, padding: '6px 10px' }}>%10 indirim</span>}
          </div>
        </section>
        {full && <Strip title="1 ücretsiz kahven hazır" text={userData.bonusWaiting > 0 ? `Kahveni alınca bekleyen ${userData.bonusWaiting} davet damgan yeni bardağına eklenir` : 'Kasada söylemen yeterli'} color={T.green} icon="gift" />}
        {isGoat && (userData.goatMonthlyUsed
          ? <p style={{ fontSize: 15, lineHeight: 1.4, color: T.muted, padding: '0 4px' }}>Bu ayın ücretsiz GOAT kahvesini kullandın, gelecek ay yenilenir.</p>
          : <Strip title="Bu ayın kahvesi hazır" text="Dilediğin bir kahve, kasada iste" color={T.gold} icon="gift" />)}
        {mine.slice(1).map(c => <Strip key={c.id} title={c.title} text={c.description} color={T.orange} icon="horn" />)}
      </div>
    </div>
  );
}
