import { useState } from 'react';
import { db } from '../../config/firebase.js';
import { doc, setDoc, updateDoc, deleteDoc } from 'firebase/firestore';
import { T, Button, Field, Icon, TextButton, Title } from '../../ui/fiore.jsx';
import { ConfirmButton, Empty, H2, Pair, Panel, Small, SmallButton } from '../../ui/panel.jsx';

const toId = (s) => s.toLocaleLowerCase('tr').replace(/[ıİ]/g, 'i').replace(/ğ/g, 'g').replace(/ü/g, 'u').replace(/ş/g, 's').replace(/ö/g, 'o').replace(/ç/g, 'c').replace(/\s+/g, '_').replace(/[^a-z0-9_]/g, '') || 'sube';

export default function Branches({ branches, setBranches, staffList, msg, loaded }) {
  const [editing, setEditing] = useState(null); // şube id'si veya 'yeni'
  const [form, setForm] = useState({ name: '', shortName: '' });
  const [busy, setBusy] = useState(false);
  const run = async (fn, err) => { if (busy) return; setBusy(true); try { await fn(); } catch (e) { console.error(e); msg(err, 'error'); } setBusy(false); };
  const open = (id, br) => { setEditing(id); setForm({ name: br?.name || '', shortName: br?.shortName || '' }); };

  const save = (id) => {
    const upd = { name: form.name.trim(), shortName: form.shortName.trim() };
    if (!upd.name || !upd.shortName) { msg('Şube adı ve kısa ad gerekli', 'error'); return; }
    if (id !== 'yeni') { run(async () => { await updateDoc(doc(db, 'branches', id), upd); setBranches(p => ({ ...p, [id]: { ...p[id], ...upd } })); setEditing(null); msg('Şube adı kaydedildi'); }, 'Şube adı kaydedilemedi'); return; }
    const newId = toId(upd.shortName);
    if (branches[newId]) { msg('Bu kısa adla bir şube zaten var', 'error'); return; }
    run(async () => { const data = { ...upd, lat: null, lng: null }; await setDoc(doc(db, 'branches', newId), data); setBranches(p => ({ ...p, [newId]: data })); setEditing(null); msg('Şube eklendi. Konumu şubedeyken kaydet.'); }, 'Şube eklenemedi');
  };
  const saveLocation = (id) => {
    msg('Konum alınıyor...', 'warning');
    navigator.geolocation.getCurrentPosition(
      (pos) => run(async () => { const at = { lat: pos.coords.latitude, lng: pos.coords.longitude }; await updateDoc(doc(db, 'branches', id), at); setBranches(p => ({ ...p, [id]: { ...p[id], ...at } })); msg('Konum kaydedildi'); }, 'Konum kaydedilemedi'),
      () => msg('Konum alınamadı. Konum iznini kontrol et.', 'error'), { enableHighAccuracy: true, timeout: 15000 });
  };
  const fields = (id) => <>
    <Field label="Şube adı" placeholder="CaffeDiFiore Yeni AVM" value={form.name} onChange={e => setForm(p => ({ ...p, name: e.target.value }))} />
    <Field label="Personel ekranında görünen kısa ad" placeholder="Yeni AVM" value={form.shortName} onChange={e => setForm(p => ({ ...p, shortName: e.target.value }))} />
    <Pair><Button kind="quiet" onClick={() => setEditing(null)}>Vazgeç</Button><Button onClick={() => save(id)} disabled={busy}>{id === 'yeni' ? 'Ekle' : 'Kaydet'}</Button></Pair>
  </>;
  const Place = ({ ok }) => <span style={{ display: 'inline-flex', gap: 6, alignItems: 'center', fontSize: 15, color: ok ? T.green : T.red }}><Icon name="pin" size={18} width={2} />{ok ? 'Konum kayıtlı' : 'Konum kayıtlı değil'}</span>;

  return (
    <main style={{ padding: '0 20px 52px', display: 'flex', flexDirection: 'column', gap: 12 }}>
      <Title right={editing !== 'yeni' && <SmallButton onClick={() => open('yeni')}>Şube ekle</SmallButton>}>Şubeler</Title>
      {editing === 'yeni' && <Panel><H2>Yeni şube</H2>{fields('yeni')}</Panel>}
      {!loaded && <Empty>Yükleniyor...</Empty>}
      {Object.entries(branches).map(([id, br]) => {
        const own = staffList.filter(s => s.branch === id);
        const linked = staffList.filter(s => s.branch === id || (s.branches || []).includes(id));
        const ok = !!(br.lat && br.lng);
        if (editing === id) return (
          <Panel key={id}>
            <H2>{br.shortName || br.name}</H2>
            {fields(id)}
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12 }}><Place ok={ok} /><TextButton onClick={() => saveLocation(id)}>{ok ? 'Konumu güncelle' : 'Konumu kaydet'}</TextButton></div>
            <Small>Konumu kaydederken şubede ol, telefonunun o anki yeri kaydedilir.</Small>
            <ConfirmButton style={{ alignSelf: 'center' }} before={() => { if (linked.length) { msg('Önce bu şubedeki personeli başka şubeye al', 'error'); return false; } }}
              onConfirm={() => run(async () => { await deleteDoc(doc(db, 'branches', id)); setBranches(p => { const n = { ...p }; delete n[id]; return n; }); setEditing(null); msg('Şube silindi'); }, 'Şube silinemedi')}>Şubeyi sil</ConfirmButton>
          </Panel>
        );
        return (
          <div key={id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, padding: '10px 0 14px', borderBottom: `1px solid ${T.line}` }}>
            <div style={{ minWidth: 0, display: 'flex', flexDirection: 'column', gap: 4 }}>
              <span style={{ fontSize: 18, fontWeight: 600, lineHeight: 1.25 }}>{br.name || br.shortName}</span>
              <Small>{own.length ? own.map(s => s.name).join(', ') : 'Personel yok'}</Small><Place ok={ok} />
            </div>
            <SmallButton kind="quiet" onClick={() => open(id, br)}>Düzenle</SmallButton>
          </div>
        );
      })}
    </main>
  );
}
