import { useState } from 'react';
import { STAMP_CATEGORIES } from '../config/constants.js';
import { T, HEAD, BODY, Icon, Button, TextButton, LevelChip, Title, u } from './fiore.jsx';
import { CupScene, CupRise } from './Cup.jsx';
import { BackLink } from './panel.jsx';

const ICONS = { hot_coffee: 'mug', cold_coffee: 'ice', blend: 'cup', cocktail: 'glass', sei_perfetto: 'star', hot_chocolate: 'mug', milk_blend: 'cup', cold_drink: 'glass' };

// Müşteri bulunduktan sonraki ekran — personel ve yönetici aynı akışı kullanır.
// onStamp/onFree/onGoat işlemi yapar, başarılıysa true döner; hata mesajını çağıran gösterir.
export default function CustomerAction({ customer, onStamp, onFree, onGoat, onNew, blocked, bottom = '0px' }) {
  const [step, setStep] = useState(null);
  const [cat, setCat] = useState(null);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(null); // { text, from }
  const card = customer.currentCard || 0;
  const goat = customer.level === 'goat';
  const full = card >= 7;

  const run = async (fn, text, from, free) => {
    if (busy || blocked) return;
    setBusy(true);
    const ok = await fn();
    setBusy(false);
    if (ok) { setDone({ text, from, free }); setStep(null); setCat(null); window.scrollTo(0, 0); }
  };

  if (step === 'cat') {
    const picked = STAMP_CATEGORIES.find(c => c.id === cat);
    return (
      <div style={{ flex: 1, display: 'flex', flexDirection: 'column' }}>
        <div style={{ flex: 1, padding: '0 20px 16px', display: 'flex', flexDirection: 'column' }}>
          <BackLink onClick={() => { setStep(null); setCat(null); }}>{customer.name}</BackLink>
          <Title>Müşteri ne aldı?</Title>
          <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) minmax(0, 1fr)', gap: 10, marginTop: 12 }}>
            {STAMP_CATEGORIES.filter(c => c.eligible).map(c => {
              const on = cat === c.id;
              return (
                <button key={c.id} type="button" aria-pressed={on} onClick={() => setCat(c.id)} style={{ minHeight: 104, border: 0, borderRadius: 18, background: on ? T.orange : T.sheet, color: on ? T.ink : T.text, display: 'flex', flexDirection: 'column', alignItems: 'flex-start', gap: 6, padding: '13px 14px', textAlign: 'left', fontFamily: BODY, cursor: 'pointer' }}>
                  <Icon name={ICONS[c.id] || 'cup'} size={26} />
                  <span style={{ fontSize: 17, fontWeight: 700, lineHeight: 1.2 }}>{c.name}</span>
                  <span style={{ fontSize: 14, lineHeight: 1.3, color: on ? '#3A1602' : T.muted }}>{c.desc}</span>
                </button>
              );
            })}
          </div>
          <p style={{ marginTop: 14, fontSize: 15, lineHeight: 1.4, color: T.muted }}>Damga kazandırmaz: Türk kahvesi, çay, kutulu ürün, tatlı, ekstra ve kasa önü ürünleri.</p>
        </div>
        <div style={{ position: 'sticky', bottom, zIndex: 20, background: T.sheet, borderRadius: '26px 26px 0 0', padding: `16px 20px ${bottom === '0px' ? 'calc(18px + env(safe-area-inset-bottom, 0px))' : '18px'}`, display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 16 }}>
          <div style={{ minWidth: 0 }}>
            <div style={{ fontSize: 16, fontWeight: 600, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{picked ? picked.name : 'Ürün grubunu seç'}</div>
            <div style={{ fontFamily: HEAD, fontWeight: 800, fontSize: 28, lineHeight: 1.1, whiteSpace: 'nowrap' }}>{card}/7’den {card + 1}/7’ye</div>
          </div>
          <Button onClick={() => run(() => onStamp(cat), 'Damga eklendi', card)} disabled={!cat || busy || !!blocked} style={{ minHeight: 62, width: 'auto', flex: '1 1 120px', maxWidth: 190 }}>{busy ? 'Ekleniyor...' : 'Onayla'}</Button>
        </div>
      </div>
    );
  }

  const rising = done && done.from !== undefined && card > done.from;
  return (
    <div style={{ flex: 1, display: 'flex', flexDirection: 'column' }}>
      <section style={{ position: 'relative', height: u(372), flex: 'none' }}>
        {rising ? <CupRise key={card} from={done.from} to={card} gold={goat} size={390} style={{ right: 0, top: -36 }} /> : <CupScene level={card} gold={goat} style={{ right: 0, top: -36 }} />}
        <div style={{ position: 'absolute', zIndex: 2, left: 20, top: u(28), width: `max(140px, ${u(158)})`, display: 'flex', flexDirection: 'column', alignItems: 'flex-start', gap: 10 }}>
          <LevelChip level={customer.level} />
          <h1 style={{ fontFamily: HEAD, fontWeight: 800, fontSize: (customer.name || '').length > 14 ? 30 : 38, lineHeight: 1, overflowWrap: 'anywhere' }}>{customer.name}</h1>
          <span style={{ fontFamily: HEAD, fontWeight: 800, fontSize: 68, lineHeight: 0.95 }}>{card}<span style={{ fontSize: 32, color: T.muted }}>/7</span></span>
        </div>
      </section>
      <div style={{ position: 'relative', zIndex: 3, flex: 1, background: T.sheet, borderRadius: '30px 30px 0 0', padding: `20px 20px ${bottom === '0px' ? 24 : 48}px`, display: 'flex', flexDirection: 'column', gap: 12 }}>
        {done ? <>
          <div role="status" style={{ background: T.green, color: T.ink, borderRadius: 16, padding: '14px 16px', display: 'flex', alignItems: 'center', gap: 12, fontSize: 19, fontWeight: 700 }}><Icon name="check" size={26} width={2.6} />{done.text}</div>
          {done.free && card > 0 && <p style={{ fontSize: 17, fontWeight: 600, lineHeight: 1.4, textAlign: 'center' }}>Bekleyen {card} davet damgası yeni bardağına eklendi</p>}
          <Button onClick={onNew} style={{ minHeight: 68, fontSize: 20 }}>Başka müşteri okut</Button>
          <TextButton color={T.muted} onClick={() => setDone(null)} style={{ alignSelf: 'center' }}>Bu müşteriyle devam et</TextButton>
        </> : <>
          {goat && <div style={{ background: T.gold, color: T.ink, borderRadius: 16, padding: '13px 16px', fontSize: 17, fontWeight: 700 }}>Kasada %10 indirim uygula</div>}
          {full
            ? <Button kind="green" onClick={() => run(onFree, 'Ücretsiz kahve verildi', undefined, true)} disabled={busy || !!blocked} style={{ minHeight: 72, fontSize: 20 }}>{busy ? 'İşleniyor...' : 'Ücretsiz kahvesini ver'}</Button>
            : <Button onClick={() => { setStep('cat'); window.scrollTo(0, 0); }} disabled={busy || !!blocked} style={{ minHeight: 72, fontSize: 21 }}>Damga ekle</Button>}
          {goat && (customer.goatMonthlyUsed
            ? <p style={{ fontSize: 16, lineHeight: 1.4, color: T.muted, textAlign: 'center' }}>Bu ayın GOAT kahvesini kullandı</p>
            : <Button kind="quiet" onClick={() => run(onGoat, 'GOAT aylık kahvesi verildi')} disabled={busy || !!blocked} style={{ minHeight: 60, color: T.gold }}>GOAT aylık kahvesini ver</Button>)}
          <p style={{ fontSize: 16, lineHeight: 1.4, color: T.muted, textAlign: 'center' }}>{full ? 'Bardak dolu. Yeni damga için önce ücretsiz kahvesini ver.' : `Ücretsiz kahveye ${7 - card} damga var`}</p>
          {blocked && <p role="alert" style={{ fontSize: 16, fontWeight: 600, color: T.red, textAlign: 'center' }}>{blocked}</p>}
          {bottom === '0px' && <TextButton onClick={onNew} style={{ alignSelf: 'center' }}>Başka müşteri okut</TextButton>}
        </>}
      </div>
    </div>
  );
}
