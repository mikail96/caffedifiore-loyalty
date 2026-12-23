// Marka Renkleri — Dark Fiore Tema
export const COLORS = {
  fioreOrange: '#EC671A',
  fioreSiyah: '#0A0908',
  headerDark: '#0A0908',
  headerGradient: 'linear-gradient(170deg, #1A1410, #0A0908)',
  fioreBeyaz: '#F5F0EB',
  orangeLight: '#E8993A',
  orangeGlow: 'rgba(236,103,26,0.1)',
  orangeSoft: 'rgba(236,103,26,0.06)',
  cream: '#0A0908',
  warmGray: '#1E1A17',
  gray: '#6B5F56',
  grayLight: '#1E1A17',
  grayDark: '#9B8E84',
  green: '#34915A',
  greenBg: 'rgba(52,145,90,0.1)',
  gold: '#C8860A',
  goldBg: 'rgba(200,134,10,0.1)',
  goldDark: '#A06D08',
  goldLight: '#E8C36E',
  blue: '#5B9BD5',
  blueBg: 'rgba(91,155,213,0.08)',
  red: '#D94444',
  purple: '#8B6CC6',
  // Dark tema özel
  cardBg: '#151210',
  divider: 'rgba(255,255,255,0.06)',
  textWhite: '#F5F0EB',
  textMuted: '#9B8E84',
};

// Font aileleri
export const FONTS = {
  heading: "'DM Sans', -apple-system, sans-serif",
  body: "'DM Sans', -apple-system, sans-serif",
  script: "'Dancing Script', cursive",
};

// Seviye Eşikleri
export const LEVELS = {
  misafir: { min: 0, max: 15, label: 'Fiore Misafir', icon: '☕', color: COLORS.gray },
  mudavim: { min: 16, max: 39, label: 'Fiore Müdavim', icon: '⭐', color: COLORS.fioreOrange },
  goat: { min: 40, max: Infinity, label: 'Fiore GOAT', icon: '🐐', color: COLORS.gold },
};

// Damga Sistemi
export const STAMP_CONFIG = {
  stampsForFree: 7,
  goatThreshold: 40,
  mudavimThreshold: 16,
  minStampIntervalMinutes: 15,
  qrRefreshSeconds: 60,
  gpsRadiusMeters: 100,
};

// Damga Kazandıran / Kazandırmayan Kategoriler
export const STAMP_CATEGORIES = [
  { id: 'hot_coffee', name: 'Sıcak Kahve', icon: '☕', eligible: true, desc: 'Espresso, Latte, Mocha, Filtre, Matcha Latte (Türk kahvesi hariç)' },
  { id: 'cold_coffee', name: 'Soğuk Kahve', icon: '🧊', eligible: true, desc: 'Ice Latte, Cold Brew, Ice Mocha, Ice Matcha Latte vb.' },
  { id: 'blend', name: 'Blend / Frappe', icon: '🥤', eligible: true, desc: 'GOAT Frappe, Brownie Frappe' },
  { id: 'cocktail', name: 'Soğuk Kokteyl', icon: '🍹', eligible: true, desc: 'Mango Passion, Apple Forest, Strawberry Passion' },
  { id: 'sei_perfetto', name: 'Sei Perfetto', icon: '✨', eligible: true, desc: 'Red Dream, GOAT Lime' },
  { id: 'hot_chocolate', name: 'Sıcak Çikolata', icon: '🍫', eligible: true, desc: 'Hot Chocolate, Chai Tea Latte, White Cinnamon' },
  { id: 'milk_blend', name: 'Milk Blend', icon: '🥛', eligible: true, desc: 'GOAT Chocolate, Strawberry Cookies, Lotuss' },
  // Damga kazandırmayanlar — aynı id'ler functions/index.js içindeki NO_STAMP listesinde de var
  { id: 'tea', name: 'Türk Kahvesi / Çay', icon: '🫖', eligible: false, desc: 'Türk kahvesi, çay, bitki çayı' },
  { id: 'cold_drink', name: 'Limonata / Chai Cola / Red Mint', icon: '🍋', eligible: false, desc: 'Lemonade, Chai Cola, Red Mint' },
  { id: 'packaged', name: 'Kutulu / Kasa Önü Ürün', icon: '🥫', eligible: false, desc: 'Redbull, Fusetea, soda, su, kasa önü ürünleri' },
  { id: 'dessert', name: 'Tatlı / Atıştırmalık', icon: '🍰', eligible: false, desc: 'Cookie, kek, sandviç' },
  { id: 'extra', name: 'Ekstra', icon: '➕', eligible: false, desc: 'Shot, aroma, süt farkı' },
];

// Şubeler
export const BRANCHES = {
  gokkusagi: {
    id: 'gokkusagi',
    name: 'CaffeDiFiore Gökkuşağı AVM',
    shortName: 'Gökkuşağı AVM',
    lat: null, // Admin panelden haritadan seçilecek
    lng: null,
  },
  forum: {
    id: 'forum',
    name: 'CaffeDiFiore Forum Kampüs AVM',
    shortName: 'Forum Kampüs AVM',
    lat: null,
    lng: null,
  },
};

// Admin bilgileri
export const ADMIN_PHONE = '+905358841480';
