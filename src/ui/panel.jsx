import { useState, useRef, useEffect } from 'react';
import { T, BODY, HEAD, Icon, Button, TextButton, SAFE_TOP, SAFE_BOTTOM } from './fiore.jsx';

// Personel ve yönetim ekranlarının ortak parçaları

export function useToast() {
  const [toast, setToast] = useState(null);
  const timer = useRef(null);
  const msg = (text, type = 'success') => { clearTimeout(timer.current); setToast({ text, type }); timer.current = setTimeout(() => setToast(null), type === 'error' ? 4000 : 2500); };
  const colors = { success: [T.green, T.ink], error: ['#8F2A22', '#FFFFFF'], warning: [T.gold, T.ink] };
  const view = toast && (
    <div role={toast.type === 'error' ? 'alert' : 'status'} style={{ position: 'fixed', top: `calc(14px + ${SAFE_TOP})`, left: '50%', transform: 'translateX(-50%)', zIndex: 999, width: 'max-content', maxWidth: 'min(calc(100% - 32px), 440px)', boxSizing: 'border-box', background: (colors[toast.type] || colors.success)[0], color: (colors[toast.type] || colors.success)[1], padding: '14px 20px', borderRadius: 16, fontFamily: BODY, fontWeight: 700, fontSize: 17, lineHeight: 1.3, textAlign: 'center', boxShadow: '0 6px 24px rgba(0,0,0,.45)' }}>{toast.text}</div>
  );
  return [view, msg];
}

export const Segmented = ({ options, value, onChange, label }) => (
  <div role="group" aria-label={label} style={{ display: 'flex', background: T.raised, borderRadius: 15, padding: 4 }}>
    {options.map(([v, l]) => (
      <button key={v} type="button" aria-pressed={value === v} onClick={() => onChange(v)} style={{ flex: '1 1 auto', height: 44, border: 0, borderRadius: 12, background: value === v ? T.text : 'transparent', color: value === v ? T.ink : T.soft, fontFamily: BODY, fontWeight: 700, fontSize: 16, padding: '0 6px', cursor: 'pointer' }}>{l}</button>
    ))}
  </div>
);

// Tek veya çok seçimli kısa seçenekler
export const Options = ({ label, options, selected, onPick, hint }) => (
  <div role="group" aria-label={label} style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
    <span style={{ fontSize: 15, fontWeight: 600, color: T.soft }}>{label}</span>
    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
      {options.map(([v, l]) => {
        const on = Array.isArray(selected) ? selected.includes(v) : selected === v;
        return <button key={v} type="button" aria-pressed={on} onClick={() => onPick(v)} style={{ minHeight: 44, border: 0, borderRadius: 13, background: on ? T.text : T.raised, color: on ? T.ink : T.soft, fontFamily: BODY, fontWeight: 600, fontSize: 16, padding: '0 14px', cursor: 'pointer' }}>{l}</button>;
      })}
    </div>
    {hint && <span style={{ fontSize: 15, lineHeight: 1.35, color: T.muted }}>{hint}</span>}
  </div>
);

export const Switch = ({ label, on, onChange, color = T.orange }) => (
  <button type="button" role="switch" aria-checked={on} onClick={() => onChange(!on)} style={{ minHeight: 48, width: '100%', border: 0, background: 'transparent', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, fontFamily: BODY, fontWeight: 600, fontSize: 17, color: T.text, padding: 0, cursor: 'pointer' }}>
    {label}
    <span style={{ flex: 'none', width: 50, height: 30, borderRadius: 15, background: on ? color : T.border, position: 'relative', transition: 'background .15s' }}><span style={{ position: 'absolute', top: 3, left: on ? 23 : 3, width: 24, height: 24, borderRadius: 12, background: '#FFFFFF', transition: 'left .15s' }} /></span>
  </button>
);

// Geri alınamayan işler: ilk dokunuş sorar, ikincisi yapar
export function ConfirmButton({ children, onConfirm, ask = 'Emin misin? Tekrar bas', before, style }) {
  const [armed, setArmed] = useState(false);
  const timer = useRef(null);
  useEffect(() => () => clearTimeout(timer.current), []);
  const tap = () => {
    if (before && before() === false) return;
    if (armed) { clearTimeout(timer.current); setArmed(false); onConfirm(); return; }
    setArmed(true); timer.current = setTimeout(() => setArmed(false), 4000);
  };
  return <TextButton color={T.red} onClick={tap} style={{ fontWeight: armed ? 700 : 600, ...style }}>{armed ? ask : children}</TextButton>;
}

export const Panel = ({ children, style }) => <section style={{ background: T.sheet, borderRadius: 24, padding: 18, display: 'flex', flexDirection: 'column', gap: 16, ...style }}>{children}</section>;
export const H2 = ({ children, right, size = 24 }) => (
  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: 12 }}><h2 style={{ fontFamily: HEAD, fontWeight: 800, fontSize: size, lineHeight: 1.1, minWidth: 0, overflowWrap: 'anywhere' }}>{children}</h2>{right}</div>
);
export const Small = ({ children, color = T.muted, style }) => <span style={{ fontSize: 15, lineHeight: 1.35, color, ...style }}>{children}</span>;
export const SmallButton = ({ children, onClick, kind = 'primary' }) => <Button kind={kind} onClick={onClick} style={{ width: 'auto', minHeight: 44, flex: 'none', fontSize: 16, padding: '0 14px', borderRadius: 13 }}>{children}</Button>;
export const Pair = ({ children }) => <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) minmax(0, 1fr)', gap: 10 }}>{children}</div>;
export const Empty = ({ children }) => <p style={{ fontSize: 17, lineHeight: 1.4, color: T.soft, padding: '14px 0' }}>{children}</p>;
export const BackLink = ({ children, onClick }) => (
  <button type="button" onClick={onClick} style={{ alignSelf: 'flex-start', display: 'flex', alignItems: 'center', gap: 6, minHeight: 44, marginLeft: -6, border: 0, background: 'transparent', fontFamily: BODY, fontSize: 16, fontWeight: 600, color: T.muted, padding: 0, cursor: 'pointer' }}><Icon name="back" size={20} width={2} />{children}</button>
);
export { SAFE_BOTTOM };
