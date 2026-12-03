/* =============================================================
   টেইলার্স শপ ম্যানেজমেন্ট — কনফিগারেশন
   -------------------------------------------------------------
   এখানে শুধু দুটি জিনিস ঠিক করলেই অ্যাপ চালু হবে:
   ১) firebaseConfig  → Firebase Console → Project settings → Web app
   ২) appConfig       → আপনার দোকানের নাম, ফোন, পিন ইত্যাদি

   খালি রাখলে অ্যাপটি "লোকাল মোড"-এ চলবে (ডেটা ব্রাউজারে সেভ হবে,
   ইন্টারনেট/ফায়ারবেস লাগবে না) — পরে কনফিগ বসালেই ফায়ারবেসে যাবে।
   ============================================================= */

export const firebaseConfig = {
  apiKey: "AIzaSyC2GcpQomemloe2_j-eFy1P5um34gQdktw",
  authDomain: "surovi-tailors.firebaseapp.com",
  projectId: "surovi-tailors",
  storageBucket: "surovi-tailors.firebasestorage.app",
  messagingSenderId: "957348217740",
  appId: "1:957348217740:web:9755095955214316938ca9",
  measurementId: "G-W8CNM8KQD5"
};

/** ফায়ারবেস কনফিগ বসানো আছে কি না */
export const isFirebaseConfigured = Boolean(
  firebaseConfig.apiKey &&
  firebaseConfig.projectId &&
  firebaseConfig.appId
);

/** দোকান ও অ্যাপের ডিফল্ট সেটিংস (সেটিংস স্ক্রিন থেকে বদলানো যাবে) */
export const defaultSettings = {
  // ১. দোকানের প্রোফাইল (ভিজিটিং কার্ড অনুযায়ী সুরভী টেইলার্স)
  shopName: "সুরভী টেইলার্স",
  shopPhone: "01721458751",
  shopPhoneAlt: "",
  shopAddress: "নর্থ সার্কুলার রোড, ঠাকুরগাঁও",
  shopEmail: "",
  shopWebsite: "",
  shopFacebook: "",
  shopDescription: "একটি আধুনিক টেইলার্স শপ ম্যানেজমেন্ট সিস্টেম",
  shopLogo: "",
  receiptFooterMsg: "অর্ডার গ্রহণের ৩০ দিনের মধ্যে ডেলিভারি না নিলে দোকান কর্তৃপক্ষ দায়ী থাকবে না।",
  currency: "৳",
  defaultDeliveryDays: 7,
  shopType: "শীতাতপ নিয়ন্ত্রিত",
  defaultPin: "1234",
  trackShowAmount: true,
  startOrderNo: 1000,

  // ২. অর্ডার সেটিংস
  autoOrderNo: true,
  includeUserCodeInOrderNo: false,
  orderPrefix: "",
  defaultAdvancePct: 0,
  defaultOrderNotes: "",
  defaultOrderSort: "newest",

  // ৩. পোশাক ও পরিমাপ
  measurementUnit: "inch",

  // ৪. আর্থিক সেটিংস
  openingCashBalance: 0,
  cashCategoriesIn: ["অর্ডারের অগ্রিম", "বাকি পরিশোধ", "অতিরিক্ত আয়", "অন্যান্য জমা"],
  cashCategoriesOut: ["কাপড়/মেটেরিয়াল", "কর্মচারীর বেতন", "দোকান ভাড়া", "বিদ্যুৎ বিল", "মালামাল ক্রয়", "যাতায়াত", "কারিগরের মজুরি", "নাস্তা/খাবার", "অন্যান্য খরচ"],
  paymentMethods: ["ক্যাশ", "বিকাশ", "নগদ", "রকেট", "ব্যাংক"],
  defaultPaymentMethod: "ক্যাশ",
  txPrefix: "",
  lowCashThreshold: 1000,

  // ৫. স্টাফ ও ইউজার
  staffList: [
    {
      id: "u_admin",
      userId: "101",
      name: "অ্যাডমিন (মালিক)",
      email: "admin@surovitailors.com",
      role: "manager",
      phone: "01721-458751",
      password: "admin",
      status: "active",
      notes: "প্রধান অ্যাডমিন ও সিস্টেম কন্ট্রোলার"
    }
  ],

  // ৬. নোটিফিকেশন ও রিমাইন্ডার
  remindDeliveryDue: true,
  remindDaysBefore: 1,
  remindOverdue: true,
  remindDuePayment: true,
  remindDailyCash: false,
  alertLowCash: true,
  notifySound: true,
  desktopNotifications: false,
  backupReminderDays: 7,

  // ৬.৫ ফোন সিম এসএমএস (Phone-SIM SMS System)
  smsEnabled: true,
  smsMode: "phone_direct", // "auto_gateway" | "phone_direct" | "companion_queue"
  smsGatewayPreset: "sms_gate", // "sms_gate" | "traccar" | "macrodroid" | "custom"
  smsGatewayUrl: "",
  smsGatewayUser: "",
  smsGatewayPass: "",
  smsGatewayToken: "",
  smsSimSlot: 1,
  autoSmsOrderCreate: true,
  autoSmsOrderReady: true,
  autoSmsOrderDelivered: false,
  autoSmsPayment: true,
  autoSmsKarigorAssign: true,
  autoSmsKarigorPayment: false,
  smsCompactEnglish: false,
  smsUseFullShopName: false,
  smsLogMax: 50,
  smsTplOrderCreate: "অর্ডার #{orderNo} নেওয়া হল। বিল:{total} বাকি:{due} তাং:{deliveryDate} -{shopShort}",
  smsTplOrderReady: "অর্ডার #{orderNo} তৈরি হয়েছে। বাকি:{due}। ডেলিভারি নিন। -{shopShort}",
  smsTplOrderDelivered: "অর্ডার #{orderNo} ডেলিভারি হয়েছে। ধন্যবাদ। -{shopShort}",
  smsTplPayment: "#{orderNo} জমা:{paid}, বাকি:{due}। ধন্যবাদ -{shopShort}",
  smsTplDueReminder: "{customerName}, বাকি:{due}{orderRef}। পরিশোধ করুন -{shopShort}",
  smsTplKarigorAssign: "{karigorName}, কাজ:#{orderNo} ({workType}) রেট:{rate} -{shopShort}",
  smsTplKarigorStatus: "{karigorName}, কাজ:{work} জমা:{paid} {balance} -{shopShort}",

  // ৭. রসিদ ও প্রিন্টিং
  receiptFormat: "memo_7x3",
  printPaperSize: "memo_7x3",
  receiptCopies: "single",
  receiptShowLogo: true,
  receiptShowContact: true,
  receiptShowCustomerNote: true,
  receiptShowMeasurements: true,
  receiptShowQR: true,
  receiptShowSignatures: true,
  memoNoticeTitle: "বিঃ দ্রঃ-",
  memoNoticeLine1: "রশিদ ছাড়া কাপড় দেওয়া হয় না।",
  memoNoticeLine2: "৪০ দিনের মধ্যে কাপড় না লইলে ক্ষতি সাধনে কর্তৃপক্ষ দায়ী নহে।",
  memoNoticeLine3: "কাপড় ধোয়ার পরে কোনো অভিযোগ গ্রহণযোগ্য হবে না।",
  memoSpecialBadge: "২ ঘন্টায় থ্রি পিস ডেলিভারী দেওয়া হয়",
  memoWeeklyHoliday: "শুক্রবার বন্ধ",

  // ৮. ডিসপ্লে ও অ্যাপিয়ারেন্স
  themeMode: "light",
  themeColor: "#D92338",
  fontFamily: "Noto Sans Bengali",
  fontSize: "normal",
  numberFormat: "bn",
  dateFormat: "dd/mm/yyyy",

  // ৯. নিরাপত্তা
  appPinEnabled: false,
  appPinCode: "",
  autoLockMinutes: 0
};

/** অর্ডারের কাজের ধাপ */
export const ORDER_STATUSES = [
  { id: "pending", label: "নেওয়া হয়েছে", color: "#f59e0b", icon: "📥" },
  { id: "cutting", label: "কাটিং", color: "#8b5cf6", icon: "✂️" },
  { id: "stitching", label: "সেলাই চলছে", color: "#3b82f6", icon: "🧵" },
  { id: "ironing", label: "ইস্ত্রি/ফিনিশিং", color: "#06b6d4", icon: "👔" },
  { id: "ready", label: "তৈরি হয়েছে", color: "#10b981", icon: "✅" },
  { id: "delivered", label: "ডেলিভারি হয়েছে", color: "#64748b", icon: "📦" },
  { id: "cancelled", label: "বাতিল", color: "#ef4444", icon: "✖️" }
];

/** জমা/খরচের খাত */
export const CASH_CATEGORIES = {
  in: ["অর্ডারের অগ্রিম", "বাকি পরিশোধ", "অতিরিক্ত আয়", "অন্যান্য জমা"],
  out: ["কাপড়/মেটেরিয়াল", "কর্মচারীর বেতন", "দোকান ভাড়া", "বিদ্যুৎ বিল", "মালামাল ক্রয়", "যাতায়াত", "কারিগরের মজুরি", "নাস্তা/খাবার", "অন্যান্য খরচ"]
};

/** পেমেন্ট মেথড */
export const PAYMENT_METHODS = ["ক্যাশ", "বিকাশ", "নগদ", "রকেট", "ব্যাংক"];

/** স্টাফদের পদবী / ভূমিকা */
export const STAFF_ROLES = [
  { id: "manager", label: "ম্যানেজার (Manager)" },
  { id: "cashier", label: "ক্যাশিয়ার (Cashier)" },
  { id: "cutter", label: "মাস্টার কাটার (Master Cutter)" },
  { id: "tailor", label: "কারিগর (Tailor)" },
  { id: "staff", label: "সহকারী / স্টাফ (Staff)" }
];

export const DEFAULT_STAFF_LIST = [
  {
    id: "u_admin",
    userId: "101",
    name: "অ্যাডমিন (মালিক)",
    email: "admin@surovitailors.com",
    role: "manager",
    phone: "01721-458751",
    password: "admin",
    status: "active",
    notes: "প্রধান অ্যাডমিন ও সিস্টেম কন্ট্রোলার"
  }
];

/** পরবর্তী ৩-ডিজিটের ইউনিক ইউজার আইডি তৈরি (যেমন: 101, 102, 103...) */
export function getNext3DigitUserId(staffList = []) {
  const existing = (staffList || [])
    .map((s) => parseInt(s.userId || s.code || "", 10))
    .filter((n) => !isNaN(n) && n >= 100 && n <= 999);

  let candidate = 101;
  while (existing.includes(candidate)) {
    candidate++;
  }
  return String(candidate);
}

export function getRoleNameBn(role) {
  switch (role) {
    case "manager":
      return "ম্যানেজার";
    case "cashier":
      return "ক্যাশিয়ার";
    case "cutter":
      return "মাস্টার কাটার";
    case "tailor":
      return "কারিগর";
    case "staff":
    default:
      return "স্টাফ";
  }
}

/**
 * দোকানে কর্মী / ইউজার আইডি অনুযায়ী ভূমিকা ও এক্সেস ক্ষমতা (Role Permissions Matrix)
 * সেটিংসের পারমিশন ম্যাট্রিক্স টেবিল অনুযায়ী প্রতিটি আইডির লিমিটেশন
 */
export const ROLE_PERMISSIONS = {
  admin: {
    canViewOrders: true,
    canCreateOrders: true,
    canEditOrders: true,
    canCancelOrders: true,
    canAccessCash: true,
    canAccessKarigor: true,
    canAccessReports: true,
    canAccessSettings: true,
    canManageStaff: true
  },
  manager: {
    canViewOrders: true,
    canCreateOrders: true,
    canEditOrders: true,
    canCancelOrders: true,
    canAccessCash: true,
    canAccessKarigor: true,
    canAccessReports: true,
    canAccessSettings: true,
    canManageStaff: true
  },
  cashier: {
    canViewOrders: true,
    canCreateOrders: true,
    canEditOrders: false,
    canCancelOrders: false,
    canAccessCash: true,
    canAccessKarigor: false,
    canAccessReports: true,
    canAccessSettings: false,
    canManageStaff: false
  },
  cutter: {
    canViewOrders: true,
    canCreateOrders: false,
    canEditOrders: false,
    canCancelOrders: false,
    canAccessCash: false,
    canAccessKarigor: true,
    canAccessReports: false,
    canAccessSettings: false,
    canManageStaff: false
  },
  tailor: {
    canViewOrders: true,
    canCreateOrders: false,
    canEditOrders: false,
    canCancelOrders: false,
    canAccessCash: false,
    canAccessKarigor: true,
    canAccessReports: false,
    canAccessSettings: false,
    canManageStaff: false
  },
  staff: {
    canViewOrders: true,
    canCreateOrders: true,
    canEditOrders: false,
    canCancelOrders: false,
    canAccessCash: false,
    canAccessKarigor: false,
    canAccessReports: false,
    canAccessSettings: false,
    canManageStaff: false
  }
};

/**
 * যেকোনো ইউজার অবজেক্টের পারমিশন অবজেক্ট রিটার্ন করে
 */
export function getUserPermissions(user) {
  if (!user) return ROLE_PERMISSIONS.staff;
  if (user.id === "u_admin" || user.role === "admin") {
    return ROLE_PERMISSIONS.admin;
  }
  const role = user.role || "staff";
  return ROLE_PERMISSIONS[role] || ROLE_PERMISSIONS.staff;
}

/**
 * নির্দিষ্ট পারমিশন চেক করার সহজ হেল্পার
 */
export function canUser(permission, user) {
  const perms = getUserPermissions(user);
  return Boolean(perms && perms[permission]);
}

