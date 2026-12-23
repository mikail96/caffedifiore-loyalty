import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { auth } from '../config/firebase.js';
import { signInWithEmailAndPassword } from 'firebase/auth';
import { useAuth } from '../contexts/AuthContext.jsx';
import { T, Header, IconButton, Button, Field, Icon, Message, Title, page, SAFE_BOTTOM } from '../ui/fiore.jsx';
import { Segmented } from '../ui/panel.jsx';
import { staffLogin, warmUp, authErrorMessage, ADMIN_EMAIL } from '../services/authService.js';

export default function BusinessLogin() {
  const navigate = useNavigate();
  const { refreshUser } = useAuth();
  useEffect(() => { warmUp('staffLogin'); }, []);
  const [tab, setTab] = useState('staff');
  const [staffUser, setStaffUser] = useState('');
  const [staffPin, setStaffPin] = useState('');
  const [adminUser, setAdminUser] = useState('');
  const [adminPass, setAdminPass] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [pinFocus, setPinFocus] = useState(false);

  const handleStaffLogin = async () => {
    if (!staffUser.trim() || !staffPin.trim()) { setError('Kullanıcı adı ve PIN girin'); return; }
    if (staffPin.length !== 4) { setError('PIN 4 haneli olmalıdır'); return; }
    setLoading(true); setError('');
    try {
      // PIN sunucuda doğrulanır
      const s = await staffLogin({ username: staffUser.trim().toLowerCase(), pin: staffPin });
      await signInWithEmailAndPassword(auth, s.email, s.password);
      if (await refreshUser()) navigate('/personel');
      else setError('Giriş tamamlanamadı. Tekrar deneyin.');
    } catch (err) { setError(authErrorMessage(err)); }
    setLoading(false);
  };

  const handleAdminLogin = async () => {
    if (!adminUser.trim() || !adminPass.trim()) { setError('Kullanıcı adı ve şifre girin'); return; }
    setLoading(true); setError('');
    const email = `${adminUser.trim().toLowerCase()}@${ADMIN_EMAIL.split('@')[1]}`;
    try {
      if (email !== ADMIN_EMAIL) throw { code: 'auth/invalid-credential' };
      await signInWithEmailAndPassword(auth, email, adminPass);
      await refreshUser();
      navigate('/admin');
    } catch (err) {
      setError(err.code === 'auth/too-many-requests' ? 'Çok fazla deneme. Biraz bekleyin.'
        : err.code === 'auth/network-request-failed' ? 'İnternet bağlantınızı kontrol edin.' : 'Kullanıcı adı veya şifre hatalı');
    }
    setLoading(false);
  };

  const submit = tab === 'staff' ? handleStaffLogin : handleAdminLogin;

  return (
    <div style={{ ...page, display: 'flex', flexDirection: 'column' }}>
      <Header left={<IconButton name="back" label="Ana sayfaya dön" onClick={() => navigate('/')} />} />
      <form key={tab} onSubmit={e => { e.preventDefault(); if (!loading) submit(); }} style={{ flex: 1, marginTop: 12, background: T.sheet, borderRadius: '30px 30px 0 0', padding: `28px 24px calc(26px + ${SAFE_BOTTOM})`, display: 'flex', flexDirection: 'column', gap: 22 }}>
        <Title>İşletme girişi</Title>
        <Segmented label="Giriş türü" options={[['staff', 'Personel'], ['admin', 'Admin']]} value={tab} onChange={k => { setTab(k); setError(''); }} />

        {tab === 'staff' ? <>
          <Field label="Kullanıcı adı" name="username" placeholder="ad.soyad" autoCapitalize="off" autoCorrect="off" autoComplete="username" value={staffUser} onChange={e => setStaffUser(e.target.value)} />
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            <label htmlFor="staff-pin" style={{ fontSize: 15, fontWeight: 600, color: T.soft }}>PIN kodu</label>
            <div style={{ position: 'relative', display: 'flex', gap: 10 }}>
              {[0, 1, 2, 3].map(i => (
                <span key={i} aria-hidden="true" style={{ flex: 1, height: 62, borderRadius: 14, background: T.raised, border: `${pinFocus && i === Math.min(staffPin.length, 3) ? 2 : 1}px solid ${pinFocus && i === Math.min(staffPin.length, 3) ? T.orange : T.border}`, boxSizing: 'border-box', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                  {i < staffPin.length && <span style={{ width: 13, height: 13, borderRadius: 7, background: T.text }} />}
                </span>
              ))}
              <input id="staff-pin" name="password" type="password" inputMode="numeric" autoComplete="current-password" maxLength={4} value={staffPin} onFocus={() => setPinFocus(true)} onBlur={() => setPinFocus(false)} onChange={e => { if (/^\d{0,4}$/.test(e.target.value)) setStaffPin(e.target.value); }} style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', opacity: 0.01, fontSize: 17, border: 0 }} />
            </div>
          </div>
        </> : <>
          <Field label="Kullanıcı adı" name="username" placeholder="admin kullanıcı adı" autoCapitalize="off" autoCorrect="off" autoComplete="username" value={adminUser} onChange={e => setAdminUser(e.target.value)} />
          <Field label="Şifre" name="password" type={showPass ? 'text' : 'password'} placeholder="Şifren" autoComplete="current-password" value={adminPass} onChange={e => setAdminPass(e.target.value)}
            suffix={<button type="button" aria-label={showPass ? 'Şifreyi gizle' : 'Şifreyi göster'} onClick={() => setShowPass(!showPass)} style={{ position: 'absolute', right: 5, top: 5, width: 44, height: 44, border: 0, background: 'transparent', color: T.muted, display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer' }}><Icon name={showPass ? 'eyeOff' : 'eye'} size={22} /></button>} />
        </>}

        {error && <Message>{error}</Message>}
        <Button type="submit" disabled={loading}>{loading ? 'Giriş yapılıyor...' : 'Giriş Yap'}</Button>
        {tab === 'staff' && <p style={{ marginTop: 'auto', fontSize: 16, lineHeight: 1.4, color: T.muted, textAlign: 'center' }}>PIN kodunu unuttuysan yöneticinden yenisini iste.</p>}
      </form>
    </div>
  );
}
