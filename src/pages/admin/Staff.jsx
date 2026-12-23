import { useState } from 'react';
import { db } from '../../config/firebase.js';
import { collection, doc, updateDoc, addDoc, deleteDoc, serverTimestamp } from 'firebase/firestore';
import { hashPin } from '../../utils/helpers.js';
import { T, BODY, Button, Field, Num, TextButton, Title } from '../../ui/fiore.jsx';
import { ConfirmButton, Empty, H2, Options, Pair, Panel, Small, SmallButton } from '../../ui/panel.jsx';

const ROLES = ['Barista', 'Part-time', 'Müdür'].map(r => [r, r]);
const BLANK = { name: '', username: '', pin: '', role: 'Barista', branch: '' };
const cleanUser = (v) => v.toLowerCase().replace(/\s/g, '.');

export default function Staff({ staffList, setStaffList, branches, msg, loaded }) {
  const [adding, setAdding] = useState(false);
  const [newStaff, setNewStaff] = useState(BLANK);
  const [editing, setEditing] = useState(null);
  const [editForm, setEditForm] = useState({});
  const [busy, setBusy] = useState(false);
  const branchKeys = Object.keys(branches);
  const bn = (b) => branches[b]?.shortName || branches[b]?.name || b;
  const branchOpts = branchKeys.map(b => [b, bn(b)]);
  const patch = (id, upd) => setStaffList(p => p.map(s => s.id === id ? { ...s, ...upd } : s));
  const run = async (fn) => { if (busy) return; setBusy(true); try { await fn(); } catch (e) { console.error(e); msg('Kaydedilemedi. İnterneti kontrol edip tekrar dene.', 'error'); } setBusy(false); };
  const taken = (username, id) => staffList.some(s => s.id !== id && (s.username || '').toLowerCase() === username.toLowerCase());

  const add = () => {
    if (!newStaff.name.trim() || !newStaff.username || newStaff.pin.length !== 4 || !newStaff.branch) { msg('Ad, kullanıcı adı, 4 haneli PIN ve şube gerekli', 'error'); return; }
    if (taken(newStaff.username)) { msg('Bu kullanıcı adı başka bir personelde var', 'error'); return; }
    run(async () => {
      const staffObj = { ...newStaff, name: newStaff.name.trim(), pin: await hashPin(newStaff.pin), status: 'active', createdAt: serverTimestamp() };
      const ref = await addDoc(collection(db, 'staff'), staffObj);
      setStaffList(p => [...p, { id: ref.id, ...staffObj }]);
      setNewStaff(BLANK); setAdding(false); msg('Personel eklendi');
    });
  };
  const save = (st) => {
    const username = (editForm.username || '').trim();
    if (!username) { msg('Kullanıcı adı boş olamaz', 'error'); return; }
    if (taken(username, st.id)) { msg('Bu kullanıcı adı başka bir personelde var', 'error'); return; }
    if (editForm.pin && editForm.pin.length !== 4) { msg('PIN 4 haneli olmalı', 'error'); return; }
    run(async () => {
      const updates = { username, role: editForm.role, branch: editForm.branch, allBranches: !!editForm.allBranches, branches: (editForm.branches || []).filter(b => b !== editForm.branch && branches[b]) };
      if (editForm.pin) updates.pin = await hashPin(editForm.pin); // yalnızca yeni PIN yazıldıysa
      await updateDoc(doc(db, 'staff', st.id), updates);
      patch(st.id, updates); setEditing(null); msg(updates.pin ? 'Kaydedildi, yeni PIN geçerli' : 'Kaydedildi');
    });
  };
  const open = (st) => { setAdding(false); setEditing(st.id); setEditForm({ username: st.username, pin: '', role: st.role, branch: st.branch, allBranches: !!st.allBranches, branches: st.branches || [] }); };

  const editor = (st) => (
    <Panel key={st.id} style={{ margin: '10px 0' }}>
      <H2 right={<Small>{st.status === 'active' ? 'Aktif' : 'Girişi kapalı'}</Small>}>{st.name}</H2>
      <Field label="Kullanıcı adı" autoCapitalize="off" autoCorrect="off" value={editForm.username || ''} onChange={e => setEditForm(p => ({ ...p, username: cleanUser(e.target.value) }))} />
      <Field label="Yeni PIN (boş bırakırsan değişmez)" placeholder="4 hane" inputMode="numeric" value={editForm.pin || ''} onChange={e => { const v = e.target.value; if (/^\d{0,4}$/.test(v)) setEditForm(p => ({ ...p, pin: v })); }} />
      <Options label="Rol" options={ROLES} selected={editForm.role} onPick={role => setEditForm(p => ({ ...p, role }))} />
      <Options label="Ana şube" options={branchOpts} selected={editForm.branch} onPick={branch => setEditForm(p => ({ ...p, branch }))} />
      <Options label="Ek şube yetkisi" hint="Seçtiğin şubelerde de damga verebilir. Hangi şubede olduğu konumundan anlaşılır."
        options={[['*', 'Tüm şubeler'], ...(editForm.allBranches ? [] : branchOpts.filter(([b]) => b !== editForm.branch))]} selected={editForm.allBranches ? ['*'] : editForm.branches || []}
        onPick={b => setEditForm(p => b === '*' ? { ...p, allBranches: !p.allBranches } : { ...p, branches: (p.branches || []).includes(b) ? p.branches.filter(x => x !== b) : [...(p.branches || []), b] })} />
      <Pair><Button kind="quiet" onClick={() => setEditing(null)}>Vazgeç</Button><Button onClick={() => save(st)} disabled={busy}>Kaydet</Button></Pair>
      <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12 }}>
        <TextButton onClick={() => run(async () => { const status = st.status === 'active' ? 'inactive' : 'active'; await updateDoc(doc(db, 'staff', st.id), { status }); patch(st.id, { status }); msg(status === 'active' ? 'Girişi açıldı' : 'Girişi kapatıldı'); })}>{st.status === 'active' ? 'Girişini kapat' : 'Girişini aç'}</TextButton>
        <ConfirmButton onConfirm={() => run(async () => { await deleteDoc(doc(db, 'staff', st.id)); setStaffList(p => p.filter(s => s.id !== st.id)); setEditing(null); msg('Personel silindi'); })}>Personeli sil</ConfirmButton>
      </div>
    </Panel>
  );
  const line = (st) => {
    const extra = st.allBranches ? 'tüm şubeler' : (st.branches || []).filter(b => branches[b]).map(bn).join(', ');
    const off = st.status !== 'active';
    return (
      <button key={st.id} type="button" onClick={() => open(st)} aria-label={`${st.name} düzenle`} style={{ width: '100%', border: 0, borderBottom: `1px solid ${T.line}`, background: 'transparent', color: T.text, fontFamily: BODY, textAlign: 'left', display: 'flex', alignItems: 'center', gap: 14, padding: '14px 0', cursor: 'pointer' }}>
        <span style={{ flex: 1, minWidth: 0 }}>
          <span style={{ display: 'block', fontSize: 18, fontWeight: 600, color: off ? T.muted : T.text }}>{st.name}</span>
          <Small>{st.role}, @{st.username}</Small>
          {extra && <Small color={T.green} style={{ display: 'block' }}>Ek yetki: {extra}</Small>}
          {off && <Small color={T.red} style={{ display: 'block' }}>Girişi kapalı</Small>}
        </span>
        {[[st.totalStamps, 'damga'], [st.totalFree, 'ücretsiz']].map(([n, l]) => <span key={l} style={{ flex: 'none', textAlign: 'right', display: 'flex', flexDirection: 'column', gap: 3 }}><Num size={24}>{n || 0}</Num><Small style={{ fontSize: 14 }}>{l}</Small></span>)}
      </button>
    );
  };
  const group = (key, title, list) => (
    <section key={key} style={{ marginTop: 12 }}>
      <H2 size={22}>{title}</H2>
      {list.length ? list.map(st => editing === st.id ? editor(st) : line(st)) : <Small style={{ display: 'block', padding: '10px 0' }}>Bu şubede personel yok</Small>}
    </section>
  );
  const orphans = staffList.filter(s => !branches[s.branch]);

  return (
    <main style={{ padding: '0 20px 52px', display: 'flex', flexDirection: 'column', gap: 10 }}>
      <Title right={!adding && <SmallButton onClick={() => { setAdding(true); setEditing(null); }}>Personel ekle</SmallButton>}>Personel</Title>
      {adding && (
        <Panel>
          <H2>Yeni personel</H2>
          <Field label="Ad soyad" placeholder="Elif Arslan" value={newStaff.name} onChange={e => setNewStaff(p => ({ ...p, name: e.target.value }))} />
          <Field label="Kullanıcı adı" placeholder="elif.arslan" autoCapitalize="off" autoCorrect="off" value={newStaff.username} onChange={e => setNewStaff(p => ({ ...p, username: cleanUser(e.target.value) }))} />
          <Field label="PIN (4 hane)" placeholder="1234" inputMode="numeric" value={newStaff.pin} onChange={e => { const v = e.target.value; if (/^\d{0,4}$/.test(v)) setNewStaff(p => ({ ...p, pin: v })); }} />
          <Options label="Rol" options={ROLES} selected={newStaff.role} onPick={role => setNewStaff(p => ({ ...p, role }))} />
          <Options label="Şube" options={branchOpts} selected={newStaff.branch} onPick={branch => setNewStaff(p => ({ ...p, branch }))} />
          <Pair><Button kind="quiet" onClick={() => setAdding(false)}>Vazgeç</Button><Button onClick={add} disabled={busy}>Ekle</Button></Pair>
        </Panel>
      )}
      {!loaded ? <Empty>Yükleniyor...</Empty> : <>
        {branchKeys.map(b => group(b, bn(b), staffList.filter(s => s.branch === b)))}
        {orphans.length > 0 && group('yok', 'Şubesi seçilmemiş', orphans)}
      </>}
    </main>
  );
}
