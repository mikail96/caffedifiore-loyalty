import { u } from './fiore.jsx';

// Doluluk görselleri: public/cup/{c|g}{0..7}.webp — g = GOAT (altın kapak)
export const cupSrc = (level, gold) => `/cup/${gold ? 'g' : 'c'}${Math.max(0, Math.min(7, level || 0))}.webp`;
// Her dolulukta kahve yüzeyinin görselin üstünden yüzde kaçta olduğu
const SURFACE = [79.5, 72, 64.5, 56.9, 49.3, 41.6, 33.8, 26];

export function CupScene({ level, gold, size = 390, style }) {
  return <img src={cupSrc(level, gold)} alt="" style={{ position: 'absolute', width: u(size), height: 'auto', display: 'block', pointerEvents: 'none', ...style }} />;
}

// Kahve eski seviyeden yenisine yükselir
export function CupRise({ from, to, gold, size, style }) {
  const cut = (n) => `inset(${n}% 0 0 0)`;
  return (
    <div style={{ position: 'absolute', width: u(size), pointerEvents: 'none', ...style }}>
      <style>{`@keyframes cdfRise { from { clip-path: ${cut(SURFACE[Math.max(0, from)] + 2)}; } 85% { clip-path: ${cut(SURFACE[to] - 5)}; } to { clip-path: ${cut(0)}; } }
        .cdf-rise { animation: cdfRise 1.5s .25s cubic-bezier(.35,0,.25,1) both; }
        @media (prefers-reduced-motion: reduce) { .cdf-rise { animation: none; } }`}</style>
      <img src={cupSrc(from, gold)} alt="" style={{ width: '100%', display: 'block' }} />
      <img className="cdf-rise" src={cupSrc(to, gold)} alt="" style={{ position: 'absolute', inset: 0, width: '100%', display: 'block' }} />
    </div>
  );
}
