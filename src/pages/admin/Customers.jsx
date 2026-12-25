import { useState } from 'react';
import { db } from '../../config/firebase.js';
import { doc, updateDoc } from 'firebase/firestore';
import { redeemFree, adminAdjustStamp, deleteCustomer } from '../../services/stampService.js';
import { T, HEAD, BODY, Icon, Button, LevelChip, Title, u } from '../../ui/fiore.jsx';
import { CupScene } from '../../ui/Cup.jsx';
import { BackLink, ConfirmButton, Empty, Pair, Small } from '../../ui/panel.jsx';

const PAGE = 50;
const low = (s) => (s || '').toLocaleLowerCase('tr');

const MiniCup = ({ n, gold }) => (
  <span aria-hidden="true" style={{ flex: 'none', position: 'relative', overflow: 'hidden', width: 34, height: 46, clipPath: 'polygon(0 0, 100% 0, 84% 100%, 16% 100%)', background: T.track }}>
    <span style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: `${(Math.min(n, 7) / 7) * 100}%`, background: gold ? T.gold : T.orange }} />
  </span>
);

function Detail({ c, customers, setCustomers, setStampLogs, msg, onBack }) {
  const [busy, setBusy] = useState(false);
  const card = c.currentCard || 0, goat = c.level === 'goat';
  const patch = (upd) => setCustomers(p => p.map(x => x.id === c.id ? { ...x, ...upd } : x));
  const run = async (fn) => { if (busy) return; setBusy(true); try { await fn(); } catch (e) { msg(e?.message || 'İşlem yapılamadı, tekrar dene', 'error'); } setBusy(false); };

  const adjust = (delta) => run(async () => {
    const r = await adminAdjustStamp({ customerId: c.id, action: delta > 0 ? 'add' : 'remove' });
    patch({ currentCard: r.currentCard, totalStamps: r.totalStamps, level: r.level });
    const now = new Date();
    setStampLogs(p => [{ id: 'yerel' + now.getTime(), customerId: c.id, customerName: c.name, type: delta > 0 ? 'admin_add' : 'admin_remove', cardAfter: r.currentCard, timestamp: { seconds: now.getTime() / 1000, toDate: () => now } }, ...p]);
    msg(delta > 0 ? `1 damga eklendi, ${r.currentCard}/7` : `1 damga geri alındı, ${r.currentCard}/7`);
  });
  const step = (label, sign, delta, off) => (
    <button type="button" aria-label={label} disabled={off || busy} onClick={() => adjust(delta)} style={{ width: 48, height: 48, border: 0, borderRadius: 14, background: delta > 0 ? T.orange : T.raised, color: delta > 0 ? T.ink : T.text, fontFamily: BODY, fontWeight: 700, fontSize: 26, lineHeight: 1, opacity: off ? 0.4 : 1, cursor: 'pointer' }}>{sign}</button>
  );
  const info = [['Telefon', c.phone || '—'], ['E-posta', c.email || '—'], ['Davet kodu', c.referralCode || '—'], ['Davet eden', c.referredBy ? customers.find(x => x.id === c.referredBy)?.name || 'Silinmiş üye' : 'Yok'], ['Toplam damga', c.totalStamps || 0], ...(c.bonusWaiting > 0 ? [['Bekleyen davet damgası', c.bonusWaiting]] : []), ['Kayıt', c.createdAt?.seconds ? new Date(c.createdAt.seconds * 1000).toLocaleDateString('tr-TR', { day: 'numeric', month: 'long', year: 'numeric' }) : '—']];

  const invited = customers.filter(x => x.referredBy === c.id);

  return (
    <main style={{ position: 'relative', padding: '0 20px 52px', display: 'flex', flexDirection: 'column', gap: 14 }}>
      <CupScene level={card} gold={goat} size={330} style={{ right: -8, top: -46 }} />
      <div style={{ position: 'relative', zIndex: 2 }}><BackLink onClick={onBack}>Müşteriler</BackLink></div>
      <div style={{ position: 'relative', zIndex: 2, minHeight: u(210), width: `max(170px, ${u(190)})`, display: 'flex', flexDirection: 'column', alignItems: 'flex-start', gap: 12 }}>
        <h1 style={{ fontFamily: HEAD, fontWeight: 800, fontSize: (c.name || '').length > 14 ? 30 : 38, lineHeight: 1, overflowWrap: 'anywhere' }}>{c.name}</h1>
        <LevelChip level={c.level} />
        <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginTop: 6 }}>
          {step('Damga geri al', '−', -1, card <= 0 || (c.totalStamps || 0) <= 0)}
          <span style={{ fontFamily: HEAD, fontWeight: 800, fontSize: 40, lineHeight: 1 }}>{card}/7</span>
          {step('Damga ekle', '+', 1, card >= 7)}
        </div>
      </div>
      <dl style={{ position: 'relative', zIndex: 2, background: T.sheet, borderRadius: 22, padding: '4px 18px' }}>
        {info.map(([l, v], i) => <div key={l} style={{ display: 'flex', justifyContent: 'space-between', gap: 16, padding: '13px 0', borderTop: i ? `1px solid ${T.line}` : 0, fontSize: 16 }}><dt style={{ color: T.muted, flex: 'none' }}>{l}</dt><dd style={{ fontWeight: 600, textAlign: 'right', overflowWrap: 'anywhere', minWidth: 0 }}>{v}</dd></div>)}
      </dl>
      {invited.length > 0 && (
        <section style={{ position: 'relative', zIndex: 2, background: T.sheet, borderRadius: 22, padding: '14px 18px 6px' }}>
          <h2 style={{ fontFamily: HEAD, fontWeight: 800, fontSize: 22, lineHeight: 1.1 }}>Davet ettikleri</h2>
          {invited.map((x, i) => <div key={x.id} style={{ display: 'flex', justifyContent: 'space-between', gap: 16, padding: '12px 0', borderTop: i ? `1px solid ${T.line}` : 0, fontSize: 16 }}><span style={{ fontWeight: 600, minWidth: 0, overflowWrap: 'anywhere' }}>{x.name}</span><span style={{ flex: 'none', color: (x.totalStamps || 0) > 0 ? T.green : T.muted }}>{(x.totalStamps || 0) > 0 ? 'İlk kahvesini aldı' : 'Henüz kahve almadı'}</span></div>)}
        </section>
      )}
      {card >= 7 && <Button kind="green" disabled={busy} onClick={() => run(async () => { const r = await redeemFree({ customerId: c.id, staffId: 'admin', branchId: 'admin', isAdmin: true }); patch({ currentCard: r.currentCard, bonusWaiting: Math.max(0, (c.bonusWaiting || 0) - r.currentCard) }); msg(r.currentCard ? `Ücretsiz kahve verildi, bekleyen ${r.currentCard} davet damgası eklendi` : 'Ücretsiz kahve verildi, bardak sıfırlandı'); })}>Ücretsiz kahvesini ver, bardağı sıfırla</Button>}
      {!goat ? (
        <Button kind="gold" disabled={busy} onClick={() => run(async () => { const upd = { level: 'goat', goatMonthlyUsed: false, manualGoat: true }; await updateDoc(doc(db, 'customers', c.id), upd); patch(upd); msg(`${c.name} artık GOAT`); })}>GOAT yap</Button>
      ) : (
        <Pair>
          <Button kind="quiet" disabled={busy || !c.goatMonthlyUsed} style={{ fontSize: 16, padding: '6px 10px' }} onClick={() => run(async () => { await updateDoc(doc(db, 'customers', c.id), { goatMonthlyUsed: false }); patch({ goatMonthlyUsed: false }); msg('GOAT aylık kahvesi yeniden açıldı'); })}>{c.goatMonthlyUsed ? 'Aylık kahveyi yeniden aç' : 'Aylık kahvesi duruyor'}</Button>
          <Button kind="quiet" disabled={busy} style={{ fontSize: 16, padding: '6px 10px' }} onClick={() => run(async () => { const level = (c.totalStamps || 0) >= 16 ? 'mudavim' : 'misafir'; await updateDoc(doc(db, 'customers', c.id), { level, manualGoat: false }); patch({ level, manualGoat: false }); msg('GOAT üyeliği kaldırıldı'); })}>GOAT üyeliğini kaldır</Button>
        </Pair>
      )}
      <ConfirmButton ask="Hesap kalıcı silinir. Tekrar bas" style={{ alignSelf: 'center' }} onConfirm={() => run(async () => { await deleteCustomer({ customerId: c.id }); onBack(); setCustomers(p => p.filter(x => x.id !== c.id)); msg(`${c.name} silindi`); })}>Müşteriyi sil</ConfirmButton>
    </main>
  );
}

export default function Customers({ customers, setCustomers, setStampLogs, msg, loaded }) {
  const [search, setSearch] = useState('');
  const [open, setOpen] = useState(null);
  const [shown, setShown] = useState(PAGE);
  const digits = search.replace(/\D/g, '').replace(/^0+/, '');
  const filtered = search.trim() ? customers.filter(c => low(c.name).includes(low(search.trim())) || (digits.length > 2 && (c.phone || '').includes(digits))) : customers;
  const current = open && customers.find(c => c.id === open);
  if (current) return <Detail c={current} customers={customers} setCustomers={setCustomers} setStampLogs={setStampLogs} msg={msg} onBack={() => { setOpen(null); window.scrollTo(0, 0); }} />;

  return (
    <main style={{ padding: '0 20px 52px', display: 'flex', flexDirection: 'column', gap: 12 }}>
      <Title right={<Small style={{ fontSize: 16 }}>{customers.length} üye</Small>}>Müşteriler</Title>
      <div style={{ position: 'relative', color: T.muted }}>
        <span style={{ position: 'absolute', left: 16, top: 15 }}><Icon name="search" /></span>
        <input type="search" aria-label="Müşteri ara" placeholder="İsim veya telefon ara" value={search} onChange={e => { setSearch(e.target.value); setShown(PAGE); }} style={{ height: 54, width: '100%', border: 0, borderRadius: 16, background: T.raised, color: T.text, fontFamily: BODY, fontWeight: 500, fontSize: 17, padding: '0 16px 0 52px', WebkitAppearance: 'none', appearance: 'none' }} />
      </div>
      {!loaded ? <Empty>Yükleniyor...</Empty> : filtered.length === 0 ? <Empty>{search ? 'Bu isim veya telefonla müşteri yok.' : 'Henüz üye yok.'}</Empty> : (
        <ul style={{ listStyle: 'none' }}>
          {filtered.slice(0, shown).map(c => (
            <li key={c.id}>
              <button type="button" onClick={() => { setOpen(c.id); window.scrollTo(0, 0); }} style={{ width: '100%', border: 0, borderBottom: `1px solid ${T.line}`, background: 'transparent', color: T.text, fontFamily: BODY, textAlign: 'left', display: 'flex', alignItems: 'center', gap: 14, padding: '13px 0', cursor: 'pointer' }}>
                <MiniCup n={c.currentCard || 0} gold={c.level === 'goat'} />
                <span style={{ flex: 1, minWidth: 0 }}><span style={{ display: 'block', fontSize: 18, fontWeight: 600, overflowWrap: 'anywhere' }}>{c.name}</span><Small>Bardak {c.currentCard || 0}/7, toplam {c.totalStamps || 0}</Small></span>
                <LevelChip level={c.level} />
              </button>
            </li>
          ))}
        </ul>
      )}
      {filtered.length > shown && <Button kind="quiet" onClick={() => setShown(s => s + PAGE)}>Daha fazla göster ({filtered.length - shown})</Button>}
    </main>
  );
}
