import { useState, useEffect, useRef } from 'react';
import { db } from '../../config/firebase.js';
import { doc, getDoc } from 'firebase/firestore';
import { MENU_DATA } from '../../config/menu-data.js';
import { loadMenu, groupByCategory, earnsStamp } from '../../services/menuService.js';
import { T, HEAD, BODY, Header, Icon, Title, page, NAV_SPACE, SAFE_TOP } from '../../ui/fiore.jsx';

const price = { fontFamily: HEAD, fontSize: 21, fontWeight: 700, lineHeight: 1.1, textAlign: 'right' };
const small = { fontSize: 14, color: T.muted, textAlign: 'right' };
const oz = (s) => (s || '').replace(/(\d)oz$/i, '$1 oz');

// Bir ürünün fiyat hücreleri: [küçük, büyük], her biri { fiyat, etiket }
const cells = (item) => {
  if (item.price14oz > 0 && item.price16oz > 0 && !item.singleSize) return [{ p: item.price14oz, l: item.sizeLabel14 }, { p: item.price16oz, l: item.sizeLabel16 }];
  const one = { p: item.price14oz || item.price16oz || item.price, l: item.sizeLabel };
  return item.price14oz || !item.price16oz ? [one, null] : [null, one];
};

const earnText = (items) => {
  const yes = items.filter(earnsStamp);
  if (yes.length === items.length) return 'Buradaki her içecek damga kazandırır';
  if (!yes.length) return 'Bu gruptakiler damga kazandırmaz';
  return `Damga kazandıranlar: ${yes.map(i => i.name).join(', ')}`;
};

export default function CustomerMenu() {
  const [active, setActive] = useState(0);
  const [menuData, setMenuData] = useState(MENU_DATA);
  const [sizes, setSizes] = useState({ hotSmall: '14oz', hotLarge: '16oz', coldSize: '16oz' });
  const sections = useRef([]), tabs = useRef([]), bar = useRef(null), jumping = useRef(0);

  useEffect(() => {
    loadMenu().then(items => { const g = groupByCategory(items); if (g.length > 0) setMenuData(g); }).catch(() => {});
    getDoc(doc(db, 'settings', 'sizes')).then(s => { if (s.exists()) setSizes(s.data()); }).catch(() => {});
  }, []);

  // Kaydırdıkça üstteki kategori de ilerler
  useEffect(() => {
    const onScroll = () => {
      if (Date.now() < jumping.current) return;
      const line = (bar.current?.getBoundingClientRect().bottom || 0) + 40;
      let i = 0;
      sections.current.forEach((el, k) => { if (el && el.getBoundingClientRect().top <= line) i = k; });
      if (window.scrollY > 0 && window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 4) i = menuData.length - 1;
      setActive(i);
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, [menuData]);

  useEffect(() => {
    const t = tabs.current[active], b = bar.current;
    if (t && b) b.scrollTo({ left: t.offsetLeft - 20, behavior: 'smooth' });
  }, [active]);

  const jump = (i) => {
    setActive(i); jumping.current = Date.now() + 700;
    const el = sections.current[i];
    if (el) window.scrollTo({ top: Math.max(0, el.getBoundingClientRect().top + window.scrollY - (bar.current?.offsetHeight || 0) - 20), behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  };

  return (
    <div style={{ ...page, paddingBottom: NAV_SPACE }}>
      <Header />
      <div style={{ padding: '0 20px' }}><Title right={<span style={{ fontSize: 15, color: T.muted }}>Fiyatlar TL</span>}>Menü</Title></div>
      <div ref={bar} style={{ position: 'sticky', top: 0, zIndex: 20, background: T.bg, display: 'flex', gap: 22, padding: `${SAFE_TOP} 20px 0`, borderBottom: `1px solid ${T.line}`, overflowX: 'auto' }}>
        {menuData.map((cat, i) => (
          <button key={cat.category} ref={el => { tabs.current[i] = el; }} type="button" aria-pressed={active === i} onClick={() => jump(i)} style={{ height: 48, flex: 'none', border: 0, borderBottom: `3px solid ${active === i ? T.orange : 'transparent'}`, background: 'transparent', color: active === i ? T.text : T.muted, fontFamily: BODY, fontWeight: active === i ? 700 : 500, fontSize: 16, padding: 0, cursor: 'pointer' }}>{cat.category}</button>
        ))}
      </div>

      <div style={{ padding: '22px 20px 10px', display: 'flex', flexDirection: 'column', gap: 34 }}>
        {menuData.map((cat, i) => {
          const rows = cat.items.map(item => [item, cells(item)]);
          const two = rows.some(([, c]) => c[0] && c[1]);
          const cols = two ? '1fr 54px 54px' : '1fr 64px';
          return (
            <section key={cat.category} ref={el => { sections.current[i] = el; }}>
              <div style={{ display: 'grid', gridTemplateColumns: cols, gap: 8, alignItems: 'baseline', paddingBottom: 8, borderBottom: `2px solid ${T.orange}` }}>
                <h2 style={{ fontFamily: HEAD, fontWeight: 800, fontSize: 26, lineHeight: 1.1 }}>{cat.category}</h2>
                {two ? <><span style={small}>{cat.type === 'hot' ? oz(sizes.hotSmall) : ''}</span><span style={small}>{oz(cat.type === 'hot' ? sizes.hotLarge : sizes.coldSize)}</span></> : <span style={small}>{cat.type === 'cold' ? oz(sizes.coldSize) : ''}</span>}
              </div>
              <p style={{ display: 'flex', gap: 8, alignItems: 'center', fontSize: 15, lineHeight: 1.35, color: T.muted, padding: '10px 0 2px' }}><Icon name="cup" size={18} color={cat.items.some(earnsStamp) ? T.orangeText : T.muted} />{earnText(cat.items)}</p>
              <ul style={{ listStyle: 'none' }}>
                {rows.map(([item, c]) => (
                  <li key={item.name} style={{ display: 'grid', gridTemplateColumns: cols, gap: 8, alignItems: 'baseline', padding: '13px 0', borderBottom: `1px solid ${T.line}` }}>
                    <span style={{ minWidth: 0 }}>
                      <span style={{ fontSize: 18, fontWeight: item.isGoat ? 700 : 500, color: item.isGoat ? T.gold : T.text }}>{item.name}</span>
                      {item.note && <span style={{ display: 'block', fontSize: 15, lineHeight: 1.35, color: T.muted, marginTop: 3 }}>{item.note}</span>}
                    </span>
                    {(two ? c : [c[0] || c[1]]).map((x, k) => (
                      <span key={k} style={price}>{x?.p || ''}{x?.l && <span style={{ display: 'block', fontFamily: BODY, fontSize: 14, fontWeight: 400, color: T.muted, marginTop: 3 }}>{oz(x.l)}</span>}</span>
                    ))}
                  </li>
                ))}
              </ul>
            </section>
          );
        })}
      </div>
    </div>
  );
}
