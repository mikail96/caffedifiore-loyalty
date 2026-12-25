import { useState, useEffect } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { auth, db } from '../../config/firebase.js';
import { signInWithEmailAndPassword } from 'firebase/auth';
import { doc, updateDoc } from 'firebase/firestore';
import { customerLogin, customerPasswordReset, registerCustomer, authErrorMessage, warmUp } from '../../services/authService.js';
import { T, Header, IconButton, Button, TextButton, Field, Icon, Message, Title, page, SAFE_BOTTOM } from '../../ui/fiore.jsx';
import { newSession } from '../../services/session.js';
import { readInvite, clearInvite } from '../../services/invite.js';
import { useAuth } from '../../contexts/AuthContext.jsx';

// 0555..., +90 555... veya 555... hangi biçimde yazılır ya da otomatik dolarsa dolsun 10 haneye indir
const cleanPhone = (v) => v.replace(/\D/g, '').replace(/^(00)?90(?=5)/, '').replace(/^0+/, '').slice(0, 10);

export default function CustomerLogin() {
  const navigate = useNavigate();
  const location = useLocation();
  const { refreshUser, enterCustomer } = useAuth();
  useEffect(() => { warmUp('customerLogin'); }, []);
  const [mode, setMode] = useState(location.state?.mode || 'login'); // login | register | forgot
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [birth, setBirth] = useState('');
  const [refInput, setRefInput] = useState(readInvite); // davet linkinden geldiyse kod hazır
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [showPass, setShowPass] = useState(false);

  // Giriş yap
  const [loginAttempts, setLoginAttempts] = useState(0);
  const [lockUntil, setLockUntil] = useState(0);

  // Tek cihaz kuralı: kimlik önce telefona, sonra sunucuya yazılır. Sıra önemli, tersinde uygulama kendini başka cihaz sanıyor.
  // Yazma beklenmez, giriş hızlansın.
  const startSession = () => { const sessionId = newSession(); updateDoc(doc(db, 'customers', auth.currentUser.uid), { sessionId }).catch(() => {}); };

  const handleLogin = async () => {
    // Kilit kontrolü
    if (lockUntil > Date.now()) {
      const mins = Math.ceil((lockUntil - Date.now()) / 60000);
      setError(`Çok fazla yanlış deneme. ${mins} dakika bekleyin.`);
      return;
    }
    const clean = phone.replace(/\D/g, '');
    if (clean.length !== 10) { setError('Telefon numarası 10 haneli olmalıdır'); return; }
    if (password.length < 4) { setError('Şifrenizi girin'); return; }
    setLoading(true); setError('');

    // 30 sn timeout — işlem hâlâ sürüyorsa sadece uyar, sonradan başarılı olursa yine içeri alır
    let finished = false;
    const timeout = setTimeout(() => { if (!finished) setError('Bağlantı yavaş, lütfen bekleyin...'); }, 30000);

    try {
      const { email: customerEmail, uid, customer } = await customerLogin({ phone: clean, password });
      await signInWithEmailAndPassword(auth, customerEmail, password);
      setLoginAttempts(0);
      startSession();
      if (customer && uid === auth.currentUser.uid) enterCustomer(uid, customer);
      else await refreshUser();
      finished = true; clearTimeout(timeout);
      navigate('/musteri');
    } catch (err) {
      finished = true; clearTimeout(timeout);
      if (err.code === 'functions/permission-denied') {
        const newAttempts = loginAttempts + 1;
        setLoginAttempts(newAttempts);
        if (newAttempts >= 5) {
          setLockUntil(Date.now() + 15 * 60 * 1000); setLoginAttempts(0);
          setError('5 yanlış deneme. 15 dakika boyunca giriş yapılamaz.');
        } else setError(`Şifre hatalı. (${5 - newAttempts} deneme hakkınız kaldı)`);
      } else setError(authErrorMessage(err));
    }
    setLoading(false);
  };

  // Kayıt ol
  const handleRegister = async () => {
    const clean = phone.replace(/\D/g, '');
    if (clean.length !== 10) { setError(`Telefon numarası 10 haneli olmalı, ${clean.length} hane yazdın`); return; }
    if (clean[0] !== '5') { setError('Cep telefonu numaranı yaz, 5 ile başlamalı'); return; }
    if (!name.trim() || name.trim().length < 3) { setError('Adınızı ve soyadınızı girin'); return; }
    if (!email.trim() || !email.includes('@')) { setError('Geçerli bir e-posta adresi girin'); return; }
    if (password.length < 6) { setError('Şifre en az 6 karakter olmalı'); return; }
    setLoading(true); setError('');
    try {
      const mail = email.trim().toLowerCase();
      await registerCustomer({ phone: clean, name: name.trim(), email: mail, password, birthDate: birth || '', referralCode: refInput.trim() });
      clearInvite();
      await signInWithEmailAndPassword(auth, mail, password);
      startSession();

      await refreshUser();
      navigate('/musteri');
    } catch (err) {
      setError(authErrorMessage(err));
    }
    setLoading(false);
  };

  // Şifremi unuttum
  const handleForgot = async () => {
    const clean = phone.replace(/\D/g, '');
    if (clean.length < 10) { setError('Telefon numaranızı girin'); return; }
    setLoading(true); setError(''); setSuccess('');
    try {
      const { maskedEmail } = await customerPasswordReset({ phone: clean });
      setSuccess(`Şifre sıfırlama bağlantısı ${maskedEmail} adresine gönderildi! İstenmeyen (spam) kutunuzu kontrol etmeyi unutmayın.`);
    } catch (err) {
      setError(authErrorMessage(err));
    }
    setLoading(false);
  };

  const go = (m) => { setMode(m); setError(''); setSuccess(''); window.scrollTo(0, 0); };
  const submit = mode === 'login' ? handleLogin : mode === 'register' ? handleRegister : handleForgot;

  return (
    <div style={{ ...page, display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
      {mode !== 'register' && <img src="/cup/pair.webp" alt="" style={{ position: 'absolute', top: 80, left: '50%', transform: 'translateX(-50%)', width: 'min(100vw, 430px)', display: 'block' }} />}
      <Header left={<IconButton name="back" label="Ana sayfaya dön" onClick={() => navigate('/')} />} />
      <form onSubmit={e => { e.preventDefault(); if (!loading) submit(); }} style={{ position: 'relative', zIndex: 2, marginTop: mode === 'register' ? 0 : 'min(76vw, 300px)', flex: 1, background: T.sheet, borderRadius: '30px 30px 0 0', padding: `28px 24px calc(22px + ${SAFE_BOTTOM})`, display: 'flex', flexDirection: 'column', gap: 16 }}>
        <Title>{mode === 'login' ? 'Tekrar hoş geldin' : mode === 'register' ? 'Bardağın seni bekliyor' : 'Şifreni yenile'}</Title>
        {mode === 'register' && location.state?.invited && refInput && <p style={{ fontSize: 17, lineHeight: 1.4, color: T.soft, marginTop: -8 }}>Arkadaşının davet kodu hazır, bilgilerini yazman yeterli.</p>}
        {mode === 'forgot' && <p style={{ fontSize: 17, lineHeight: 1.4, color: T.soft, marginTop: -8 }}>Telefon numaranı yaz, kayıtlı e-postana yenileme bağlantısı gönderelim.</p>}

        <Field label="Telefon numarası" prefix="+90" type="tel" placeholder="5XX XXX XX XX" name="username" autoComplete={mode === 'forgot' ? 'tel-national' : 'username'} value={phone} onChange={e => setPhone(cleanPhone(e.target.value))} inputMode="numeric" />
        {mode === 'register' && <Field label="Ad soyad" placeholder="Adın soyadın" autoComplete="name" value={name} onChange={e => setName(e.target.value)} />}
        {mode === 'register' && <Field label="E-posta" type="email" placeholder="ornek@gmail.com" autoComplete="email" value={email} onChange={e => setEmail(e.target.value)} />}
        {mode !== 'forgot' && <Field label="Şifre" name="password" type={showPass ? 'text' : 'password'} placeholder={mode === 'register' ? 'En az 6 karakter' : 'Şifren'} autoComplete={mode === 'register' ? 'new-password' : 'current-password'} value={password} onChange={e => setPassword(e.target.value)}
          suffix={<button type="button" aria-label={showPass ? 'Şifreyi gizle' : 'Şifreyi göster'} onClick={() => setShowPass(!showPass)} style={{ position: 'absolute', right: 5, top: 5, width: 44, height: 44, border: 0, background: 'transparent', color: T.muted, display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer' }}><Icon name={showPass ? 'eyeOff' : 'eye'} size={22} /></button>} />}
        {mode === 'register' && <>
          <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) minmax(0, 1fr)', gap: 12 }}>
            <Field label="Doğum tarihi" type="date" value={birth} onChange={e => setBirth(e.target.value)} />
            <Field label="Davet kodu" placeholder="Varsa yaz" autoCapitalize="characters" value={refInput} onChange={e => setRefInput(e.target.value.toUpperCase().replace(/\s/g, ''))} autoCorrect="off" autoComplete="off" maxLength={14} />
          </div>
          <p style={{ fontSize: 15, color: T.muted, marginTop: -6 }}>Doğum tarihi ve davet kodu isteğe bağlı.</p>
        </>}
        {mode === 'login' && <TextButton onClick={() => go('forgot')} style={{ alignSelf: 'flex-end', margin: '-8px 0' }}>Şifremi unuttum</TextButton>}

        {error && <Message>{error}</Message>}
        {success && <Message tone="ok">{success}</Message>}

        <Button type="submit" disabled={loading}>{loading ? 'Lütfen bekle...' : mode === 'login' ? 'Giriş Yap' : mode === 'register' ? 'Kayıt Ol' : 'Bağlantı Gönder'}</Button>

        <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', gap: 7, fontSize: 16, color: T.muted }}>
          {mode === 'login' && <><span>Hesabın yok mu?</span><TextButton onClick={() => go('register')}>Kayıt ol</TextButton></>}
          {mode === 'register' && <><span>Hesabın var mı?</span><TextButton onClick={() => go('login')}>Giriş yap</TextButton></>}
          {mode === 'forgot' && <TextButton color={T.muted} onClick={() => go('login')}>Girişe dön</TextButton>}
        </div>
      </form>
    </div>
  );
}
