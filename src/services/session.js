// Müşterinin bu telefondaki oturumu ve son bilinen kartı.
// Kart saklanır ki uygulama açılınca QR beklemeden görünsün; güncel hali hemen arkasından gelir.
const SID = 'cdf_session', CARD = 'cdf_card';
const KEYS = ['name', 'phone', 'email', 'level', 'currentCard', 'totalStamps', 'goatMonthlyUsed', 'qrSecret', 'referralCode', 'referralCount', 'referralBonusCount', 'bonusWaiting', 'birthDate'];
const get = (k) => { try { return localStorage.getItem(k); } catch (e) { return null; } };
const set = (k, v) => { try { v === null ? localStorage.removeItem(k) : localStorage.setItem(k, v); } catch (e) {} };

export const getSession = () => get(SID);
export const newSession = () => { const sid = Date.now().toString(36) + Math.random().toString(36).slice(2); set(SID, sid); return sid; };
export const saveCard = (uid, data) => set(CARD, JSON.stringify({ uid, data: Object.fromEntries(KEYS.filter(k => data[k] !== undefined).map(k => [k, data[k]])) }));
export const loadCard = () => { try { const c = JSON.parse(get(CARD)); return c?.uid && c.data?.phone ? c : null; } catch (e) { return null; } };
export const clearSession = () => { set(SID, null); set(CARD, null); };
