import { useState } from 'react';
import { addStamp, redeemFree, redeemGoatMonthly } from '../../services/stampService.js';
import { T, Title } from '../../ui/fiore.jsx';
import QrScanner from '../../ui/QrScanner.jsx';
import CustomerAction from '../../ui/CustomerAction.jsx';
import { NAV_HEIGHT } from './AdminPanel.jsx';

const ADMIN = { staffId: 'admin', branchId: 'admin', isAdmin: true };

export default function Scan({ setCustomers, msg }) {
  const [sel, setSel] = useState(null);
  const apply = (upd) => { setSel(p => ({ ...p, ...upd })); setCustomers(p => p.map(x => x.id === sel.id ? { ...x, ...upd } : x)); return true; };
  const attempt = async (fn) => { try { return await fn(); } catch (e) { msg(e?.message || 'İşlem yapılamadı, tekrar dene', 'error'); return false; } };

  if (sel) return (
    <CustomerAction key={sel.id} customer={sel} bottom={NAV_HEIGHT} onNew={() => { setSel(null); window.scrollTo(0, 0); }}
      onStamp={cat => attempt(async () => { const r = await addStamp({ customerId: sel.id, productCategory: cat, ...ADMIN }); return apply({ currentCard: r.currentCard, totalStamps: r.totalStamps, level: r.level }); })}
      onFree={() => attempt(async () => { const r = await redeemFree({ customerId: sel.id, ...ADMIN }); return apply({ currentCard: r.currentCard, bonusWaiting: Math.max(0, (sel.bonusWaiting || 0) - r.currentCard) }); })}
      onGoat={() => attempt(async () => { await redeemGoatMonthly({ customerId: sel.id, ...ADMIN }); return apply({ goatMonthlyUsed: true }); })} />
  );
  return (
    <main style={{ flex: 1, padding: '0 20px 36px', display: 'flex', flexDirection: 'column', gap: 14 }}>
      <Title>Müşteri okut</Title>
      <p style={{ fontSize: 17, lineHeight: 1.4, color: T.soft }}>Yönetici olarak her yerden işlem yapabilirsin, şube konumu aranmaz.</p>
      <QrScanner onCustomer={c => { setSel(c); window.scrollTo(0, 0); }} onError={m => msg(m, 'error')} minHeight={320} />
    </main>
  );
}
