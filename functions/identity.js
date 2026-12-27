/**
 * Kimlik: personel PIN'i, müşteri girişi ve kayıt sunucuda doğrulanır.
 * Personelin Firebase Auth uid'i "staff_<staffDocId>" — bu uid yalnızca sunucudan oluşturulabilir.
 */
const crypto = require("crypto");
const { HttpsError } = require("firebase-functions/v2/https");
const { getFirestore, FieldValue } = require("firebase-admin/firestore");
const { getAuth } = require("firebase-admin/auth");

const API_KEY = "AIzaSyCTPyKP1k4BoFb8piun55bBDFDaUVnGYWM"; // web istemci anahtarı (gizli değildir)
const ADMIN_EMAIL = "mikail.cdf@caffedifiore-loyalty.firebaseapp.com";
const STAFF_PREFIX = "staff_";
const MAX_ATTEMPTS = 5;
const LOCK_MS = 15 * 60 * 1000;

const sha256 = (s) => crypto.createHash("sha256").update(s).digest("hex");
// Admin panelindeki hashPin ile birebir aynı olmalı (src/utils/helpers.js)
const hashPin = (pin) => sha256("CDF_SALT_2026_" + pin);
const str = (v, max = 200) => (typeof v === "string" ? v.trim().slice(0, max) : "");

/** İsteği gönderen kim? { kind: 'admin' | 'staff' | 'customer' | null } */
function whoIs(request) {
  const a = request.auth;
  if (!a) return { kind: null };
  if (a.token.email === ADMIN_EMAIL) return { kind: "admin", uid: a.uid };
  if (a.uid.startsWith(STAFF_PREFIX)) return { kind: "staff", uid: a.uid, staffId: a.uid.slice(STAFF_PREFIX.length) };
  return { kind: "customer", uid: a.uid };
}

async function identityToolkit(method, body) {
  const emu = process.env.FIREBASE_AUTH_EMULATOR_HOST;
  const base = emu ? `http://${emu}/identitytoolkit.googleapis.com` : "https://identitytoolkit.googleapis.com";
  const res = await fetch(`${base}/v1/accounts:${method}?key=${API_KEY}`, {
    method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body),
  });
  const data = await res.json().catch(() => ({}));
  return { ok: res.ok, data, code: String(data?.error?.message || "").split(" ")[0] };
}

async function authSecret(db) {
  const ref = db.collection("private").doc("auth");
  const snap = await ref.get();
  if (snap.exists) return snap.data().secret;
  return db.runTransaction(async (t) => {
    const s = await t.get(ref);
    if (s.exists) return s.data().secret;
    const secret = crypto.randomBytes(32).toString("hex");
    t.set(ref, { secret });
    return secret;
  });
}

// Eski kayıtlarda PIN şifrelenmeden duruyor olabilir (Nisan 2026 öncesi); o da geçerlidir, girişte şifrelenir
const isPlainPin = (stored) => /^\d{1,4}$/.test(String(stored ?? "").trim());
const pinMatches = (stored, pin) => stored === hashPin(pin) || (isPlainPin(stored) && String(stored).trim().padStart(4, "0") === pin);
// "İrem.Şen", "irem.sen", "irem sen" aynı kişidir
const looseUser = (v) => String(v || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/ı/g, "i").replace(/[^a-z0-9]/g, "");

/** Kullanıcı adıyla aktif personeli bul: önce birebir, yoksa yazım farkını yok sayarak (tek kişiye uyuyorsa) */
async function findStaff(db, username, pin) {
  const exact = (await db.collection("staff").where("username", "==", username).where("status", "==", "active").get()).docs;
  if (exact.length) return exact.find((d) => pinMatches(d.data().pin, pin)) || exact[0];
  const wanted = looseUser(username);
  if (!wanted) return undefined;
  const all = (await db.collection("staff").where("status", "==", "active").get()).docs;
  const hits = all.filter((d) => looseUser(d.data().username) === wanted);
  return hits.length === 1 ? hits[0] : undefined;
}

/** Personel girişi: PIN sunucuda kontrol edilir, karşılığında Firebase Auth oturum bilgisi döner */
async function staffLogin(request) {
  const db = getFirestore(), auth = getAuth();
  const username = str(request.data?.username, 60).toLowerCase();
  const pin = str(request.data?.pin, 10);
  if (!username || !/^\d{4}$/.test(pin)) throw new HttpsError("invalid-argument", "Kullanıcı adı ve 4 haneli PIN girin");

  const staffDoc = await findStaff(db, username, pin);
  // Sayaç PIN'e bağlı: admin PIN'i değiştirince kilit de kalkar
  const attemptRef = db.collection("loginAttempts").doc("staff_" + sha256(`${staffDoc?.id || username}:${staffDoc?.data().pin || ""}`).slice(0, 32));
  const now = Date.now();
  const att = (await attemptRef.get()).data() || {};
  if (att.lockedUntilMs > now) {
    throw new HttpsError("resource-exhausted", `Çok fazla yanlış deneme. ${Math.ceil((att.lockedUntilMs - now) / 60000)} dk bekleyin.`);
  }

  if (!staffDoc || !pinMatches(staffDoc.data().pin, pin)) {
    // Kilit süresi dolduysa sayaç baştan başlar
    const count = (att.lockedUntilMs ? 0 : att.attempts || 0) + 1;
    await attemptRef.set({ attempts: count, lockedUntilMs: count >= MAX_ATTEMPTS ? now + LOCK_MS : 0, lastAttempt: FieldValue.serverTimestamp() });
    throw new HttpsError("permission-denied", staffDoc ? "PIN hatalı" : "Kullanıcı bulunamadı");
  }
  if (att.attempts) await attemptRef.delete();
  const storedPin = hashPin(pin);
  if (staffDoc.data().pin !== storedPin) await staffDoc.ref.update({ pin: storedPin });

  const uid = STAFF_PREFIX + staffDoc.id;
  const email = `${uid}@personel.caffedifiore-loyalty.firebaseapp.com`.toLowerCase();
  // PIN değişince türetilen parola da değişir → eski oturumlar düşer
  const password = crypto.createHmac("sha256", await authSecret(db)).update(`${staffDoc.id}:${storedPin}`).digest("hex");
  const signIn = await identityToolkit("signInWithPassword", { email, password, returnSecureToken: false });
  if (!signIn.ok) {
    try {
      await auth.updateUser(uid, { email, password });
    } catch (e) {
      if (e.code !== "auth/user-not-found") throw e;
      await auth.createUser({ uid, email, password });
    }
  }
  return { email, password };
}

async function findCustomersByPhone(db, phone) {
  const digits = str(phone, 20).replace(/\D/g, "").slice(-10);
  if (digits.length !== 10) throw new HttpsError("invalid-argument", "Telefon numarası 10 haneli olmalıdır");
  const snap = await db.collection("customers").where("phone", "in", ["+90" + digits, "90" + digits, "0" + digits, digits]).limit(5).get();
  return snap.docs;
}

// Girişten hemen sonra ekranın beklemeden açılması için müşterinin kendi kartı (tarih alanları hariç)
const PROFILE = ["name", "phone", "email", "level", "currentCard", "totalStamps", "goatMonthlyUsed", "qrSecret", "referralCode", "referralCount", "referralBonusCount", "bonusWaiting", "birthDate"];
const publicProfile = (c) => Object.fromEntries(PROFILE.filter((k) => c[k] !== undefined).map((k) => [k, c[k]]));

/** Müşteri girişi: şifre doğruysa hesabın e-postası ve kendi kartı döner (yanlışsa hiçbir bilgi verilmez) */
async function customerLogin(request) {
  const password = typeof request.data?.password === "string" ? request.data.password : "";
  const docs = await findCustomersByPhone(getFirestore(), request.data?.phone);
  if (docs.length === 0) throw new HttpsError("not-found", "Bu numarayla hesap bulunamadı. Kayıt olun.");
  let code = "";
  for (const d of docs) {
    const r = await identityToolkit("signInWithPassword", { email: d.data().email, password, returnSecureToken: false });
    if (r.ok) return { email: d.data().email, uid: d.id, customer: publicProfile(d.data()) };
    code = r.code;
  }
  if (code === "TOO_MANY_ATTEMPTS_TRY_LATER") throw new HttpsError("resource-exhausted", "Çok fazla deneme. Biraz bekleyin.");
  if (["INVALID_LOGIN_CREDENTIALS", "INVALID_PASSWORD", "EMAIL_NOT_FOUND", "MISSING_PASSWORD"].includes(code)) throw new HttpsError("permission-denied", "Şifre hatalı");
  console.error("customerLogin beklenmeyen yanıt:", code);
  throw new HttpsError("unavailable", "Giriş şu an yapılamıyor. Tekrar deneyin.");
}

/** Şifremi unuttum: bağlantı kayıtlı e-postaya gider, ekrana maskeli adres döner */
async function customerPasswordReset(request) {
  const docs = await findCustomersByPhone(getFirestore(), request.data?.phone);
  if (docs.length === 0) throw new HttpsError("not-found", "Bu numarayla hesap bulunamadı.");
  const email = docs[0].data().email;
  const r = await identityToolkit("sendOobCode", { requestType: "PASSWORD_RESET", email });
  if (!r.ok) { console.error("Şifre sıfırlama:", r.code); throw new HttpsError("unavailable", "Şifre sıfırlama gönderilemedi. Tekrar deneyin."); }
  return { maskedEmail: email.replace(/^(.{1,3}).*(@.*)$/, "$1***$2") };
}

// Davet kodu karşılaştırması: Türkçe klavyedeki İ/I, Ş/S gibi farklar ve 0/O, 1/I/L karışıklığı kodu bozmasın
const TR = { İ: "I", I: "I", ı: "I", Ş: "S", Ğ: "G", Ü: "U", Ö: "O", Ç: "C", Â: "A", Î: "I", Û: "U" };
const ascii = (s) => String(s || "").replace(/ı/g, "I").toUpperCase().replace(/[^A-Z0-9]/g, (c) => TR[c] || "").replace(/[^A-Z0-9]/g, "");
const looseCode = (s) => ascii(s).replace(/O/g, "0").replace(/[IL]/g, "1");

async function findReferrer(db, typed) {
  const customers = db.collection("customers");
  const exact = await customers.where("referralCode", "==", typed.toUpperCase()).limit(1).get();
  if (!exact.empty) return exact.docs[0].id;
  const wanted = looseCode(typed);
  if (wanted.length < 5) return null;
  const all = await customers.select("referralCode").get();
  const hits = all.docs.filter((x) => looseCode(x.data().referralCode) === wanted);
  return hits.length === 1 ? hits[0].id : null; // iki kişiye uyuyorsa tahmin etme
}

// Yeni kodlar yalnızca İngilizce harf içerir, karışan karakterler (0 O 1 I L) son dört hanede kullanılmaz
const newCode = (name) => ascii(name).slice(0, 5) + Array.from(crypto.randomBytes(4), (b) => "ABCDEFGHJKMNPQRSTUVWXYZ23456789"[b % 31]).join("");

/** Müşteri kaydı */
async function registerCustomer(request) {
  const db = getFirestore(), auth = getAuth();
  const d = request.data || {};
  const digits = str(d.phone, 20).replace(/\D/g, "");
  const name = str(d.name, 80), email = str(d.email, 120).toLowerCase(), birth = str(d.birthDate, 10);
  const password = typeof d.password === "string" ? d.password : "";
  if (digits.length !== 10) throw new HttpsError("invalid-argument", "Telefon numarası 10 haneli olmalıdır");
  if (name.length < 3) throw new HttpsError("invalid-argument", "Adınızı ve soyadınızı girin");
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.endsWith("caffedifiore-loyalty.firebaseapp.com")) throw new HttpsError("invalid-argument", "Geçerli bir e-posta adresi girin");
  if (password.length < 6) throw new HttpsError("invalid-argument", "Şifre en az 6 karakter olmalı");
  if ((await findCustomersByPhone(db, digits)).length > 0) throw new HttpsError("already-exists", "Bu telefon numarası zaten kayıtlı.");

  let referredBy = null;
  const ref = str(d.referralCode, 30);
  if (ref) {
    referredBy = await findReferrer(db, ref);
    // Sessizce davetsiz kaydetme: kod yanlışsa düzeltme şansı ver
    if (!referredBy) throw new HttpsError("invalid-argument", "Bu davet kodu bulunamadı. Kodu kontrol edin ya da boş bırakın.");
  }

  let user;
  try {
    user = await auth.createUser({ email, password });
  } catch (e) {
    if (e.code === "auth/email-already-exists") throw new HttpsError("already-exists", "Bu e-posta adresi zaten kayıtlı.");
    if (e.code === "auth/invalid-email") throw new HttpsError("invalid-argument", "Geçersiz e-posta adresi.");
    if (e.code === "auth/invalid-password") throw new HttpsError("invalid-argument", "Şifre en az 6 karakter olmalı");
    throw e;
  }
  try {
    await db.collection("customers").doc(user.uid).set({
      name, phone: "+90" + digits, email, birthDate: birth || null,
      level: "misafir", currentCard: 0, totalStamps: 0, goatMonthlyUsed: false,
      referralCode: newCode(name),
      referredBy, referralCount: 0,
      qrSecret: crypto.randomBytes(9).toString("hex"),
      createdAt: FieldValue.serverTimestamp(),
    });
  } catch (e) {
    await auth.deleteUser(user.uid).catch(() => {});
    throw e;
  }
  if (referredBy) await db.collection("customers").doc(referredBy).update({ referralCount: FieldValue.increment(1) }).catch(() => {});
  return { success: true };
}

module.exports = { whoIs, staffLogin, customerLogin, customerPasswordReset, registerCustomer };
