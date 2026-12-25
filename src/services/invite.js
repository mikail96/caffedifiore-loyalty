// Davet linki: https://.../davet/KOD — basan kişi kayıt ekranına kod yazılı olarak gelir
const SITE = 'https://caffedifiore-loyalty.web.app';
const KEY = 'cdf_davet';
const KEEP = 30 * 24 * 60 * 60 * 1000; // linke basıp sonra kaydolan için 30 gün saklanır

export const cleanCode = (v) => String(v || '').toUpperCase().replace(/\s/g, '').slice(0, 14);
export const inviteLink = (code) => (code ? `${SITE}/davet/${encodeURIComponent(code)}` : SITE);
export const inviteText = (code) => `CaffeDiFiore uygulamasına gel, 7 kahve içene 1 kahve bedava! Linke bas ve üye ol${code ? ', davet kodum hazır geliyor' : ''}:\n${inviteLink(code)}${code ? `\n\nDavet kodum: ${code}` : ''}`;

export const saveInvite = (code) => { try { localStorage.setItem(KEY, JSON.stringify({ code: cleanCode(code), at: Date.now() })); } catch { /* gizli sekme */ } };
export const readInvite = () => { try { const v = JSON.parse(localStorage.getItem(KEY)); return v && Date.now() - v.at < KEEP ? cleanCode(v.code) : ''; } catch { return ''; } };
export const clearInvite = () => { try { localStorage.removeItem(KEY); } catch { /* gizli sekme */ } };
