const { onDocumentCreated } = require("firebase-functions/v2/firestore");
const { onSchedule } = require("firebase-functions/v2/scheduler");
const { onCall, HttpsError } = require("firebase-functions/v2/https");
const { initializeApp } = require("firebase-admin/app");
const { getFirestore, FieldValue } = require("firebase-admin/firestore");
const { getMessaging } = require("firebase-admin/messaging");
const { getAuth } = require("firebase-admin/auth");
const identity = require("./identity");

initializeApp();
const db = getFirestore();
const messaging = getMessaging();
const adminAuth = getAuth();

// Seviye hesaplama (frontend ile aynı: constants.js STAMP_CONFIG)
const GOAT_THRESHOLD = 40;
const MUDAVIM_THRESHOLD = 16;
const MIN_STAMP_INTERVAL_MS = 15 * 60 * 1000; // 15 dakika

function calculateLevel(totalStamps, currentLevel, manualGoat) {
  // Manuel GOAT korunur — admin tarafından verilmiş
  if (manualGoat) return 'goat';
  if (totalStamps >= GOAT_THRESHOLD) return 'goat';
  if (totalStamps >= MUDAVIM_THRESHOLD) return 'mudavim';
  return 'misafir';
}

// Acil durumda geri dönüş anahtarı: true yapılırsa kimliksiz eski istekler de kabul edilir (normalde false)
const ALLOW_LEGACY = false;
const RELOGIN = 'Güvenlik güncellemesi: uygulamayı kapatıp açın ve tekrar giriş yapın';

// İşlemi yapan personel/admin — istemcinin gönderdiği staffId/isAdmin'e değil, oturuma bakılır
function operator(request) {
  const who = identity.whoIs(request);
  if (who.kind === 'admin') return { isAdmin: true, staffId: 'admin' };
  if (who.kind === 'staff') return { isAdmin: false, staffId: who.staffId };
  if (ALLOW_LEGACY) return { isAdmin: !!request.data.isAdmin, staffId: request.data.staffId };
  throw new HttpsError('unauthenticated', RELOGIN);
}

const REGION = { region: "europe-west1" };

// Uygulama, kullanıcı daha form doldururken boş bir istek atıp uyuyan sunucuyu uyandırır (ilk istek ~2 sn sürüyor)
let warmed = false;
const warmable = (handler) => async (request) => {
  if (request.data?.warm !== true) return handler(request);
  if (!warmed) { warmed = true; await db.collection('private').doc('auth').get().catch(() => {}); }
  return { warm: true };
};
exports.staffLogin = onCall(REGION, warmable(identity.staffLogin));
exports.customerLogin = onCall(REGION, warmable(identity.customerLogin));
exports.customerPasswordReset = onCall(REGION, identity.customerPasswordReset);
exports.registerCustomer = onCall(REGION, identity.registerCustomer);

// Personel/admin doğrulama
async function verifyStaff(staffId) {
  if (!staffId) throw new HttpsError('unauthenticated', 'staffId gerekli');
  const snap = await db.collection('staff').doc(staffId).get();
  if (!snap.exists || snap.data().status !== 'active') {
    throw new HttpsError('permission-denied', 'Personel hesabı aktif değil');
  }
  return { isAdmin: false, ...snap.data() };
}

// Personelin işlem yaptığı şubeyi belirle: istenen şubeye yetkisi varsa onu, yoksa ana şubesini kullan
function resolveBranch(staff, requested) {
  if (!staff || staff.isAdmin) return requested || (staff && staff.branch) || '';
  if (!requested) return staff.branch || '';
  if (staff.allBranches) return requested;
  const allowed = [staff.branch, ...(staff.branches || [])];
  return allowed.includes(requested) ? requested : (staff.branch || '');
}

// Davet edilen kişi ilk damgasını alınca davet edene +1. Transaction: aynı anda gelen başka damgayla çakışıp kaybolmasın
async function rewardReferrer(referrerId) {
  try {
    const ref = db.collection('customers').doc(referrerId);
    await db.runTransaction(async (t) => {
      const rd = (await t.get(ref)).data();
      if (!rd) return;
      // Bardak doluysa damga bekler, ücretsiz kahve verilince yeni bardağa eklenir (redeemFree)
      const waiting = (rd.currentCard || 0) >= 7;
      const card = waiting ? 7 : (rd.currentCard || 0) + 1, total = (rd.totalStamps || 0) + 1;
      t.update(ref, { currentCard: card, ...(waiting && { bonusWaiting: FieldValue.increment(1) }), totalStamps: total, level: calculateLevel(total, rd.level, rd.manualGoat), referralBonusCount: FieldValue.increment(1) });
      t.create(db.collection('stampLogs').doc(), {
        customerId: referrerId, customerName: rd.name, staffId: 'system', staffName: 'Referans Bonus', branchId: '',
        type: 'referral_bonus', cardBefore: rd.currentCard || 0, cardAfter: card, waiting, timestamp: FieldValue.serverTimestamp(),
      });
    });
  } catch (e) { console.error('Referans bonus hatası:', e); }
}

/**
 * Damga Ekle (Callable)
 */
// Damga kazandırmayan ürün grupları (src/config/constants.js STAMP_CATEGORIES ile aynı)
const NO_STAMP = ['tea', 'packaged', 'dessert', 'extra'];

exports.addStamp = onCall(REGION, warmable(async (request) => {
  const { customerId, branchId, productCategory } = request.data;
  const { staffId, isAdmin } = operator(request);
  if (!customerId || !staffId) throw new HttpsError('invalid-argument', 'customerId ve staffId gerekli');
  if (NO_STAMP.includes(productCategory)) throw new HttpsError('failed-precondition', 'Bu ürün damga kazandırmaz');

  const staff = isAdmin ? { isAdmin: true, name: 'Admin QR', branch: branchId || '' } : await verifyStaff(staffId);

  // Müşteriyi getir
  const custRef = db.collection('customers').doc(customerId);
  const custSnap = await custRef.get();
  if (!custSnap.exists) throw new HttpsError('not-found', 'Müşteri bulunamadı');
  const cust = custSnap.data();

  if ((cust.currentCard || 0) >= 7) throw new HttpsError('failed-precondition', 'Kart dolu');

  // Minimum damga aralığı kontrolü (15dk) — hata olursa damga vermeyi engelleme
  if (!isAdmin) {
    try {
      const recentSnap = await db.collection('stampLogs')
        .where('customerId', '==', customerId).where('type', '==', 'stamp')
        .orderBy('timestamp', 'desc').limit(1).get();
      if (!recentSnap.empty) {
        const lastTime = recentSnap.docs[0].data().timestamp?.toDate?.()?.getTime() || 0;
        if (lastTime > 0 && (Date.now() - lastTime) < MIN_STAMP_INTERVAL_MS) {
          const remaining = Math.ceil((MIN_STAMP_INTERVAL_MS - (Date.now() - lastTime)) / 60000);
          throw new HttpsError('failed-precondition', `Son damgadan ${remaining} dk beklenmeli`);
        }
      }
    } catch (e) {
      if (e instanceof HttpsError) throw e; // Aralık hatası → kullanıcıya göster
      console.error('Damga aralığı kontrolü hatası (devam ediliyor):', e.message);
    }
  }

  // Transaction: güncel kartı içeride oku — aynı anda iki işlem gelirse damga kaybolmasın/taşmasın
  let nc, nt, nl;
  await db.runTransaction(async (t) => {
    const fresh = (await t.get(custRef)).data();
    if (!fresh) throw new HttpsError('not-found', 'Müşteri bulunamadı');
    const before = fresh.currentCard || 0;
    if (before >= 7) throw new HttpsError('failed-precondition', 'Kart dolu');
    nc = before + 1;
    nt = (fresh.totalStamps || 0) + 1;
    nl = calculateLevel(nt, fresh.level, fresh.manualGoat);
    t.update(custRef, { currentCard: nc, totalStamps: nt, level: nl });
    t.create(db.collection('stampLogs').doc(), {
      customerId, customerName: cust.name, staffId, staffName: staff.name,
      branchId: resolveBranch(staff, branchId), type: isAdmin ? 'admin_add' : 'stamp',
      productCategory: productCategory || '', cardBefore: before, cardAfter: nc,
      timestamp: FieldValue.serverTimestamp(),
    });
  });

  // Personel istatistik sayacı güncelle (ayrı — ana işlemi bloklamaz)
  if (!isAdmin && staffId) {
    try {
      await db.collection('staff').doc(staffId).update({ totalStamps: FieldValue.increment(1) });
    } catch (e) { console.error('Staff sayaç hatası:', e.message); }
  }

  // İlk damgada davet edene +1
  if (nt === 1 && cust.referredBy) await rewardReferrer(cust.referredBy);

  return { success: true, currentCard: nc, totalStamps: nt, level: nl };
}));

/**
 * Sadakat Ücretsiz Kullan (Callable)
 */
exports.redeemFree = onCall(REGION, warmable(async (request) => {
  const { customerId, branchId } = request.data;
  const { staffId, isAdmin } = operator(request);
  if (!customerId || !staffId) throw new HttpsError('invalid-argument', 'customerId ve staffId gerekli');

  if (!isAdmin) await verifyStaff(staffId);

  const custRef = db.collection('customers').doc(customerId);
  const custSnap = await custRef.get();
  if (!custSnap.exists) throw new HttpsError('not-found', 'Müşteri bulunamadı');
  const cust = custSnap.data();

  if ((cust.currentCard || 0) < 7) throw new HttpsError('failed-precondition', 'Kart dolmamış');

  // Staff name'i transaction dışında al
  let staffName = 'Admin';
  if (!isAdmin && staffId) {
    const staffSnap = await db.collection('staff').doc(staffId).get();
    staffName = staffSnap.data()?.name || staffId;
  }

  let nc = 0;
  await db.runTransaction(async (t) => {
    // Aynı kart iki kez bozdurulamasın
    const fresh = (await t.get(custRef)).data();
    if (!fresh || (fresh.currentCard || 0) < 7) throw new HttpsError('failed-precondition', 'Kart dolmamış');
    // Bardak doluyken kazanılan davet damgaları yeni bardağa geçer (toplam damgaya zaten kazanıldığında işlendi)
    const waiting = fresh.bonusWaiting || 0;
    nc = Math.min(waiting, 7);
    t.update(custRef, { currentCard: nc, ...(waiting && { bonusWaiting: waiting - nc }) });
    t.create(db.collection('stampLogs').doc(), {
      customerId, customerName: cust.name, staffId, staffName,
      branchId: branchId || '', type: 'free_redeemed', cardAfter: nc, bonusAdded: nc, timestamp: FieldValue.serverTimestamp(),
    });
  });

  // Staff sayaç güncelle (ayrı — ana işlemi bloklamaz)
  if (!isAdmin && staffId) {
    try {
      await db.collection('staff').doc(staffId).update({ totalFree: FieldValue.increment(1) });
    } catch (e) { console.error('Staff sayaç hatası:', e.message); }
  }

  return { success: true, currentCard: nc };
}));

/**
 * GOAT Aylık Ücretsiz Kullan (Callable)
 */
exports.redeemGoatMonthly = onCall(REGION, warmable(async (request) => {
  const { customerId, branchId } = request.data;
  const { staffId, isAdmin } = operator(request);
  if (!customerId || !staffId) throw new HttpsError('invalid-argument', 'customerId ve staffId gerekli');

  if (!isAdmin) await verifyStaff(staffId);

  const custRef = db.collection('customers').doc(customerId);
  const custSnap = await custRef.get();
  if (!custSnap.exists) throw new HttpsError('not-found', 'Müşteri bulunamadı');
  const cust = custSnap.data();

  if (cust.level !== 'goat') throw new HttpsError('failed-precondition', 'Müşteri GOAT değil');
  if (cust.goatMonthlyUsed) throw new HttpsError('failed-precondition', 'GOAT aylık zaten kullanılmış');

  let staffName = 'Admin';
  if (!isAdmin && staffId) {
    const staffSnap = await db.collection('staff').doc(staffId).get();
    staffName = staffSnap.data()?.name || staffId;
  }

  await db.runTransaction(async (t) => {
    // Aylık hak iki kez kullanılamasın
    const fresh = (await t.get(custRef)).data();
    if (!fresh || fresh.goatMonthlyUsed) throw new HttpsError('failed-precondition', 'GOAT aylık zaten kullanılmış');
    t.update(custRef, { goatMonthlyUsed: true });
    t.create(db.collection('stampLogs').doc(), {
      customerId, customerName: cust.name, staffId, staffName,
      branchId: branchId || '', type: 'goat_monthly', timestamp: FieldValue.serverTimestamp(),
    });
  });

  // Staff sayaç güncelle (ayrı — ana işlemi bloklamaz)
  if (!isAdmin && staffId) {
    try {
      await db.collection('staff').doc(staffId).update({ totalFree: FieldValue.increment(1) });
    } catch (e) { console.error('Staff sayaç hatası:', e.message); }
  }

  return { success: true };
}));

/**
 * Admin Damga Düzenleme (+/-) (Callable)
 */
exports.adminAdjustStamp = onCall({ region: "europe-west1" }, async (request) => {
  const { customerId, action } = request.data; // action: 'add' veya 'remove'
  if (!ALLOW_LEGACY && identity.whoIs(request).kind !== 'admin') throw new HttpsError('permission-denied', 'Yetkisiz');
  if (!customerId || !action) throw new HttpsError('invalid-argument', 'customerId ve action gerekli');

  const custRef = db.collection('customers').doc(customerId);
  const custSnap = await custRef.get();
  if (!custSnap.exists) throw new HttpsError('not-found', 'Müşteri bulunamadı');
  const cust = custSnap.data();

  let nc = cust.currentCard || 0;
  let nt = cust.totalStamps || 0;

  if (action === 'add') {
    if (nc >= 7) throw new HttpsError('failed-precondition', 'Kart dolu');
    nc += 1; nt += 1;
  } else if (action === 'remove') {
    if (nc <= 0) throw new HttpsError('failed-precondition', 'Damga 0');
    nc -= 1; nt = Math.max(0, nt - 1);
  } else {
    throw new HttpsError('invalid-argument', 'action add veya remove olmalı');
  }

  const nl = calculateLevel(nt, cust.level, cust.manualGoat);

  await db.runTransaction(async (t) => {
    t.update(custRef, { currentCard: nc, totalStamps: nt, level: nl });
    t.create(db.collection('stampLogs').doc(), {
      customerId, customerName: cust.name, staffId: 'admin', staffName: 'Admin',
      branchId: '', type: action === 'add' ? 'admin_add' : 'admin_remove',
      cardBefore: cust.currentCard || 0, cardAfter: nc, timestamp: FieldValue.serverTimestamp(),
    });
  });

  // İlk damgada davet edene +1
  if (action === 'add' && nt === 1 && cust.referredBy) await rewardReferrer(cust.referredBy);

  return { success: true, currentCard: nc, totalStamps: nt, level: nl };
});

/**
 * Kampanya oluşturulunca otomatik push bildirim gönder
 */
exports.sendCampaignNotification = onDocumentCreated(
  { document: "campaigns/{campaignId}", region: "europe-west1" },
  async (event) => {
    const campaign = event.data.data();
    if (!campaign.active) return;

    const title = "CaffeDiFiore";
    const body = campaign.title + (campaign.description ? " — " + campaign.description : "");

    // Hedef kitleye göre müşterileri filtrele
    let customersQuery = db.collection("customers");
    const snapshot = await customersQuery.get();

    const tokens = [];
    snapshot.docs.forEach((doc) => {
      const data = doc.data();
      const token = data.fcmToken; // Tek token

      if (!token) return;

      // Hedef kitle kontrolü
      if (campaign.target === "all" ||
          campaign.target === data.level ||
          (campaign.target === "misafir" && data.level === "misafir")) {
        tokens.push(token);
      }
    });

    if (tokens.length === 0) {
      console.log("Bildirim gönderilecek token yok");
      return;
    }

    // Benzersiz tokenlar
    const uniqueTokens = [...new Set(tokens)];
    console.log(`${uniqueTokens.length} cihaza bildirim gönderiliyor...`);

    // 500'lük gruplar halinde gönder (FCM limiti)
    const batchSize = 500;
    for (let i = 0; i < uniqueTokens.length; i += batchSize) {
      const batch = uniqueTokens.slice(i, i + batchSize);
      try {
        const response = await messaging.sendEachForMulticast({
          tokens: batch,
          webpush: {
            notification: {
              title,
              body,
              icon: "/icons/icon-192.png",
              badge: "/icons/icon-64.png",
              tag: "campaign-" + event.params.campaignId,
            },
            fcmOptions: { link: "https://caffedifiore-loyalty.web.app" },
          },
        });

        console.log(`Gönderildi: ${response.successCount} başarılı, ${response.failureCount} başarısız`);

        // Geçersiz tokenları temizle
        response.responses.forEach((resp, idx) => {
          if (!resp.success && resp.error?.code === "messaging/registration-token-not-registered") {
            const badToken = batch[idx];
            snapshot.docs.forEach(async (d) => {
              if (d.data().fcmToken === badToken) {
                await d.ref.update({ fcmToken: null });
              }
            });
          }
        });
      } catch (err) {
        console.error("Bildirim gönderme hatası:", err);
      }
    }

    // Kampanyaya bildirim bilgisini ekle
    await event.data.ref.update({
      notificationSent: true,
      notificationCount: uniqueTokens.length,
      notificationSentAt: new Date(),
    });
  }
);

/**
 * Damga verilince müşteriye push bildirim gönder
 */
exports.sendStampNotification = onDocumentCreated(
  { document: "stampLogs/{logId}", region: "europe-west1" },
  async (event) => {
    const log = event.data.data();
    if (!log.customerId) return;

    // Sadece damga, ücretsiz ve GOAT işlemlerinde bildirim
    const messages = {
      stamp: `Yeni damga eklendi! Kart: ${log.cardAfter || '?'}/7`,
      free_redeemed: log.bonusAdded ? `Ücretsiz kahven kullanıldı! Bekleyen ${log.bonusAdded} davet damgan yeni bardağına eklendi.` : 'Ücretsiz kahven kullanıldı! Kart sıfırlandı.',
      goat_monthly: 'GOAT aylık ücretsiz kahven kullanıldı!',
      referral_bonus: log.waiting ? 'Arkadaşın ilk kahvesini aldı, +1 damga kazandın! Bardağın dolu, ücretsiz kahvenden sonra yeni bardağına eklenecek.' : 'Referans bonusu! Arkadaşın ilk kahvesini aldı, +1 damga kazandın.',
    };

    const body = messages[log.type];
    if (!body) return; // admin_add, admin_remove için bildirim yok

    try {
      const custDoc = await db.collection("customers").doc(log.customerId).get();
      if (!custDoc.exists) return;
      const token = custDoc.data().fcmToken;
      if (!token) return;

      await messaging.send({
        token,
        webpush: {
          notification: {
            title: "CaffeDiFiore",
            body,
            icon: "/icons/icon-192.png",
            badge: "/icons/icon-64.png",
            tag: "stamp-" + event.params.logId,
          },
          fcmOptions: { link: "https://caffedifiore-loyalty.web.app" },
        },
      });
      console.log(`Bildirim gönderildi: ${log.customerName} — ${log.type}`);
    } catch (err) {
      console.log("Stamp bildirim hatası:", err.message);
    }
  }
);

/**
 * Her ayın 1'inde GOAT aylık ücretsiz sıfırla
 * Schedule: Her ayın 1'i saat 00:00 (Türkiye saati)
 */
exports.resetGoatMonthly = onSchedule(
  { schedule: "0 0 1 * *", timeZone: "Europe/Istanbul", region: "europe-west1" },
  async () => {
    const snapshot = await db.collection("customers").where("level", "==", "goat").get();
    const batch = db.batch();
    let count = 0;

    snapshot.docs.forEach((doc) => {
      batch.update(doc.ref, { goatMonthlyUsed: false });
      count++;
    });

    if (count > 0) {
      await batch.commit();
      console.log(`${count} GOAT müşterinin aylık ücretsizi sıfırlandı`);
    }
  }
);

/**
 * Her Pazartesi gece yarısı eski logları temizle (400 günden eski)
 * Not: 30 gündü; dashboard'daki "Geçen Ay" ve geçmiş raporları eksik gösteriyordu
 * Schedule: Her Pazartesi 00:00 (Türkiye saati)
 */
exports.cleanupOldLogs = onSchedule(
  { schedule: "0 0 * * 1", timeZone: "Europe/Istanbul", region: "europe-west1" },
  async () => {
    const cutoff = new Date();
    cutoff.setDate(cutoff.getDate() - 400);

    const snapshot = await db
      .collection("stampLogs")
      .where("timestamp", "<", cutoff)
      .limit(400)
      .get();

    const batch = db.batch();
    let count = 0;

    snapshot.docs.forEach((doc) => {
      batch.delete(doc.ref);
      count++;
    });

    if (count > 0) {
      await batch.commit();
      console.log(`${count} eski log silindi`);
    }
  }
);

/**
 * Müşteri Sil — Firestore + Firebase Auth (Callable)
 */
exports.deleteCustomer = onCall({ region: "europe-west1" }, async (request) => {
  const { customerId } = request.data;
  if (!customerId) throw new HttpsError('invalid-argument', 'customerId gerekli');
  const who = identity.whoIs(request);
  if (!ALLOW_LEGACY && who.kind !== 'admin' && who.uid !== customerId) throw new HttpsError('permission-denied', 'Yetkisiz');

  // Firestore'dan müşteri verisini al
  const custRef = db.collection('customers').doc(customerId);
  const custSnap = await custRef.get();
  if (!custSnap.exists) throw new HttpsError('not-found', 'Müşteri bulunamadı');

  // Firebase Auth'tan sil (customerId = Auth uid)
  try {
    await adminAuth.deleteUser(customerId);
  } catch (e) {
    // Auth'ta yoksa sorun değil, devam et
    if (e.code !== 'auth/user-not-found') {
      console.error('Auth silme hatası:', e.code);
    }
  }

  // Firestore'dan sil
  await custRef.delete();

  // İlgili stamp loglarını da sil (opsiyonel temizlik)
  const logsSnap = await db.collection('stampLogs').where('customerId', '==', customerId).get();
  if (!logsSnap.empty) {
    const batch = db.batch();
    logsSnap.docs.forEach(d => batch.delete(d.ref));
    await batch.commit();
  }

  return { success: true };
});

// protectManualGoat kaldırıldı — manualGoat koruması calculateLevel fonksiyonunda zaten var
// migrateStaffStats kaldırıldı — tek seferlik migration tamamlandı
// rebuild containers 1781009568
