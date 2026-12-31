import { useId } from 'react';

// Yeni Fiore arayüzü — ortak renkler, yazı tipleri ve parçalar
export const T = {
  bg: '#0A0908', sheet: '#16110E', raised: '#211A15', line: '#2E2722', border: '#5C4F45', track: '#3A2F27',
  text: '#F7F1EA', soft: '#DDD2C7', muted: '#B8AA9D', ink: '#120904',
  orange: '#EC671A', orangeText: '#F58A48', orangeBg: '#2C160A',
  gold: '#E2B04E', goldBg: '#2A1F0A', green: '#7ACB97', red: '#FF9A8F',
};
export const BODY = "'Sofia Sans', -apple-system, 'Segoe UI', sans-serif";
export const HEAD = "'Sofia Sans Condensed', 'Sofia Sans', -apple-system, sans-serif";
export const SCRIPT = "'Dancing Script', cursive";
export const INSTAGRAM = 'https://www.instagram.com/caffedifiore.tr?igsh=MWFvZnB4dXphYXY1cA==';
export const SAFE_TOP = 'env(safe-area-inset-top, 0px)';
export const SAFE_BOTTOM = 'env(safe-area-inset-bottom, 0px)';

// Bardak sahnesindeki ölçüler 390 genişliğe göre çizildi. Kısa ekranda birlikte küçülür ki
// alttaki kasa QR'ı kaydırmadan tam görünsün (385px = üst başlık + QR kartı + alt menü)
export const VH = 'var(--vh, 100vh)';
// --ust: bardağın üstüne gelen kampanya şeridinin yüksekliği (yoksa 0)
export const u = (n) => `calc(max(var(--enaz, 230px), min(100vw, 480px, (${VH} - 385px - var(--ust, 0px) - ${SAFE_TOP} - ${SAFE_BOTTOM}) * 1.02)) * ${n / 390})`;

const PATHS = {
  cup: 'M6 8l1.3 12h9.4L18 8M4.500 8h15M7 5h10l1 3H6z',
  menu: 'M5 4h14v17l-3.500-2-3.500 2-3.500-2L5 21zM9 9h6M9 13h6',
  gift: 'M5 9h14a1.500 1.500 0 0 1 1.500 1.500V19a1.500 1.500 0 0 1-1.500 1.500H5A1.500 1.500 0 0 1 3.500 19v-8.500A1.500 1.500 0 0 1 5 9zM12 9v11.500M3.500 13.500h17M12 9S7 9 7 6.200C7 3.500 11 3.500 12 9c1-5.500 5-5.500 5-2.800C17 9 12 9 12 9z',
  user: 'M12 4a4 4 0 1 1 0 8 4 4 0 0 1 0-8zM4 20.500c1-4 4.200-6 8-6s7 2 8 6',
  insta: 'M8 3h8a5 5 0 0 1 5 5v8a5 5 0 0 1-5 5H8a5 5 0 0 1-5-5V8a5 5 0 0 1 5-5zM12 8a4 4 0 1 1 0 8 4 4 0 0 1 0-8zM17 7h.01',
  horn: 'M4 10v5h3l8 4V6L7 10zM18.500 10a3 3 0 0 1 0 5',
  list: 'M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01',
  shield: 'M12 3l7.500 3v5.500c0 4.500-3 8-7.500 9.500-4.500-1.500-7.500-5-7.500-9.500V6z',
  exit: 'M10 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5M16 17l5-5-5-5M21 12H9',
  chev: 'M9 5l7 7-7 7', back: 'M15 5l-7 7 7 7', check: 'M5 12.500l4.500 4.500L19 7.500', close: 'M6 6l12 12M18 6L6 18',
  bell: 'M18 9a6 6 0 0 0-12 0c0 6-2.500 8-2.500 8h17S18 15 18 9M13.700 20.500a2 2 0 0 1-3.400 0',
  eye: 'M2.500 12S6 5.500 12 5.500 21.500 12 21.500 12 18 18.500 12 18.500 2.500 12 2.500 12zM12 9a3 3 0 1 1 0 6 3 3 0 0 1 0-6z',
  scan: 'M3 8V5a2 2 0 0 1 2-2h3M16 3h3a2 2 0 0 1 2 2v3M21 16v3a2 2 0 0 1-2 2h-3M8 21H5a2 2 0 0 1-2-2v-3M7 7h4v4H7zM13 7h4v4h-4zM7 13h4v4H7zM13.500 13.500h.01M17 13.500h.01M13.500 17h.01M17 17h.01',
  pin: 'M12 21s7-6.200 7-11.500A7 7 0 0 0 5 9.500C5 14.800 12 21 12 21zM12 7a2.500 2.500 0 1 1 0 5 2.500 2.500 0 0 1 0-5z',
  chart: 'M5 20v-7M12 20V4M19 20v-11', more: 'M4 7h16M4 12h16M4 17h16', plus: 'M12 5v14M5 12h14',
  badge: 'M6.500 3h11A2.500 2.500 0 0 1 20 5.500v13a2.500 2.500 0 0 1-2.500 2.500h-11A2.500 2.500 0 0 1 4 18.500v-13A2.500 2.500 0 0 1 6.500 3zM12 7.500a2.500 2.500 0 1 1 0 5 2.500 2.500 0 0 1 0-5zM8 17c.6-2 2-3 4-3s3.400 1 4 3',
  search: 'M11 4a7 7 0 1 1 0 14 7 7 0 0 1 0-14zM20.500 20.500L16 16',
  gear: 'M4 7h9M17 7h3M4 17h3M11 17h9M15 5a2 2 0 1 1 0 4 2 2 0 0 1 0-4zM9 15a2 2 0 1 1 0 4 2 2 0 0 1 0-4z',
  mug: 'M4 9h13v6a5 5 0 0 1-5 5H9a5 5 0 0 1-5-5zM17 10.500h1.500a2.500 2.500 0 0 1 0 5H17M8 3v2.500M12.500 3v2.500',
  ice: 'M7 9l1.200 12h7.600L17 9M5 9h14M13 9l2-6M9.500 13h3v3h-3z', glass: 'M5 4h14l-7 9zM12 13v7M8.500 20h7',
  star: 'M12 3.500l2.600 5.400 5.900.8-4.300 4.100 1 5.900-5.200-2.800-5.200 2.800 1-5.900L3.500 9.700l5.900-.8z',
  eyeOff: 'M2.500 12S6 5.500 12 5.500 21.500 12 21.500 12 18 18.500 12 18.500 2.500 12 2.500 12zM12 9a3 3 0 1 1 0 6 3 3 0 0 1 0-6zM4 4l16 16',
};
export const Icon = ({ name, size = 24, width = 1.8, color = 'currentColor' }) => (
  <svg aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={width} strokeLinecap="round" strokeLinejoin="round" style={{ flex: 'none', display: 'block' }}><path d={PATHS[name]} /></svg>
);

export const Slogan = ({ size = 19, color = T.orange }) => (
  <span style={{ fontFamily: SCRIPT, fontWeight: 600, fontSize: size, lineHeight: 1.1, color }}>Sei Perfetto</span>
);

export const Header = ({ color, left, right }) => (
  <header style={{ position: 'relative', zIndex: 2, boxSizing: 'border-box', padding: `calc(22px + ${SAFE_TOP}) 16px 0`, height: `calc(96px + ${SAFE_TOP})`, display: 'grid', gridTemplateColumns: '44px 1fr 44px', alignItems: 'start' }}>
    <div>{left}</div>
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 5 }}>
      <img src="/icons/logo-white.png" alt="CaffeDiFiore" style={{ height: 34, width: 'auto', display: 'block' }} />
      <Slogan color={color} />
    </div>
    <div>{right}</div>
  </header>
);

export const IconButton = ({ name, label, onClick, color = T.text }) => (
  <button type="button" aria-label={label} onClick={onClick} style={{ width: 44, height: 44, marginTop: -5, border: 0, background: 'transparent', color, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 0, cursor: 'pointer' }}><Icon name={name} /></button>
);

const KINDS = { primary: [T.orange, T.ink], quiet: [T.raised, T.text], danger: ['#8F2A22', '#FFFFFF'], gold: [T.gold, T.ink], green: [T.green, T.ink], dark: [T.ink, T.text] };
export const Button = ({ children, onClick, kind = 'primary', disabled, style, type = 'button' }) => (
  <button type={type} onClick={onClick} disabled={disabled} style={{ minHeight: 56, width: '100%', boxSizing: 'border-box', border: 0, borderRadius: 16, background: KINDS[kind][0], color: KINDS[kind][1], fontFamily: BODY, fontWeight: 700, fontSize: 18, padding: '0 18px', cursor: disabled ? 'default' : 'pointer', opacity: disabled ? 0.6 : 1, ...style }}>{children}</button>
);
export const TextButton = ({ children, onClick, color = T.orangeText, style }) => (
  <button type="button" onClick={onClick} style={{ minHeight: 44, border: 0, background: 'transparent', color, fontFamily: BODY, fontWeight: 600, fontSize: 16, padding: 0, cursor: 'pointer', ...style }}>{children}</button>
);

export const Field = ({ label, suffix, prefix, style, ...input }) => {
  const id = useId();
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 7, minWidth: 0, ...style }}>
      <label htmlFor={id} style={{ fontSize: 15, fontWeight: 600, color: T.soft }}>{label}</label>
      <div style={{ position: 'relative' }}>
        {prefix && <span style={{ position: 'absolute', left: 16, top: 0, height: 54, display: 'flex', alignItems: 'center', fontSize: 17, fontWeight: 500, color: T.muted }}>{prefix}</span>}
        <input id={id} {...input} style={{ height: 54, width: '100%', minWidth: 0, boxSizing: 'border-box', border: `1px solid ${T.border}`, borderRadius: 14, background: T.raised, color: T.text, colorScheme: 'dark', fontFamily: BODY, fontWeight: 500, fontSize: 17, padding: `0 ${suffix ? 52 : 14}px 0 ${prefix ? 60 : 16}px`, WebkitAppearance: 'none', appearance: 'none' }} />
        {suffix}
      </div>
    </div>
  );
};

export const Title = ({ children, right }) => (
  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, minHeight: 44 }}>
    <h1 style={{ fontFamily: HEAD, fontWeight: 800, fontSize: 34, lineHeight: 1.05, minWidth: 0, overflowWrap: 'anywhere' }}>{children}</h1>{right}
  </div>
);
export const Num = ({ children, size = 40, color = T.text }) => <span style={{ fontFamily: HEAD, fontWeight: 800, fontSize: size, lineHeight: 1, color }}>{children}</span>;

export const LEVEL_NAMES = { goat: 'GOAT', mudavim: 'Müdavim', misafir: 'Misafir' };
export const LevelChip = ({ level }) => {
  const [c, b] = level === 'goat' ? [T.gold, T.goldBg] : level === 'mudavim' ? [T.orangeText, T.orangeBg] : [T.soft, T.raised];
  return <span style={{ flex: 'none', fontSize: 15, fontWeight: 700, color: c, background: b, borderRadius: 10, padding: '6px 11px' }}>{LEVEL_NAMES[level] || 'Misafir'}</span>;
};

export const Message = ({ children, tone = 'error' }) => (
  <div role={tone === 'error' ? 'alert' : 'status'} style={{ background: tone === 'error' ? '#331412' : '#12291B', color: tone === 'error' ? '#FFB9B1' : '#A5E3BC', borderRadius: 14, padding: '12px 16px', fontSize: 16, fontWeight: 600, lineHeight: 1.4 }}>{children}</div>
);

export const page = { minHeight: '100vh', position: 'relative', background: T.bg, color: T.text, fontFamily: BODY };
export const NAV_SPACE = `calc(96px + ${SAFE_BOTTOM})`;
