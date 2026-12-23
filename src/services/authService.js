import { getFunctions, httpsCallable } from 'firebase/functions';
import app from '../config/firebase.js';

const functions = getFunctions(app, 'europe-west1');
const call = (name) => { const fn = httpsCallable(functions, name); return async (data) => (await fn(data)).data; };

// Uyuyan sunucuyu önceden uyandır; sonucu beklenmez
export const warmUp = (...names) => names.forEach(n => { call(n)({ warm: true }).catch(() => {}); });

export const ADMIN_EMAIL = 'mikail.cdf@caffedifiore-loyalty.firebaseapp.com';
export const STAFF_PREFIX = 'staff_';

export const staffLogin = call('staffLogin');
export const customerLogin = call('customerLogin');
export const customerPasswordReset = call('customerPasswordReset');
export const registerCustomer = call('registerCustomer');

// Sunucudan gelen Türkçe mesajı göster; ağ/beklenmeyen hatada genel mesaj
export const authErrorMessage = (e) => (!e?.code?.startsWith('functions/') || ['functions/internal', 'functions/unavailable', 'functions/deadline-exceeded'].includes(e.code))
  ? 'Bağlantı kurulamadı. İnternetinizi kontrol edip tekrar deneyin.' : e.message;
