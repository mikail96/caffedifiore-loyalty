import { useState, useEffect } from 'react';
import { auth, db } from '../../config/firebase.js';
import { updatePassword } from 'firebase/auth';
import { doc, getDoc, updateDoc, deleteField } from 'firebase/firestore';
import { Button, Field, Title } from '../../ui/fiore.jsx';
import { Panel, Small } from '../../ui/panel.jsx';

export default function Settings({ msg }) {
  const [phone, setPhone] = useState(null); // null: henüz yüklenmedi
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  useEffect(() => { getDoc(doc(db, 'settings', 'admin')).then(s => setPhone(s.data()?.phone || '')).catch(() => msg('Ayarlar yüklenemedi', 'error')); }, []);

  const save = async () => {
    if (busy) return;
    if (password && password.length < 8) { msg('Şifre en az 8 karakter olmalı', 'error'); return; }
    setBusy(true);
    try {
      if (password) {
        try { await updatePassword(auth.currentUser, password); }
        catch (e) { msg(e.code === 'auth/requires-recent-login' ? 'Güvenlik için çıkış yapıp tekrar gir, sonra şifreyi değiştir' : 'Şifre değiştirilemedi', 'error'); return; }
      }
      try { if (phone !== null) await updateDoc(doc(db, 'settings', 'admin'), { phone, password: deleteField() }); }
      catch (e) { msg(password ? 'Şifre değişti ama telefon kaydedilemedi' : 'Telefon kaydedilemedi', 'error'); return; }
      msg(password ? 'Yeni şifre geçerli' : 'Kaydedildi'); setPassword('');
    } finally { setBusy(false); }
  };

  return (
    <main style={{ padding: '0 20px 52px', display: 'flex', flexDirection: 'column', gap: 12 }}>
      <Title>Yönetici ayarları</Title>
      <Panel>
        <Field label="Telefon" type="tel" placeholder="+905XXXXXXXXX" value={phone || ''} onChange={e => setPhone(e.target.value)} />
        <Field label="Yeni şifre" type="password" placeholder="En az 8 karakter" autoComplete="new-password" value={password} onChange={e => setPassword(e.target.value)} />
        <Small>Şifreyi boş bırakırsan değişmez.</Small>
        <Button onClick={save} disabled={busy}>{busy ? 'Kaydediliyor...' : 'Kaydet'}</Button>
      </Panel>
    </main>
  );
}
