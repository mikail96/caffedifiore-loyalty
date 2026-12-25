import { useState } from 'react';
import { STAMP_CATEGORIES } from '../../config/constants.js';
import { T, Button, Title } from '../../ui/fiore.jsx';
import { Empty, H2, Small } from '../../ui/panel.jsx';

const TYPES = { stamp: ['Damga', T.orangeText], goat_monthly: ['GOAT aylık', T.gold], admin_add: ['Yönetici ekledi', T.soft], admin_remove: ['Yönetici geri aldı', T.soft], referral_bonus: ['Davet', T.soft], free_redeemed: ['Ücretsiz', T.green] };
const PAGE = 50;

export default function Logs({ stampLogs, branches, loaded }) {
  const [shown, setShown] = useState(PAGE);
  const today = new Date().toDateString(), yesterday = new Date(Date.now() - 864e5).toDateString();
  const days = [];
  stampLogs.slice(0, shown).forEach(l => {
    const d = l.timestamp?.toDate?.();
    const key = d ? d.toDateString() : '?';
    if (!days.length || days[days.length - 1].key !== key) days.push({ key, title: key === today ? 'Bugün' : key === yesterday ? 'Dün' : d ? d.toLocaleDateString('tr-TR', { day: 'numeric', month: 'long', weekday: 'long' }) : 'Tarihsiz', items: [] });
    days[days.length - 1].items.push(l);
  });
  const detail = (l) => [
    l.timestamp?.toDate?.().toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' }),
    ['Admin QR', 'Admin', 'Referans Bonus'].includes(l.staffName) ? '' : l.staffName,
    branches[l.branchId]?.shortName || branches[l.branchId]?.name || '',
    l.waiting ? 'yeni bardağı bekliyor' : l.bonusAdded > 0 ? `${l.bonusAdded} davet damgası eklendi` : '',
    l.productCategory ? STAMP_CATEGORIES.find(c => c.id === l.productCategory)?.name || l.productCategory : '',
  ].filter(Boolean).join(', ');

  return (
    <main style={{ padding: '0 20px 52px', display: 'flex', flexDirection: 'column', gap: 18 }}>
      <Title right={<Small>Son {stampLogs.length} kayıt</Small>}>İşlemler</Title>
      {!loaded ? <Empty>Yükleniyor...</Empty> : !stampLogs.length && <Empty>Henüz işlem yok.</Empty>}
      {days.map((day, k) => (
        <section key={day.key + k}>
          <H2 size={22}>{day.title}</H2>
          <ul style={{ listStyle: 'none' }}>{day.items.map((l, i) => { const [t, c] = TYPES[l.type] || ['İşlem', T.soft]; return (
            <li key={l.id || i} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, padding: '12px 0', borderBottom: `1px solid ${T.line}` }}>
              <span style={{ minWidth: 0 }}><span style={{ display: 'block', fontSize: 17, fontWeight: 600, overflowWrap: 'anywhere' }}>{l.customerName}</span><Small>{detail(l)}</Small></span>
              <span style={{ flex: 'none', maxWidth: 110, textAlign: 'right', fontSize: 15, fontWeight: 700, color: c }}>{t}</span>
            </li>); })}</ul>
        </section>
      ))}
      {stampLogs.length > shown && <Button kind="quiet" onClick={() => setShown(s => s + PAGE)}>Daha fazla göster</Button>}
    </main>
  );
}
