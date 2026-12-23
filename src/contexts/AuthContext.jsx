import { createContext, useContext, useState, useEffect, useRef } from 'react';
import { auth, db } from '../config/firebase.js';
import { onAuthStateChanged, signOut } from 'firebase/auth';
import { doc, getDoc, onSnapshot } from 'firebase/firestore';
import { ADMIN_EMAIL, STAFF_PREFIX } from '../services/authService.js';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [userData, setUserData] = useState(null);
  const [role, setRole] = useState(null);
  const [loading, setLoading] = useState(true);
  const [sessionKicked, setSessionKicked] = useState(false);
  const snapshotUnsub = useRef(null);
  const loginGrace = useRef(false); // Login sonrası koruma

  const loadCustomerData = async (uid) => {
    const snap = await getDoc(doc(db, 'customers', uid));
    if (snap.exists()) { setUserData(snap.data()); setRole('customer'); return true; }
    return false;
  };

  const loadAdmin = async () => {
    let data = {};
    try { const s = await getDoc(doc(db, 'settings', 'admin')); if (s.exists()) data = s.data(); } catch (e) {}
    setUserData({ ...data, role: 'admin' }); setRole('admin');
  };

  // Personel oturumu: uid = staff_<personel id>
  const loadStaff = async (uid) => {
    const id = uid.slice(STAFF_PREFIX.length);
    try {
      const s = await getDoc(doc(db, 'staff', id));
      if (s.exists() && s.data().status === 'active') {
        const { pin, ...data } = s.data();
        setUserData({ id, ...data }); setRole('staff');
        return true;
      }
    } catch (e) { if (e.code !== 'permission-denied') return false; }
    await signOut(auth).catch(() => {}); // pasif/silinmiş personel
    return false;
  };

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (firebaseUser) => {
      if (snapshotUnsub.current) { snapshotUnsub.current(); snapshotUnsub.current = null; }

      if (firebaseUser) {
        setUser(firebaseUser);
        if (firebaseUser.email === ADMIN_EMAIL) { await loadAdmin(); setLoading(false); return; }
        if (firebaseUser.uid.startsWith(STAFF_PREFIX)) { await loadStaff(firebaseUser.uid); setLoading(false); return; }

        // Müşteri akışı
        await loadCustomerData(firebaseUser.uid).catch(() => {});
        if (auth.currentUser?.uid !== firebaseUser.uid) return; // bu arada başka hesapla giriş yapıldı

        // Login sonrası 3sn koruma — sessionId yazılmasını bekle
        loginGrace.current = true;
        setTimeout(() => { loginGrace.current = false; }, 3000);

        // Gerçek zamanlı oturum dinleyici
        snapshotUnsub.current = onSnapshot(doc(db, 'customers', firebaseUser.uid), (snap) => {
          if (!snap.exists()) return;
          const data = snap.data();
          setUserData(data);

          // Koruma süresi içindeyse kontrol etme
          if (loginGrace.current) return;

          const local = sessionStorage.getItem('cdf_session');
          if (local && data.sessionId && local !== data.sessionId) {
            console.log('Session kicked:', local, '!=', data.sessionId);
            setSessionKicked(true);
            if (snapshotUnsub.current) { snapshotUnsub.current(); snapshotUnsub.current = null; }
            signOut(auth).catch(() => {});
          }
        });
      } else {
        setUser(null);
        setUserData(null);
        setRole(null);
      }
      setLoading(false);
    });
    return () => {
      unsubscribe();
      if (snapshotUnsub.current) snapshotUnsub.current();
    };
  }, []);

  // Giriş ekranları yönlendirmeden önce rolün yüklenmesini bekler
  const refreshUser = async () => {
    const u = auth.currentUser;
    if (!u) return false;
    if (u.email === ADMIN_EMAIL) { await loadAdmin(); return true; }
    if (u.uid.startsWith(STAFF_PREFIX)) return loadStaff(u.uid);
    return loadCustomerData(u.uid);
  };

  const logout = async () => {
    if (snapshotUnsub.current) { snapshotUnsub.current(); snapshotUnsub.current = null; }
    try { await signOut(auth); } catch (e) {}
    sessionStorage.removeItem('cdf_session');
    setUser(null); setUserData(null); setRole(null);
  };

  return (
    <AuthContext.Provider value={{ user, userData, role, loading, logout, refreshUser, setUserData, sessionKicked, setSessionKicked }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
