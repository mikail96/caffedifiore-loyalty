import { BrowserRouter, Routes, Route, Navigate, useParams } from 'react-router-dom';
import { AuthProvider, useAuth } from './contexts/AuthContext.jsx';
import LandingPage from './pages/LandingPage.jsx';
import CustomerLogin from './pages/customer/CustomerLogin.jsx';
import CustomerApp from './pages/customer/CustomerApp.jsx';
import BusinessLogin from './pages/BusinessLogin.jsx';
import StaffPanel from './pages/staff/StaffPanel.jsx';
import AdminPanel from './pages/admin/AdminPanel.jsx';
import { saveInvite } from './services/invite.js';

function ProtectedRoute({ allowedRole, children }) {
  const { role, loading, sessionKicked } = useAuth();
  if (loading) return (
    <div style={{ minHeight: '100vh', background: '#030303', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
      <img src="/icons/logo-header.png" style={{ height: 40, opacity: 0.6 }} />
    </div>
  );
  if (sessionKicked && allowedRole === 'customer') return children; // "Oturum Sonlandırıldı" ekranı görünsün
  if (!role || role !== allowedRole) return <Navigate to="/" replace />;
  return children;
}

// Davet linki: üye olan kendi bardağına, yeni kişi kod yazılı kayıt ekranına gider
function InviteLink() {
  const { code } = useParams();
  const { role, loading, sessionKicked } = useAuth();
  if (role === 'customer' || sessionKicked) return <Navigate to="/musteri" replace />;
  if (loading) return <div style={{ minHeight: '100vh', background: '#0A0908' }} />;
  saveInvite(code);
  return <Navigate to="/musteri/giris" replace state={{ mode: 'register', invited: true }} />;
}

function AppRoutes() {
  return (
    <Routes>
      <Route path="/" element={<LandingPage />} />
      <Route path="/davet/:code" element={<InviteLink />} />
      <Route path="/musteri/giris" element={<CustomerLogin />} />
      <Route path="/musteri/*" element={<ProtectedRoute allowedRole="customer"><CustomerApp /></ProtectedRoute>} />
      <Route path="/isletme/giris" element={<BusinessLogin />} />
      <Route path="/personel/*" element={<ProtectedRoute allowedRole="staff"><StaffPanel /></ProtectedRoute>} />
      <Route path="/admin/*" element={<ProtectedRoute allowedRole="admin"><AdminPanel /></ProtectedRoute>} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <div style={{ maxWidth: 480, margin: '0 auto', minHeight: '100vh' }}>
          <AppRoutes />
        </div>
      </AuthProvider>
    </BrowserRouter>
  );
}
