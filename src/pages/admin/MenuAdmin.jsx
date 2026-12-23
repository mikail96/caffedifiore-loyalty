import { useState } from 'react';
import { db } from '../../config/firebase.js';
import { doc, setDoc, updateDoc } from 'firebase/firestore';
import { groupByCategory, getCategories } from '../../services/menuService.js';
import { T, HEAD, BODY, Button, Field, TextButton, Title } from '../../ui/fiore.jsx';
import { ConfirmButton, Empty, H2, Options, Pair, Panel, Small, SmallButton, Switch } from '../../ui/panel.jsx';

const BLANK = { name: '', category: '', price14oz: '', price16oz: '', price: '', type: 'hot', categoryIcon: '', priceType: 'dual', sizeLabel: '', isGoat: false, sizeLabel14: '', sizeLabel16: '', stampEligible: true };

export default function MenuAdmin({ menuItems, setMenuItems, sizes, setSizes, msg }) {
  const [mode, setMode] = useState(null); // 'yeni' | 'boy'
  const [newMenu, setNewMenu] = useState(BLANK);
  const [sizesForm, setSizesForm] = useState({});
  const [picked, setPicked] = useState(null);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState({});
  const [busy, setBusy] = useState(false);
  const run = async (fn) => { if (busy) return; setBusy(true); try { await fn(); } catch (e) { console.error(e); msg('Kaydedilemedi. İnterneti kontrol edip tekrar dene.', 'error'); } setBusy(false); };
  const patch = (id, upd) => setMenuItems(p => p.map(x => x.id === id ? { ...x, ...upd } : x));
  const set = (k) => (e) => setNewMenu(p => ({ ...p, [k]: e.target.value }));
  const setF = (k) => (e) => setForm(p => ({ ...p, [k]: e.target.value }));
  const price = (label, value, onChange, placeholder) => <Field label={label} type="number" inputMode="decimal" placeholder={placeholder} value={value} onChange={onChange} />;

  const cats = groupByCategory(menuItems);
  const cat = cats.find(c => c.category === picked) || cats[0];

  const add = () => {
    if (!newMenu.name.trim() || !newMenu.category) { msg('Ürün adı ve kategori gerekli', 'error'); return; }
    const pt = newMenu.priceType, name = newMenu.name.trim();
    const id = `${newMenu.category}__${name}`.replace(/[\/\s#]/g, '_');
    if (menuItems.some(m => m.id === id && m.active)) { msg('Bu ürün bu kategoride zaten var', 'error'); return; }
    const data = {
      name, category: newMenu.category, categoryIcon: newMenu.categoryIcon, type: newMenu.type,
      price14oz: pt === 'dual' ? Number(newMenu.price14oz) || 0 : pt === 'none' ? Number(newMenu.price) || 0 : 0,
      price16oz: pt === 'dual' || pt === 'single' ? Number(newMenu.price16oz) || 0 : 0,
      singleSize: pt === 'none', sizeLabel: pt === 'single' ? newMenu.sizeLabel : '',
      sizeLabel14: pt === 'dual' ? newMenu.sizeLabel14 : '', sizeLabel16: pt === 'dual' ? newMenu.sizeLabel16 : '',
      isGoat: newMenu.isGoat, stampEligible: newMenu.stampEligible, note: '', order: menuItems.length, active: true,
    };
    if (!data.price14oz && !data.price16oz) { msg('Fiyat yaz', 'error'); return; }
    run(async () => { await setDoc(doc(db, 'menuItems', id), data); setMenuItems(p => [...p.filter(x => x.id !== id), { id, ...data }]); setNewMenu(BLANK); setMode(null); setPicked(data.category); msg('Ürün eklendi'); });
  };

  const editor = (item) => {
    const dual = item.price14oz > 0 && item.price16oz > 0 && !item.singleSize;
    const key = item.price14oz ? 'price14oz' : 'price16oz';
    return (
      <Panel key={item.id} style={{ margin: '10px 0' }}>
        <Field label="Ürün adı" value={form.name || ''} onChange={setF('name')} />
        {dual ? <Pair>{price(`${item.sizeLabel14 || sizes.hotSmall} fiyat (TL)`, form.price14oz, setF('price14oz'))}{price(`${item.sizeLabel16 || sizes.hotLarge} fiyat (TL)`, form.price16oz, setF('price16oz'))}</Pair> : price('Fiyat (TL)', form[key], setF(key))}
        <Switch label="GOAT ürünü" color={T.gold} on={!!item.isGoat} onChange={isGoat => run(async () => { await updateDoc(doc(db, 'menuItems', item.id), { isGoat }); patch(item.id, { isGoat }); msg(isGoat ? `${item.name} GOAT ürünü oldu` : `${item.name} GOAT ürünlerinden çıktı`); })} />
        <Pair><Button kind="quiet" onClick={() => setEditing(null)}>Vazgeç</Button><Button disabled={busy} onClick={() => {
          const upd = { name: (form.name || '').trim(), price14oz: Number(form.price14oz) || 0, price16oz: Number(form.price16oz) || 0 };
          if (!upd.name || (!upd.price14oz && !upd.price16oz) || (dual && (!upd.price14oz || !upd.price16oz))) { msg('Ürün adı ve fiyat boş olamaz', 'error'); return; }
          run(async () => { await updateDoc(doc(db, 'menuItems', item.id), upd); patch(item.id, upd); setEditing(null); msg(`${upd.name} kaydedildi`); });
        }}>Kaydet</Button></Pair>
        <ConfirmButton style={{ alignSelf: 'center' }} onConfirm={() => run(async () => { await updateDoc(doc(db, 'menuItems', item.id), { active: false }); patch(item.id, { active: false }); setEditing(null); msg(`${item.name} menüden çıkarıldı`); })}>Menüden çıkar</ConfirmButton>
      </Panel>
    );
  };

  return (
    <main style={{ paddingBottom: 52 }}>
      <div style={{ padding: '0 20px 14px', display: 'flex', flexDirection: 'column', gap: 12 }}>
        <Title right={mode !== 'yeni' && <SmallButton onClick={() => { setMode('yeni'); setEditing(null); setNewMenu(p => cat && !p.category ? { ...p, category: cat.category, categoryIcon: cat.icon, type: cat.type } : p); }}>Ürün ekle</SmallButton>}>Menü</Title>
        {mode === 'yeni' && (
          <Panel>
            <H2>Yeni ürün</H2>
            <Field label="Ürün adı" placeholder="Caramel Latte" value={newMenu.name} onChange={set('name')} />
            <Options label="Kategori" options={getCategories(menuItems).map(c => [c.name, c.name])} selected={newMenu.category} onPick={n => { const c = getCategories(menuItems).find(x => x.name === n); setNewMenu(p => ({ ...p, category: c.name, categoryIcon: c.icon, type: c.type })); }} />
            <Options label="Fiyat" options={[['dual', 'İki boy'], ['single', 'Tek boy'], ['none', 'Boysuz']]} selected={newMenu.priceType} onPick={priceType => setNewMenu(p => ({ ...p, priceType }))} />
            {newMenu.priceType === 'dual' && <>
              <Pair>{price(`${sizes.hotSmall} fiyat (TL)`, newMenu.price14oz, set('price14oz'), '160')}{price(`${sizes.hotLarge} fiyat (TL)`, newMenu.price16oz, set('price16oz'), '170')}</Pair>
              <Pair><Field label="Küçük boy adı" placeholder={sizes.hotSmall} value={newMenu.sizeLabel14} onChange={set('sizeLabel14')} /><Field label="Büyük boy adı" placeholder={sizes.hotLarge} value={newMenu.sizeLabel16} onChange={set('sizeLabel16')} /></Pair>
              <Small>Boy adlarını boş bırakırsan {sizes.hotSmall} ve {sizes.hotLarge} görünür.</Small>
            </>}
            {newMenu.priceType === 'single' && <Pair>{price('Fiyat (TL)', newMenu.price16oz, set('price16oz'), '185')}<Field label="Boy adı" placeholder={sizes.coldSize} value={newMenu.sizeLabel} onChange={set('sizeLabel')} /></Pair>}
            {newMenu.priceType === 'none' && price('Fiyat (TL)', newMenu.price, set('price'), '80')}
            <Switch label="Damga kazandırır" on={newMenu.stampEligible} onChange={stampEligible => setNewMenu(p => ({ ...p, stampEligible }))} />
            <Switch label="GOAT ürünü" color={T.gold} on={newMenu.isGoat} onChange={isGoat => setNewMenu(p => ({ ...p, isGoat }))} />
            <Pair><Button kind="quiet" onClick={() => setMode(null)}>Vazgeç</Button><Button onClick={add} disabled={busy}>Ekle</Button></Pair>
          </Panel>
        )}
        {mode === 'boy' ? (
          <Panel>
            <H2>Bardak boyları</H2>
            <Pair><Field label="Sıcak, küçük" placeholder="14oz" value={sizesForm.hotSmall || ''} onChange={e => setSizesForm(p => ({ ...p, hotSmall: e.target.value }))} /><Field label="Sıcak, büyük" placeholder="16oz" value={sizesForm.hotLarge || ''} onChange={e => setSizesForm(p => ({ ...p, hotLarge: e.target.value }))} /></Pair>
            <Field label="Soğuk" placeholder="16oz" value={sizesForm.coldSize || ''} onChange={e => setSizesForm(p => ({ ...p, coldSize: e.target.value }))} />
            <Pair><Button kind="quiet" onClick={() => setMode(null)}>Vazgeç</Button><Button disabled={busy} onClick={() => run(async () => { await setDoc(doc(db, 'settings', 'sizes'), sizesForm); setSizes(sizesForm); setMode(null); msg('Boylar kaydedildi'); })}>Kaydet</Button></Pair>
          </Panel>
        ) : mode !== 'yeni' && (
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12 }}><Small style={{ fontSize: 16 }}>Sıcak {sizes.hotSmall}, {sizes.hotLarge}. Soğuk {sizes.coldSize}</Small><TextButton style={{ flex: 'none' }} onClick={() => { setSizesForm({ ...sizes }); setMode('boy'); setEditing(null); }}>Boyları değiştir</TextButton></div>
        )}
      </div>
      {!cat ? <div style={{ padding: '0 20px' }}><Empty>Menü yükleniyor...</Empty></div> : <>
        <div style={{ position: 'sticky', top: 0, zIndex: 20, background: T.bg, display: 'flex', gap: 22, padding: '0 20px', borderBottom: `1px solid ${T.line}`, overflowX: 'auto' }}>
          {cats.map(c => { const on = c.category === cat.category; return <button key={c.category} type="button" aria-pressed={on} onClick={e => { setPicked(c.category); setEditing(null); e.currentTarget.scrollIntoView({ inline: 'center', block: 'nearest' }); }} style={{ height: 48, flex: 'none', border: 0, borderBottom: `3px solid ${on ? T.orange : 'transparent'}`, background: 'transparent', color: on ? T.text : T.muted, fontFamily: BODY, fontWeight: on ? 700 : 500, fontSize: 16, padding: 0, cursor: 'pointer' }}>{c.category}</button>; })}
        </div>
        <div style={{ padding: '4px 20px 0' }}>
          {cat.items.map(item => editing === item.id ? editor(item) : (
            <button key={item.id} type="button" aria-label={`${item.name} düzenle`} onClick={() => { setMode(null); setEditing(item.id); setForm({ name: item.name, price14oz: String(item.price14oz || ''), price16oz: String(item.price16oz || '') }); }} style={{ width: '100%', minHeight: 58, border: 0, borderBottom: `1px solid ${T.line}`, background: 'transparent', color: T.text, fontFamily: BODY, textAlign: 'left', display: 'flex', alignItems: 'center', gap: 14, padding: 0, cursor: 'pointer' }}>
              <span style={{ flex: 1, minWidth: 0, fontSize: 17, fontWeight: item.isGoat ? 700 : 500, color: item.isGoat ? T.gold : T.text }}>{item.name}</span>
              {[item.price14oz, item.price16oz].filter(p => p > 0).map((p, i) => <span key={i} style={{ fontFamily: HEAD, fontWeight: 700, fontSize: 21 }}>{p}</span>)}
              <span style={{ fontSize: 16, fontWeight: 600, color: T.orangeText }}>Düzenle</span>
            </button>
          ))}
        </div>
      </>}
    </main>
  );
}
