import { useState, useEffect } from 'react';
import { db } from '../../config/firebase.js';
import { collection, getDocs, query, where, orderBy, limit, Timestamp } from 'firebase/firestore';
import { STAMP_CATEGORIES } from '../../config/constants.js';
import { T, HEAD, Title, Num, TextButton, LEVEL_NAMES } from '../../ui/fiore.jsx';
import { Segmented, H2, Small, Empty } from '../../ui/panel.jsx';

const th = (align) => ({ textAlign: align, fontSize: 14, fontWeight: 500, color: T.muted, padding: '10px 0 8px' });
const td = { textAlign: 'right', padding: '11px 0 11px 10px', borderTop: `1px solid ${T.line}`, fontFamily: HEAD, fontSize: 22, fontWeight: 700, verticalAlign: 'middle' };
const Table = ({ heads, rows }) => (
  <table style={{ width: '100%', borderCollapse: 'separate', borderSpacing: 0 }}>
    <thead><tr>{heads.map((h, i) => <th key={h} scope="col" style={th(i ? 'right' : 'left')}>{h}</th>)}</tr></thead>
    <tbody>{rows.map(([key, name, sub, ...nums]) => (
      <tr key={key}><th scope="row" style={{ textAlign: 'left', padding: '11px 0', borderTop: `1px solid ${T.line}`, fontSize: 17, fontWeight: 600 }}>{name}{sub && <Small style={{ display: 'block', fontWeight: 400 }}>{sub}</Small>}</th>{nums.map((n, i) => <td key={i} style={td}>{n}</td>)}</tr>
    ))}</tbody>
  </table>
);
const Bars = ({ rows }) => {
  const max = Math.max(...rows.map(r => r[1]), 1);
  return <div style={{ display: 'flex', flexDirection: 'column', gap: 14, marginTop: 14 }}>{rows.map(([label, n]) => (
    <div key={label} style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: 12 }}><span style={{ fontSize: 16 }}>{label}</span><Num size={22}>{n}</Num></div>
      <div aria-hidden="true" style={{ height: 6, borderRadius: 3, background: T.track }}><div style={{ height: 6, borderRadius: 3, background: T.orange, width: `${(n / max) * 100}%` }} /></div>
    </div>
  ))}</div>;
};

export default function Dashboard({ customers, staffList, stampLogs, branches, go, loaded }) {
  const [dashPeriod, setDashPeriod] = useState('thisMonth');
  const [periodLogs, setPeriodLogs] = useState(null);
  const [dashLoading, setDashLoading] = useState(true);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (!loaded) return;
    let stale = false; // dönem hızlı değiştirilirse eski cevap yenisinin üstüne yazmasın
    const done = (logs, err = false) => { if (!stale) { setPeriodLogs(logs); setFailed(err); setDashLoading(false); } };
    const load = async () => {
      setDashLoading(true);
      if (dashPeriod === 'allTime') {
        // tüm loglar (orderBy yok, timestamp olmayan kayıtlar da gelsin)
        try { const all = await getDocs(collection(db, 'stampLogs')); done(all.docs.map(d => ({ id: d.id, ...d.data() }))); }
        catch (e) { console.error('allTime log hatası:', e); done(stampLogs, true); }
        return;
      }
      const now = new Date(), y = now.getFullYear(), m = now.getMonth(), d = now.getDate();
      const [startDate, endDate] = dashPeriod === 'today' ? [new Date(y, m, d), new Date(y, m, d + 1)] : dashPeriod === 'thisMonth' ? [new Date(y, m, 1), new Date(y, m + 1, 1)] : [new Date(y, m - 1, 1), new Date(y, m, 1)];
      try {
        const snap = await getDocs(query(collection(db, 'stampLogs'), where('timestamp', '>=', Timestamp.fromDate(startDate)), where('timestamp', '<', Timestamp.fromDate(endDate)), orderBy('timestamp', 'desc'), limit(5000)));
        done(snap.docs.map(x => ({ id: x.id, ...x.data() })));
      } catch (e) { console.error('Period log yükleme hatası:', e); done([], true); }
    };
    load();
    return () => { stale = true; };
  }, [dashPeriod, loaded]);

  const view = () => {
    const logs = periodLogs || [];
    const isAllTime = dashPeriod === 'allTime';
    const stampRows = logs.filter(l => l.type === 'stamp' || l.type === 'admin_add');
    const pStamps = isAllTime ? customers.reduce((s, c) => s + (c.totalStamps || 0), 0) : stampRows.length;
    // Tüm zamanlar: her ücretsiz kahve kartı 7'den 0'a indirir → müşteri kayıtlarından hesaplanır (loglar eskidikçe silinse de doğru kalır)
    const pFree = isAllTime
      ? customers.reduce((s, c) => s + Math.max(0, Math.floor(((c.totalStamps || 0) - (c.currentCard || 0)) / 7)), 0)
      : logs.filter(l => l.type === 'free_redeemed').length;
    const pGoatFree = logs.filter(l => l.type === 'goat_monthly').length;
    const pReferral = isAllTime ? customers.reduce((s, c) => s + (c.referralBonusCount || 0), 0) : logs.filter(l => l.type === 'referral_bonus').length;
    const firstLog = isAllTime ? logs.reduce((m, l) => { const t = l.timestamp?.seconds; return t && (!m || t < m) ? t : m; }, null) : null;
    const since = firstLog ? new Date(firstLog * 1000).toLocaleDateString('tr-TR', { day: 'numeric', month: 'long', year: 'numeric' }) : '';
    const now = new Date(), y = now.getFullYear(), m = now.getMonth();
    const from = dashPeriod === 'today' ? new Date(y, m, now.getDate()) : dashPeriod === 'thisMonth' ? new Date(y, m, 1) : new Date(y, m - 1, 1);
    const to = dashPeriod === 'lastMonth' ? new Date(y, m, 1) : new Date(8640000000000000);
    const newCusts = customers.filter(c => { const reg = c.createdAt?.toDate?.() || c.createdAt; return reg && reg >= from && reg < to; }).length;

    // Personel performansı
    const staffPerf = {};
    logs.forEach(l => {
      if ((l.type === 'stamp' || l.type === 'free_redeemed' || l.type === 'goat_monthly') && l.staffName && !['Admin', 'Admin QR', 'system', 'Referans Bonus'].includes(l.staffName)) {
        staffPerf[l.staffName] ||= { stamps: 0, free: 0 };
        if (l.type === 'stamp') staffPerf[l.staffName].stamps++; else staffPerf[l.staffName].free++;
      }
    });
    if (isAllTime) staffList.forEach(st => { if (st.name && ((st.totalStamps || 0) + (st.totalFree || 0)) > 0) staffPerf[st.name] = { stamps: st.totalStamps || 0, free: st.totalFree || 0 }; });
    const staffRanking = Object.entries(staffPerf).sort((a, b) => (b[1].stamps + b[1].free) - (a[1].stamps + a[1].free));
    const branchOf = (name) => { const s = staffList.find(x => x.name === name); return s ? branches[s.branch]?.shortName || branches[s.branch]?.name || '' : ''; };

    // Şube ve ürün grubu dağılımı
    const byBranch = {}, cats = {};
    logs.forEach(l => {
      if (l.type !== 'stamp') return;
      if (l.branchId) { const n = branches[l.branchId]?.shortName || branches[l.branchId]?.name || 'Silinmiş şube'; byBranch[n] = (byBranch[n] || 0) + 1; }
      if (l.productCategory) cats[l.productCategory] = (cats[l.productCategory] || 0) + 1;
    });
    const desc = (o) => Object.entries(o).sort((a, b) => b[1] - a[1]);
    const catRows = desc(cats).slice(0, 5).map(([id, n]) => [STAMP_CATEGORIES.find(x => x.id === id)?.name || id, n]);

    // Grafik: ay seçiliyse gün gün, bugün seçiliyse saat saat
    let slots = [], first = '', last = '', nowIdx = -1, name = () => '';
    if (dashPeriod === 'today') {
      const hrs = stampRows.map(l => l.timestamp?.toDate?.().getHours()).filter(h => h !== undefined);
      const a = Math.min(8, ...hrs), b = Math.max(now.getHours(), ...hrs, a + 1);
      slots = Array.from({ length: b - a + 1 }, (_, i) => hrs.filter(h => h === a + i).length);
      first = `${a}:00`; last = `${b}:00`; nowIdx = now.getHours() - a; name = (i) => `saat ${a + i}:00`;
    } else if (!isAllTime) {
      const days = dashPeriod === 'thisMonth' ? now.getDate() : new Date(y, m, 0).getDate();
      slots = Array(days).fill(0);
      stampRows.forEach(l => { const d = l.timestamp?.toDate?.().getDate(); if (d) slots[d - 1]++; });
      const mon = from.toLocaleDateString('tr-TR', { month: 'long' });
      first = `1 ${mon}`; last = `${days} ${mon}`; if (dashPeriod === 'thisMonth') nowIdx = days - 1; name = (i) => `${i + 1} ${mon}`;
    }
    const top = Math.max(...slots, 0), best = slots.indexOf(top);
    const stats = [
      isAllTime ? null : [newCusts, 'Yeni üye'], [pFree, 'Ücretsiz kahve', T.green], [pGoatFree, 'GOAT aylık kahve', T.gold], [pReferral, 'Davet damgası'],
      [customers.length, 'Toplam üye'], [customers.filter(c => c.level === 'goat').length, 'GOAT üye', T.gold],
    ].filter(Boolean);
    const best5 = [...customers].sort((a, b) => (b.totalStamps || 0) - (a.totalStamps || 0)).slice(0, 5);

    return <>
      {failed && <p role="alert" style={{ fontSize: 16, color: T.red, fontWeight: 600, lineHeight: 1.4 }}>Kayıtların bir kısmı yüklenemedi, sayılar eksik olabilir.</p>}
      <section style={{ background: T.sheet, borderRadius: 24, padding: '18px 18px 14px' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', gap: 12 }}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}><span style={{ fontSize: 16, fontWeight: 600, color: T.soft }}>Verilen damga</span><Num size={76}>{pStamps}</Num></div>
          {dashPeriod === 'thisMonth' && <div style={{ textAlign: 'right', display: 'flex', flexDirection: 'column', gap: 2 }}><Small>Bugün</Small><Num size={30} color={T.orangeText}>{slots[nowIdx] || 0}</Num></div>}
        </div>
        {slots.length > 0 && top > 0 && <>
          <div role="img" aria-label={`Verilen damga dağılımı, en yoğun ${name(best)}: ${top} damga`} style={{ display: 'flex', alignItems: 'flex-end', gap: 3, height: 100, marginTop: 14, borderBottom: `1px solid ${T.border}` }}>
            {slots.map((n, i) => <span key={i} title={`${name(i)}: ${n} damga`} style={{ flex: 1, height: n ? Math.max(4, (n / top) * 98) : 0, borderRadius: '3px 3px 0 0', background: i === nowIdx || (nowIdx < 0 && i === best) ? T.orange : '#8A4218' }} />)}
          </div>
          <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 7 }}><Small style={{ fontSize: 14 }}>{first}</Small><Small style={{ fontSize: 14 }}>{last}</Small></div>
          <p style={{ marginTop: 8, fontSize: 15, color: T.soft }}>En yoğun: {name(best)}, {top} damga</p>
        </>}
      </section>

      <section style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '18px 12px' }}>
        {stats.map(([n, l, c]) => <div key={l} style={{ display: 'flex', flexDirection: 'column', gap: 5 }}><Num color={c}>{n}</Num><span style={{ fontSize: 16, color: T.soft }}>{l}</span></div>)}
      </section>
      {isAllTime && since && <Small>GOAT aylık, şube ve ürün dağılımı {since} tarihinden beri tutulan kayıtlardan.</Small>}

      {desc(byBranch).length > 0 && <section><H2>Şubeler</H2><Bars rows={desc(byBranch)} /></section>}
      {staffRanking.length > 0 && <section><H2>Personel</H2><Table heads={['Ad', 'Damga', 'Ücretsiz']} rows={staffRanking.map(([n, s]) => [n, n, branchOf(n), s.stamps, s.free])} /></section>}
      {catRows.length > 0 && <section><H2>En çok alınanlar</H2><Bars rows={catRows} /></section>}
      {best5.length > 0 && <section><H2 right={<TextButton onClick={() => go('cust')} style={{ minHeight: 32 }}>Tümü</TextButton>}>En çok gelenler</H2><Table heads={['Müşteri', 'Toplam damga']} rows={best5.map(c => [c.id, c.name, LEVEL_NAMES[c.level] || 'Misafir', c.totalStamps || 0])} /></section>}
      {!isAllTime && pStamps === 0 && !failed && <Empty>Bu dönemde henüz damga verilmemiş.</Empty>}
    </>;
  };

  return (
    <main style={{ padding: '0 20px 52px', display: 'flex', flexDirection: 'column', gap: 24 }}>
      <Title>Özet</Title>
      <div style={{ marginTop: -10 }}><Segmented label="Dönem" options={[['today', 'Bugün'], ['thisMonth', 'Bu ay'], ['lastMonth', 'Geçen ay'], ['allTime', 'Tümü']]} value={dashPeriod} onChange={setDashPeriod} /></div>
      {dashLoading ? <Empty>Yükleniyor...</Empty> : view()}
    </main>
  );
}
