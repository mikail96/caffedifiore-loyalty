import { useState } from 'react';
import { db } from '../../config/firebase.js';
import { collection, doc, addDoc, updateDoc, deleteDoc, serverTimestamp } from 'firebase/firestore';
import { T, Button, Field, Icon, TextButton, Title } from '../../ui/fiore.jsx';
import { ConfirmButton, H2, Options, Panel, Small } from '../../ui/panel.jsx';

const TARGETS = [['all', 'Tüm üyeler'], ['goat', 'GOAT'], ['mudavim', 'Müdavim'], ['misafir', 'Yeni üye']];
const target = (t) => (TARGETS.find(x => x[0] === t) || TARGETS[0])[1];
const BLANK = { title: '', desc: '', target: 'all' };

export default function Campaigns({ campaigns, setCampaigns, msg }) {
  const [form, setForm] = useState(BLANK);
  const [busy, setBusy] = useState(false);
  const run = async (fn) => { if (busy) return; setBusy(true); try { await fn(); } catch (e) { console.error(e); msg('İşlem yapılamadı. İnterneti kontrol edip tekrar dene.', 'error'); } setBusy(false); };
  const publish = () => {
    if (!form.title.trim()) { msg('Başlık yaz', 'error'); return; }
    run(async () => {
      const data = { title: form.title.trim(), description: form.desc.trim(), target: form.target, active: true };
      const ref = await addDoc(collection(db, 'campaigns'), { ...data, createdAt: serverTimestamp() });
      setCampaigns(p => [{ id: ref.id, ...data, createdAt: { seconds: Date.now() / 1000 } }, ...p.filter(x => x.id !== ref.id)]);
      setForm(BLANK); msg('Kampanya yayınlandı'); window.scrollTo(0, 0);
    });
  };
  const remove = (c) => run(async () => { await deleteDoc(doc(db, 'campaigns', c.id)); setCampaigns(p => p.filter(x => x.id !== c.id)); msg('Kampanya silindi'); });
  const live = campaigns.filter(c => c.active), past = campaigns.filter(c => !c.active);

  return (
    <main style={{ padding: '0 20px 52px', display: 'flex', flexDirection: 'column', gap: 14 }}>
      <Title>Kampanyalar</Title>
      {live.length === 0 && <Small style={{ fontSize: 16 }}>Şu an yayında kampanya yok.</Small>}
      {live.map(c => (
        <div key={c.id}>
          <section style={{ background: T.orange, color: T.ink, borderRadius: 18, padding: '12px 16px', display: 'flex', gap: 14, alignItems: 'center' }}>
            <Icon name="horn" size={26} width={2} />
            <div style={{ minWidth: 0 }}><div style={{ fontSize: 17, fontWeight: 700 }}>{c.title}</div>{c.description && <div style={{ fontSize: 15, fontWeight: 500, lineHeight: 1.35 }}>{c.description}</div>}</div>
          </section>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 14 }}>
            <Small>Kime: {target(c.target)}</Small>
            <TextButton onClick={() => run(async () => { await updateDoc(doc(db, 'campaigns', c.id), { active: false }); setCampaigns(p => p.map(x => x.id === c.id ? { ...x, active: false } : x)); msg('Yayından kaldırıldı'); })}>Yayından kaldır</TextButton>
          </div>
        </div>
      ))}
      <Panel>
        <H2>Yeni kampanya</H2>
        <Field label="Başlık" placeholder="Hafta sonu %20 indirim" value={form.title} onChange={e => setForm(p => ({ ...p, title: e.target.value }))} />
        <Field label="Açıklama" placeholder="Kampanya detayı" value={form.desc} onChange={e => setForm(p => ({ ...p, desc: e.target.value }))} />
        <Options label="Kim görsün" options={TARGETS} selected={form.target} onPick={t => setForm(p => ({ ...p, target: t }))} hint="Kampanyayı ve telefon bildirimini yalnızca seçtiğin grup görür. Personel hepsini görür." />
        <Button onClick={publish} disabled={busy}>{busy ? 'Yayınlanıyor...' : 'Yayınla'}</Button>
      </Panel>
      {past.length > 0 && (
        <section style={{ marginTop: 6 }}>
          <H2 size={22}>Geçmiş</H2>
          {past.map(c => <div key={c.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 14, borderBottom: `1px solid ${T.line}`, padding: '6px 0' }}><span style={{ fontSize: 17, fontWeight: 500, minWidth: 0, overflowWrap: 'anywhere' }}>{c.title}</span><ConfirmButton ask="Tekrar bas" style={{ flex: 'none' }} onConfirm={() => remove(c)}>Sil</ConfirmButton></div>)}
        </section>
      )}
    </main>
  );
}
