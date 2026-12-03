/* =============================================================
   ডেটা স্টোর — মূল হিসাবের সব লজিক এখানে
   -------------------------------------------------------------
   ফায়ারবেস কনফিগ থাকলে Firestore, না থাকলে localStorage ব্যবহার হয়।
   দুটো লেয়ারের API একই, তাই বাকি কোড একটাই।
   ============================================================= */

import { defaultSettings, DEFAULT_STAFF_LIST, getRoleNameBn, getNext3DigitUserId, ROLE_PERMISSIONS, getUserPermissions, canUser } from "./config.js";
import { localDb } from "./db-local.js";
import {
  firebaseConfigured,
  initFirebase,
  firebaseDb,
  getFirebase,
  onAuthChanged,
  signInWithEmail,
  signUpWithEmail,
  sendResetMail,
  signOutNow,
  authErrorBn,
  createStaffAuthUser,
  updateStaffAuthPassword
} from "./db-firebase.js";
import { todayISO, num, toEn, toBn, byDateDesc, asDate, normalizePhone, startOfDay } from "./utils.js";

/** বর্তমান মোড: "firebase" অথবা "local" */
export const mode = firebaseConfigured ? "firebase" : "local";

const rawDb = firebaseConfigured ? firebaseDb : localDb;

export const COLLECTIONS = ["customers", "orders", "payments", "karigors", "karigor_tasks", "karigor_payments", "tally_parties", "tally_entries"];

// ---------- ইন-মেমরি + অফলাইন লোকাল ক্যাশ লেয়ার ----------
const CACHE_PREFIX = "tailor.cache.";
const memCache = new Map();
const inflightReads = new Map();

function readDiskCache(col) {
  if (typeof localStorage === "undefined") return null;
  try {
    const raw = localStorage.getItem(CACHE_PREFIX + col);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

function writeDiskCache(col, rows) {
  if (typeof localStorage === "undefined" || !Array.isArray(rows)) return;
  try {
    localStorage.setItem(CACHE_PREFIX + col, JSON.stringify(rows));
  } catch {
    // স্টোরেজ কোটা পূর্ণ হলে শুধু মেমরি ক্যাশ চালু থাকবে
  }
}

const COMBO_ITEM_RE = /(থ্রি[\s-]*পিস|টু[\s-]*পিস|৩\s*পিস|২\s*পিস|৩পিস|২পিস|কামিজ|কুর্তি)/;
const PAJAMA_ITEM_RE = /(পায়জামা|পায়জামা|পাজামা|সালোয়ার|সালোয়ার|প্লাজো)/;
const EXPLICIT_COMBO_NAME_RE = /(থ্রি[\s-]*পিস|টু[\s-]*পিস|৩\s*পিস|২\s*পিস|৩পিস|২পিস)/;

function isComboPajamaOrderText(text) {
  const t = String(text || "").normalize("NFC");
  return EXPLICIT_COMBO_NAME_RE.test(t);
}

/**
 * পুরনো বা নতুন অর্ডার রেকর্ডে কম্বো (থ্রি-পিস / টু-পিস) সেটের পায়জামায় আলাদা দর না থাকলে
 * সেটিকে কম্বোর অংশ হিসেবে নরম্যালাইজ করা, যেন "+ পায়জামা" বা দ্বিগুণ পরিমাণ না দেখায়।
 */
export function normalizeOrderCombo(order) {
  if (!order || typeof order !== "object") return order;
  const out = { ...order };
  if (!Array.isArray(order.itemsList)) {
    const rawStr = String(out.items || "").normalize("NFC");
    if (/(থ্রি[\s-]*পিস|টু[\s-]*পিস)\s*\([^)]*পায়জামা[^)]*\)\s*\+\s*(পায়জামা|পাজামা)/.test(rawStr) ||
        /(থ্রি[\s-]*পিস|টু[\s-]*পিস)\s*\([^)]*পায়জামা[^)]*\)\s*\+\s*(পায়জামা|পাজামা)/.test(rawStr)) {
      out.items = rawStr.replace(/\s*\+\s*(পায়জামা|পায়জামা|পাজামা)/g, "").trim();
      if (num(out.quantity) === 2 && (!num(out.rate) || num(out.rate) === num(out.total))) {
        out.quantity = 1;
      }
    }
    return out;
  }

  const itemsList = order.itemsList.map((it) => (it && typeof it === "object" ? { ...it } : it)).filter(Boolean);
  const kamizItem = itemsList.find((it) => {
    const n = String(it.name || "").normalize("NFC");
    return it.type === "kamiz" || COMBO_ITEM_RE.test(n);
  });
  const pajamaItem = itemsList.find((it) => {
    const n = String(it.name || "").normalize("NFC");
    return it.type === "pajama" || (it.type !== "kamiz" && !it.isCombo && PAJAMA_ITEM_RE.test(n));
  });

  if (kamizItem && pajamaItem) {
    const kamizLabel = `${kamizItem.name || ""} ${kamizItem.pieceType || ""} ${out.pieceType || ""} ${out.items || ""}`.normalize("NFC");
    const hasComboContext = Boolean(kamizItem.isCombo) || isComboPajamaOrderText(kamizLabel);
    const pRate = num(pajamaItem.rate);
    const pTotal = pajamaItem.total != null ? num(pajamaItem.total) : 0;
    const pajamaExplicitSeparate = pRate > 0 || pTotal > 0;

    if (hasComboContext && !pajamaExplicitSeparate) {
      pajamaItem.isComboPart = true;
      pajamaItem.rate = 0;
      pajamaItem.total = 0;
      if (!kamizItem.name || kamizItem.name === "কামিজ") {
        const ornaOff = kamizItem.options?.orna === "ওড়না নেই" || /টু[\s-]*পিস|২\s*পিস|ওড়না নেই|ওড়না নেই|ওড়না ছাড়া|ওড়না ছাড়া/.test(kamizLabel);
        kamizItem.name = ornaOff ? "টু-পিস (কামিজ, পায়জামা — ওড়না ছাড়া)" : "থ্রি-পিস (কামিজ, পায়জামা, ওড়না)";
      }
      if (!kamizItem.pieceType) {
        const ornaOff = /টু[\s-]*পিস|২\s*পিস|ওড়না নেই|ওড়না নেই|ওড়না ছাড়া/.test(`${kamizItem.name} ${kamizLabel}`);
        kamizItem.pieceType = ornaOff ? "২ পিস" : "৩ পিস";
      }
    }
  }

  out.itemsList = itemsList;
  const hasAnyComboPart = itemsList.some((i) => i.isComboPart);
  if (hasAnyComboPart) {
    const billable = itemsList.filter((i) => !i.isComboPart);
    if (billable.length > 0) {
      out.items = billable
        .map((i) => {
          const qPrefix = num(i.quantity) > 1 ? `${toBn(num(i.quantity))}টি ` : "";
          const iName = String(i.name || "").normalize("NFC");
          const pType = String(i.pieceType || "").normalize("NFC");
          const skipPieceSuffix = !pType || iName.includes(pType) ||
            ((pType === "৩ পিস" || pType === "৩পিস") && /থ্রি[\s-]*পিস/.test(iName)) ||
            ((pType === "২ পিস" || pType === "২পিস") && /টু[\s-]*পিস/.test(iName));
          return `${qPrefix}${i.name || ""}${skipPieceSuffix ? "" : ` (${i.pieceType})`}`;
        })
        .filter(Boolean)
        .join(" + ");
      out.quantity = billable.reduce((s, i) => s + (num(i.quantity) || 1), 0);
    }
  }
  return out;
}

export function setCollectionCache(col, rows) {
  if (!col || !Array.isArray(rows)) return;
  const copy = rows.map((r) => (col === "orders" ? normalizeOrderCombo(r) : { ...r }));
  memCache.set(col, copy);
  writeDiskCache(col, copy);
}

export function getCachedCollectionSync(col) {
  if (memCache.has(col)) return memCache.get(col).map((r) => (col === "orders" ? normalizeOrderCombo(r) : { ...r }));
  const disk = readDiskCache(col);
  if (disk) {
    const normalized = col === "orders" ? disk.map((r) => normalizeOrderCombo(r)) : disk;
    memCache.set(col, normalized);
    return normalized.map((r) => ({ ...r }));
  }
  return null;
}

export async function refreshCollection(col) {
  if (inflightReads.has(col)) return inflightReads.get(col);
  const p = rawDb
    .list(col)
    .then((rows) => {
      const normalized = col === "orders" && Array.isArray(rows) ? rows.map((r) => normalizeOrderCombo(r)) : rows;
      setCollectionCache(col, normalized);
      return normalized;
    })
    .catch((err) => {
      const fallback = getCachedCollectionSync(col);
      if (fallback) return fallback;
      throw err;
    })
    .finally(() => {
      inflightReads.delete(col);
    });
  inflightReads.set(col, p);
  return p;
}

export function getInitialAppSnapshot() {
  return {
    customers: sortByName(getCachedCollectionSync("customers") || []),
    orders: (getCachedCollectionSync("orders") || []).sort(byDateDesc("createdAt")),
    payments: (getCachedCollectionSync("payments") || []).sort((a, b) => byDateDesc("createdAt")(a, b)),
    karigors: sortByName(getCachedCollectionSync("karigors") || []),
    karigorTasks: (getCachedCollectionSync("karigor_tasks") || []).sort(byDateDesc("assignedAt")),
    karigorPayments: (getCachedCollectionSync("karigor_payments") || []).sort(byDateDesc("date")),
    tallyParties: sortByName(getCachedCollectionSync("tally_parties") || []),
    tallyEntries: (getCachedCollectionSync("tally_entries") || []).sort(byDateDesc("date"))
  };
}

const db = {
  mode,

  async list(col, { forceRefresh = false } = {}) {
    if (!forceRefresh) {
      if (memCache.has(col)) {
        return memCache.get(col).map((r) => ({ ...r }));
      }
      const disk = readDiskCache(col);
      if (disk) {
        memCache.set(col, disk);
        if (mode === "firebase" && (typeof navigator === "undefined" || navigator.onLine !== false)) {
          refreshCollection(col).catch(() => {});
        }
        return disk.map((r) => ({ ...r }));
      }
    }
    const rows = await refreshCollection(col);
    return rows.map((r) => ({ ...r }));
  },

  async get(col, id) {
    if (col !== "settings" && id) {
      const cached = getCachedCollectionSync(col);
      if (cached) {
        const hit = cached.find((r) => r.id === id);
        if (hit) return col === "orders" ? normalizeOrderCombo(hit) : { ...hit };
      }
    }
    const row = await rawDb.get(col, id);
    return col === "orders" && row ? normalizeOrderCombo(row) : row;
  },

  async add(col, data) {
    const saved = await rawDb.add(col, data);
    const cur = getCachedCollectionSync(col);
    if (cur) {
      if (!saved?.id || !cur.some((r) => r.id === saved.id)) {
        cur.unshift({ ...saved });
        setCollectionCache(col, cur);
      }
    }
    return saved;
  },

  async set(col, id, data) {
    const saved = await rawDb.set(col, id, data);
    if (col !== "settings") {
      const cur = getCachedCollectionSync(col);
      if (cur) {
        const idx = cur.findIndex((r) => r.id === id);
        if (idx >= 0) cur[idx] = { ...cur[idx], ...saved };
        else cur.unshift({ ...saved });
        setCollectionCache(col, cur);
      }
    }
    return saved;
  },

  async update(col, id, patch) {
    const saved = await rawDb.update(col, id, patch);
    const cur = getCachedCollectionSync(col);
    if (cur && saved) {
      const idx = cur.findIndex((r) => r.id === id);
      if (idx >= 0) cur[idx] = { ...cur[idx], ...saved };
      setCollectionCache(col, cur);
    }
    return saved;
  },

  async remove(col, id) {
    await rawDb.remove(col, id);
    const cur = getCachedCollectionSync(col);
    if (cur) {
      setCollectionCache(col, cur.filter((r) => r.id !== id));
    }
    return true;
  },

  async clear(col) {
    await rawDb.clear(col);
    memCache.delete(col);
    if (typeof localStorage !== "undefined") {
      try { localStorage.removeItem(CACHE_PREFIX + col); } catch {}
    }
  },

  async importAll(dump) {
    await rawDb.importAll(dump);
    for (const c of COLLECTIONS) {
      if (Array.isArray(dump?.[c])) {
        setCollectionCache(c, dump[c]);
      } else {
        memCache.delete(c);
      }
    }
  },

  async wipe() {
    if (typeof rawDb.wipe === "function") await rawDb.wipe();
    memCache.clear();
    if (typeof localStorage !== "undefined") {
      try {
        Object.keys(localStorage)
          .filter((k) => k.startsWith(CACHE_PREFIX))
          .forEach((k) => localStorage.removeItem(k));
      } catch {}
    }
  }
};

// ---------- লগইন ----------

export const auth = {
  onChange: onAuthChanged,
  signIn: signInWithEmail,
  signUp: signUpWithEmail,
  resetMail: sendResetMail,
  signOut: signOutNow,
  errorBn: authErrorBn
};

// ---------- অর্ডারের বাকি টাকা ----------

export function orderDue(order) {
  const total = num(order?.total);
  const discount = num(order?.discount);
  const advance = num(order?.advance);
  return Math.max(0, total - discount - advance);
}

// ---------- সেটিংস ----------

let settingsCache = null;
const SETTINGS_KEY = "tailor.settings";

function readLocalSettings() {
  try {
    const s = JSON.parse(localStorage.getItem(SETTINGS_KEY) || "{}");
    // ঐতিহ্যবাহী লাল থিম ও সুরভী টেইলার্স ডিফল্ট নিশ্চিত করা
    if (!s.themeColor || s.themeColor.toLowerCase() === "#0f766e") {
      s.themeColor = defaultSettings.themeColor;
    }
    if (!s.shopName || s.shopName === "আমার টেইলার্স") {
      s.shopName = defaultSettings.shopName;
      s.shopPhone = s.shopPhone || defaultSettings.shopPhone;
      s.shopAddress = s.shopAddress || defaultSettings.shopAddress;
      s.shopType = s.shopType || defaultSettings.shopType;
    }
    // শুরুর অর্ডার সিরিয়াল ডিফল্ট ১০০০ নিশ্চিত করা (যদি পূর্বে ১০০১ বা অনির্ধারিত থাকে)
    if (!s.startOrderNo || Number(s.startOrderNo) === 1001) {
      s.startOrderNo = defaultSettings.startOrderNo || 1000;
    }
    return s;
  } catch {
    return {};
  }
}

export async function loadSettings() {
  const local = readLocalSettings();
  let remote = {};
  if (mode === "firebase") {
    try {
      await initFirebase();
      remote = (await firebaseDb.get("settings", "shop")) || {};
    } catch (err) {
      console.warn("Firestore থেকে সেটিংস আনা যায়নি:", err?.message || err);
    }
  }
  const { id, updatedAt, ...rest } = remote;
  settingsCache = { ...defaultSettings, ...local, ...rest };
  if (!settingsCache.startOrderNo || Number(settingsCache.startOrderNo) === 1001) {
    settingsCache.startOrderNo = defaultSettings.startOrderNo || 1000;
  }

  if (typeof localStorage !== "undefined") {
    try {
      localStorage.setItem(SETTINGS_KEY, JSON.stringify(settingsCache));
    } catch {}
  }

  // প্রতিটি কর্মীর জন্য ৩-ডিজিটের ইউজার আইডি, ইমেইল ও পাসওয়ার্ড নিশ্চিতকরণ
  if (Array.isArray(settingsCache.staffList)) {
    const usedIds = new Set();
    settingsCache.staffList = settingsCache.staffList.map((st, idx) => {
      let uId = String(st.userId || st.code || "").trim();
      if (!uId || !/^\d{3}$/.test(uId) || usedIds.has(uId)) {
        if (st.id === "u_admin") {
          uId = "101";
        } else {
          let cand = 101;
          while (usedIds.has(String(cand))) cand++;
          uId = String(cand);
        }
      }
      usedIds.add(uId);

      const email = st.email || (st.id === "u_admin" ? "admin@surovitailors.com" : `${st.id || "staff"}@surovitailors.com`);
      const password = st.password || (st.id === "u_admin" ? "admin" : "123456");
      return {
        ...st,
        userId: uId,
        email,
        password,
        role: st.role || "staff",
        status: st.status || "active"
      };
    });
  }

  return { ...settingsCache };
}

export function getSettings() {
  return settingsCache ? { ...settingsCache } : { ...defaultSettings, ...readLocalSettings() };
}

export async function saveSettings(patch) {
  settingsCache = { ...getSettings(), ...patch };
  localStorage.setItem(SETTINGS_KEY, JSON.stringify(settingsCache));
  if (mode === "firebase") {
    try {
      await initFirebase();
      await firebaseDb.set("settings", "shop", patch);
    } catch (err) {
      console.warn("সেটিংস সিঙ্ক হয়নি:", err?.message || err);
    }
  }
  logActivity("সেটিংস সংরক্ষণ", "সিস্টেম ও ব্যবসা সেটিংস সফলভাবে আপডেট করা হয়েছে।");
  return { ...settingsCache };
}

// ---------- কর্মী, ইউজার ও সক্রিয় অপারেটর ব্যবস্থাপনা ----------

/** সক্রিয় সকল কর্মীদের তালিকা (সেটিংস ও ডিফল্ট ব্যাকআপ সমন্বয়) */
export function getActiveUsers() {
  const settings = getSettings();
  const list = Array.isArray(settings.staffList) && settings.staffList.length
    ? settings.staffList.filter((s) => s.status !== "inactive")
    : [];
  if (list.length) return list;
  return DEFAULT_STAFF_LIST;
}

/** এই ব্রাউজার / ডিভাইসে বর্তমানে সক্রিয় অপারেটর / ইউজার */
export function getCurrentUser() {
  try {
    const raw = typeof localStorage !== "undefined" ? localStorage.getItem("tailor.current_user") : null;
    if (raw) {
      const u = JSON.parse(raw);
      if (u && u.name) {
        const active = getActiveUsers();
        const matched = active.find((s) => s.id === u.id || (s.email && s.email.toLowerCase() === String(u.email || "").toLowerCase()) || (s.userId && s.userId === u.userId));
        if (matched) return matched;
        return u;
      }
    }
  } catch (err) {}
  const active = getActiveUsers();
  return active[0] || DEFAULT_STAFF_LIST[0];
}

/** এই ডিভাইসের বর্তমান সক্রিয় ইউজার সেট করা */
export function setCurrentUser(user) {
  if (!user || !user.name) return;
  try {
    if (typeof localStorage !== "undefined") {
      localStorage.setItem("tailor.current_user", JSON.stringify({
        id: user.id || "u_" + Date.now(),
        userId: String(user.userId || user.code || "101").padStart(3, "0"),
        name: user.name,
        role: user.role || "staff",
        phone: user.phone || "",
        email: user.email || ""
      }));
    }
  } catch (err) {
    console.error("Failed to save current user:", err);
  }
}


// ---------- পাবলিক ট্র্যাকিং (কাস্টমার নিজে দেখবে) ----------

const TRACK_KEY = (id) => `tailor.tracking.${id}`;

/** কাস্টমারের জন্য প্রকাশ্য তথ্য তৈরি/আপডেট */
async function syncPublicTracking(order, settings) {
  if (!order?.id) return;
  let fullOrder = order;
  if (!fullOrder.customerPhone && !fullOrder.orderNo) {
    fullOrder = (await db.get("orders", order.id).catch(() => null)) || order;
  }
  const showMoney = (settings || getSettings()).trackShowAmount !== false;
  const payload = {
    orderNo: fullOrder.orderNo || "",
    customerName: fullOrder.customerName || "",
    customerPhone: fullOrder.customerPhone || "",
    items: fullOrder.items || "",
    quantity: num(fullOrder.quantity, 1),
    status: fullOrder.status || "pending",
    orderDate: fullOrder.orderDate || fullOrder.createdAt || todayISO(),
    deliveryDate: fullOrder.deliveryDate || null,
    history: Array.isArray(fullOrder.history) ? fullOrder.history.slice(-10) : [],
    updatedAt: todayISO()
  };
  if (showMoney) {
    payload.total = num(fullOrder.total);
    payload.advance = num(fullOrder.advance);
    payload.due = orderDue(fullOrder);
  }
  if (mode === "firebase") {
    try {
      await initFirebase();
      await firebaseDb.set("publicTracking", order.id, payload);
    } catch (err) {
      console.warn("ট্র্যাকিং তথ্য আপডেট হয়নি:", err?.message || err);
    }
  } else {
    localStorage.setItem(TRACK_KEY(order.id), JSON.stringify(payload));
  }
}

/** পুরনো বা ক্ষতিগ্রস্ত publicTracking রেকর্ডগুলো স্বয়ংক্রিয়ভাবে সিঙ্ক করা */
let _publicTrackingBackfilled = false;
export async function backfillPublicTracking(orders = [], settings = null) {
  if (_publicTrackingBackfilled || !Array.isArray(orders) || !orders.length) return 0;
  const s = settings || getSettings();
  if (mode === "firebase") {
    try {
      const fb = await initFirebase();
      if (!fb?.auth?.currentUser) return 0;
      const existing = await firebaseDb.list("publicTracking");
      const map = new Map(existing.map((x) => [x.id, x]));
      const toFix = orders.filter((ord) => {
        if (!ord?.id) return false;
        const t = map.get(ord.id);
        return !t || !t.customerPhone || !t.orderNo || t.status !== ord.status;
      });
      if (!toFix.length) {
        _publicTrackingBackfilled = true;
        return 0;
      }
      const res = await Promise.allSettled(toFix.map((ord) => syncPublicTracking(ord, s)));
      const okCount = res.filter((r) => r.status === "fulfilled").length;
      if (okCount === toFix.length) _publicTrackingBackfilled = true;
      return okCount;
    } catch (err) {
      console.warn("publicTracking backfill warning:", err?.message || err);
      return 0;
    }
  } else {
    let count = 0;
    for (const ord of orders) {
      if (!ord?.id) continue;
      if (!localStorage.getItem(TRACK_KEY(ord.id))) {
        await syncPublicTracking(ord, s);
        count++;
      }
    }
    _publicTrackingBackfilled = true;
    return count;
  }
}

async function dropPublicTracking(orderId) {
  if (!orderId) return;
  if (mode === "firebase") {
    try {
      await initFirebase();
      await firebaseDb.remove("publicTracking", orderId);
    } catch (err) {
      console.warn(err?.message || err);
    }
  } else {
    localStorage.removeItem(TRACK_KEY(orderId));
  }
}

// ---------- কাস্টমার ----------

export async function listCustomers() {
  return sortByName(await db.list("customers"));
}

export async function getCustomer(id) {
  return db.get("customers", id);
}

export async function findCustomerByPhone(phone) {
  const target = normalizePhone(phone);
  if (!target) return null;
  const rows = await db.list("customers");
  return rows.find((c) => normalizePhone(c.phone) === target) || null;
}

export async function saveCustomer(input) {
  const phone = normalizePhone(input.phone);
  const payload = {
    name: String(input.name || "").trim(),
    phone,
    address: String(input.address || "").trim(),
    note: String(input.note || "").trim(),
    measurements: input.measurements || {},
    itemsSummary: String(input.itemsSummary || "").trim(),
    updatedAt: todayISO()
  };
  if (Array.isArray(input.savedDresses)) {
    payload.savedDresses = input.savedDresses;
  }
  if (!payload.name) throw new Error("কাস্টমারের নাম লিখুন।");
  if (!phone) throw new Error("মোবাইল নম্বর লিখুন।");

  const existing = await findCustomerByPhone(phone);
  if (existing && existing.id !== input.id) {
    throw new Error("এই মোবাইল নম্বরে আগেই একজন কাস্টমার আছে।");
  }

  if (input.id) return db.set("customers", input.id, payload);
  return db.add("customers", { ...payload, createdAt: todayISO() });
}

export async function deleteCustomer(id) {
  const orders = await db.list("orders");
  const hasOrders = orders.some((o) => o.customerId === id || o.customerPhone === id);
  if (hasOrders) throw new Error("এই কাস্টমারের অর্ডার আছে, তাই মুছে ফেলা যাবে না।");
  return db.remove("customers", id);
}

function sortByName(rows) {
  return [...rows].sort((a, b) => String(a.name || "").localeCompare(String(b.name || ""), "bn"));
}

// ---------- অর্ডার ----------

export async function listOrders() {
  return (await db.list("orders")).sort(byDateDesc("createdAt"));
}

export async function getOrder(id) {
  return db.get("orders", id);
}

/**
 * একই সাথে একাধিক ইউজার/ডিভাইস থেকে ইনপুট দিলেও ডুপ্লিকেট অর্ডার নম্বর রোধে
 * রিয়েল-টাইম ইউনিক ও পরবর্তী অব্যবহৃত ক্রমিক নম্বর নিশ্চিতকরণ।
 * 
 * @param {number|null} preferredNo ব্যবহারকারী নির্দিষ্ট কোনো নম্বর চেয়েছে কি না
 * @param {string|null} excludeOrderId এডিট করা হচ্ছে এমন অর্ডারের আইডি (যদি থাকে)
 */
export async function allocateUniqueOrderNo(preferredNo = null, excludeOrderId = null) {
  const settings = getSettings();
  const startNo = Number(settings.startOrderNo) > 0 ? Number(settings.startOrderNo) : 1000;
  const includeUserCode = Boolean(settings.includeUserCodeInOrderNo);
  const orders = await db.list("orders");
  const takenNos = new Set(
    orders
      .filter((o) => !excludeOrderId || o.id !== excludeOrderId)
      .map((o) => Number(o.orderNo))
      .filter((n) => n > 0)
  );

  // কর্মী ও অ্যাডমিনের ৩-ডিজিট ইউজার কোড তালিকা
  const activeStaff = getActiveUsers();
  const staffCodes = activeStaff
    .map((u) => String(u.userId || u.code || "").trim())
    .filter((c) => /^\d{3}$/.test(c));
  if (!staffCodes.includes("101")) staffCodes.push("101");

  // ১. যদি সেটিংসে ইউজার কোড সক্রিয় (ON) থাকে: User ID (3 digits) + Order Sequence
  if (includeUserCode) {
    const currentUser = getCurrentUser();
    const rawUid = String(currentUser?.userId || currentUser?.code || "").trim();
    const userCode = rawUid && /^\d{3}$/.test(rawUid) ? rawUid : "101";

    // যদি ব্যবহারকারী নির্দিষ্ট কোনো নম্বর চেয়ে থাকেন
    if (preferredNo && Number(toEn(preferredNo)) > 0) {
      const rawReq = String(toEn(preferredNo)).trim().replace(/\D/g, "");
      let fullReqNo = 0;
      // যদি ইতিমধ্যেই এই ৩-ডিজিট ইউজার আইডি দিয়ে শুরু হয় (উদা: 1011005)
      if (rawReq.startsWith(userCode) && rawReq.length > 3) {
        fullReqNo = Number(rawReq);
      } else {
        // যদি ইউজার শুধু অর্ডার নম্বরটি দেন (উদা: 1005 বা 50), তবে আগে ৩ ডিজিটের User ID জুড়ে দেওয়া
        fullReqNo = Number(`${userCode}${rawReq}`);
      }
      if (fullReqNo > 0 && !takenNos.has(fullReqNo)) {
        return fullReqNo;
      }
    }

    // এই নির্দিষ্ট ইউজারের জন্য startNo থেকে পরবর্তী ক্রমিক
    let nextSeq = startNo;
    let candidate = Number(`${userCode}${nextSeq}`);
    while (takenNos.has(candidate)) {
      nextSeq++;
      candidate = Number(`${userCode}${nextSeq}`);
    }

    return candidate;
  }

  // ২. অন্যথায় (OFF থাকলে, বাই ডিফল্ট): সিরিয়াল নম্বরের আগে কোনো ইউজার কোড আসবে না
  if (preferredNo && Number(toEn(preferredNo)) > 0) {
    const req = Number(String(toEn(preferredNo)).trim().replace(/\D/g, ""));
    if (req > 0 && !takenNos.has(req)) {
      return req;
    }
  }

  // সেটিংসের শুরুর সিরিয়াল (ডিফল্ট ১০০০) থেকে শুরু করে পরবর্তী অব্যবহৃত নম্বর নির্ধারণ
  let candidate = startNo;
  while (takenNos.has(candidate)) {
    candidate++;
  }

  return candidate;
}

/** নতুন অর্ডার নম্বর নির্ধারণ (সেটিংস এর শুরু সিরিয়াল ও বর্তমান সর্বোচ্চ নম্বর বিবেচনা করে) */
export async function getNextOrderNo(preferredNo = null, excludeOrderId = null) {
  return allocateUniqueOrderNo(preferredNo, excludeOrderId);
}

export async function nextOrderNo() {
  return allocateUniqueOrderNo();
}

export async function saveOrder(input) {
  const now = todayISO();
  const total = num(input.total);
  const advance = num(input.advance);

  if (!String(input.customerName || "").trim()) throw new Error("কাস্টমারের নাম দিন।");
  const phone = normalizePhone(input.customerPhone) || "—";

  // একাধিক আইটেম থাকলে আইটেম লিস্ট তৈরি
  const rawItemsList = Array.isArray(input.itemsList) && input.itemsList.length
    ? input.itemsList
    : [{
      name: String(input.items || "পোশাক").trim(),
      quantity: num(input.quantity, 1),
      fabric: String(input.fabric || "").trim(),
      styleNote: String(input.styleNote || "").trim(),
      waistType: input.waistType || "",
      measurements: input.measurements || {}
    }];

  const itemsList = rawItemsList.filter((it) => it && (it.name || Object.keys(it.measurements || {}).length));
  if (!itemsList.length && !String(input.items || "").trim()) {
    throw new Error("কী বানাতে হবে (পোশাকের নাম) লিখুন।");
  }

  const billableItems = itemsList.filter((i) => !i.isComboPart);
  const effectiveSummaryItems = billableItems.length ? billableItems : itemsList;
  const fallbackSummary = effectiveSummaryItems
    .map((i) => (num(i.quantity, 1) > 1 ? `${toBn(num(i.quantity, 1))}টি ` : "") + i.name)
    .filter(Boolean)
    .join(" + ");
  const itemsSummary = String(input.items || "").trim() || fallbackSummary || String(input.items || "পোশাক").trim();
  const derivedQuantity = effectiveSummaryItems.reduce((s, i) => s + (num(i.quantity) || 1), 0);
  const totalQuantity = num(input.quantity) > 0 ? num(input.quantity) : (derivedQuantity || 1);
  const primaryMeas = itemsList[0]?.measurements || input.measurements || {};

  if (total <= 0) throw new Error("অর্ডারের মোট টাকা ০ এর বেশি হতে হবে।");
  if (advance < 0) throw new Error("অগ্রিম টাকা ঋণাত্মক হতে পারে না।");
  if (advance > total) throw new Error("অগ্রিম টাকা মোট টাকার চেয়ে বেশি হতে পারে না।");

  let finalOrderNo = num(input.orderNo);
  if (!finalOrderNo || finalOrderNo <= 0) {
    finalOrderNo = await getNextOrderNo();
  }

  const currentUser = getCurrentUser();
  const operatorName = String(input.operatorName || input.createdByStaffName || currentUser.name || "কাউন্টার").trim();
  const operatorRole = input.operatorRole || currentUser.role || "staff";
  const operatorId = input.operatorId || currentUser.id || "u_admin";

  const status = input.status || "pending";
  const history = Array.isArray(input.history) ? [...input.history] : [];
  if (!history.length) {
    history.push({
      status,
      at: input.orderDate || now,
      note: "অর্ডার নেওয়া হয়েছে",
      by: `${operatorName} (${getRoleNameBn(operatorRole)})`,
      userId: operatorId
    });
  } else if (input.id) {
    // বিদ্যমান অর্ডার এডিট বা পরিবর্তনের ক্ষেত্রে অডিট হিস্ট্রি সংরক্ষণ
    history.push({
      status,
      at: now,
      note: input._editNote || "অর্ডার তথ্য পরিবর্তন / আপডেট",
      by: `${currentUser.name} (${getRoleNameBn(currentUser.role)})`,
      userId: currentUser.id
    });
  }

  const normalizedOrderFields = normalizeOrderCombo({
    items: itemsSummary,
    itemsList,
    quantity: totalQuantity,
    rate: num(input.rate),
    total
  });

  const payload = {
    orderNo: finalOrderNo,
    customerId: input.customerId || "",
    customerName: String(input.customerName).trim(),
    customerPhone: normalizePhone(input.customerPhone),
    items: normalizedOrderFields.items,
    itemsList: normalizedOrderFields.itemsList,
    quantity: normalizedOrderFields.quantity,
    fabric: String(input.fabric || itemsList[0]?.fabric || "").trim(),
    styleNote: String(input.styleNote || itemsList.map((i) => i.styleNote).filter(Boolean).join(" | ")).trim(),
    measurements: primaryMeas,
    total,
    advance,
    discount: num(input.discount),
    status,
    orderDate: input.orderDate || now,
    deliveryDate: input.deliveryDate || null,
    deliverTo: String(input.deliverTo || "").trim(),
    history,
    familyGroupId: String(input.familyGroupId || "").trim(),
    familyMember: String(input.familyMember || "").trim(),
    createdBy: input.createdBy || {
      id: operatorId,
      name: operatorName,
      role: operatorRole
    },
    createdByStaffName: operatorName,
    updatedBy: {
      id: currentUser.id,
      name: currentUser.name,
      role: currentUser.role,
      at: now
    },
    updatedAt: now
  };

  let saved;
  if (input.id) {
    // বিদ্যমান কোনো নির্দিষ্ট অর্ডার এডিট করার ক্ষেত্রে
    const currentOrders = await db.list("orders");
    const conflict = currentOrders.find((o) => o.id !== input.id && Number(o.orderNo) === finalOrderNo);
    if (conflict) {
      finalOrderNo = await allocateUniqueOrderNo(null, input.id);
      payload.orderNo = finalOrderNo;
    }
    saved = await db.set("orders", input.id, payload);
  } else {
    // সম্পূর্ণ নতুন অর্ডার তৈরির ক্ষেত্রে:
    // একই সাথে একাধিক ইউজার সেভ করলেও যেন কোনো সংঘাত বা ওভাররাইট না হয়
    finalOrderNo = await allocateUniqueOrderNo(finalOrderNo);
    payload.orderNo = finalOrderNo;
    saved = await db.add("orders", { ...payload, createdAt: now });
  }

  // কাস্টমার না থাকলে অটো তৈরি করে অর্ডারের সাথে জুড়ে দেওয়া
  if (!saved.customerId) {
    const phoneToFind = normalizePhone(saved.customerPhone);
    const found = phoneToFind && phoneToFind !== "—" ? await findCustomerByPhone(phoneToFind) : null;
    const customer =
      found ||
      (await db.add("customers", {
        name: saved.customerName,
        phone: saved.customerPhone || "—",
        address: "",
        note: "",
        measurements: saved.measurements || {},
        createdAt: now
      }));
    await db.set("orders", saved.id, { customerId: customer.id });
    saved.customerId = customer.id;
  }

  // অগ্রিম টাকা ক্যাশ খাতায় জমা হিসেবে ওঠানো (একবারই)
  if (advance > 0) {
    const payments = await db.list("payments");
    const exists = payments.some((p) => p.orderId === saved.id && p.auto);
    if (!exists) {
      await db.add("payments", {
        type: "in",
        amount: advance,
        category: "অর্ডারের অগ্রিম",
        method: input.paymentMethod || "ক্যাশ",
        date: input.orderDate || now,
        orderId: saved.id,
        orderNo: saved.orderNo,
        customerName: saved.customerName,
        note: "অর্ডারের সময় অগ্রিম",
        auto: true,
        createdAt: now
      });
    }
  }

  await syncPublicTracking(saved, getSettings());
  return saved;
}

/** কাজের ধাপ বদলানো (কারিগর অ্যাসাইনমেন্ট ও অডিট ট্রেইল সহ) */
export async function updateOrderStatus(orderId, status, note = "", assignmentData = null) {
  const order = await db.get("orders", orderId);
  if (!order) throw new Error("অর্ডারটি পাওয়া যায়নি।");
  const now = todayISO();
  const currentUser = getCurrentUser();
  const userLabel = assignmentData?.deliveredByStaffName
    ? `${assignmentData.deliveredByStaffName} (${getRoleNameBn(assignmentData.deliveredByRole || "staff")})`
    : (assignmentData?.actionBy || `${currentUser.name} (${getRoleNameBn(currentUser.role)})`);
  const userId = assignmentData?.deliveredByUserId || assignmentData?.actionUserId || currentUser.id;

  const history = Array.isArray(order.history) ? [...order.history] : [];
  history.push({
    status,
    at: now,
    note: note || (status === "delivered" ? "ডেলিভারি সম্পন্ন" : `ধাপ পরিবর্তন: ${status}`),
    by: userLabel,
    userId
  });

  const updateFields = {
    status,
    history,
    updatedAt: now,
    updatedBy: {
      id: currentUser.id,
      name: currentUser.name,
      role: currentUser.role,
      at: now
    }
  };
  if (assignmentData && assignmentData.karigorId) {
    updateFields.karigorId = assignmentData.karigorId;
    updateFields.karigorName = assignmentData.karigorName || "";
  }
  if (assignmentData && assignmentData.hasReceipt !== undefined) {
    updateFields.hasReceipt = Boolean(assignmentData.hasReceipt);
    updateFields.receivedBy = assignmentData.receivedBy || "";
    updateFields.deliveredAt = now;
    const delivName = assignmentData.deliveredByStaffName || currentUser.name;
    const delivRole = assignmentData.deliveredByRole || currentUser.role;
    updateFields.deliveredBy = {
      id: userId,
      name: delivName,
      role: delivRole
    };
    updateFields.deliveredByStaffName = delivName;
  }

  const updated = await db.set("orders", orderId, updateFields);
  const mergedOrder = { ...order, ...updated };
  await syncPublicTracking(mergedOrder, getSettings());

  if (!assignmentData?.skipSms) {
    import("./sms.js")
      .then((m) => m.triggerOrderStatusSms?.(updated, status, getSettings()))
      .catch(() => {});
  }

  // যদি এই সেকশন পরিবর্তনের সময় কোনো কারিগর নির্ধারণ করা হয়
  if (assignmentData && assignmentData.karigorId) {
    await saveKarigorTask({
      ...assignmentData,
      orderId: order.id,
      orderNo: order.orderNo,
      customerName: order.customerName,
      customerPhone: order.customerPhone,
      assignedAt: assignmentData.assignedAt || now
    });
  }

  // যদি কাজ সম্পন্ন বা ডেলিভারি করা হয় এবং চলমান কোনো কাজ সমাপ্ত করতে বলা হয়
  if ((status === "ready" || status === "delivered") && assignmentData?.completeActiveTasks) {
    const activeTasks = (await db.list("karigor_tasks")).filter((t) => t.orderId === orderId && t.status === "in_progress");
    for (const t of activeTasks) {
      await completeKarigorTask(t.id, now);
    }
  }

  return updated;
}

/** একাধিক অর্ডারের ধাপ একসাথে বদলানো (Bulk Status Update) */
export async function bulkUpdateOrderStatus(orderIds, status, note = "", assignmentData = null) {
  if (!Array.isArray(orderIds) || !orderIds.length) return [];
  const results = [];
  let karigor = null;
  if (assignmentData && assignmentData.karigorId) {
    karigor = await db.get("karigors", assignmentData.karigorId);
  }

  for (const id of orderIds) {
    try {
      let finalAssign = assignmentData;
      if (assignmentData && assignmentData.karigorId && karigor) {
        const order = await db.get("orders", id);
        if (order) {
          const itemRate = assignmentData.rate || getKarigorRate(karigor, order.items, assignmentData.workType || "সেলাই");
          finalAssign = {
            ...assignmentData,
            karigorName: karigor.name,
            itemName: order.items || "পোশাক",
            rate: itemRate
          };
        }
      }
      const res = await updateOrderStatus(id, status, note, finalAssign);
      results.push(res);
    } catch (err) {
      console.warn("Bulk update failed for order:", id, err);
    }
  }
  return results;
}

export async function deleteOrder(id) {
  await dropPublicTracking(id);
  const payments = await db.list("payments");
  for (const p of payments.filter((p) => p.orderId === id)) {
    await db.remove("payments", p.id);
  }
  return db.remove("orders", id);
}

// ---------- ক্যাশ খাতা (জমা-খরচ) ----------

export async function listPayments() {
  return (await db.list("payments")).sort(byDateDesc("date"));
}

export async function savePayment(input) {
  const amount = num(input.amount);
  if (amount <= 0) throw new Error("টাকার পরিমাণ লিখুন।");
  if (!String(input.category || "").trim()) throw new Error("খাত বেছে নিন বা লিখুন।");

  const payload = {
    type: input.type === "out" ? "out" : "in",
    amount,
    category: String(input.category).trim(),
    method: input.method || "ক্যাশ",
    date: input.date || todayISO(),
    note: String(input.note || "").trim(),
    orderId: input.orderId || "",
    orderNo: num(input.orderNo),
    customerName: String(input.customerName || "").trim(),
    createdAt: input.createdAt || todayISO(),
    updatedAt: todayISO()
  };

  let saved;
  if (input.id) saved = await db.set("payments", input.id, payload);
  else saved = await db.add("payments", payload);

  if (saved.orderId && saved.type === "in") await syncOrderPaid(saved.orderId);
  return saved;
}

/** অর্ডারে জমা পড়া টাকা মিলিয়ে অর্ডারের advance ঠিক করা */
async function syncOrderPaid(orderId) {
  const order = await db.get("orders", orderId);
  if (!order) return null;
  const paid = (await db.list("payments"))
    .filter((p) => p.orderId === orderId && p.type === "in")
    .reduce((sum, p) => sum + num(p.amount), 0);
  const maxPayable = Math.max(0, num(order.total) - num(order.discount));
  const updated = await db.set("orders", orderId, {
    advance: Math.min(paid, maxPayable),
    updatedAt: todayISO()
  });
  const mergedOrder = { ...order, ...updated };
  await syncPublicTracking(mergedOrder, getSettings());
  return mergedOrder;
}

export async function deletePayment(id) {
  const payment = await db.get("payments", id);
  await db.remove("payments", id);
  if (payment?.orderId && payment.type === "in") await syncOrderPaid(payment.orderId);
  return true;
}

/** জমা, খরচ, ব্যালেন্স */
export function cashSummary(payments) {
  const tin = payments.filter((p) => p.type === "in").reduce((s, p) => s + num(p.amount), 0);
  const tout = payments.filter((p) => p.type === "out").reduce((s, p) => s + num(p.amount), 0);
  return { in: tin, out: tout, balance: tin - tout };
}

/** অর্ডারে ছাড় / ডিসকাউন্ট আপডেট করা */
export async function updateOrderDiscount(orderId, newDiscount) {
  const order = await db.get("orders", orderId);
  if (!order) throw new Error("অর্ডারটি পাওয়া যায়নি।");
  const updated = await db.set("orders", orderId, {
    discount: Math.max(0, num(newDiscount)),
    updatedAt: todayISO()
  });
  const mergedOrder = { ...order, ...updated };
  await syncPublicTracking(mergedOrder, getSettings());
  return mergedOrder;
}

/** অর্ডারের বাকি টাকা পরিশোধ হিসেবে জমা করা (ঐচ্ছিক ডিসকাউন্ট সমন্বয় ও অডিট লগ সহ) */
export async function payOrderDue(orderId, amount, { method = "ক্যাশ", date, note, discount = 0, collectorName = "", collectorRole = "" } = {}) {
  let order = await db.get("orders", orderId);
  if (!order) throw new Error("অর্ডারটি পাওয়া যায়নি।");
  const currentUser = getCurrentUser();
  const user = collectorName ? { name: collectorName, role: collectorRole || "staff", id: currentUser.id } : currentUser;

  if (num(discount) > 0) {
    const newDisc = (num(order.discount) || 0) + num(discount);
    order = await updateOrderDiscount(orderId, newDisc);
  }

  const due = orderDue(order);
  const pay = Math.min(num(amount), due);
  if (pay <= 0) {
    if (num(discount) > 0) return order;
    throw new Error("এই অর্ডারে বাকি টাকা নেই।");
  }

  const payNote = note || `অর্ডার #${order.orderNo} এর বাকি পরিশোধ (${method})`;
  const saved = await savePayment({
    type: "in",
    amount: pay,
    category: "বাকি পরিশোধ",
    method,
    date: date || todayISO(),
    orderId,
    orderNo: order.orderNo,
    customerName: order.customerName,
    note: `${payNote} · গ্রহণকারী: ${user.name}`
  });

  // অর্ডারের হিস্ট্রিতে বাকি আদায়ের এন্ট্রি যুক্ত করা
  const freshOrder = await db.get("orders", orderId);
  if (freshOrder) {
    const history = Array.isArray(freshOrder.history) ? [...freshOrder.history] : [];
    history.push({
      status: freshOrder.status,
      at: date || todayISO(),
      note: `বাকি টাকা আদায়: ৳${toBn(pay)} (${method})`,
      by: `${user.name} (${getRoleNameBn(user.role)})`,
      userId: user.id || currentUser.id
    });
    const updatedOrder = await db.set("orders", orderId, {
      history,
      updatedAt: todayISO(),
      updatedBy: { id: currentUser.id, name: currentUser.name, at: todayISO() }
    });
    import("./sms.js")
      .then((m) => m.triggerOrderPaymentSms?.(updatedOrder || freshOrder, pay, orderDue(updatedOrder || freshOrder), getSettings()))
      .catch(() => {});
  }

  return saved;
}

// ---------- রিপোর্টের হিসাব ----------

export function dashboardStats({ orders = [], payments = [], customers = [] } = {}) {
  const today = startOfDay(new Date()).getTime();
  const active = orders.filter((o) => o.status !== "delivered" && o.status !== "cancelled");
  const overdue = active.filter((o) => {
    const d = asDate(o.deliveryDate);
    return d && d.getTime() < today;
  });
  const dueToday = active.filter((o) => {
    const d = asDate(o.deliveryDate);
    return d && d.getTime() === today;
  });
  const newToday = orders.filter((o) => {
    const d = asDate(o.orderDate || o.createdAt);
    return d && d.getTime() === today;
  });
  const totalDue = orders
    .filter((o) => o.status !== "cancelled")
    .reduce((s, o) => s + orderDue(o), 0);
  const cash = cashSummary(payments);

  return {
    totalCustomers: customers.length,
    activeOrders: active.length,
    overdueOrders: overdue.length,
    dueTodayOrders: dueToday.length,
    newOrdersToday: newToday.length,
    totalDue,
    cashIn: cash.in,
    cashOut: cash.out,
    cashBalance: cash.balance
  };
}

/** মাসভিত্তিক জমা-খরচ (শেষ ৬ মাস) */
export function monthlyCash(payments, months = 6) {
  const map = new Map();
  const now = new Date();
  for (let i = months - 1; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
    map.set(key, { key, in: 0, out: 0 });
  }
  payments.forEach((p) => {
    const d = asDate(p.date || p.createdAt);
    if (!d) return;
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
    const row = map.get(key);
    if (!row) return;
    if (p.type === "in") row.in += num(p.amount);
    else row.out += num(p.amount);
  });
  return [...map.values()];
}

// ---------- কারিগর ম্যানেজমেন্ট ও ট্র্যাকিং ----------

export async function listKarigors() {
  const list = await db.list("karigors");
  return list.sort((a, b) => (a.name || "").localeCompare(b.name || ""));
}

export async function getKarigor(id) {
  return db.get("karigors", id);
}

export async function saveKarigor(input) {
  const now = todayISO();
  if (!String(input.name || "").trim()) throw new Error("কারিগরের নাম লিখুন।");

  const enableRates = input.enableRates !== undefined
    ? Boolean(input.enableRates)
    : (input.rates && Object.keys(input.rates).length > 0 ? true : false);

  const payload = {
    name: String(input.name).trim(),
    phone: normalizePhone(input.phone || ""),
    skills: Array.isArray(input.skills) ? input.skills : [],
    enableRates,
    rates: typeof input.rates === "object" && input.rates !== null ? input.rates : {},
    openingDue: num(input.openingDue, 0),
    openingAdvance: num(input.openingAdvance, 0),
    status: input.status || "active",
    note: String(input.note || "").trim(),
    updatedAt: now
  };

  if (input.id) {
    return db.set("karigors", input.id, payload);
  }
  return db.add("karigors", { ...payload, createdAt: now });
}

export async function deleteKarigor(id) {
  return db.remove("karigors", id);
}

/** কারিগরের কাজের তালিকা */
export async function listKarigorTasks(karigorId = null, orderId = null) {
  let all = await db.list("karigor_tasks");
  if (karigorId) all = all.filter((t) => t.karigorId === karigorId);
  if (orderId) all = all.filter((t) => t.orderId === orderId);
  return all.sort(byDateDesc("assignedAt"));
}

export async function getKarigorTask(id) {
  return db.get("karigor_tasks", id);
}

export async function saveKarigorTask(input) {
  const now = todayISO();
  if (!input.karigorId) throw new Error("কারিগর নির্বাচন করুন।");

  const qty = num(input.quantity, 1) || 1;
  const rate = num(input.rate, 0);
  const totalBill = qty * rate;

  const payload = {
    karigorId: input.karigorId,
    karigorName: String(input.karigorName || "").trim(),
    orderId: input.orderId || "",
    orderNo: num(input.orderNo) || 0,
    customerName: String(input.customerName || "").trim(),
    customerPhone: normalizePhone(input.customerPhone || ""),
    itemName: String(input.itemName || "পোশাক").trim(),
    workType: String(input.workType || "সেলাই").trim(),
    rate,
    quantity: qty,
    totalBill,
    assignedAt: input.assignedAt || now,
    completedAt: input.completedAt || null,
    status: input.status || (input.completedAt ? "completed" : "in_progress"),
    note: String(input.note || "").trim(),
    updatedAt: now
  };

  let savedTask;
  if (input.id) {
    savedTask = await db.set("karigor_tasks", input.id, payload);
  } else {
    savedTask = await db.add("karigor_tasks", { ...payload, createdAt: now });
  }

  // অর্ডারের সাথে কারিগরের সম্পর্ক সিঙ্ক করা যাতে অর্ডারে কারিগরের নাম সরাসরি দেখা যায়
  if (payload.orderId) {
    try {
      const order = await db.get("orders", payload.orderId);
      if (order) {
        const assignedKarigors = Array.isArray(order.assignedKarigors) ? [...order.assignedKarigors] : [];
        const existingIdx = assignedKarigors.findIndex((a) => a.itemName === payload.itemName && a.workType === payload.workType);
        const assignEntry = {
          karigorId: payload.karigorId,
          karigorName: payload.karigorName,
          itemName: payload.itemName,
          workType: payload.workType,
          rate: payload.rate,
          assignedAt: payload.assignedAt
        };
        if (existingIdx !== -1) assignedKarigors[existingIdx] = assignEntry;
        else assignedKarigors.push(assignEntry);

        // আইটেমস লিস্টেও নির্দিষ্ট পোশাকের সাথে কারিগরের নাম যুক্ত করা
        let updatedItemsList = order.itemsList;
        if (Array.isArray(order.itemsList)) {
          updatedItemsList = order.itemsList.map((it) => {
            const itName = String(it.name || "").toLowerCase();
            const pName = String(payload.itemName || "").toLowerCase();
            if (itName.includes(pName) || pName.includes(itName) || order.itemsList.length === 1) {
              return { ...it, karigorId: payload.karigorId, karigorName: payload.karigorName, workType: payload.workType };
            }
            return it;
          });
        }

        await db.set("orders", payload.orderId, {
          karigorId: payload.karigorId,
          karigorName: payload.karigorName,
          assignedKarigors,
          itemsList: updatedItemsList,
          updatedAt: now
        });
      }
    } catch (err) {
      console.warn("Failed to sync karigor to order record:", err);
    }
  }

  return savedTask;
}

export async function completeKarigorTask(taskId, completedAt = null) {
  const now = todayISO();
  return db.set("karigor_tasks", taskId, {
    status: "completed",
    completedAt: completedAt || now,
    updatedAt: now
  });
}

export async function deleteKarigorTask(taskId) {
  return db.remove("karigor_tasks", taskId);
}

/** কারিগরের কাজের রেট নির্ধারণ হেল্পার */
export function getKarigorRate(karigor, itemText = "", workType = "সেলাই") {
  if (!karigor || karigor.enableRates === false || !karigor.rates) return 0;
  if (workType === "কাটিং" && karigor.rates.cutting) {
    return num(karigor.rates.cutting, 40);
  }
  const norm = String(itemText || "").toLowerCase();
  if (norm.includes("কামিজ") && karigor.rates.kamiz) return num(karigor.rates.kamiz);
  if ((norm.includes("পায়জামা") || norm.includes("পাজামা")) && karigor.rates.pajama) return num(karigor.rates.pajama);
  if (norm.includes("ব্লাউজ") && karigor.rates.blouse) return num(karigor.rates.blouse);
  if (norm.includes("শার্ট") && karigor.rates.shirt) return num(karigor.rates.shirt);
  if (norm.includes("প্যান্ট") && karigor.rates.pant) return num(karigor.rates.pant);
  if (norm.includes("পাঞ্জাবি") && karigor.rates.panjabi) return num(karigor.rates.panjabi);
  return num(karigor.rates.general, 100);
}

/** একাধিক অর্ডার একসাথে একজন কারিগরকে দায়িত্ব দেওয়া (Bulk Assign) */
export async function bulkAssignOrdersToKarigor({
  karigorId,
  orderIds,
  workType = "সেলাই",
  assignedAt = null,
  rates = {}, // orderId -> custom rate
  note = "",
  updateStatusTo = null
}) {
  if (!karigorId) throw new Error("কারিগর নির্বাচন করুন।");
  if (!Array.isArray(orderIds) || !orderIds.length) throw new Error("অন্তত একটি অর্ডার নির্বাচন করুন।");

  const karigor = await db.get("karigors", karigorId);
  if (!karigor) throw new Error("কারিগর পাওয়া যায়নি।");

  const now = todayISO();
  const assignDate = assignedAt || now;
  const results = [];

  for (const id of orderIds) {
    const order = await db.get("orders", id);
    if (!order) continue;

    const itemName = order.items || "পোশাক";
    const taskRate = rates[id] !== undefined && rates[id] !== null && rates[id] !== ""
      ? num(rates[id])
      : getKarigorRate(karigor, itemName, workType);

    const task = await saveKarigorTask({
      karigorId,
      karigorName: karigor.name,
      orderId: order.id,
      orderNo: order.orderNo,
      customerName: order.customerName,
      customerPhone: order.customerPhone,
      itemName,
      workType,
      rate: taskRate,
      quantity: 1,
      assignedAt: assignDate,
      note: note ? `${note}` : `বাল্ক দায়িত্ব অর্পণ (${workType})`
    });
    results.push(task);

    if (updateStatusTo && order.status !== updateStatusTo) {
      await updateOrderStatus(order.id, updateStatusTo, `কারিগর ${karigor.name}-কে কাজ দেওয়া হয়েছে`);
    }
  }

  return results;
}

/** কারিগরের অগ্রিম ও বিল পরিশোধ */
export async function listKarigorPayments(karigorId = null) {
  let all = await db.list("karigor_payments");
  if (karigorId) all = all.filter((p) => p.karigorId === karigorId);
  return all.sort(byDateDesc("date"));
}

export async function addKarigorPayment(input) {
  const now = todayISO();
  const amount = num(input.amount);
  if (amount <= 0) throw new Error("টাকার পরিমাণ ০ এর বেশি হতে হবে।");
  if (!input.karigorId) throw new Error("কারিগর নির্বাচন করুন।");

  const payload = {
    karigorId: input.karigorId,
    karigorName: String(input.karigorName || "").trim(),
    amount,
    type: input.type || "advance", // advance (অগ্রিম) / settlement (হিসাব পরিশোধ)
    date: input.date || now,
    method: input.method || "ক্যাশ",
    note: String(input.note || "").trim(),
    createdAt: now
  };

  const saved = await db.add("karigor_payments", payload);

  // ক্যাশ খাতা (Cash Khata) আউট এ অটো যোগ করা (যাতে দোকানের মূল হিসাব থেকেও খরচ বাদ থাকে)
  if (input.syncCashKhata !== false) {
    await db.add("payments", {
      type: "out",
      amount,
      category: "কর্মচারীর বেতন",
      method: input.method || "ক্যাশ",
      date: input.date || now,
      karigorId: input.karigorId,
      karigorPaymentId: saved.id,
      note: `কারিগর (${input.karigorName || "কারিগর"}) - ${input.type === "settlement" ? "মজুরি পরিশোধ" : "অগ্রিম"}${input.note ? ` (${input.note})` : ""}`,
      auto: true,
      createdAt: now
    });
  }

  return saved;
}

export async function deleteKarigorPayment(id) {
  const payment = await db.get("karigor_payments", id);
  if (payment) {
    // ক্যাশ খাতা থেকে সংশ্লিষ্ট অটো খরচটি মুছে দেওয়া
    const cashList = await db.list("payments");
    const matched = cashList.find((p) => p.karigorPaymentId === id);
    if (matched) await db.remove("payments", matched.id);
  }
  return db.remove("karigor_payments", id);
}

// ---------- টালি খাতা (পার্টি ও দিলাম/পেলাম লেনদেন) ----------

function isPermissionErr(err) {
  const code = String(err?.code || "").toLowerCase();
  const msg = String(err?.message || "").toLowerCase();
  return code.includes("permission") || msg.includes("permission") || msg.includes("insufficient");
}

async function tallySafe(opName, fnPrimary, fnFallback) {
  try {
    return await fnPrimary();
  } catch (err) {
    if (mode === "firebase" && isPermissionErr(err)) {
      console.warn(`Tally (${opName}) Firestore permission fallback -> localDb`);
      return await fnFallback();
    }
    throw err;
  }
}

export async function listTallyParties() {
  const rows = await tallySafe(
    "listTallyParties",
    () => db.list("tally_parties"),
    () => localDb.list("tally_parties")
  );
  const seenIds = new Set();
  const unique = [];
  for (const r of rows) {
    if (r?.id) {
      if (seenIds.has(r.id)) continue;
      seenIds.add(r.id);
    }
    unique.push(r);
  }
  return unique.sort((a, b) => String(a.name || "").localeCompare(String(b.name || ""), "bn"));
}

export async function getTallyParty(id) {
  if (!id) return null;
  return tallySafe(
    "getTallyParty",
    () => db.get("tally_parties", id),
    () => localDb.get("tally_parties", id)
  );
}

export async function saveTallyParty(input) {
  const name = String(input.name || "").trim();
  if (!name) throw new Error("পার্টি / কাস্টমারের নাম লিখুন।");

  const now = todayISO();
  const payload = {
    name,
    phone: normalizePhone(input.phone || ""),
    type: input.type === "supplier" ? "supplier" : "customer",
    address: String(input.address || "").trim(),
    notes: String(input.notes || "").trim(),
    openingBalance: num(input.openingBalance, 0),
    openingType: input.openingType === "payable" ? "payable" : "receivable",
    updatedAt: now
  };

  if (input.id) {
    return tallySafe(
      "updateTallyParty",
      () => db.set("tally_parties", input.id, payload),
      () => localDb.set("tally_parties", input.id, payload)
    );
  }
  if (payload.phone) {
    const existingParties = await listTallyParties();
    const dup = existingParties.find((p) => p.phone && normalizePhone(p.phone) === payload.phone);
    if (dup) {
      if (input._reuseExisting) return dup;
      throw new Error(`এই মোবাইল নম্বরের পার্টি (${dup.name}) ইতিমধ্যেই টালি খাতায় আছে।`);
    }
  }
  return tallySafe(
    "addTallyParty",
    () => db.add("tally_parties", { ...payload, createdAt: now }),
    () => localDb.add("tally_parties", { ...payload, createdAt: now })
  );
}

export async function deleteTallyParty(id) {
  if (!id) return false;
  const entries = await listTallyEntries(id);
  for (const e of entries) {
    await deleteTallyEntry(e.id);
  }
  return tallySafe(
    "deleteTallyParty",
    () => db.remove("tally_parties", id),
    () => localDb.remove("tally_parties", id)
  );
}

export async function listTallyEntries(partyId = null) {
  const rows = await tallySafe(
    "listTallyEntries",
    () => db.list("tally_entries"),
    () => localDb.list("tally_entries")
  );
  const filtered = partyId ? rows.filter((e) => e.partyId === partyId) : rows;
  return filtered.sort((a, b) => byDateDesc(a.date || a.createdAt, b.date || b.createdAt));
}

/**
 * টালি খাতার লেনদেন যোগ করা:
 * kind = "given" (দিলাম — বাকি দিলাম বা পাওনা পরিশোধ করলাম -> +balance)
 * kind = "received" (পেলাম — টাকা আদায় বা বাকিতে মাল নিলাম -> -balance)
 */
export async function addTallyEntry(input) {
  const amount = num(input.amount, 0);
  if (amount <= 0) throw new Error("টাকার পরিমাণ ০ এর বেশি হতে হবে।");
  if (!input.partyId) throw new Error("পার্টি / কাস্টমার নির্বাচন করুন।");

  const now = todayISO();
  const kind = input.kind === "received" ? "received" : "given";
  const partyName = String(input.partyName || "").trim();
  const note = String(input.note || "").trim();
  const date = input.date || now;
  const method = input.method || "ক্যাশ";
  const syncCashKhata = Boolean(input.syncCashKhata);

  const payload = {
    partyId: input.partyId,
    partyName,
    kind,
    amount,
    date,
    method,
    note,
    syncCashKhata,
    createdAt: now
  };

  const saved = await tallySafe(
    "addTallyEntry",
    () => db.add("tally_entries", payload),
    () => localDb.add("tally_entries", payload)
  );

  // ঐচ্ছিকভাবে ক্যাশ খাতায় যুক্ত করা
  if (syncCashKhata) {
    try {
      const cashType = kind === "received" ? "in" : "out";
      const cashCategory = kind === "received" ? "বাকি পরিশোধ" : "অন্যান্য খরচ";
      const cashNote = `টালি খাতা (${partyName || "পার্টি"}) - ${kind === "received" ? "টাকা পেলাম" : "দিলাম"}${note ? `: ${note}` : ""}`;
      await db.add("payments", {
        type: cashType,
        amount,
        category: cashCategory,
        method,
        date,
        tallyEntryId: saved.id,
        tallyPartyId: input.partyId,
        note: cashNote,
        auto: true,
        createdAt: now
      });
    } catch (err) {
      console.warn("টালি এন্ট্রি ক্যাশ খাতায় সিঙ্ক হয়নি:", err?.message || err);
    }
  }

  return saved;
}

export async function deleteTallyEntry(id) {
  if (!id) return false;
  try {
    const cashList = await db.list("payments");
    const matched = cashList.find((p) => p.tallyEntryId === id);
    if (matched) await db.remove("payments", matched.id);
  } catch (err) {
    console.warn("ক্যাশ খাতা থেকে টালি এন্ট্রি মুছতে সমস্যা:", err?.message || err);
  }
  return tallySafe(
    "deleteTallyEntry",
    () => db.remove("tally_entries", id),
    () => localDb.remove("tally_entries", id)
  );
}

/**
 * একটি পার্টির বর্তমান নিট ব্যালেন্স হিসাব করা:
 * > 0 হলে: পাবো (পাওনা / Receivable)
 * < 0 হলে: দেবো (দেনা / Payable)
 */
export function computeTallyPartyBalance(party, entries = []) {
  const opAmt = num(party?.openingBalance, 0);
  const openingSigned = party?.openingType === "payable" ? -opAmt : opAmt;
  let givenTotal = 0;
  let receivedTotal = 0;
  for (const e of entries) {
    if (e.partyId !== party.id) continue;
    const amt = num(e.amount, 0);
    if (e.kind === "received") receivedTotal += amt;
    else givenTotal += amt;
  }
  const net = openingSigned + givenTotal - receivedTotal;
  return {
    net,
    givenTotal,
    receivedTotal,
    openingSigned
  };
}

// ---------- ব্যাকআপ / রিস্টোর ----------

export async function exportData() {
  const dump = { meta: { app: "tailor-shop", version: 1, exportedAt: todayISO(), mode } };
  for (const c of COLLECTIONS) {
    if (c === "tally_parties") {
      dump[c] = await listTallyParties();
    } else if (c === "tally_entries") {
      dump[c] = await listTallyEntries();
    } else {
      dump[c] = await db.list(c);
    }
  }
  if (mode === "local") {
    dump.publicTracking = Object.keys(localStorage)
      .filter((k) => k.startsWith("tailor.tracking."))
      .map((k) => ({ id: k.replace("tailor.tracking.", ""), ...JSON.parse(localStorage.getItem(k)) }));
  } else {
    dump.publicTracking = await db.list("publicTracking");
  }
  return dump;
}

const LAST_BACKUP_KEY = "tailor.last_backup_at";
const BACKUP_SNOOZE_KEY = "tailor.backup_snooze_until";

/**
 * সর্বশেষ ব্যাকআপ এবং রিমাইন্ডার পাওনা হয়েছে কি না তা যাচাই
 */
export function getBackupStatus(reminderDays = null) {
  const settings = getSettings();
  const intervalDays = reminderDays !== null ? Number(reminderDays) : Number(settings.backupReminderDays ?? 7);
  let lastBackupAt = "";
  let snoozeUntil = 0;
  try {
    lastBackupAt = localStorage.getItem(LAST_BACKUP_KEY) || settings.lastBackupAt || "";
    snoozeUntil = Number(localStorage.getItem(BACKUP_SNOOZE_KEY) || 0);
  } catch {}

  const nowMs = Date.now();
  const isSnoozed = snoozeUntil > nowMs;
  const lastMs = lastBackupAt ? Date.parse(lastBackupAt) : 0;
  const daysSinceBackup = lastMs > 0 ? Math.floor((nowMs - lastMs) / (1000 * 60 * 60 * 24)) : null;
  const isDue = intervalDays > 0 && (daysSinceBackup === null || daysSinceBackup >= intervalDays);

  return {
    intervalDays,
    lastBackupAt,
    daysSinceBackup,
    isDue,
    isSnoozed
  };
}

export async function markBackupDone() {
  const now = new Date().toISOString();
  try {
    localStorage.setItem(LAST_BACKUP_KEY, now);
    localStorage.removeItem(BACKUP_SNOOZE_KEY);
  } catch {}
  try {
    await saveSettings({ lastBackupAt: now });
  } catch {}
  return now;
}

export function snoozeBackupReminder(hours = 24) {
  try {
    const until = Date.now() + hours * 60 * 60 * 1000;
    localStorage.setItem(BACKUP_SNOOZE_KEY, String(until));
  } catch {}
}

/**
 * এক ক্লিকে সম্পূর্ণ সিস্টেমের JSON ব্যাকআপ ডাউনলোড
 */
export async function downloadFullJsonBackup() {
  const dump = await exportData();
  const jsonStr = JSON.stringify(dump, null, 2);
  const filename = `tailor-backup-${new Date().toISOString().slice(0, 10)}.json`;
  const blob = new Blob([jsonStr], { type: "application/json;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  await markBackupDone();
  const oCount = dump.orders?.length || 0;
  const cCount = dump.customers?.length || 0;
  logActivity("ব্যাকআপ গ্রহণ", `সম্পূর্ণ ব্যাকআপ ফাইল তৈরি (${oCount}টি অর্ডার, ${cCount}টি কাস্টমার)`);
  return { dump, filename };
}

export async function importData(dump) {
  if (!dump || dump.meta?.app !== "tailor-shop") throw new Error("ফাইলটি এই অ্যাপের ব্যাকআপ নয়।");
  await db.importAll(dump);
  return true;
}

export { getFirebase, createStaffAuthUser, updateStaffAuthPassword, getNext3DigitUserId, ROLE_PERMISSIONS, getUserPermissions, canUser };

// ---------- রিয়েল-টাইম আপডেট ----------

/**
 * ডেটা বদলালে জানানো। ফায়ারবেস মোডে অন্য ফোন/ট্যাব থেকে বদলালেও
 * সাথে সাথে এই স্ক্রিন আপডেট হবে।
 */
export function subscribe(callback) {
  const wrapped = (ev) => {
    if (ev?.collection && Array.isArray(ev.rows)) {
      const rows = ev.collection === "orders" ? ev.rows.map((r) => normalizeOrderCombo(r)) : ev.rows;
      setCollectionCache(ev.collection, rows);
      callback({ ...ev, rows });
      return;
    }
    callback(ev);
  };
  if (mode === "firebase") {
    let stop = () => { };
    let cancelled = false;
    initFirebase()
      .then(() => {
        if (!cancelled) stop = firebaseDb.subscribe(wrapped);
      })
      .catch((err) => console.warn("রিয়েল-টাইম আপডেট চালু হয়নি:", err?.message || err));
    return () => {
      cancelled = true;
      stop();
    };
  }
  return localDb.subscribe(wrapped);
}

// ---------- অ্যাক্টিভিটি অডিট লগ ----------

const ACTIVITY_LOG_KEY = "tailor_activity_logs";

export function logActivity(action, details = "", recordId = "") {
  try {
    const raw = localStorage.getItem(ACTIVITY_LOG_KEY);
    const logs = raw ? JSON.parse(raw) : [];
    const cur = getCurrentUser();
    const userLabel = cur?.name ? `${cur.name}${cur.userId ? ` (${cur.userId})` : ""}` : "এডমিন";
    const entry = {
      id: "log_" + Date.now() + "_" + Math.random().toString(36).slice(2, 6),
      time: new Date().toISOString(),
      user: userLabel,
      action: String(action || "অ্যাকশন"),
      details: String(details || ""),
      recordId: String(recordId || "")
    };
    logs.unshift(entry);
    if (logs.length > 250) logs.length = 250;
    localStorage.setItem(ACTIVITY_LOG_KEY, JSON.stringify(logs));
  } catch (e) {
    console.warn("অ্যাক্টিভিটি লগ সংরক্ষণ করা যায়নি:", e);
  }
}

export function listActivityLogs() {
  try {
    const raw = localStorage.getItem(ACTIVITY_LOG_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch (e) {
    return [];
  }
}

export function clearActivityLogs() {
  localStorage.removeItem(ACTIVITY_LOG_KEY);
}

// ---------- ফোন সিম এসএমএস লগ ও আউটবক্স কিউ ----------

export async function listSmsLogs() {
  const rows = await tallySafe(
    "listSmsLogs",
    () => db.list("sms_logs"),
    () => localDb.list("sms_logs")
  );
  return rows.sort((a, b) => byDateDesc(a.createdAt || a.sentAt, b.createdAt || b.sentAt));
}

export async function saveSmsLog(entry) {
  const now = new Date().toISOString();
  const payload = {
    phone: String(entry.phone || "").slice(0, 32),
    recipientName: String(entry.recipientName || "").slice(0, 80),
    recipientType: String(entry.recipientType || "customer").slice(0, 30),
    category: String(entry.category || "custom").slice(0, 40),
    message: String(entry.message || "").slice(0, 480),
    status: String(entry.status || "queued"), // "sent" | "queued" | "intent_opened" | "failed"
    via: String(entry.via || "phone").slice(0, 50),
    error: String(entry.error || "").slice(0, 180),
    orderId: String(entry.orderId || "").slice(0, 80),
    orderNo: entry.orderNo || "",
    karigorId: String(entry.karigorId || "").slice(0, 80),
    partyId: String(entry.partyId || "").slice(0, 80),
    simSlot: num(entry.simSlot, 1),
    sentAt: entry.sentAt || (entry.status === "sent" ? now : ""),
    updatedAt: now
  };
  if (entry.id) {
    return tallySafe(
      "updateSmsLog",
      () => db.set("sms_logs", entry.id, payload),
      () => localDb.set("sms_logs", entry.id, payload)
    );
  }
  const saved = await tallySafe(
    "addSmsLog",
    () => db.add("sms_logs", { ...payload, createdAt: now }),
    () => localDb.add("sms_logs", { ...payload, createdAt: now })
  );
  // স্টোরেজ সাশ্রয়: সীমার বেশি পুরোনো লগ স্বয়ংক্রিয়ভাবে ছাঁটা (queued বাদে)
  try {
    const maxLogs = Math.max(15, num(getSettings().smsLogMax, 50));
    const all = await listSmsLogs();
    if (all.length > maxLogs) {
      const candidates = all.slice(maxLogs).filter((r) => r.status !== "queued");
      for (const old of candidates.slice(0, 15)) {
        await deleteSmsLog(old.id);
      }
    }
  } catch {}
  return saved;
}

export async function deleteSmsLog(id) {
  if (!id) return false;
  return tallySafe(
    "deleteSmsLog",
    () => db.remove("sms_logs", id),
    () => localDb.remove("sms_logs", id)
  );
}

export async function clearSmsLogs(statusFilter = null) {
  const rows = await listSmsLogs();
  for (const r of rows) {
    if (!statusFilter || r.status === statusFilter) {
      await deleteSmsLog(r.id);
    }
  }
  return true;
}



