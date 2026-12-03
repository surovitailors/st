/* =============================================================
   সাধারণ হেল্পার ফাংশন — বাংলা সংখ্যা, তারিখ, টাকা, ফোন নম্বর
   ============================================================= */

const BN_DIGITS = ["০", "১", "২", "৩", "৪", "৫", "৬", "৭", "৮", "৯"];
const EN_DIGITS = ["0", "1", "2", "3", "4", "5", "6", "7", "8", "9"];

/** ইংরেজি সংখ্যা/স্ট্রিং → বাংলা সংখ্যা */
export function toBn(value) {
  if (value === null || value === undefined || value === "") return "";
  return String(value).replace(/[0-9]/g, (d) => BN_DIGITS[Number(d)]);
}

/** বাংলা সংখ্যা → ইংরেজি স্ট্রিং (ইনপুট থেকে সংখ্যা নেওয়ার সময়) */
export function toEn(value) {
  if (value === null || value === undefined) return "";
  let out = String(value);
  BN_DIGITS.forEach((bn, i) => {
    out = out.split(bn).join(EN_DIGITS[i]);
  });
  return out.replace(/।/g, ".");
}

/** ইনপুট থেকে সংখ্যা (ভুল হলে 0) */
export function num(value, fallback = 0) {
  if (typeof value === "number") return Number.isFinite(value) ? value : fallback;
  const parsed = parseFloat(toEn(String(value ?? "")).replace(/[^0-9.\-]/g, ""));
  return Number.isFinite(parsed) ? parsed : fallback;
}

/** ১২৫০ → "১,২৫০" */
export function groupDigits(value) {
  const [whole, frac] = String(value ?? "0").split(".");
  const grouped = whole.replace(/\B(?=(\d{3})+(?!\d))/g, ",");
  return frac ? `${grouped}.${frac}` : grouped;
}

/** টাকা ফরম্যাট: ১২৫০ → "১,২৫০ ৳" */
export function money(value, symbol = "৳") {
  const n = num(value);
  const sign = n < 0 ? "-" : "";
  return `${sign}${toBn(groupDigits(Math.abs(n).toFixed(0)))} ${symbol}`;
}

/** শুধু সংখ্যা, বাংলায় */
export function bnNumber(value, decimals = 0) {
  const n = num(value);
  const fixed = n.toFixed(decimals);
  const trimmed = decimals > 0 ? fixed.replace(/\.?0+$/, "") : fixed;
  return toBn(groupDigits(trimmed || "0"));
}

export const BN_MONTHS = [
  "জানুয়ারি", "ফেব্রুয়ারি", "মার্চ", "এপ্রিল", "মে", "জুন",
  "জুলাই", "আগস্ট", "সেপ্টেম্বর", "অক্টোবর", "নভেম্বর", "ডিসেম্বর"
];
export const BN_MONTHS_SHORT = [
  "জানু", "ফেব", "মার্চ", "এপ্রি", "মে", "জুন",
  "জুলা", "আগ", "সেপ্ট", "অক্টো", "নভে", "ডিসে"
];
export const BN_WEEKDAYS = ["রবিবার", "সোমবার", "মঙ্গলবার", "বুধবার", "বৃহস্পতিবার", "শুক্রবার", "শনিবার"];
export const BN_WEEKDAYS_SHORT = ["রবি", "সোম", "মঙ্গল", "বুধ", "বৃহঃ", "শুক্র", "শনি"];

export function asDate(value) {
  if (!value) return null;
  if (value instanceof Date) return isNaN(value) ? null : value;
  if (typeof value?.toDate === "function") return value.toDate(); // Firestore Timestamp
  if (typeof value === "number") return new Date(value);
  const d = new Date(value);
  return isNaN(d.getTime()) ? null : d;
}

/** "১৫ নভেম্বর ২০২৬" */
export function formatDate(value, { short = false, weekday = false } = {}) {
  const d = asDate(value);
  if (!d) return "—";
  const months = short ? BN_MONTHS_SHORT : BN_MONTHS;
  const wd = weekday ? `${BN_WEEKDAYS[d.getDay()]}, ` : "";
  return `${wd}${toBn(d.getDate())} ${months[d.getMonth()]} ${toBn(d.getFullYear())}`;
}

/** "১৫/১১/২০২৬" */
export function formatDateShort(value) {
  const d = asDate(value);
  if (!d) return "—";
  return `${toBn(String(d.getDate()).padStart(2, "0"))}/${toBn(String(d.getMonth() + 1).padStart(2, "0"))}/${toBn(d.getFullYear())}`;
}

export function dateLabel(value) {
  return formatDateShort(value);
}

/** "বিকাল ৪:৩০" */
export function formatTime(value) {
  const d = asDate(value);
  if (!d) return "";
  let h = d.getHours();
  const m = d.getMinutes();
  const part = h < 6 ? "রাত" : h < 12 ? "সকাল" : h < 16 ? "দুপুর" : h < 18 ? "বিকাল" : h < 20 ? "সন্ধ্যা" : "রাত";
  h = h % 12 || 12;
  return `${part} ${toBn(h)}:${toBn(String(m).padStart(2, "0"))}`;
}

/** আজকের তারিখ থেকে কত দিন বাকি/পেরিয়েছে */
export function daysFromToday(value) {
  const d = asDate(value);
  if (!d) return 0;
  const today = new Date();
  const a = Date.UTC(today.getFullYear(), today.getMonth(), today.getDate());
  const b = Date.UTC(d.getFullYear(), d.getMonth(), d.getDate());
  return Math.round((b - a) / 86400000);
}

/** "আজ", "গতকাল", "৩ দিন পর" */
export function relativeDay(value) {
  if (!value) return "—";
  const diff = daysFromToday(value);
  if (diff === 0) return "আজ";
  if (diff === 1) return "আগামীকাল";
  if (diff === -1) return "গতকাল";
  if (diff < 0) return `${toBn(Math.abs(diff))} দিন আগে`;
  return `${toBn(diff)} দিন পর`;
}

export function daysLeftLabel(value) {
  if (!value) return { text: "—", tone: "muted" };
  const diff = daysFromToday(value);
  if (diff < 0) return { text: `${toBn(Math.abs(diff))} দিন দেরি`, tone: "danger" };
  if (diff === 0) return { text: "আজই ডেলিভারি", tone: "warn" };
  if (diff === 1) return { text: "আগামীকাল ডেলিভারি", tone: "warn" };
  return { text: `${toBn(diff)} দিন বাকি`, tone: "ok" };
}

/** ইনপুটের জন্য yyyy-mm-dd (ইংরেজি সংখ্যা) */
export function toInputDate(value = new Date()) {
  const d = asDate(value) || new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

export function addDays(days, from = new Date()) {
  const d = new Date(from);
  d.setDate(d.getDate() + Number(days || 0));
  return d;
}

/** মাসের কী: 2026-11 */
export function monthKey(value = new Date()) {
  const d = asDate(value) || new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
}

export function monthLabel(key) {
  const [y, m] = String(key).split("-");
  return `${BN_MONTHS[Number(m) - 1]} ${toBn(y)}`;
}

export function startOfMonth(value = new Date()) {
  const d = asDate(value) || new Date();
  return new Date(d.getFullYear(), d.getMonth(), 1, 0, 0, 0, 0);
}

export function startOfDay(value = new Date()) {
  const d = asDate(value) || new Date();
  return new Date(d.getFullYear(), d.getMonth(), d.getDate(), 0, 0, 0, 0);
}

export function isSameDay(a, b) {
  const d1 = asDate(a);
  const d2 = asDate(b);
  if (!d1 || !d2) return false;
  return d1.getFullYear() === d2.getFullYear() && d1.getMonth() === d2.getMonth() && d1.getDate() === d2.getDate();
}

/** ফোন নম্বর নরমালাইজ: +৮৮ / বাংলা সংখ্যা / স্পেস সব বাদ */
export function normalizePhone(value) {
  let p = toEn(String(value ?? "")).replace(/[^0-9]/g, "");
  if (p.startsWith("880")) p = "0" + p.slice(3);
  else if (p.length > 11 && p.startsWith("88")) p = p.slice(2);
  return p;
}

/** ০১৭xxxxxxxx হিসেবে দেখানো */
export function formatPhone(value, fallback = "") {
  const p = normalizePhone(value);
  if (!p) return fallback;
  if (p.length === 11) return toBn(`${p.slice(0, 5)}-${p.slice(5)}`);
  return toBn(p);
}

export function isValidPhone(value) {
  const p = normalizePhone(value);
  if (!p) return false;
  if (/^01[1-9]\d{8}$/.test(p)) return true;
  return /^\d{6,15}$/.test(p);
}

/** HTML এ কিছু বসানোর আগে নিরাপদ করা */
export function esc(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

/** ইউনিক আইডি */
export function uid(prefix = "") {
  return `${prefix}${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;
}

export function debounce(fn, wait = 250) {
  let timer = null;
  return (...args) => {
    clearTimeout(timer);
    timer = setTimeout(() => fn(...args), wait);
  };
}

export function todayISO() {
  return new Date().toISOString();
}

/** নাম থেকে শুরুর অক্ষর (অ্যাভাটার) */
export function initials(name) {
  const parts = String(name || "").trim().split(/[\s-]+/).filter(Boolean);
  if (!parts.length) return "?";
  if (parts.length === 1) return parts[0].slice(0, 1);
  return (parts[0].slice(0, 1) + parts[parts.length - 1].slice(0, 1)).toUpperCase();
}

/** নামের ভিত্তিতে নির্দিষ্ট রঙ */
export function avatarColor(name) {
  const colors = ["#0f766e", "#b45309", "#7c3aed", "#be123c", "#0369a1", "#4d7c0f", "#a21caf", "#c2410c"];
  let hash = 0;
  for (const ch of String(name || "?")) hash = (hash * 31 + ch.charCodeAt(0)) % 9973;
  return colors[hash % colors.length];
}

export function clamp(value, min, max) {
  return Math.min(Math.max(num(value), min), max);
}

export function sum(list, picker = (x) => x) {
  return (list || []).reduce((acc, item) => acc + num(picker(item)), 0);
}

export function byDateDesc(field = "createdAt") {
  return (a, b) => (asDate(b?.[field])?.getTime() || 0) - (asDate(a?.[field])?.getTime() || 0);
}

/** নির্দিষ্ট তারিখের সীমার ভেতরে কি না (অন্তর্ভুক্ত) */
export function withinRange(value, from, to) {
  const d = asDate(value);
  if (!d) return false;
  const t = d.getTime();
  if (from && t < startOfDay(from).getTime()) return false;
  if (to && t > new Date(asDate(to)).setHours(23, 59, 59, 999)) return false;
  return true;
}

