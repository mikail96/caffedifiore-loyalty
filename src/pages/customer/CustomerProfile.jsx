import { useState, useEffect } from 'react';
import { useAuth } from '../../contexts/AuthContext.jsx';
import { db } from '../../config/firebase.js';
import { collection, getDocs, query, where, orderBy, limit } from 'firebase/firestore';
import { deleteCustomer } from '../../services/stampService.js';
import { STAMP_CATEGORIES } from '../../config/constants.js';
import { maskPhone, calculateLevel } from '../../utils/helpers.js';
import { T, HEAD, BODY, Header, Icon, Button, LevelChip, Message, Num, Title, page, INSTAGRAM, NAV_SPACE } from '../../ui/fiore.jsx';

const Row = ({ icon, label, value, onClick, color, arrow = true, last }) => (
  <button type="button" onClick={onClick} style={{ minHeight: 56, width: '100%', boxSizing: 'border-box', border: 0, borderBottom: last ? 0 : `1px solid ${T.line}`, background: 'transparent', display: 'flex', alignItems: 'center', gap: 14, fontFamily: BODY, fontWeight: 500, fontSize: 17, color: color || T.text, padding: 0, cursor: 'pointer' }}>
    <Icon name={icon} size={23} color={color || T.orangeText} /><span style={{ flex: 1, textAlign: 'left' }}>{label}</span>
    {value && <span style={{ fontSize: 16, color: T.muted }}>{value}</span>}{arrow && <Icon name="chev" size={18} width={2} color={T.muted} />}
  </button>
);
const Rule = ({ title, children }) => (
  <div style={{ padding: '14px 0', borderBottom: `1px solid ${T.line}` }}>
    <h2 style={{ fontSize: 18, fontWeight: 700, marginBottom: 4 }}>{title}</h2><p style={{ fontSize: 16, lineHeight: 1.4, color: T.soft }}>{children}</p>
  </div>
);
const TYPES = { stamp: 'Damga', free_redeemed: 'Ücretsiz kahve', goat_monthly: 'GOAT aylık kahve', admin_add: 'Damga eklendi', admin_remove: 'Damga geri alındı', referral_bonus: 'Davet hediyesi' };

function History({ user }) {
  const [history, setHistory] = useState(null);
  const [branches, setBranches] = useState({});
  useEffect(() => {
    if (!user) return;
    getDocs(query(collection(db, 'stampLogs'), where('customerId', '==', user.uid), orderBy('timestamp', 'desc'), limit(20)))
      .then(snap => setHistory(snap.docs.map(d => ({ id: d.id, ...d.data() })))).catch(() => setHistory([]));
    getDocs(collection(db, 'branches')).then(s => setBranches(Object.fromEntries(s.docs.map(d => [d.id, d.data().shortName || d.data().name])))).catch(() => {});
  }, [user]);
  if (!history) return <p style={{ fontSize: 16, color: T.muted, marginTop: 16 }}>Yükleniyor...</p>;
  if (!history.length) return <p style={{ fontSize: 17, lineHeight: 1.4, color: T.soft, marginTop: 16 }}>Henüz işlem yok. İlk kahveni alırken kasada kodunu göster.</p>;
  // Ücretsiz kahve kullanılınca bardak sıfırlanır; listeyi bardaklara ayır
  const cups = [[]];
  history.forEach(h => { if (h.type === 'free_redeemed') cups.push([]); cups[cups.length - 1].push(h); });
  return cups.map((items, k) => items.length > 0 && (
    <section key={k} style={{ marginTop: k ? 26 : 14 }}>
      <h2 style={{ fontFamily: HEAD, fontWeight: 800, fontSize: 23, lineHeight: 1.1 }}>{k === 0 ? 'Bu bardak' : k === 1 ? 'Önceki bardak' : 'Daha önce'}</h2>
      <ul style={{ listStyle: 'none' }}>
        {items.map(h => {
          const date = h.timestamp?.toDate?.();
          const free = h.type === 'free_redeemed', goat = h.type === 'goat_monthly';
          const label = h.type === 'stamp' ? (STAMP_CATEGORIES.find(c => c.id === h.productCategory)?.name || 'Damga') : TYPES[h.type] || 'İşlem';
          const when = date ? `${date.toLocaleDateString('tr-TR', { day: 'numeric', month: 'long' })} ${date.toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' })}` : '';
          return (
            <li key={h.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, padding: '13px 0', borderBottom: `1px solid ${T.line}` }}>
              <span style={{ display: 'flex', flexDirection: 'column', gap: 3, minWidth: 0 }}>
                <span style={{ fontSize: 17, fontWeight: 600, color: free ? T.green : goat ? T.gold : T.text }}>{label}</span>
                <span style={{ fontSize: 15, color: T.muted }}>{[when, branches[h.branchId]].filter(Boolean).join(', ')}</span>
                {(h.waiting || h.bonusAdded > 0) && <span style={{ fontSize: 15, color: T.soft }}>{h.waiting ? 'Bardak doluydu, yeni bardağa eklenir' : `${h.bonusAdded} davet damgası yeni bardağa eklendi`}</span>}
              </span>
              {free || goat ? <Icon name="gift" color={free ? T.green : T.gold} /> : h.cardAfter !== undefined && <span style={{ whiteSpace: 'nowrap' }}><Num size={26}>{h.cardAfter}</Num><Num size={17} color={T.muted}>/7</Num></span>}
            </li>
          );
        })}
      </ul>
    </section>
  ));
}

const Rules = () => <>
  <div style={{ marginTop: 6 }}>
    <Rule title="Kazandıranlar">Sıcak ve soğuk kahveler, blend, kokteyl, sıcak çikolata limonata ve Red Dream gibi soğuk içecekler.</Rule>
    <Rule title="Kazandırmayanlar">Türk kahvesi, çay, kutulu ürünler, tatlılar ve kasa önü ürünleri.</Rule>
    <Rule title="Her alışverişte bir damga">Birden fazla kahve alsan da tek damga eklenir. İki damga arasında en az 15 dakika olmalı.</Rule>
    <Rule title="Kendi kodunla">Damga almak için kendi hesabındaki QR kodu okut.</Rule>
    <Rule title="Yedi damga, bir kahve">Bardak dolunca bir kahve ücretsiz.</Rule>
    <Rule title="Müdavim 16 damgada">0 ile 15 damga arası Misafir, 16 damgadan sonra Müdavim olursun.</Rule>
  </div>
  <section style={{ marginTop: 18, background: T.gold, color: T.ink, borderRadius: 22, padding: '16px 18px' }}>
    <h2 style={{ fontFamily: HEAD, fontWeight: 800, fontSize: 25, lineHeight: 1.1 }}>GOAT üyelik 40 damgada</h2>
    <p style={{ marginTop: 5, fontSize: 16, lineHeight: 1.35, fontWeight: 500 }}>Her ay dilediğin bir kahve ücretsiz, tüm alışverişlerde %10 indirim. Ödemeden önce kodunu kasaya göster.</p>
  </section>
</>;

function Account({ userData, user, logout }) {
  const [showDelete, setShowDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState('');
  const remove = async () => {
    if (deleting) return;
    setDeleting(true); setError('');
    try { await deleteCustomer({ customerId: user.uid }); await logout(); }
    catch (e) { setDeleting(false); setShowDelete(false); setError('Hesap silinemedi. İnternetini kontrol edip tekrar dene.'); }
  };
  const rows = [['Telefon', maskPhone(userData.phone || '')], ['E-posta', userData.email || '—'], ['Doğum tarihi', userData.birthDate || '—'], ['Üyelik', userData.createdAt ? new Date(userData.createdAt.seconds * 1000).toLocaleDateString('tr-TR', { day: 'numeric', month: 'long', year: 'numeric' }) : '—']];
  return <>
    <dl style={{ marginTop: 14, background: T.sheet, borderRadius: 22, padding: '4px 18px' }}>
      {rows.map(([l, v], i) => (
        <div key={l} style={{ display: 'flex', justifyContent: 'space-between', gap: 16, padding: '14px 0', borderTop: i ? `1px solid ${T.line}` : 0, fontSize: 16 }}><dt style={{ color: T.muted, flex: 'none' }}>{l}</dt><dd style={{ fontWeight: 600, textAlign: 'right', overflowWrap: 'anywhere', minWidth: 0 }}>{v}</dd></div>
      ))}
    </dl>
    <div style={{ marginTop: 10 }}>
      <Row icon="shield" label="Gizlilik Politikası" onClick={() => window.open('/privacy-policy.html', '_blank')} />
      {!showDelete && <Row icon="close" label="Hesabımı Sil" color={T.red} arrow={false} last onClick={() => setShowDelete(true)} />}
    </div>
    {error && <div style={{ marginTop: 12 }}><Message>{error}</Message></div>}
    {showDelete && (
      <section style={{ marginTop: 18, background: T.sheet, borderRadius: 22, padding: 18, display: 'flex', flexDirection: 'column', gap: 12 }}>
        <p style={{ fontSize: 17, lineHeight: 1.4 }}>Hesabın, damgaların ve tüm bilgilerin kalıcı olarak silinecek. Bu işlem geri alınamaz.</p>
        <Button kind="danger" onClick={remove} disabled={deleting}>{deleting ? 'Siliniyor...' : 'Evet, Hesabımı Sil'}</Button>
        <Button kind="quiet" onClick={() => setShowDelete(false)}>Vazgeç</Button>
      </section>
    )}
  </>;
}

const VIEWS = { history: 'Geçmiş işlemler', rules: 'Damga kuralları', account: 'Hesap ve gizlilik' };

export default function CustomerProfile() {
  const { userData, user, logout } = useAuth();
  const [view, setView] = useState(null);
  if (!userData) return null;
  const open = (v) => { setView(v); window.scrollTo(0, 0); };
  const stamps = userData.totalStamps || 0;
  const level = userData.level || calculateLevel(stamps);
  const isGoat = level === 'goat';

  if (view) return (
    <div style={{ ...page, paddingBottom: NAV_SPACE }}>
      <Header color={isGoat ? T.gold : T.orange} />
      <main style={{ padding: '0 20px 16px' }}>
        <button type="button" onClick={() => open(null)} style={{ display: 'flex', alignItems: 'center', gap: 6, minHeight: 44, marginLeft: -6, border: 0, background: 'transparent', fontFamily: BODY, fontSize: 16, fontWeight: 600, color: T.muted, padding: 0, cursor: 'pointer' }}><Icon name="back" size={20} width={2} />Profile dön</button>
        <Title>{VIEWS[view]}</Title>
        {view === 'history' && <History user={user} />}
        {view === 'rules' && <Rules />}
        {view === 'account' && <Account userData={userData} user={user} logout={logout} />}
      </main>
    </div>
  );

  return (
    <div style={{ ...page, paddingBottom: NAV_SPACE }}>
      <Header color={isGoat ? T.gold : T.orange} />
      <main style={{ padding: '0 20px 10px', display: 'flex', flexDirection: 'column', gap: 20 }}>
        <Title right={<LevelChip level={level} />}>{userData.name}</Title>
        <div style={{ display: 'flex', justifyContent: 'space-between' }}>
          {[[stamps, 'Damga'], [Math.floor(stamps / 7), 'Ücretsiz kahve'], [userData.referralCount || 0, 'Davet']].map(([v, l]) => (
            <div key={l} style={{ display: 'flex', flexDirection: 'column', gap: 4 }}><Num>{v}</Num><span style={{ fontSize: 15, color: T.muted }}>{l}</span></div>
          ))}
        </div>
        {isGoat ? (
          <section style={{ background: T.gold, color: T.ink, borderRadius: 22, padding: '16px 18px' }}>
            <h2 style={{ fontFamily: HEAD, fontWeight: 800, fontSize: 25, lineHeight: 1.1 }}>GOAT üyesin</h2>
            <p style={{ marginTop: 4, fontSize: 16, lineHeight: 1.35, fontWeight: 500 }}>Her ay bir kahve ücretsiz, tüm alışverişlerde %10 indirim.</p>
          </section>
        ) : (
          <section style={{ background: T.sheet, borderRadius: 22, padding: '16px 18px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12, fontSize: 16, fontWeight: 600 }}><span>GOAT üyeliğe {Math.max(0, 40 - stamps)} damga kaldı</span><span>{stamps}/40</span></div>
            <div aria-hidden="true" style={{ position: 'relative', height: 8, borderRadius: 4, background: T.track, margin: '14px 0 8px' }}>
              <div style={{ width: `${Math.min(stamps / 40 * 100, 100)}%`, height: 8, borderRadius: 4, background: T.orange }} />
              <div style={{ position: 'absolute', left: '40%', top: -3, width: 2, height: 14, background: T.text }} />
            </div>
            <div style={{ position: 'relative', height: 20, fontSize: 14 }}>
              <span style={{ color: T.muted }}>Misafir</span>
              <span style={{ position: 'absolute', left: '40%', transform: 'translateX(-50%)', whiteSpace: 'nowrap' }}>Müdavim 16</span>
              <span style={{ position: 'absolute', right: 0, color: T.gold }}>GOAT 40</span>
            </div>
          </section>
        )}
        <div>
          <Row icon="list" label="Geçmiş işlemler" onClick={() => open('history')} />
          <Row icon="cup" label="Damga kuralları" onClick={() => open('rules')} />
          <Row icon="user" label="Hesap ve gizlilik" onClick={() => open('account')} />
          <Row icon="insta" label="Instagram" value="@caffedifiore.tr" onClick={() => window.open(INSTAGRAM, '_blank')} />
          <Row icon="exit" label="Çıkış yap" color={T.red} arrow={false} last onClick={logout} />
        </div>
      </main>
    </div>
  );
}
