import { useState, useEffect, useRef } from 'react';
import { useAuth } from '../../contexts/AuthContext.jsx';
import { T, HEAD, BODY, Icon, Button, page, SAFE_TOP, SAFE_BOTTOM } from '../../ui/fiore.jsx';
import StampMoment from './StampMoment.jsx';
import { requestNotificationPermission, onForegroundMessage, isNotificationSupported, getNotificationStatus } from '../../services/notificationService.js';
import CustomerHome from './CustomerHome.jsx';
import CustomerMenu from './CustomerMenu.jsx';
import CustomerProfile from './CustomerProfile.jsx';
import CustomerInvite from './CustomerInvite.jsx';

const tabs = [
  { id: 'home', label: 'Bardağım', icon: 'cup' },
  { id: 'menu', label: 'Menü', icon: 'menu' },
  { id: 'invite', label: 'Davet et', icon: 'gift' },
  { id: 'profile', label: 'Profil', icon: 'user' },
];

export default function CustomerApp() {
  const [activeTab, setActiveTab] = useState('home');
  const { userData, user, sessionKicked, setSessionKicked } = useAuth();
  const isGoat = userData?.level === 'goat';
  const [notifBanner, setNotifBanner] = useState(null);
  const [showNotifPrompt, setShowNotifPrompt] = useState(false);

  // Giriş formundan kalan kaydırmayı sıfırla
  useEffect(() => { window.scrollTo(0, 0); }, []);

  // Bildirim izni ve token kayıt
  useEffect(() => {
    if (!user?.uid) return;
    const status = getNotificationStatus();
    if (status === 'granted') {
      // İzin zaten verilmiş — token'ı güncelle
      requestNotificationPermission(user.uid);
    } else if (status === 'default' && isNotificationSupported()) {
      const timer = setTimeout(() => setShowNotifPrompt(true), 3000);
      return () => clearTimeout(timer);
    }
  }, [user]);

  // Foreground bildirim dinle
  useEffect(() => {
    const unsub = onForegroundMessage((data) => {
      setNotifBanner(data);
      setTimeout(() => setNotifBanner(null), 5000);
    });
    return () => { if (typeof unsub === 'function') unsub(); };
  }, []);

  // Uygulama açıkken kart artarsa (kasada QR okutulunca) dolma ekranını göster
  const [moment, setMoment] = useState(null);
  const lastCard = useRef(null);
  const card = userData?.currentCard;
  useEffect(() => {
    if (!userData) return;
    const now = card || 0, before = lastCard.current;
    lastCard.current = now;
    if (before !== null && now > before) { setActiveTab('home'); window.scrollTo(0, 0); setMoment({ from: before, to: Math.min(now, 7) }); }
    if (before !== null && now < before) setMoment(null);
  }, [card, !!userData]);

  if (sessionKicked) {
    return (
      <div style={{ ...page, display: 'flex', flexDirection: 'column', justifyContent: 'center', gap: 14, padding: 24 }}>
        <h1 style={{ fontFamily: HEAD, fontWeight: 800, fontSize: 36, lineHeight: 1.05 }}>Oturum Sonlandırıldı</h1>
        <p style={{ fontSize: 17, lineHeight: 1.45, color: T.soft, marginBottom: 10 }}>Hesabına başka bir cihazdan giriş yapıldı. Aynı anda tek cihazda oturum açılabilir.</p>
        <Button onClick={() => { setSessionKicked(false); window.location.href = '/'; }}>Tekrar Giriş Yap</Button>
      </div>
    );
  }

  const handleAllowNotif = async () => {
    await requestNotificationPermission(user?.uid);
    setShowNotifPrompt(false);
  };

  const renderPage = () => {
    switch (activeTab) {
      case 'home': return <CustomerHome />;
      case 'menu': return <CustomerMenu />;
      case 'invite': return <CustomerInvite />;
      case 'profile': return <CustomerProfile />;
      default: return <CustomerHome />;
    }
  };

  return (
    <div style={{ minHeight: '100vh', position: 'relative', background: T.bg, fontFamily: BODY, color: T.text }}>
      {/* Bildirim izni */}
      {showNotifPrompt && !moment && (
        <div style={{ position: 'fixed', top: `calc(10px + ${SAFE_TOP})`, left: '50%', transform: 'translateX(-50%)', width: 'calc(100% - 20px)', maxWidth: 460, boxSizing: 'border-box', zIndex: 200, padding: '14px 8px 14px 16px', borderRadius: 20, background: T.raised, border: `1px solid ${T.border}`, display: 'flex', alignItems: 'center', gap: 12 }}>
          <Icon name="bell" color={T.orangeText} />
          <div style={{ flex: 1 }}>
            <div style={{ fontSize: 17, fontWeight: 700 }}>Bildirimleri aç</div>
            <div style={{ fontSize: 15, color: T.soft, lineHeight: 1.3 }}>Kampanyaları kaçırma</div>
          </div>
          <Button onClick={handleAllowNotif} style={{ width: 'auto', minHeight: 44, fontSize: 16, borderRadius: 13 }}>Aç</Button>
          <button type="button" aria-label="Kapat" onClick={() => setShowNotifPrompt(false)} style={{ width: 44, height: 44, border: 0, background: 'transparent', color: T.muted, display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer' }}><Icon name="close" size={20} width={2} /></button>
        </div>
      )}

      {/* Uygulama içi bildirim */}
      {notifBanner && (
        <div role="status" style={{ position: 'fixed', top: `calc(10px + ${SAFE_TOP})`, left: '50%', transform: 'translateX(-50%)', zIndex: 999, background: T.orange, color: T.ink, padding: '14px 18px', borderRadius: 18, maxWidth: 440, width: 'calc(100% - 20px)', boxSizing: 'border-box' }}>
          <div style={{ fontSize: 17, fontWeight: 700 }}>{notifBanner.title || 'CaffeDiFiore'}</div>
          <div style={{ fontSize: 15, marginTop: 2, fontWeight: 500, lineHeight: 1.35 }}>{notifBanner.body}</div>
        </div>
      )}

      {renderPage()}
      {moment && <StampMoment {...moment} name={userData?.name} gold={isGoat} onClose={() => setMoment(null)} />}

      <nav aria-label="Ana menü" style={{ position: 'fixed', bottom: 0, left: '50%', transform: 'translateX(-50%)', width: '100%', maxWidth: 480, boxSizing: 'border-box', background: '#100C0A', display: 'grid', gridTemplateColumns: 'repeat(4, minmax(0, 1fr))', padding: `9px 8px calc(14px + ${SAFE_BOTTOM})`, zIndex: 100 }}>
        {tabs.map(tab => {
          const active = activeTab === tab.id;
          return (
            <button key={tab.id} type="button" aria-current={active ? 'page' : undefined} onClick={() => { setActiveTab(tab.id); window.scrollTo(0, 0); }} style={{ minHeight: 50, border: 0, background: 'transparent', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 4, fontFamily: BODY, fontSize: 14, fontWeight: active ? 700 : 500, color: active ? (isGoat ? T.gold : T.orangeText) : T.muted, cursor: 'pointer', padding: 0 }}>
              <Icon name={tab.icon} />{tab.label}
            </button>
          );
        })}
      </nav>
    </div>
  );
}
