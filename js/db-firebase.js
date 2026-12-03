/* =============================================================
   ফায়ারবেস লেয়ার — Firestore + Auth
   -------------------------------------------------------------
   কনফিগ না থাকলে এই ফাইল কখনোই চালু হয় না (store.js লোকাল মোডে চলে)।
   Firebase SDK CDN থেকে দরকারের সময়ে লোড হয়, তাই পেজ দ্রুত খোলে।
   ============================================================= */

import { firebaseConfig, isFirebaseConfigured } from "./config.js";

const SDK_VERSION = "10.12.2";
const BASE = `https://www.gstatic.com/firebasejs/${SDK_VERSION}`;

/** কনফিগ বসানো আছে কি না */
export const firebaseConfigured = isFirebaseConfigured;

let fb = null;

/** ফায়ারবেস চালু করা (একবারই), রেফারেন্স ফেরত দেয় */
export async function initFirebase() {
  if (fb) return fb;
  const [appMod, authMod, fsMod] = await Promise.all([
    import(`${BASE}/firebase-app.js`),
    import(`${BASE}/firebase-auth.js`),
    import(`${BASE}/firebase-firestore.js`)
  ]);

  const app = appMod.initializeApp(firebaseConfig);
  const auth = authMod.getAuth(app);

  let db;
  try {
    // অফলাইনেও ডেটা ধরে রাখার জন্য persistent cache
    db = fsMod.initializeFirestore(app, {
      localCache: fsMod.persistentLocalCache({
        tabManager: fsMod.persistentMultipleTabManager()
      })
    });
  } catch (err) {
    console.warn("persistent cache চালু হয়নি, সাধারণ ক্যাশে ব্যবহার হচ্ছে:", err?.message || err);
    db = fsMod.getFirestore(app);
  }

  fb = { app, auth, db, fs: fsMod, au: authMod };
  return fb;
}

/** চালু হওয়া ফায়ারবেস রেফারেন্স (না হলে null) */
export function getFirebase() {
  return fb;
}

/** লগইন করা ইউজারের তথ্য */
export async function onAuthChanged(callback) {
  const { auth, au } = await initFirebase();
  return au.onAuthStateChanged(auth, (user) => {
    callback(
      user
        ? { uid: user.uid, email: user.email || "", name: user.displayName || "" }
        : null
    );
  });
}

export async function signInWithEmail(email, password) {
  const { auth, au } = await initFirebase();
  const cred = await au.signInWithEmailAndPassword(auth, String(email).trim(), password);
  return { uid: cred.user.uid, email: cred.user.email || "" };
}

export async function signUpWithEmail(email, password) {
  const { auth, au } = await initFirebase();
  const cred = await au.createUserWithEmailAndPassword(auth, String(email).trim(), password);
  return { uid: cred.user.uid, email: cred.user.email || "" };
}

export async function sendResetMail(email) {
  const { auth, au } = await initFirebase();
  await au.sendPasswordResetEmail(auth, String(email).trim());
}

export async function signOutNow() {
  const { auth, au } = await initFirebase();
  await au.signOut(auth);
}

/**
 * অ্যাডমিন কর্তৃক ব্যাকগ্রাউন্ডে নতুন স্টাফ অ্যাকাউন্ট তৈরি
 * (অ্যাডমিনের বর্তমান ফায়ারবেস সেশন অক্ষুণ্ণ রাখে)
 */
export async function createStaffAuthUser(email, password) {
  try {
    const { au } = await initFirebase();
    const appMod = await import(`${BASE}/firebase-app.js`);
    const appName = "staffCreator_" + Date.now();
    const tempApp = appMod.initializeApp(firebaseConfig, appName);
    const tempAuth = au.getAuth(tempApp);
    const cred = await au.createUserWithEmailAndPassword(tempAuth, String(email).trim(), String(password));
    await au.signOut(tempAuth);
    await appMod.deleteApp(tempApp);
    return { uid: cred.user.uid, email: cred.user.email };
  } catch (err) {
    console.warn("createStaffAuthUser notice:", err?.code || err?.message);
    return null;
  }
}

/**
 * ব্যাকগ্রাউন্ডে স্টাফ ইউজারের পাসওয়ার্ড পরিবর্তন
 */
export async function updateStaffAuthPassword(email, oldPassword, newPassword) {
  try {
    const { au } = await initFirebase();
    const appMod = await import(`${BASE}/firebase-app.js`);
    const appName = "staffPwdUpdater_" + Date.now();
    const tempApp = appMod.initializeApp(firebaseConfig, appName);
    const tempAuth = au.getAuth(tempApp);
    const cred = await au.signInWithEmailAndPassword(tempAuth, String(email).trim(), String(oldPassword));
    await au.updatePassword(cred.user, String(newPassword));
    await au.signOut(tempAuth);
    await appMod.deleteApp(tempApp);
    return true;
  } catch (err) {
    console.warn("updateStaffAuthPassword notice:", err?.code || err?.message);
    return false;
  }
}

/** ফায়ারবেস এরর মেসেজ → বাংলা */
export function authErrorBn(code) {
  const map = {
    "auth/invalid-email": "ইমেইল ঠিকানা সঠিক নয়।",
    "auth/missing-password": "পাসওয়ার্ড দেননি।",
    "auth/user-not-found": "এই ইমেইলে কোনো অ্যাকাউন্ট নেই।",
    "auth/wrong-password": "পাসওয়ার্ড ভুল হয়েছে।",
    "auth/invalid-credential": "ইমেইল বা পাসওয়ার্ড ভুল।",
    "auth/email-already-in-use": "এই ইমেইল দিয়ে অ্যাকাউন্ট আছে।",
    "auth/weak-password": "পাসওয়ার্ড কমপক্ষে ৬ অক্ষরের দিতে হবে।",
    "auth/network-request-failed": "ইন্টারনেট সংযোগ নেই।",
    "auth/too-many-requests": "বারবার ভুল হয়েছে, কিছুক্ষণ পর চেষ্টা করুন।",
    "auth/operation-not-allowed": "Firebase Console → Authentication এ Email/Password চালু করুন।"
  };
  return map[code] || "লগইন করা যায়নি, আবার চেষ্টা করুন।";
}

// ============================================================
//  Firestore ডেটাবেস অপারেশন
//  (localStorage লেয়ারের মতোই একই API)
// ============================================================

function sdk() {
  if (!fb) throw new Error("ফায়ারবেস চালু হয়নি");
  return fb.fs;
}

export const firebaseDb = {
  mode: "firebase",

  async list(collection) {
    const { getDocs, query, collection: col } = sdk();
    const snap = await getDocs(query(col(fb.db, collection)));
    return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
  },

  async get(collection, id) {
    const { getDoc, doc } = sdk();
    const snap = await getDoc(doc(fb.db, collection, id));
    return snap.exists() ? { id: snap.id, ...snap.data() } : null;
  },

  async add(collection, data) {
    const { addDoc, collection: col } = sdk();
    const payload = { ...data, createdAt: data.createdAt || new Date().toISOString() };
    const ref = await addDoc(col(fb.db, collection), payload);
    return { ...payload, id: ref.id };
  },

  async set(collection, id, data) {
    const { setDoc, doc } = sdk();
    const payload = { ...data, updatedAt: new Date().toISOString() };
    await setDoc(doc(fb.db, collection, id), payload, { merge: true });
    return { ...payload, id };
  },

  async update(collection, id, patch) {
    const { updateDoc, doc } = sdk();
    await updateDoc(doc(fb.db, collection, id), { ...patch, updatedAt: new Date().toISOString() });
    return await firebaseDb.get(collection, id);
  },

  async remove(collection, id) {
    const { deleteDoc, doc } = sdk();
    await deleteDoc(doc(fb.db, collection, id));
    return true;
  },

  async clear(collection) {
    const { getDocs, query, collection: col, writeBatch, doc } = sdk();
    const snap = await getDocs(query(col(fb.db, collection)));
    const docs = snap.docs;
    for (let i = 0; i < docs.length; i += 400) {
      const batch = writeBatch(fb.db);
      docs.slice(i, i + 400).forEach((d) => batch.delete(doc(fb.db, collection, d.id)));
      await batch.commit();
    }
  },

  /** অর্ডার নম্বরের কাউন্টার — একসাথে দুজনের লেখা হলেও ভুল হবে না */
  async nextCounter(name) {
    const { runTransaction, doc } = sdk();
    const ref = doc(fb.db, "settings", "counters");
    return runTransaction(fb.db, async (tx) => {
      const snap = await tx.get(ref);
      const current = snap.exists() ? Number(snap.data()[name] || 0) : 0;
      const next = current + 1;
      tx.set(ref, { [name]: next }, { merge: true });
      return next;
    });
  },

  async peekCounter(name) {
    const { getDoc, doc } = sdk();
    const snap = await getDoc(doc(fb.db, "settings", "counters"));
    return snap.exists() ? Number(snap.data()[name] || 0) : 0;
  },

  /** রিয়েল-টাইম আপডেট (অন্য ফোনে বদলালে সাথে সাথে দেখা যাবে) */
  subscribe(callback) {
    if (!fb) return () => {};
    const { onSnapshot, query, collection: col } = sdk();
    const collections = [
      "customers",
      "orders",
      "payments",
      "karigors",
      "karigor_tasks",
      "karigor_payments",
      "tally_parties",
      "tally_entries"
    ];
    const unsubs = collections.map((name) =>
      onSnapshot(
        query(col(fb.db, name)),
        (snap) => {
          callback({ collection: name, rows: snap.docs.map((d) => ({ id: d.id, ...d.data() })) });
        },
        (err) => {
          console.warn(`Live listener notice (${name}):`, err?.code || err?.message);
        }
      )
    );
    return () => unsubs.forEach((u) => u());
  },

  async exportAll(collections) {
    const dump = {};
    for (const c of collections) dump[c] = await firebaseDb.list(c);
    return dump;
  },

  async importAll(dump) {
    const { setDoc, doc } = sdk();
    for (const [collection, rows] of Object.entries(dump || {})) {
      if (!Array.isArray(rows)) continue;
      for (const row of rows) {
        if (!row || !row.id) continue;
        const { id, ...data } = row;
        await setDoc(doc(fb.db, collection, id), data, { merge: true });
      }
    }
  },

  async wipe() {
    await firebaseDb.clear("orders");
    await firebaseDb.clear("payments");
    await firebaseDb.clear("customers");
    await firebaseDb.clear("publicTracking");
  }
};

