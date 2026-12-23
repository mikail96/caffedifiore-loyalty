import { useState, useEffect } from 'react';
import { useAuth } from '../../contexts/AuthContext.jsx';
import { db } from '../../config/firebase.js';
import { collection, getDocs, doc, getDoc, query, orderBy, limit } from 'firebase/firestore';
import { loadMenu } from '../../services/menuService.js';
import { T, BODY, Header, Icon, Title, page, SAFE_BOTTOM } from '../../ui/fiore.jsx';
import { useToast, BackLink } from '../../ui/panel.jsx';
import Dashboard from './Dashboard.jsx';
import Scan from './Scan.jsx';
import Customers from './Customers.jsx';
import Staff from './Staff.jsx';
import Branches from './Branches.jsx';
import Campaigns from './Campaigns.jsx';
import MenuAdmin from './MenuAdmin.jsx';
import Logs from './Logs.jsx';
import Settings from './Settings.jsx';

const NAV = [['dash', 'Özet', 'chart'], ['cust', 'Müşteri', 'user'], ['qr', 'Okut', 'scan'], ['staff', 'Personel', 'badge'], ['more', 'Diğer', 'more']];
const PAGES = { dash: Dashboard, qr: Scan, cust: Customers, staff: Staff, branch: Branches, camp: Campaigns, menu: MenuAdmin, logs: Logs, settings: Settings };
const SUB = ['branch', 'camp', 'menu', 'logs', 'settings'];
export const NAV_HEIGHT = `calc(76px + ${SAFE_BOTTOM})`;

export default function AdminPanel() {
  const { logout } = useAuth();
  const [tab, setTab] = useState('dash');
  const [visit, setVisit] = useState(0); // aynı sekmeye tekrar basınca sayfa başa döner
  const [loaded, setLoaded] = useState(false);
  const [loadError, setLoadError] = useState(false);
  const [customers, setCustomers] = useState([]);
  const [staffList, setStaffList] = useState([]);
  const [stampLogs, setStampLogs] = useState([]);
  const [branches, setBranches] = useState({});
  const [campaigns, setCampaigns] = useState([]);
  const [menuItems, setMenuItems] = useState([]);
  const [sizes, setSizes] = useState({ hotSmall: '14oz', hotLarge: '16oz', coldSize: '16oz' });
  const [toast, msg] = useToast();
  const go = (t) => { setTab(t); setVisit(v => v + 1); window.scrollTo(0, 0); };

  useEffect(() => {
    const load = async () => {
      const [custSnap, staffSnap, logSnap, brSnap, campSnap] = await Promise.all([
        getDocs(collection(db, 'customers')), getDocs(collection(db, 'staff')),
        getDocs(query(collection(db, 'stampLogs'), orderBy('timestamp', 'desc'), limit(200))),
        getDocs(collection(db, 'branches')),
        getDocs(collection(db, 'campaigns')),
      ]);
      const cList = custSnap.docs.map(d => ({ id: d.id, ...d.data() }));
      const o = { goat: 0, mudavim: 1, misafir: 2 };
      cList.sort((a, b) => (o[a.level] ?? 2) - (o[b.level] ?? 2) || (b.totalStamps || 0) - (a.totalStamps || 0));
      setCustomers(cList);
      setStaffList(staffSnap.docs.map(d => ({ id: d.id, ...d.data() })));
      const ll = logSnap.docs.map(d => ({ id: d.id, ...d.data() }));
      ll.sort((a, b) => (b.timestamp?.seconds || 0) - (a.timestamp?.seconds || 0));
      setStampLogs(ll);
      const br = {}; brSnap.docs.forEach(d => { br[d.id] = d.data(); }); setBranches(br);
      const cl = campSnap.docs.map(d => ({ id: d.id, ...d.data() }));
      cl.sort((a, b) => (b.createdAt?.seconds || 0) - (a.createdAt?.seconds || 0));
      setCampaigns(cl);
      setLoaded(true);
      // Menüyü ayrı yükle (ilk seferde seed eder)
      setMenuItems(await loadMenu());
      // Boyut ayarlarını yükle
      try {
        const sizesDoc = await getDoc(doc(db, 'settings', 'sizes'));
        if (sizesDoc.exists()) setSizes(sizesDoc.data());
      } catch (e) {}
    };
    load().catch(e => { console.error('Panel verisi yüklenemedi:', e); setLoadError(true); });
  }, []);

  const Page = PAGES[tab];
  const active = SUB.includes(tab) ? 'more' : tab;
  const data = { customers, setCustomers, staffList, setStaffList, stampLogs, setStampLogs, branches, setBranches, campaigns, setCampaigns, menuItems, setMenuItems, sizes, setSizes, msg, go, loaded };
  const more = [
    ['pin', 'Şubeler', `${Object.keys(branches).length} şube`, 'branch'],
    ['horn', 'Kampanyalar', `${campaigns.filter(c => c.active).length} yayında`, 'camp'],
    ['menu', 'Menü', `${menuItems.filter(m => m.active).length} ürün`, 'menu'],
    ['list', 'İşlem kayıtları', '', 'logs'],
    ['gear', 'Yönetici ayarları', '', 'settings'],
  ];

  return (
    <div style={{ ...page, display: 'flex', flexDirection: 'column', overflow: 'clip', paddingBottom: NAV_HEIGHT, boxSizing: 'border-box' }}>
      {toast}
      <Header />
      {loadError && <p role="alert" style={{ margin: '0 20px 12px', background: '#331412', color: '#FFB9B1', borderRadius: 14, padding: '12px 16px', fontSize: 16, fontWeight: 600, lineHeight: 1.4 }}>Veriler yüklenemedi. İnterneti kontrol edip uygulamayı kapatıp aç.</p>}
      {SUB.includes(tab) && <div style={{ padding: '0 20px' }}><BackLink onClick={() => go('more')}>Diğer</BackLink></div>}

      {tab === 'more' ? (
        <main style={{ padding: '0 20px 20px' }}>
          <Title>Diğer</Title>
          <div style={{ marginTop: 6 }}>
            {[...more, ['exit', 'Çıkış yap', '', null]].map(([icon, label, value, target]) => (
              <button key={label} type="button" onClick={() => target ? go(target) : logout()} style={{ minHeight: 58, width: '100%', border: 0, borderBottom: target ? `1px solid ${T.line}` : 0, background: 'transparent', display: 'flex', alignItems: 'center', gap: 14, fontFamily: BODY, fontWeight: 500, fontSize: 17, color: target ? T.text : T.red, padding: 0, cursor: 'pointer' }}>
                <Icon name={icon} size={23} color={target ? T.orangeText : T.red} /><span style={{ flex: 1, textAlign: 'left' }}>{label}</span>
                {value && <span style={{ fontSize: 16, color: T.muted }}>{value}</span>}{target && <Icon name="chev" size={18} width={2} color={T.muted} />}
              </button>
            ))}
          </div>
        </main>
      ) : <Page key={tab + visit} {...data} />}

      <nav aria-label="Yönetim menüsü" style={{ position: 'fixed', bottom: 0, left: '50%', transform: 'translateX(-50%)', width: '100%', maxWidth: 480, boxSizing: 'border-box', background: '#100C0A', display: 'grid', gridTemplateColumns: 'repeat(5, minmax(0, 1fr))', padding: `9px 6px calc(14px + ${SAFE_BOTTOM})`, zIndex: 100 }}>
        {NAV.map(([id, label, icon]) => {
          const on = active === id, big = id === 'qr';
          return (
            <button key={id} type="button" aria-current={on ? 'page' : undefined} onClick={() => go(id)} style={{ minHeight: 50, border: 0, background: 'transparent', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: big ? 'flex-end' : 'center', gap: 4, fontFamily: BODY, fontSize: 14, fontWeight: on || big ? 700 : 500, color: on ? T.orangeText : big ? T.text : T.muted, padding: 0, cursor: 'pointer' }}>
              {big ? <span style={{ width: 58, height: 58, marginTop: -34, borderRadius: 29, background: T.orange, color: T.ink, display: 'flex', alignItems: 'center', justifyContent: 'center' }}><Icon name={icon} size={30} /></span> : <Icon name={icon} />}
              {label}
            </button>
          );
        })}
      </nav>
    </div>
  );
}
