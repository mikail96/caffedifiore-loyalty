import { useState, useEffect } from 'react';
import { useAuth } from '../../contexts/AuthContext.jsx';
import { db } from '../../config/firebase.js';
import { collection, getDocs, doc, getDoc, query, where } from 'firebase/firestore';
import { addStamp, redeemFree, redeemGoatMonthly } from '../../services/stampService.js';
import { STAMP_CATEGORIES, STAMP_CONFIG } from '../../config/constants.js';
import { calculateDistance } from '../../utils/helpers.js';
import { T, HEAD, Header, Icon, IconButton, TextButton, Num, LEVEL_NAMES, page, SAFE_BOTTOM } from '../../ui/fiore.jsx';
import { useToast, H2, Small } from '../../ui/panel.jsx';
import QrScanner from '../../ui/QrScanner.jsx';
import CustomerAction from '../../ui/CustomerAction.jsx';

export default function StaffPanel() {
  const { userData, logout } = useAuth();
  const [sel, setSel] = useState(null);
  const [gps, setGps] = useState(false);
  const [gpsDistance, setGpsDistance] = useState(null);
  const [gpsChecking, setGpsChecking] = useState(true);
  const [toast, msg] = useToast();
  const [logs, setLogs] = useState([]);
  const [tStamp, setTStamp] = useState(0);
  const [tFree, setTFree] = useState(0);
  const [campaigns, setCampaigns] = useState([]);
  // Aktif şube: çok şubeli personelde konuma göre en yakın yetkili şube seçilir
  const [activeBranch, setActiveBranch] = useState(userData?.branch);
  const [activeBranchName, setActiveBranchName] = useState('');
  const branchName = activeBranchName;

  // Kampanyaları yükle + bugünkü istatistikleri çek
  useEffect(() => {
    getDocs(query(collection(db, 'campaigns'), where('active', '==', true)))
      .then(snap => setCampaigns(snap.docs.map(d => ({ id: d.id, ...d.data() }))))
      .catch(() => {});

    // Personel istatistikleri — staff dokümanından oku (tek doküman, hızlı)
    if (userData?.id) {
      getDoc(doc(db, 'staff', userData.id))
        .then(snap => {
          if (snap.exists()) {
            const data = snap.data();
            setTStamp(data.totalStamps || 0);
            setTFree(data.totalFree || 0);
          }
        })
        .catch(() => {});
    }
  }, []);

  // GPS kontrolü — personelin yetkili olduğu tüm şubeler arasından en yakını bulunur
  const checkGPS = async () => {
    setGpsChecking(true);
    try {
      // Güncel yetkileri staff dokümanından oku (admin değiştirdiyse çıkış-giriş gerekmesin)
      let staffData = userData || {};
      try { const sSnap = await getDoc(doc(db, 'staff', userData.id)); if (sSnap.exists()) staffData = { ...staffData, ...sSnap.data() }; } catch (e) {}

      let allowed = [];
      if (staffData.allBranches) {
        const bSnap = await getDocs(collection(db, 'branches'));
        allowed = bSnap.docs.map(d => ({ id: d.id, ...d.data() }));
      } else {
        const ids = [...new Set([staffData.branch, ...(staffData.branches || [])].filter(Boolean))];
        const docs = await Promise.all(ids.map(id => getDoc(doc(db, 'branches', id))));
        allowed = docs.filter(d => d.exists()).map(d => ({ id: d.id, ...d.data() }));
      }
      const label = (b) => b?.shortName || b?.name || '';
      const primary = allowed.find(b => b.id === staffData.branch) || allowed[0];
      const withCoords = allowed.filter(b => b.lat && b.lng);

      // Koordinatı olmayan tek şubeli personel: eski davranış (izin ver)
      if (withCoords.length === 0) {
        if (primary) { setActiveBranch(primary.id); setActiveBranchName(label(primary)); }
        setGps(true); setGpsDistance(null); setGpsChecking(false);
        return;
      }
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          let best = null, bestDist = Infinity;
          withCoords.forEach(b => {
            const d = calculateDistance(pos.coords.latitude, pos.coords.longitude, b.lat, b.lng);
            if (d < bestDist) { bestDist = d; best = b; }
          });
          const distM = Math.round(bestDist);
          setActiveBranch(best.id);
          setActiveBranchName(label(best));
          setGpsDistance(distM);
          setGps(distM <= STAMP_CONFIG.gpsRadiusMeters);
          setGpsChecking(false);
        },
        () => { setGps(false); setGpsDistance(null); setGpsChecking(false); msg('Konum alınamadı!', 'error'); },
        { enableHighAccuracy: true, timeout: 10000 }
      );
    } catch (e) { setGps(true); setGpsChecking(false); }
  };
  useEffect(() => { checkGPS(); }, []);

  const now = () => new Date().toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' });

  // İşlemler — Cloud Function. Başarılıysa true döner
  const doStamp = async (cat) => {
    if (!sel || !gps || (sel.currentCard || 0) >= 7) return false;
    try {
      const result = await addStamp({ customerId: sel.id, staffId: userData.id, branchId: activeBranch, productCategory: cat });
      if (result.level !== sel.level) msg(`${sel.name} artık ${LEVEL_NAMES[result.level] || result.level}`, 'warning');
      setSel({ ...sel, currentCard: result.currentCard, totalStamps: result.totalStamps, level: result.level });
      setTStamp(p => p + 1);
      setLogs(p => [{ cn: sel.name, type: 'stamp', time: now(), cat }, ...p]);
      return true;
    } catch (e) { msg(e?.message || 'Damga eklenemedi, tekrar dene', 'error'); return false; }
  };

  const doFree = async () => {
    if (!sel || (sel.currentCard || 0) < 7) return false;
    try {
      const result = await redeemFree({ customerId: sel.id, staffId: userData.id, branchId: activeBranch });
      setSel({ ...sel, currentCard: result.currentCard, bonusWaiting: Math.max(0, (sel.bonusWaiting || 0) - result.currentCard) }); setTFree(p => p + 1);
      setLogs(p => [{ cn: sel.name, type: 'free', time: now() }, ...p]);
      return true;
    } catch (e) { msg(e?.message || 'İşlem yapılamadı, tekrar dene', 'error'); return false; }
  };

  const doGoat = async () => {
    if (!sel || sel.level !== 'goat' || sel.goatMonthlyUsed) return false;
    try {
      await redeemGoatMonthly({ customerId: sel.id, staffId: userData.id, branchId: activeBranch });
      setSel({ ...sel, goatMonthlyUsed: true });
      setLogs(p => [{ cn: sel.name, type: 'goat', time: now() }, ...p]);
      return true;
    } catch (e) { msg(e?.message || 'İşlem yapılamadı, tekrar dene', 'error'); return false; }
  };

  const place = gpsChecking ? 'Konum kontrol ediliyor' : gps ? `${branchName || 'Şube'}, şube alanında` : 'Şube alanında değilsin';
  const TARGET = { goat: 'Yalnızca GOAT üyelere', mudavim: 'Yalnızca Müdavim üyelere', misafir: 'Yalnızca Misafir üyelere' };
  const LOG = { stamp: ['Damga', T.orangeText], goat: ['GOAT aylık', T.gold], free: ['Ücretsiz', T.green] };

  return (
    <div style={{ ...page, display: 'flex', flexDirection: 'column', overflow: 'clip' }}>
      {toast}
      <Header right={<IconButton name="exit" label="Çıkış yap" color={T.muted} onClick={logout} />} />

      {sel ? (
        <CustomerAction key={sel.id} customer={sel} onStamp={doStamp} onFree={doFree} onGoat={doGoat} onNew={() => { setSel(null); window.scrollTo(0, 0); }} blocked={!gps ? 'Şube alanında değilsin, işlem yapılamaz' : ''} />
      ) : (
        <main style={{ flex: 1, padding: `0 20px calc(24px + ${SAFE_BOTTOM})`, display: 'flex', flexDirection: 'column', gap: 18 }}>
          <div>
            <h1 style={{ fontFamily: HEAD, fontWeight: 800, fontSize: 34, lineHeight: 1.05 }}>{userData?.name}</h1>
            <div style={{ display: 'flex', alignItems: 'center', gap: 7, color: gpsChecking ? T.muted : gps ? T.green : T.red }}>
              <Icon name="pin" size={20} width={2} />
              <span role="status" style={{ flex: 1, fontSize: 16, fontWeight: 600, lineHeight: 1.3 }}>{place}{!gpsChecking && !gps && gpsDistance !== null ? `, ${gpsDistance < 1000 ? `${gpsDistance} m` : `${Math.round(gpsDistance / 1000)} km`} uzaktasın` : ''}</span>
              <TextButton color={T.muted} onClick={checkGPS}>Yenile</TextButton>
            </div>
          </div>

          <section style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', background: T.sheet, borderRadius: 22, padding: '16px 18px' }}>
            {[[tStamp, 'Verilen damga'], [tFree, 'Ücretsiz kahve']].map(([v, l]) => <div key={l} style={{ display: 'flex', flexDirection: 'column', gap: 4 }}><Num>{v}</Num><Small>{l}</Small></div>)}
          </section>

          {campaigns.length > 0 && (
            <section style={{ display: 'flex', gap: 14, alignItems: 'flex-start', color: T.orangeText }}>
              <Icon name="horn" size={26} />
              <div style={{ display: 'flex', flexDirection: 'column', gap: 6, minWidth: 0 }}>
                <Small>Müşteriye hatırlat</Small>
                {campaigns.map(c => <span key={c.id} style={{ fontSize: 17, fontWeight: 600, lineHeight: 1.3, color: T.text }}>{c.title}{c.description ? `: ${c.description}` : ''}{TARGET[c.target] && <Small style={{ display: 'block', fontWeight: 400 }}>{TARGET[c.target]}</Small>}</span>)}
              </div>
            </section>
          )}

          <QrScanner onCustomer={c => { setSel(c); window.scrollTo(0, 0); }} onError={m => msg(m, 'error')} disabledText={gpsChecking ? 'Konum kontrol ediliyor...' : !gps ? 'Okutmak için şubede olman gerekiyor' : ''} />

          {logs.length > 0 && (
            <section>
              <H2 size={22}>Son işlemler</H2>
              <ul style={{ listStyle: 'none' }}>
                {logs.slice(0, 5).map((l, i) => (
                  <li key={i} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, padding: '12px 0', borderBottom: `1px solid ${T.line}` }}>
                    <span style={{ minWidth: 0 }}><span style={{ display: 'block', fontSize: 17, fontWeight: 600 }}>{l.cn}</span><Small>{[l.time, STAMP_CATEGORIES.find(c => c.id === l.cat)?.name].filter(Boolean).join(', ')}</Small></span>
                    <span style={{ flex: 'none', fontSize: 15, fontWeight: 700, color: LOG[l.type][1] }}>{LOG[l.type][0]}</span>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </main>
      )}
    </div>
  );
}
