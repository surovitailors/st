/* =============================================================
   কারিগর ম্যানেজমেন্ট, কাজের অগ্রগতি ট্র্যাকিং ও মজুরি হিসাব
   -------------------------------------------------------------
   - কারিগর তালিকা ও রেট কনফিগারেশন
   - কাজের দায়িত্ব দেওয়ার তারিখ ও জমার তারিখ ট্র্যাকিং
   - নির্দিষ্ট তারিখ/সপ্তাহ ভিত্তিক কাজের ও অগ্রিমের হিসাব
   - কারিগরের হিসাবের স্লিপ প্রিন্ট
   ============================================================= */

import { esc, num, toBn, formatDateShort, formatTime, formatPhone, money, todayISO, toInputDate, addDays, formatDate, BN_MONTHS, BN_WEEKDAYS, BN_WEEKDAYS_SHORT, asDate } from "../utils.js";
import {
  listKarigors,
  getKarigor,
  saveKarigor,
  deleteKarigor,
  listKarigorTasks,
  saveKarigorTask,
  completeKarigorTask,
  deleteKarigorTask,
  listKarigorPayments,
  addKarigorPayment,
  deleteKarigorPayment,
  listOrders,
  getOrder,
  bulkAssignOrdersToKarigor,
  getKarigorRate,
  getCurrentUser
} from "../store.js";
import { getUserPermissions, getRoleNameBn } from "../config.js";
import { sheet, dialog, confirmDelete, toast, busy, guardAction, bindLongPressSelect, registerBulkShortcuts } from "../ui.js";
import { printKarigorSlips } from "./karigor-slip.js";
import { openSmsComposerModal, triggerKarigorAssignSms, triggerKarigorStatusSms } from "../sms.js";

// কাজের পরিচিত আইটেম ও ডিফল্ট কাজের খাত
export const DEFAULT_WORK_RATES = [
  { key: "kamiz", label: "কামিজ সেলাই", defaultRate: 150 },
  { key: "pajama", label: "পায়জামা সেলাই", defaultRate: 80 },
  { key: "blouse", label: "ব্লাউজ সেলাই", defaultRate: 120 },
  { key: "shirt", label: "শার্ট সেলাই", defaultRate: 130 },
  { key: "pant", label: "প্যান্ট সেলাই", defaultRate: 150 },
  { key: "panjabi", label: "পাঞ্জাবি সেলাই", defaultRate: 160 },
  { key: "cutting", label: "কাটিং কাজ (প্রতি পিস)", defaultRate: 40 },
  { key: "general", label: "অন্যান্য / সাধারণ কাজ", defaultRate: 100 }
];

let activeTab = "roster"; // "roster" | "ledger" | "calendar" | "active"
let selectedKarigorId = "all";
let karigorSearchQuery = "";
let ledgerSelecting = false;
const selectedLedgerRows = new Set();
let rosterSelecting = false;
const selectedRosterIds = new Set();
let activeTasksSelecting = false;
const selectedActiveTaskIds = new Set();
let dateFilterMode = "week"; // "week" | "month" | "last_month" | "all" | "custom"
let customStartDate = toInputDate(addDays(-7));
let customEndDate = toInputDate(new Date());

let calendarYear = new Date().getFullYear();
let calendarMonth = new Date().getMonth(); // 0-11
let calendarPeriodMode = "month"; // "month" | "week" | "day"
let selectedCalendarDate = toInputDate(new Date());

let cachedKarigors = null;
let cachedTasks = null;
let cachedPayments = null;

/**
 * মূল কারিগর স্ক্রিন রেন্ডার
 */
export async function renderKarigor(container, ctx, params = {}, options = {}) {
  const currentUser = getCurrentUser();
  const perms = getUserPermissions(currentUser);
  if (!perms.canAccessKarigor) {
    container.innerHTML = `
      <div class="page-head">
        <div>
          <h1 class="page-title">কারিগর ও কাজ</h1>
          <p class="page-sub">কারিগরদের কাজের অগ্রগতি ও মজুরি হিসাব</p>
        </div>
      </div>
      <div class="empty" style="padding:48px 16px;text-align:center">
        <div style="font-size:42px;margin-bottom:12px">🔒</div>
        <h2 style="font-size:18px;font-weight:700;color:var(--text-main)">অনুমতি সীমাবদ্ধ</h2>
        <p class="muted" style="max-width:400px;margin:8px auto 16px">
          আপনার আইডিতে (${esc(currentUser.name)} - ${getRoleNameBn(currentUser.role)}) কারিগর বিভাগ ব্যবহারের অনুমতি নেই।
        </p>
        <button class="btn btn-primary" onclick="window.location.hash='#/dashboard'">ড্যাশবোর্ডে ফিরে যান</button>
      </div>
    `;
    return;
  }

  if (params?.karigorId) {
    selectedKarigorId = params.karigorId;
    activeTab = "ledger";
  }

  let karigors, tasks, payments;
  if (options?.useCache && cachedKarigors && cachedTasks && cachedPayments) {
    karigors = cachedKarigors;
    tasks = cachedTasks;
    payments = cachedPayments;
  } else {
    [karigors, tasks, payments] = await Promise.all([
      listKarigors(),
      listKarigorTasks(),
      listKarigorPayments()
    ]);
    cachedKarigors = karigors;
    cachedTasks = tasks;
    cachedPayments = payments;
    if (ctx?.state?.data) {
      ctx.state.data.karigors = karigors;
      ctx.state.data.karigorTasks = tasks;
      ctx.state.data.karigorPayments = payments;
    }
  }

  const settings = ctx.state.settings || {};
  const cur = settings.currency || "৳";

  // ফিল্টার অনুযায়ী তারিখের ব্যাপ্তি বের করা
  const { fromDate, toDate, rangeLabel } = computeDateRange(dateFilterMode, customStartDate, customEndDate);

  // ফিল্টার করা টাস্ক ও পেমেন্ট
  const filteredTasks = tasks.filter((t) => {
    if (selectedKarigorId !== "all" && t.karigorId !== selectedKarigorId) return false;
    const taskDate = (t.completedAt || t.assignedAt || "").slice(0, 10);
    if (fromDate && taskDate < fromDate) return false;
    if (toDate && taskDate > toDate) return false;
    return true;
  });

  const filteredPayments = payments.filter((p) => {
    if (selectedKarigorId !== "all" && p.karigorId !== selectedKarigorId) return false;
    const payDate = (p.date || "").slice(0, 10);
    if (fromDate && payDate < fromDate) return false;
    if (toDate && payDate > toDate) return false;
    return true;
  });

  // চলতি বা অমীমাংসিত কাজ
  const allActiveTasks = tasks.filter((t) => t.status === "in_progress");

  // হিসাব সারসংক্ষেপ
  const currentKarigor = karigors.find((k) => k.id === selectedKarigorId);

  const opDue = selectedKarigorId !== "all"
    ? num(currentKarigor?.openingDue, 0)
    : karigors.reduce((s, k) => s + num(k.openingDue, 0), 0);

  const opAdv = selectedKarigorId !== "all"
    ? num(currentKarigor?.openingAdvance, 0)
    : karigors.reduce((s, k) => s + num(k.openingAdvance, 0), 0);

  const completedTasks = filteredTasks.filter((t) => t.status === "completed");
  const inProgressTasks = filteredTasks.filter((t) => t.status === "in_progress");
  const totalEarned = completedTasks.reduce((s, t) => s + num(t.totalBill || (t.rate * t.quantity)), 0);
  const totalAdvances = filteredPayments.reduce((s, p) => s + num(p.amount), 0);
  const netDue = (totalEarned + opDue) - (totalAdvances + opAdv);

  container.innerHTML = `
    <div class="view-header">
      <div class="header-main">
        <h1 class="view-title">✂️ কারিগর ও কাজের হিসাব</h1>
        <p class="view-sub">কারিগরদের কাজের দায়িত্ব দেওয়া, অগ্রগতি ট্র্যাকিং, মজুরি হিসাব ও বিল স্লিপ প্রিন্ট</p>
      </div>
      <div class="header-actions">
        <button class="btn btn-primary" id="btnBatchKarigorEntry" style="background:#D92338;border-color:#D92338;color:#fff;font-weight:700" title="সকল কারিগরের দৈনিক কাজ ও জমার হিসাব একসাথে এন্ট্রি করুন">
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><path d="M9 11l3 3L22 4"/><path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11"/></svg>
          📋 সবার দৈনিক হিসাব
        </button>
        <button class="btn btn-outline" id="btnNewKarigor">
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>
          নতুন কারিগর
        </button>
        <button class="btn btn-outline" id="btnDailyWork">
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="8" cy="8" r="6"/><path d="M18.09 10.37A6 6 0 1 1 10.34 18"/><path d="M7 6h1v4"/><path d="m16.71 13.88.7.71-2.82 2.82"/></svg>
          দৈনিক মোট কাজ
        </button>
        <button class="btn btn-outline" id="btnAssignWork">
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><line x1="19" y1="8" x2="19" y2="14"/><line x1="22" y1="11" x2="16" y2="11"/></svg>
          কাজ দায়িত্ব দিন
        </button>
        <button class="btn btn-outline" id="btnAddAdvance">
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect width="20" height="14" x="2" y="5" rx="2"/><line x1="2" x2="22" y1="10" y2="10"/></svg>
          অগ্রিম প্রদান
        </button>
      </div>
    </div>

    <!-- আধুনিক ট্যাব মেনু -->
    <div class="tabs" style="margin-bottom:16px">
      <button type="button" class="${activeTab === "roster" ? "active" : ""}" id="tabBtnRoster">
        👥 সকল কারিগর (${toBn(karigors.length)})
      </button>
      <button type="button" class="${activeTab === "ledger" ? "active" : ""}" id="tabBtnLedger">
        📊 কারিগর হিসাব ও স্লিপ
      </button>
      <button type="button" class="${activeTab === "calendar" ? "active" : ""}" id="tabBtnCalendar">
        📅 ক্যালেন্ডার হিসাব
      </button>
      <button type="button" class="${activeTab === "active" ? "active" : ""}" id="tabBtnActive">
        ⏳ চলমান কাজ (${toBn(allActiveTasks.length)})
      </button>
    </div>

    <div id="karigorTabContent">
      ${activeTab === "ledger" ? renderLedgerTab(karigors, currentKarigor, filteredTasks, filteredPayments, completedTasks, inProgressTasks, totalEarned, totalAdvances, netDue, cur, rangeLabel, fromDate, toDate, opDue, opAdv)
      : activeTab === "calendar" ? renderCalendarTab(karigors, selectedKarigorId, tasks, payments, cur)
        : activeTab === "roster" ? renderRosterTab(karigors, tasks, payments, cur)
          : renderActiveTab(allActiveTasks, cur)}
    </div>
  `;

  // ইভেন্ট বাইন্ডিং
  bindKarigorEvents(container, ctx, karigors, tasks, payments, settings);
}

/**
 * ট্যাব ১: কারিগর হিসাব ও স্লিপ প্রিন্ট
 */
function renderLedgerTab(karigors, currentKarigor, tasks, payments, completed, inProgress, totalEarned, totalAdvances, netDue, cur, rangeLabel, fromDate, toDate, opDue = 0, opAdv = 0) {
  // তারিখ অনুযায়ী কাজ দিলো ও টাকা নিলো পাশাপাশি সাজানো (ছবির ফরমেট অনুযায়ী)
  const getDateKey = (raw) => toInputDate(raw || new Date()) || "0000-00-00";
  const sortedTasks = [...tasks].sort((a, b) => {
    const da = getDateKey(a.completedAt || a.assignedAt || a.date || a.createdAt);
    const db = getDateKey(b.completedAt || b.assignedAt || b.date || b.createdAt);
    return da.localeCompare(db);
  });
  const sortedPayments = [...payments].sort((a, b) => {
    const da = getDateKey(a.date || a.createdAt);
    const db = getDateKey(b.date || b.createdAt);
    return da.localeCompare(db);
  });

  const dateMap = new Map();
  sortedTasks.forEach((t) => {
    const key = getDateKey(t.completedAt || t.assignedAt || t.date || t.createdAt);
    if (!dateMap.has(key)) dateMap.set(key, { tasks: [], payments: [] });
    dateMap.get(key).tasks.push(t);
  });
  sortedPayments.forEach((p) => {
    const key = getDateKey(p.date || p.createdAt);
    if (!dateMap.has(key)) dateMap.set(key, { tasks: [], payments: [] });
    dateMap.get(key).payments.push(p);
  });

  const pairedRows = [];
  Array.from(dateMap.keys()).sort((a, b) => a.localeCompare(b)).forEach((dKey) => {
    const bucket = dateMap.get(dKey);
    const maxLen = Math.max(bucket.tasks.length, bucket.payments.length);
    for (let i = 0; i < maxLen; i++) {
      pairedRows.push({
        dateKey: dKey,
        isSameDateRepeat: i > 0,
        task: bucket.tasks[i] || null,
        payment: bucket.payments[i] || null
      });
    }
  });

  const periodNet = totalEarned - totalAdvances;
  const jerBadgeHtml = opAdv > 0
    ? `<span style="background:var(--danger-bg);color:var(--danger);border:1px solid var(--danger-border);padding:4px 10px;border-radius:8px;font-weight:800;font-size:13px">জের: ${money(opAdv, cur)}</span>`
    : opDue > 0
      ? `<span style="background:var(--ok-bg);color:var(--ok);border:1px solid var(--ok);padding:4px 10px;border-radius:8px;font-weight:800;font-size:13px">পূর্বের পাওনা: ${money(opDue, cur)}</span>`
      : `<span style="background:var(--card-subtle);color:var(--text-main);border:1px solid var(--border);padding:4px 10px;border-radius:8px;font-weight:700;font-size:13px">জের: ০ ${cur}</span>`;

  return `
    <!-- ফিল্টার ও সিলেকশন বার -->
    <div class="card" style="margin-bottom:14px;padding:14px">
      <div style="display:flex;flex-wrap:wrap;gap:10px;align-items:center;justify-content:space-between;margin-bottom:10px">
        <div style="display:flex;flex-wrap:wrap;gap:10px;align-items:center;flex:1;min-width:240px">
          <div style="position:relative;flex:1;min-width:200px;max-width:300px">
            <input type="text" class="input" id="karigorSearchInput" value="${esc(karigorSearchQuery)}"
                   placeholder="🔍 কারিগর খুঁজুন (নাম বা ফোন)..."
                   style="height:36px;padding-right:30px;font-size:13px" />
            <button type="button" id="btnClearKarigorSearch" title="খোঁজা মুছুন"
                    style="position:absolute;right:6px;top:50%;transform:translateY(-50%);border:none;background:transparent;color:var(--ink-400);cursor:pointer;font-size:13px;padding:2px 4px;display:${karigorSearchQuery ? 'inline-flex' : 'none'}">✕</button>
          </div>

          <div style="display:flex;align-items:center;gap:6px">
            <label style="font-weight:700;font-size:13px;color:var(--text-main)">তারিখ:</label>
            <select class="select" id="dateFilterSelect" style="min-width:150px;max-width:200px">
              <option value="week" ${dateFilterMode === "week" ? "selected" : ""}>📅 এই সপ্তাহ (৭ দিন)</option>
              <option value="month" ${dateFilterMode === "month" ? "selected" : ""}>🗓️ চলতি মাস</option>
              <option value="last_month" ${dateFilterMode === "last_month" ? "selected" : ""}>🗓️ গত মাস</option>
              <option value="all" ${dateFilterMode === "all" ? "selected" : ""}>♾️ সব সময়</option>
              <option value="custom" ${dateFilterMode === "custom" ? "selected" : ""}>🛠️ কাস্টম রেঞ্জ</option>
            </select>
          </div>
        </div>

        <div style="display:flex;gap:8px;flex-wrap:wrap">
          ${selectedKarigorId !== "all" && currentKarigor?.phone ? `
            <button class="btn btn-outline" id="btnLedgerSendSms" style="color:#0f766e;font-weight:700" title="কারিগরকে স্ট্যাটাস / হিসাব SMS পাঠান">
              📱 স্ট্যাটাস SMS
            </button>
          ` : ""}
          ${selectedKarigorId !== "all" ? `
            <button class="btn btn-primary" id="btnPrintSlip">
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="6 9 6 2 18 2 18 9"/><path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"/><rect width="12" height="8" x="6" y="14"/></svg>
              হিসাব স্লিপ প্রিন্ট
            </button>
          ` : `
            <button class="btn btn-soft" id="btnPrintSlip" title="নির্দিষ্ট কারিগরের হিসাব স্লিপের জন্য কারিগর বেছে নিন">
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="6 9 6 2 18 2 18 9"/><path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"/><rect width="12" height="8" x="6" y="14"/></svg>
              হিসাব স্লিপ প্রিন্ট
            </button>
          `}
        </div>
      </div>

      <!-- দ্রুত কারিগর সিলেক্ট পিল/চিপস -->
      <div id="karigorPillBar" style="display:flex;flex-wrap:wrap;gap:6px;align-items:center;padding-top:8px;border-top:1px dashed var(--border)">
        <button type="button" class="karigor-pill-btn ${selectedKarigorId === "all" ? "is-active" : ""}"
                data-karigor-id="all" data-search="সকল কারিগর all"
                style="padding:5px 11px;border-radius:999px;font-size:12.5px;font-weight:700;cursor:pointer;border:1px solid ${selectedKarigorId === "all" ? "#0f766e" : "var(--border)"};background:${selectedKarigorId === "all" ? "#0f766e" : "var(--surface, #fff)"};color:${selectedKarigorId === "all" ? "#fff" : "var(--text-main)"};transition:all .15s">
          👥 সকল কারিগর
        </button>
        ${karigors.map((k) => {
    const isSel = selectedKarigorId === k.id;
    const searchAttr = `${k.name || ""} ${k.phone || ""}`.toLowerCase();
    const q = karigorSearchQuery.trim().toLowerCase();
    const hiddenStyle = q && !searchAttr.includes(q) && !isSel ? "display:none;" : "";
    return `
            <button type="button" class="karigor-pill-btn ${isSel ? "is-active" : ""}"
                    data-karigor-id="${esc(k.id)}" data-search="${esc(searchAttr)}"
                    title="${esc(k.name)}${k.phone ? ` (${formatPhone(k.phone)})` : ""}"
                    style="${hiddenStyle}padding:5px 11px;border-radius:999px;font-size:12.5px;font-weight:700;cursor:pointer;border:1px solid ${isSel ? "#0f766e" : "var(--border)"};background:${isSel ? "#0f766e" : "var(--surface, #fff)"};color:${isSel ? "#fff" : "var(--text-main)"};transition:all .15s">
              👤 ${esc(k.name)}
            </button>
          `;
  }).join("")}
      </div>

      ${dateFilterMode === "custom" ? `
        <div style="display:flex;gap:10px;align-items:center;margin-top:12px;padding-top:12px;border-top:1px dashed var(--border)">
          <span style="font-size:12.5px;font-weight:600">হতে:</span>
          <input type="date" class="input" id="customStartDate" value="${customStartDate}" style="max-width:145px;height:34px" />
          <span style="font-size:12.5px;font-weight:600">পর্যন্ত:</span>
          <input type="date" class="input" id="customEndDate" value="${customEndDate}" style="max-width:145px;height:34px" />
          <button class="btn btn-sm btn-primary" id="btnApplyCustomDate">প্রয়োগ করুন</button>
        </div>
      ` : ""}
    </div>

    <!-- পূর্বের পাওনা ও পূর্বের জের কলআউট (যদি থাকে) -->
    ${(opDue > 0 || opAdv > 0) ? `
      <div class="opening-balance-banner">
        <div class="opening-banner-icon">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><circle cx="12" cy="12" r="10"/><line x1="12" y1="16" x2="12" y2="12"/><line x1="12" y1="8" x2="12.01" y2="8"/></svg>
        </div>
        <div class="opening-banner-content">
          <span class="opening-banner-title">প্রারম্ভিক জের / পূর্বের হিসাব:</span>
          ${opDue > 0 ? `<span class="pill pill-green">পূর্বের পাওনা: <b>${money(opDue, cur)}</b></span>` : ""}
          ${opAdv > 0 ? `<span class="pill pill-amber">পূর্বের জের / অগ্রিম: <b>${money(opAdv, cur)}</b></span>` : ""}
          <span class="tiny muted">(নিট বকেয়া হিসাবে এই ব্যালেন্স সমন্বয় করা হয়েছে)</span>
        </div>
      </div>
    ` : ""}

    <!-- ৫টি আলাদা ও সুস্পষ্ট হিসাবের সারাংশ KPI কার্ডসমূহ -->
    <div class="kpi-grid">
      <!-- ১. কাজ সম্পন্ন -->
      <div class="kpi-card accent-emerald">
        <div class="kpi-card-header">
          <span class="kpi-label">কাজ সম্পন্ন</span>
          <div class="kpi-icon">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><polyline points="22 4 12 14.01 9 11.01"/></svg>
          </div>
        </div>
        <div class="kpi-val">${toBn(completed.length)} টি</div>
        <div class="kpi-sub">${rangeLabel}-এ সম্পন্ন</div>
      </div>

      <!-- ২. চলমান কাজ -->
      <div class="kpi-card accent-sky">
        <div class="kpi-card-header">
          <span class="kpi-label">চলমান কাজ</span>
          <div class="kpi-icon">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>
          </div>
        </div>
        <div class="kpi-val">${toBn(inProgress.length)} টি</div>
        <div class="kpi-sub">প্রক্রিয়াধীন কাজ</div>
      </div>

      <!-- ৩. মোট মজুরি বিল -->
      <div class="kpi-card accent-teal">
        <div class="kpi-card-header">
          <span class="kpi-label">মোট মজুরি বিল</span>
          <div class="kpi-icon">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><circle cx="8" cy="8" r="6"/><path d="M18.09 10.37A6 6 0 1 1 10.34 18"/></svg>
          </div>
        </div>
        <div class="kpi-val">${money(totalEarned + opDue, cur)}</div>
        <div class="kpi-sub">কাজ: ${money(totalEarned, cur)}${opDue > 0 ? ` + পূর্বের: ${money(opDue, cur)}` : ""}</div>
      </div>

      <!-- ৪. গৃহীত মোট অগ্রিম -->
      <div class="kpi-card accent-amber">
        <div class="kpi-card-header">
          <span class="kpi-label">গৃহীত মোট অগ্রিম</span>
          <div class="kpi-icon">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><rect width="20" height="14" x="2" y="5" rx="2"/><line x1="2" x2="22" y1="10" y2="10"/></svg>
          </div>
        </div>
        <div class="kpi-val">${money(totalAdvances + opAdv, cur)}</div>
        <div class="kpi-sub">উত্তোলন: ${money(totalAdvances, cur)}${opAdv > 0 ? ` + পূর্বের: ${money(opAdv, cur)}` : ""}</div>
      </div>

      <!-- ৫. নিট বকেয়া পাওনা -->
      <div class="kpi-card ${netDue >= 0 ? 'accent-rose' : 'accent-emerald'}">
        <div class="kpi-card-header">
          <span class="kpi-label">${netDue >= 0 ? 'নিট বকেয়া পাওনা' : 'অতিরিক্ত অগ্রিম নেওয়া'}</span>
          <div class="kpi-icon">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><circle cx="12" cy="12" r="10"/><path d="M16 8h-6a2 2 0 1 0 0 4h4a2 2 0 1 1 0 4H8"/><line x1="12" y1="6" x2="12" y2="8"/><line x1="12" y1="16" x2="12" y2="18"/></svg>
          </div>
        </div>
        <div class="kpi-val">${money(Math.abs(netDue), cur)}</div>
        <div class="kpi-sub font-semibold" style="color:${netDue >= 0 ? 'var(--danger)' : 'var(--success)'}">
          ${netDue >= 0 ? 'কারিগর পাবে' : 'দোকানদার পাবে'}
        </div>
      </div>
    </div>

    <!-- পাশাপাশি ছক: ক্রমিক | তারিখ | কাজ দিলো (৳) | টাকা নিলো (৳) এবং ডান কোনায় জের -->
    <div class="card" style="margin-bottom:16px">
      <div class="card-head" style="margin-bottom:10px;flex-wrap:wrap;gap:10px">
        <div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap">
          <span class="card-title">📒 কাজের ও টাকা নেওয়ার খাতা (${rangeLabel})</span>
          ${currentKarigor ? `<span style="background:#f0fdfa;color:#0f766e;border:1px solid #99f6e4;padding:3px 10px;border-radius:999px;font-size:12.5px;font-weight:800">👤 ${esc(currentKarigor.name)}</span>` : ""}
          <div style="display:flex;gap:6px;flex-wrap:wrap">
            <button class="btn btn-sm btn-outline" id="btnLedgerDailyWork">
              <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="8" cy="8" r="6"/><path d="M18.09 10.37A6 6 0 1 1 10.34 18"/></svg>
              দৈনিক মোট কাজ
            </button>
            <button class="btn btn-sm btn-soft" id="btnQuickAssign">
              <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>
              কাজ যোগ করুন
            </button>
            <button class="btn btn-sm btn-soft" id="btnQuickAdvance">➕ টাকা দিন</button>
            ${pairedRows.length ? `
              <button class="btn btn-sm ${ledgerSelecting ? "btn-primary" : "btn-outline"}" id="btnKarigorLedgerSelect" title="চেপে ধরেও সিলেক্ট করতে পারবেন">
                ${ledgerSelecting ? "✕ বাতিল" : "☑️ সিলেক্ট"}
              </button>
            ` : ""}
          </div>
        </div>
        <div style="display:flex;align-items:center;gap:8px;margin-left:auto">
          ${jerBadgeHtml}
        </div>
      </div>

      ${pairedRows.length === 0 ? `
        <div style="padding:24px 10px;text-align:center;color:var(--ink-400)">
          এই সময়সীমায় কোনো কাজ বা টাকা নেওয়ার রেকর্ড নেই।
        </div>
      ` : `
        ${ledgerSelecting ? `
          <div class="bulk-select-strip" style="margin-bottom:8px">
            <div style="display:flex;align-items:center;gap:10px">
              <button class="btn btn-sm btn-soft" id="btnKhataSelectAll">
                ${pairedRows.every((r) => selectedLedgerRows.has(`${r.task?.id || ""}|${r.payment?.id || ""}`)) ? "সব বাতিল করুন" : `সব সিলেক্ট (${toBn(pairedRows.length)})`}
              </button>
              <span class="tiny muted">নির্বাচিত: <b>${toBn(selectedLedgerRows.size)}</b>টি সারি</span>
            </div>
            <span class="tiny muted">💡 সারিতে ট্যাপ বা চেপে ধরে সিলেক্ট করুন</span>
          </div>
        ` : `<div class="tiny muted" style="margin:0 0 8px 2px">💡 একাধিক এন্ট্রি মুছতে সারিতে চেপে ধরুন (Long press) অথবা "☑️ সিলেক্ট" চাপুন</div>`}
        <div class="table-wrap">
          <table class="table" style="font-size:13px">
            <thead>
              <tr>
                ${ledgerSelecting ? `<th style="width:34px;text-align:center"><input type="checkbox" class="bulk-checkbox" id="ledgerKhataThAll" ${pairedRows.length > 0 && pairedRows.every((r) => selectedLedgerRows.has(`${r.task?.id || ""}|${r.payment?.id || ""}`)) ? "checked" : ""} /></th>` : ""}
                <th style="width:46px;text-align:center">ক্র. (Sl)</th>
                <th style="width:110px">তারিখ</th>
                <th>কারিগর</th>
                <th style="text-align:right">কাজ দিলো (${cur})</th>
                <th style="text-align:right">টাকা নিলো (${cur})</th>
              </tr>
            </thead>
            <tbody>
              ${pairedRows.map((row, idx) => {
    const t = row.task;
    const p = row.payment;
    const isDone = t?.status === "completed";
    const taskAmt = t ? num(t.totalBill || t.rate, 0) : 0;
    const payAmt = p ? num(p.amount, 0) : 0;
    const rowKarigorName = t?.karigorName || p?.karigorName || currentKarigor?.name || "—";
    const khataKey = `${t?.id || ""}|${p?.id || ""}`;
    const isRowSel = selectedLedgerRows.has(khataKey);

    const taskMetaParts = [];
    if (t?.orderNo) taskMetaParts.push(`#${toBn(t.orderNo)}`);
    if (t?.itemName && t.itemName !== "দৈনিক কাজ" && t.itemName !== "সারাদিনের মোট কাজ") taskMetaParts.push(esc(t.itemName));
    if (t?.note && t.note !== "দৈনিক কাজ এন্ট্রি" && t.note !== "সারাদিনের কাজের বিল") taskMetaParts.push(esc(t.note));
    const taskMeta = taskMetaParts.join(" · ");

    const payMetaParts = [];
    if (p?.method && p.method !== "ক্যাশ") payMetaParts.push(esc(p.method));
    if (p?.note && p.note !== "দৈনিক নগদ গ্রহণ") payMetaParts.push(esc(p.note));
    const payMeta = payMetaParts.join(" · ");

    return `
                <tr data-khata-key="${esc(khataKey)}" class="${isRowSel ? "bulk-selected" : ""}" style="cursor:pointer">
                  ${ledgerSelecting ? `<td style="text-align:center"><input type="checkbox" class="bulk-checkbox ledger-khata-chk" data-khata-chk="${esc(khataKey)}" ${isRowSel ? "checked" : ""} /></td>` : ""}
                  <td style="text-align:center;font-weight:700">${toBn(idx + 1)}</td>
                  <td style="white-space:nowrap;font-weight:700;color:#0f766e">
                    ${row.isSameDateRepeat ? `<span style="color:var(--text-muted);padding-left:16px">,,</span>` : formatDateShort(row.dateKey)}
                  </td>
                  <td style="font-weight:700;color:var(--text-main)">
                    <span style="display:inline-flex;align-items:center;gap:5px">👤 ${esc(rowKarigorName)}</span>
                  </td>
                  <td style="text-align:right">
                    ${t ? `
                      <div style="display:inline-flex;align-items:center;gap:6px;justify-content:flex-end;flex-wrap:wrap">
                        ${!isDone ? `<span class="pill pill-amber" style="font-size:10.5px;padding:1px 6px">⏳ চলমান</span>` : ""}
                        <b style="font-size:14px;color:${isDone ? 'var(--text-main)' : 'var(--warn)'}">${money(taskAmt, cur)}</b>
                        ${!isDone ? `<button class="btn btn-xs btn-primary" data-complete-task="${t.id}" title="কাজ সম্পন্ন হিসেবে মার্ক করুন" style="padding:2px 6px;font-size:11px">✅ জমা</button>` : ""}
                        <button class="btn btn-xs btn-ghost" data-delete-task="${t.id}" title="কাজটি মুছুন" style="color:#dc2626;padding:2px 5px">🗑️</button>
                      </div>
                      ${taskMeta ? `<div class="tiny muted">${taskMeta}</div>` : ""}
                    ` : `<span class="muted">—</span>`}
                  </td>
                  <td style="text-align:right">
                    ${p ? `
                      <div style="display:inline-flex;align-items:center;gap:6px;justify-content:flex-end;flex-wrap:wrap">
                        <b style="font-size:14px;color:#dc2626">${money(payAmt, cur)}</b>
                        <button class="btn btn-xs btn-ghost" data-delete-payment="${p.id}" title="লেনদেনটি মুছুন" style="color:#dc2626;padding:2px 5px">🗑️</button>
                      </div>
                      ${payMeta ? `<div class="tiny muted">${payMeta}</div>` : ""}
                    ` : `<span class="muted">—</span>`}
                  </td>
                </tr>
                `;
  }).join("")}
            </tbody>
            <tfoot>
              <tr style="background:var(--card-subtle);border-top:2px solid var(--primary)">
                <td colspan="${ledgerSelecting ? 4 : 3}" style="font-weight:800;color:var(--primary)">মোট হিসাব</td>
                <td style="text-align:right;font-weight:900;font-size:14.5px;color:var(--text-main)">${money(totalEarned, cur)}</td>
                <td style="text-align:right;font-weight:900;font-size:14.5px;color:var(--danger)">${money(totalAdvances, cur)}</td>
              </tr>
            </tfoot>
          </table>
        </div>

        <!-- নিচের হিসাব সারসংক্ষেপ -->
        <div style="display:flex;justify-content:flex-end;margin-top:12px">
          <div style="min-width:260px;background:var(--slate-50,#f8fafc);border:1px solid var(--border);border-radius:10px;padding:10px 14px;font-size:13px;display:flex;flex-direction:column;gap:4px">
            <div style="display:flex;justify-content:space-between"><span>মোট কাজ:</span><b>${money(totalEarned, cur)}</b></div>
            <div style="display:flex;justify-content:space-between"><span>মোট টাকা নিলো:</span><b style="color:#dc2626">-${money(totalAdvances, cur)}</b></div>
            <div style="display:flex;justify-content:space-between;border-top:1px dashed var(--border);padding-top:4px;color:#0f766e">
              <span>কাজ বাবদ পাবে:</span>
              <b>${periodNet >= 0 ? money(periodNet, cur) : `-${money(Math.abs(periodNet), cur)}`}</b>
            </div>
            ${opDue > 0 ? `<div style="display:flex;justify-content:space-between;color:#0f766e"><span>পূর্বের পাওনা (+):</span><b>+${money(opDue, cur)}</b></div>` : ""}
            ${opAdv > 0 ? `<div style="display:flex;justify-content:space-between;color:#dc2626"><span>পূর্বের জের (-):</span><b>-${money(opAdv, cur)}</b></div>` : ""}
            <div style="display:flex;justify-content:space-between;border-top:2px solid #0f766e;padding-top:6px;margin-top:2px;font-size:14.5px;font-weight:900;color:${netDue >= 0 ? '#0f766e' : '#dc2626'}">
              <span>${netDue >= 0 ? "চূড়ান্ত পাওনা:" : "নতুন জের:"}</span>
              <span>${money(Math.abs(netDue), cur)}</span>
            </div>
          </div>
        </div>
      `}
      ${ledgerSelecting && selectedLedgerRows.size > 0 ? `
        <div class="bulk-bar" id="karigorLedgerBulkBar">
          <div class="count-info">
            <span>☑️</span>
            <span>${toBn(selectedLedgerRows.size)}টি সারি নির্বাচিত</span>
          </div>
          <div class="actions">
            <button class="btn btn-sm btn-danger" id="btnKhataBulkDelete">🗑️ নির্বাচিত মুছুন</button>
            <button class="btn btn-sm btn-ghost" id="btnKhataBulkCancel" style="color:#fff" title="বাতিল">✕</button>
          </div>
        </div>
      ` : ""}
    </div>
  `;
}

/**
 * ট্যাব: কারিগরের ক্যালেন্ডার ও দৈনিক হিসাব ভিউ
 */
function renderCalendarTab(karigors, selectedKId, tasks, payments, cur) {
  if (!karigors.length) {
    return `
      <div class="card" style="padding:32px 14px;text-align:center">
        <div style="font-size:42px;margin-bottom:8px">🧑‍🔧</div>
        <h3>কোনো কারিগর যোগ করা হয়নি</h3>
        <p class="sub" style="margin-bottom:14px">ক্যালেন্ডার হিসাব দেখতে আগে অন্তত একজন কারিগর যুক্ত করুন।</p>
        <button class="btn btn-primary" id="btnEmptyNewKarigor">➕ কারিগর যোগ করুন</button>
      </div>
    `;
  }

  // নির্বাচিত কারিগর
  const targetKId = selectedKId !== "all" ? selectedKId : (karigors[0]?.id || "all");
  const targetK = karigors.find((k) => k.id === targetKId);

  // তারিখ ভিত্তিক কাজের ও উত্তোলনের হিসাব মানচিত্র
  const dailyMap = {};
  tasks.forEach((t) => {
    if (targetKId !== "all" && t.karigorId !== targetKId) return;
    const d = (t.completedAt || t.assignedAt || t.createdAt || "").slice(0, 10);
    if (!d) return;
    if (!dailyMap[d]) dailyMap[d] = { work: 0, advance: 0, tasks: [], payments: [] };
    dailyMap[d].work += num(t.totalBill || (t.rate * t.quantity));
    dailyMap[d].tasks.push(t);
  });

  payments.forEach((p) => {
    if (targetKId !== "all" && p.karigorId !== targetKId) return;
    const d = (p.date || p.createdAt || "").slice(0, 10);
    if (!d) return;
    if (!dailyMap[d]) dailyMap[d] = { work: 0, advance: 0, tasks: [], payments: [] };
    dailyMap[d].advance += num(p.amount);
    dailyMap[d].payments.push(p);
  });

  const todayStr = toInputDate(new Date());

  // মাস হিসাব
  const firstDay = new Date(calendarYear, calendarMonth, 1);
  const lastDayNum = new Date(calendarYear, calendarMonth + 1, 0).getDate();
  const monthStartStr = `${calendarYear}-${String(calendarMonth + 1).padStart(2, "0")}-01`;
  const monthEndStr = `${calendarYear}-${String(calendarMonth + 1).padStart(2, "0")}-${String(lastDayNum).padStart(2, "0")}`;

  // সপ্তাহ হিসাব (শনিবার হতে শুক্রবার)
  const curD = asDate(selectedCalendarDate) || new Date();
  const dayOfWeek = curD.getDay(); // 0=Sun, 6=Sat
  const distFromSat = (dayOfWeek + 1) % 7;
  const satDate = new Date(curD);
  satDate.setDate(curD.getDate() - distFromSat);
  const friDate = new Date(satDate);
  friDate.setDate(satDate.getDate() + 6);
  const weekStartStr = toInputDate(satDate);
  const weekEndStr = toInputDate(friDate);

  // সক্রিয় মোডের সময়কাল ও লেবেল
  let periodLabel = "";
  let periodStart = "";
  let periodEnd = "";
  if (calendarPeriodMode === "month") {
    periodLabel = `চলতি মাস (${BN_MONTHS[calendarMonth]} ${toBn(calendarYear)})`;
    periodStart = monthStartStr;
    periodEnd = monthEndStr;
  } else if (calendarPeriodMode === "week") {
    periodLabel = `এই সপ্তাহ (${formatDateShort(weekStartStr)} হতে ${formatDateShort(weekEndStr)})`;
    periodStart = weekStartStr;
    periodEnd = weekEndStr;
  } else {
    periodLabel = `আজ / দিন (${formatDate(selectedCalendarDate)})`;
    periodStart = selectedCalendarDate;
    periodEnd = selectedCalendarDate;
  }

  // সময়কালের মোট সমষ্টি (ওই দিনে বা ওই সপ্তাহে বা ওই মাসে)
  let periodEarned = 0;
  let periodAdvances = 0;
  let periodTaskCount = 0;
  let periodPayCount = 0;

  const opDue = targetKId !== "all" ? num(targetK?.openingDue, 0) : karigors.reduce((s, k) => s + num(k.openingDue, 0), 0);
  const opAdv = targetKId !== "all" ? num(targetK?.openingAdvance, 0) : karigors.reduce((s, k) => s + num(k.openingAdvance, 0), 0);

  Object.entries(dailyMap).forEach(([dStr, data]) => {
    if (dStr >= periodStart && dStr <= periodEnd) {
      periodEarned += data.work;
      periodAdvances += data.advance;
      periodTaskCount += data.tasks.length;
      periodPayCount += data.payments.length;
    }
  });
  const periodNet = periodEarned - periodAdvances;

  // নেভিগেশন টাইটেল
  const navTitle = calendarPeriodMode === "month"
    ? `${BN_MONTHS[calendarMonth]} ${toBn(calendarYear)}`
    : calendarPeriodMode === "week"
      ? `${formatDateShort(weekStartStr)} – ${formatDateShort(weekEndStr)}`
      : formatDate(selectedCalendarDate);

  // ১. ক্যালেন্ডার গ্রিড এইচটিএমএল (মাসিক মোডের জন্য)
  const weekdayNames = ["শনিবার", "রবিবার", "সোমবার", "মঙ্গলবার", "বুধবার", "বৃহস্পতিবার", "শুক্রবার"];
  const firstDayDow = firstDay.getDay(); // 0=Sun, 6=Sat
  const emptyOffset = (firstDayDow + 1) % 7;

  let monthGridHtml = "";
  if (calendarPeriodMode === "month") {
    const cells = [];
    for (let i = 0; i < emptyOffset; i++) {
      cells.push(`<div class="cal-cell empty"></div>`);
    }
    for (let d = 1; d <= lastDayNum; d++) {
      const dStr = `${calendarYear}-${String(calendarMonth + 1).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
      const dayData = dailyMap[dStr] || { work: 0, advance: 0, tasks: [], payments: [] };
      const isToday = dStr === todayStr;
      const isSelected = dStr === selectedCalendarDate;
      const dNet = dayData.work - dayData.advance;

      cells.push(`
        <div class="cal-cell ${isToday ? 'today' : ''} ${isSelected ? 'selected' : ''}" data-cal-date="${dStr}" tabindex="0" role="button">
          <div class="cal-cell-header">
            <span class="cal-day-num">${toBn(d)}</span>
            ${isToday ? `<span class="pill pill-green" style="font-size:10px;padding:0 4px">আজ</span>` : ''}
          </div>
          <div style="display:flex;flex-direction:column;gap:1px">
            ${dayData.work > 0 ? `<div class="cal-badge-work" title="কাজের মজুরি: ${money(dayData.work, cur)}">🟢 কাজ: ৳${toBn(dayData.work)}</div>` : ''}
            ${dayData.advance > 0 ? `<div class="cal-badge-pay" title="গৃহীত অগ্রিম/জমা: ${money(dayData.advance, cur)}">🔴 জমা: ৳${toBn(dayData.advance)}</div>` : ''}
          </div>
          ${(dayData.work > 0 || dayData.advance > 0) ? `
            <div class="cal-badge-net" style="color:${dNet >= 0 ? '#059669' : '#dc2626'}">
              ${dNet >= 0 ? '+' : ''}${money(dNet, cur)}
            </div>
          ` : ''}
        </div>
      `);
    }

    monthGridHtml = `
      <div class="cal-grid">
        ${weekdayNames.map((w, idx) => `
          <div class="cal-weekday ${idx === 6 ? 'friday' : ''}">
            <span>${w}</span>
          </div>
        `).join("")}
        ${cells.join("")}
      </div>
    `;
  }

  // ২. সাপ্তাহিক ভিউ এইচটিএমএল
  let weekViewHtml = "";
  if (calendarPeriodMode === "week") {
    const dayCards = [];
    for (let i = 0; i < 7; i++) {
      const dayD = new Date(satDate);
      dayD.setDate(satDate.getDate() + i);
      const dStr = toInputDate(dayD);
      const dayData = dailyMap[dStr] || { work: 0, advance: 0, tasks: [], payments: [] };
      const isToday = dStr === todayStr;
      const isSelected = dStr === selectedCalendarDate;
      const dNet = dayData.work - dayData.advance;
      const dowName = BN_WEEKDAYS[dayD.getDay()];

      dayCards.push(`
        <div class="card ${isToday ? 'today' : ''}" style="padding:10px;border-top:3px solid ${isToday ? '#0f766e' : isSelected ? '#2563eb' : '#cbd5e1'};background:${isSelected ? '#f0fdfa' : '#fff'};cursor:pointer" data-cal-date="${dStr}">
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px">
            <div>
              <strong style="font-size:13.5px">${dowName}</strong>
              <div class="tiny muted">${formatDateShort(dStr)}</div>
            </div>
            ${isToday ? `<span class="pill pill-green" style="font-size:11px">আজ</span>` : ''}
          </div>

          <div style="display:flex;flex-direction:column;gap:3px;margin:8px 0;background:var(--card-subtle);padding:6px;border-radius:6px;font-size:12px">
            <div style="display:flex;justify-content:space-between">
              <span class="muted">কাজ:</span>
              <b style="color:#059669">${money(dayData.work, cur)}</b>
            </div>
            <div style="display:flex;justify-content:space-between">
              <span class="muted">অগ্রিম:</span>
              <b style="color:#dc2626">-${money(dayData.advance, cur)}</b>
            </div>
            <div style="display:flex;justify-content:space-between;border-top:1px dashed #cbd5e1;padding-top:2px">
              <span class="muted">নিট:</span>
              <b style="color:${dNet >= 0 ? '#059669' : '#dc2626'}">${money(dNet, cur)}</b>
            </div>
          </div>

          <div style="display:flex;gap:4px">
            <button class="btn btn-sm btn-soft" style="flex:1;font-size:11px;padding:3px 4px" data-cal-add-work="${dStr}">
              ➕ কাজ
            </button>
            <button class="btn btn-sm btn-soft" style="flex:1;font-size:11px;padding:3px 4px" data-cal-add-advance="${dStr}">
              💸 অগ্রিম
            </button>
          </div>
        </div>
      `);
    }

    weekViewHtml = `
      <div style="display:grid;grid-template-columns:repeat(auto-fit, minmax(135px, 1fr));gap:8px">
        ${dayCards.join("")}
      </div>
    `;
  }

  // ৩. নির্বাচিত দিনের বিস্তারিত হিসাব প্যানেল (Day Detail Panel)
  const selInfo = dailyMap[selectedCalendarDate] || { work: 0, advance: 0, tasks: [], payments: [] };
  const selNet = selInfo.work - selInfo.advance;

  const dayDetailHtml = `
    <div class="card" style="margin-top:14px;border:1px solid var(--border);background:var(--card)">
      <div style="display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:8px;margin-bottom:12px;padding-bottom:10px;border-bottom:1px solid var(--border)">
        <div>
          <h3 style="font-size:16px;font-weight:800;color:var(--primary);margin-bottom:2px">
            📅 ${formatDate(selectedCalendarDate)} — এই দিনের বিস্তারিত খাতা
          </h3>
          <div class="tiny muted">
            ${targetK ? `কারিগর: <b>${esc(targetK.name)}</b>` : 'সকল কারিগরের হিসাব'}
          </div>
        </div>
        <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap">
          <span class="pill pill-green" style="font-size:12px">🟢 মোট কাজ: ${money(selInfo.work, cur)}</span>
          <span class="pill pill-danger" style="font-size:12px">🔴 মোট অগ্রিম: ${money(selInfo.advance, cur)}</span>
          <span class="pill pill-teal" style="font-size:12px">⚖️ নিট: ${money(selNet, cur)}</span>
          <button class="btn btn-sm btn-primary" data-cal-add-work="${selectedCalendarDate}">➕ এই দিনে কাজ লিখুন</button>
          <button class="btn btn-sm btn-soft" data-cal-add-advance="${selectedCalendarDate}">💸 অগ্রিম দিন</button>
        </div>
      </div>

      <div style="display:grid;grid-template-columns:repeat(auto-fit, minmax(280px, 1fr));gap:12px">
        <!-- ১. কাজের তালিকা -->
        <div style="background:var(--card-subtle);border:1px solid var(--border);border-radius:8px;padding:10px">
          <div style="font-weight:700;font-size:13px;color:var(--primary);margin-bottom:8px;display:flex;justify-content:space-between">
            <span>🧵 কাজের এন্ট্রি (${toBn(selInfo.tasks.length)}টি)</span>
            <span style="color:var(--ok)">${money(selInfo.work, cur)}</span>
          </div>
          ${selInfo.tasks.length === 0 ? `
            <div class="tiny muted" style="padding:16px 0;text-align:center">
              এই দিনে কোনো কাজের রেকর্ড নেই।
            </div>
          ` : `
            <div style="display:flex;flex-direction:column;gap:6px">
              ${selInfo.tasks.map((t) => `
                <div style="display:flex;justify-content:space-between;align-items:center;padding:6px 8px;background:var(--card);border:1px solid var(--border);border-radius:6px;font-size:12px">
                  <div>
                    <div style="font-weight:700">
                      ${t.orderNo ? `<span style="color:var(--primary)">#${toBn(t.orderNo)}</span> · ` : ''}${esc(t.itemName || 'সারাদিনের কাজ')}
                    </div>
                    <div class="tiny muted">
                      ${esc(t.karigorName)} · ${esc(t.workType || 'কাজ')}${t.note ? ` · "${esc(t.note)}"` : ''}
                    </div>
                  </div>
                  <div style="display:flex;align-items:center;gap:6px">
                    <b style="color:var(--ok)">${money(t.totalBill || t.rate, cur)}</b>
                    <button class="btn btn-sm btn-ghost" data-delete-task="${t.id}" style="color:var(--danger);padding:1px 4px" title="মুছুন">🗑️</button>
                  </div>
                </div>
              `).join("")}
            </div>
          `}
        </div>

        <!-- ২. অগ্রিম ও পরিশোধের তালিকা -->
        <div style="background:var(--card-subtle);border:1px solid var(--border);border-radius:8px;padding:10px">
          <div style="font-weight:700;font-size:13px;color:#dc2626;margin-bottom:8px;display:flex;justify-content:space-between">
            <span>💸 গৃহীত টাকা / অগ্রিম (${toBn(selInfo.payments.length)}টি)</span>
            <span style="color:#dc2626">-${money(selInfo.advance, cur)}</span>
          </div>
          ${selInfo.payments.length === 0 ? `
            <div class="tiny muted" style="padding:16px 0;text-align:center">
              এই দিনে কোনো টাকা নেওয়া হয়নি।
            </div>
          ` : `
            <div style="display:flex;flex-direction:column;gap:6px">
              ${selInfo.payments.map((p) => `
                <div style="display:flex;justify-content:space-between;align-items:center;padding:6px 8px;background:#fef2f2;border-radius:6px;font-size:12px">
                  <div>
                    <div style="font-weight:700;color:#991b1b">
                      ${esc(p.karigorName)} · ${p.type === 'settlement' ? 'বিল পরিশোধ' : 'অগ্রিম'}
                    </div>
                    <div class="tiny muted">
                      ${esc(p.method || 'ক্যাশ')}${p.note ? ` · "${esc(p.note)}"` : ''}
                    </div>
                  </div>
                  <div style="display:flex;align-items:center;gap:6px">
                    <b style="color:#dc2626">-${money(p.amount, cur)}</b>
                    <button class="btn btn-sm btn-ghost" data-delete-payment="${p.id}" style="color:#dc2626;padding:1px 4px" title="মুছুন">🗑️</button>
                  </div>
                </div>
              `).join("")}
            </div>
          `}
        </div>
      </div>
    </div>
  `;

  return `
    <div class="karigor-cal-container">
      <!-- ফিল্টার, কারিগর সিলেকশন ও নেভিগেশন বার -->
      <div class="card" style="padding:12px;margin-bottom:12px">
        <div style="display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:10px">
          <!-- কারিগর নির্বাচন -->
          <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap">
            <label style="font-weight:700;font-size:13px">কারিগর:</label>
            <select class="select" id="calKarigorSelect" style="max-width:210px;font-weight:700">
              <option value="all" ${targetKId === "all" ? "selected" : ""}>👥 সকল কারিগর (একত্রে)</option>
              ${karigors.map((k) => `
                <option value="${esc(k.id)}" ${targetKId === k.id ? "selected" : ""}>
                  ${esc(k.name)} (${k.phone ? formatPhone(k.phone) : "ফোন নেই"})
                </option>
              `).join("")}
            </select>

            <!-- সময়কাল মোড সিলেক্টর -->
            <div style="display:flex;background:#e2e8f0;padding:2px;border-radius:8px;gap:2px">
              <button type="button" class="btn btn-sm ${calendarPeriodMode === "month" ? "btn-primary" : "btn-ghost"}" id="calModeMonth" style="padding:4px 9px;font-size:12px">
                🗓️ মাস
              </button>
              <button type="button" class="btn btn-sm ${calendarPeriodMode === "week" ? "btn-primary" : "btn-ghost"}" id="calModeWeek" style="padding:4px 9px;font-size:12px">
                📅 সপ্তাহ
              </button>
              <button type="button" class="btn btn-sm ${calendarPeriodMode === "day" ? "btn-primary" : "btn-ghost"}" id="calModeDay" style="padding:4px 9px;font-size:12px">
                📍 দিন
              </button>
            </div>
          </div>

          <!-- নেভিগেশন (পূর্ববর্তী, পরবর্তী, আজ) -->
          <div style="display:flex;align-items:center;gap:6px">
            <button class="btn btn-sm btn-soft" id="calBtnPrev" title="পূর্ববর্তী">◀</button>
            <strong style="font-size:14px;min-width:140px;text-align:center;color:#0f766e">${navTitle}</strong>
            <button class="btn btn-sm btn-soft" id="calBtnNext" title="পরবর্তী">▶</button>
            <button class="btn btn-sm btn-ghost" id="calBtnToday">আজ</button>
          </div>

          <!-- দ্রুত অ্যাকশন বাটন -->
          <div style="display:flex;gap:6px">
            <button class="btn btn-sm btn-primary" id="calBtnAddWork">
              💰 দৈনিক কাজ যোগ
            </button>
            <button class="btn btn-sm btn-soft" id="calBtnAddAdvance">
              💸 অগ্রিম দিন
            </button>
          </div>
        </div>
      </div>

      <!-- পূর্বের পাওনা ও পূর্বের জের (যদি থাকে) -->
      ${(opDue > 0 || opAdv > 0) ? `
        <div style="display:flex;flex-wrap:wrap;gap:8px;background:#f8fafc;border:1px solid #cbd5e1;border-radius:8px;padding:6px 10px;margin-bottom:10px;font-size:12px;align-items:center">
          <span style="font-weight:700;color:#0f766e">📌 প্রারম্ভিক হিসাব:</span>
          ${opDue > 0 ? `<span class="pill pill-green">পূর্বের পাওনা: <b>${money(opDue, cur)}</b></span>` : ""}
          ${opAdv > 0 ? `<span class="pill pill-amber">পূর্বের জের: <b>${money(opAdv, cur)}</b></span>` : ""}
        </div>
      ` : ""}

      <!-- সময়কালের মোট সারাংশ KPIs (ওই দিনে বা ওই সপ্তাহে বা ওই মাসে) -->
      <div class="kpi-grid" style="grid-template-columns:repeat(auto-fit, minmax(140px, 1fr));gap:8px;margin-bottom:12px">
        <div class="kpi-card" style="border-left:4px solid #10b981">
          <div class="kpi-label">মোট কাজের মজুরি (${periodLabel})</div>
          <div class="kpi-val" style="color:#10b981">${money(periodEarned, cur)}</div>
          <div class="tiny muted">${toBn(periodTaskCount)}টি কাজের এন্ট্রি</div>
        </div>
        <div class="kpi-card" style="border-left:4px solid #ef4444">
          <div class="kpi-label">গৃহীত টাকা / অগ্রিম (${periodLabel})</div>
          <div class="kpi-val" style="color:#ef4444">-${money(periodAdvances, cur)}</div>
          <div class="tiny muted">${toBn(periodPayCount)} বার টাকা নিয়েছে</div>
        </div>
        <div class="kpi-card" style="border-left:4px solid ${periodNet >= 0 ? '#0f766e' : '#dc2626'};background:${periodNet >= 0 ? '#f0fdfa' : '#fef2f2'}">
          <div class="kpi-label">${periodNet >= 0 ? 'নিট পাওনা বকেয়া' : 'অতিরিক্ত অগ্রিম নেওয়া'}</div>
          <div class="kpi-val" style="color:${periodNet >= 0 ? '#0f766e' : '#dc2626'}">${money(Math.abs(periodNet), cur)}</div>
          <div class="tiny font-semibold">${periodNet >= 0 ? 'কারিগর পাবে' : 'দোকানদার পাবে'}</div>
        </div>
      </div>

      <!-- মূল ক্যালেন্ডার গ্রিড অথবা সাপ্তাহিক/দৈনিক ভিউ -->
      <div class="card" style="padding:12px">
        ${calendarPeriodMode === "month" ? monthGridHtml
      : calendarPeriodMode === "week" ? weekViewHtml
        : `
            <div style="text-align:center;padding:12px">
              <span style="font-weight:700;font-size:14px">তারিখ পরিবর্তন করুন: </span>
              <input type="date" class="input" id="calDirectDatePicker" value="${selectedCalendarDate}" style="max-width:160px;display:inline-block;margin-left:6px" />
            </div>
          `}
      </div>

      <!-- নির্বাচিত তারিখের বিস্তারিত খাতা -->
      ${dayDetailHtml}
    </div>
  `;
}

/**
 * ট্যাব ২: কারিগর রোস্টার ও প্রোফাইল
 */
function renderRosterTab(karigors, allTasks, allPayments, cur) {
  if (!karigors.length) {
    return `
      <div class="card" style="padding:32px 14px;text-align:center">
        <div style="font-size:42px;margin-bottom:8px">🧑‍🔧</div>
        <h3>কোনো কারিগর যোগ করা হয়নি</h3>
        <p class="sub" style="margin-bottom:14px">আপনার দোকানের কারিগরদের নাম ও কাজের রেট সেট করে যুক্ত করুন।</p>
        <button class="btn btn-primary" id="btnEmptyNewKarigor">➕ প্রথম কারিগর যোগ করুন</button>
      </div>
    `;
  }

  return `
    <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px;flex-wrap:wrap;gap:8px">
      <div style="font-size:13px;color:var(--text-muted)">মোট <b>${toBn(karigors.length)} জন</b> কারিগর নিবন্ধিত রয়েছে। <span class="tiny">💡 কার্ড চেপে ধরেও সিলেক্ট করতে পারবেন</span></div>
      <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap">
        <button class="btn btn-sm ${rosterSelecting ? "btn-primary" : "btn-outline"}" id="btnRosterSelect">
          ${rosterSelecting ? "✕ বাতিল" : "☑️ সিলেক্ট"}
        </button>
        <button class="btn btn-sm btn-primary" id="rosterBtnBatchEntry" style="background:#D92338;border-color:#D92338;font-weight:700">
          📋 সবার দৈনিক হিসাব একসাথে এন্ট্রি
        </button>
      </div>
    </div>
    ${rosterSelecting ? `
      <div class="bulk-select-strip">
        <div style="display:flex;align-items:center;gap:10px">
          <button class="btn btn-sm btn-soft" id="btnRosterSelectAll">
            ${karigors.every((k) => selectedRosterIds.has(k.id)) ? "সব বাতিল করুন" : `সব সিলেক্ট (${toBn(karigors.length)})`}
          </button>
          <span class="tiny muted">নির্বাচিত: <b>${toBn(selectedRosterIds.size)}</b> জন</span>
        </div>
        <span class="tiny muted">💡 কার্ডে ট্যাপ করে সিলেক্ট করুন</span>
      </div>
    ` : ""}
    <div style="display:grid;grid-template-columns:repeat(auto-fill, minmax(290px, 1fr));gap:12px">
      ${karigors.map((k) => {
    const kTasks = allTasks.filter((t) => t.karigorId === k.id);
    const kDone = kTasks.filter((t) => t.status === "completed");
    const kActive = kTasks.filter((t) => t.status === "in_progress");
    const kPays = allPayments.filter((p) => p.karigorId === k.id);

    const opDue = num(k.openingDue, 0);
    const opAdv = num(k.openingAdvance, 0);
    const earned = kDone.reduce((s, t) => s + num(t.totalBill || (t.rate * t.quantity)), 0);
    const adv = kPays.reduce((s, p) => s + num(p.amount), 0);
    const due = (earned + opDue) - (adv + opAdv);

    const ratesObj = k.rates || {};
    const rateEntries = Object.entries(ratesObj).filter(([_, r]) => num(r) > 0);
    const isSel = selectedRosterIds.has(k.id);

    return `
          <div class="card roster-card ${isSel ? "bulk-selected" : ""}" data-karigor-id="${esc(k.id)}">
            <div>
              <div class="roster-card-header">
                <div class="roster-worker-info">
                  ${rosterSelecting ? `<input type="checkbox" class="bulk-checkbox roster-chk" data-roster-chk="${esc(k.id)}" ${isSel ? "checked" : ""} />` : ""}
                  <div class="worker-avatar">${esc((k.name || "ক").charAt(0))}</div>
                  <div>
                    <h3 class="worker-name">${esc(k.name)}</h3>
                    <div class="worker-phone">
                      <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z"/></svg>
                      <span>${k.phone ? formatPhone(k.phone) : "ফোন নেই"}</span>
                    </div>
                  </div>
                </div>
                <div style="display:flex;align-items:center;gap:4px">
                  <span class="pill ${k.status === 'inactive' ? 'pill-danger' : 'pill-green'}">
                    ${k.status === 'inactive' ? 'নিষ্ক্রিয়' : 'সক্রিয়'}
                  </span>
                  <button class="btn btn-sm btn-ghost" data-edit-karigor="${k.id}" title="এডিট" style="padding:4px 6px">
                    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M17 3a2.85 2.83 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5Z"/><path d="m15 5 4 4"/></svg>
                  </button>
                  <button class="btn btn-sm btn-ghost" data-delete-karigor="${k.id}" style="color:var(--danger);padding:4px 6px" title="মুছুন">
                    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 6h18"/><path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6"/><path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2"/><line x1="10" x2="10" y1="11" x2="17"/><line x1="14" x2="14" y1="11" x2="17"/></svg>
                  </button>
                </div>
              </div>

              <!-- সংক্ষিপ্ত পরিসংখ্যান -->
              <div class="roster-stats">
                <div class="roster-stats-item">
                  <span class="tiny muted">মোট কাজ:</span>
                  <div class="roster-stats-val"><b>${toBn(kDone.length)} টি</b> <span class="tiny muted">(${toBn(kActive.length)}টি চলছে)</span></div>
                </div>
                <div class="roster-stats-item">
                  <span class="tiny muted">বকেয়া পাওনা:</span>
                  <div class="roster-stats-val" style="color:${due >= 0 ? 'var(--danger)' : 'var(--success)'}">${money(due, cur)}</div>
                </div>
              </div>
              ${(opDue > 0 || opAdv > 0) ? `
                <div style="display:flex;gap:4px;flex-wrap:wrap;margin-bottom:8px;font-size:11px">
                  ${opDue > 0 ? `<span class="pill pill-green" style="padding:2px 6px">পূর্বের পাওনা: ${money(opDue, cur)}</span>` : ""}
                  ${opAdv > 0 ? `<span class="pill pill-amber" style="padding:2px 6px">পূর্বের জের: ${money(opAdv, cur)}</span>` : ""}
                </div>
              ` : ""}

              <!-- রেট তালিকা (অন থাকলে দেখাবে, অফ থাকলে অপশনগুলো হাইড থাকবে) -->
              ${k.enableRates !== false ? `
                <div style="margin:8px 0">
                  <div class="tiny" style="font-weight:700;color:var(--text-muted);margin-bottom:4px">মজুরি রেট:</div>
                  <div style="display:flex;flex-wrap:wrap;gap:4px">
                    ${rateEntries.length ? rateEntries.map(([itemKey, rateVal]) => {
      const matchLabel = DEFAULT_WORK_RATES.find((r) => r.key === itemKey)?.label || itemKey;
      return `<span class="pill pill-teal" style="font-size:11px">${esc(matchLabel)}: ${toBn(rateVal)}৳</span>`;
    }).join("") : '<span class="tiny muted">ডিফল্ট রেট সেট নেই</span>'}
                  </div>
                </div>
              ` : ""}

              ${k.note ? `<div class="tiny muted" style="margin-top:6px;font-style:italic">"${esc(k.note)}"</div>` : ""}
            </div>

            <div style="border-top:1px solid var(--border);padding-top:10px;margin-top:10px">
              <div style="display:grid;grid-template-columns:1fr 1fr;gap:6px;margin-bottom:6px">
                <button class="btn btn-sm btn-primary" data-view-ledger="${k.id}">
                  📊 হিসাব খাতা
                </button>
                <button class="btn btn-sm btn-outline" data-view-calendar="${k.id}">
                  📅 ক্যালেন্ডার
                </button>
              </div>
              <div style="display:grid;grid-template-columns:1fr 1fr;gap:6px">
                <button class="btn btn-sm btn-outline" data-quick-daily="${k.id}" title="দৈনিক মোট কাজ এন্ট্রি">
                  💰 দৈনিক কাজ
                </button>
                <div style="display:flex;gap:4px">
                  ${k.phone ? `<button class="btn btn-sm btn-outline" data-sms-karigor="${k.id}" title="কারিগরকে স্ট্যাটাস SMS পাঠান" style="color:#0f766e;padding:4px 7px">📱</button>` : ""}
                  <button class="btn btn-sm btn-soft" style="flex:1" data-edit-karigor="${k.id}" title="এডিট">
                    ✏️ এডিট
                  </button>
                  <button class="btn btn-sm btn-ghost" style="color:var(--danger);padding:4px 8px" data-delete-karigor="${k.id}" title="মুছুন">
                    🗑️
                  </button>
                </div>
              </div>
            </div>
          </div>
        `;
  }).join("")}
    </div>
    ${rosterSelecting && selectedRosterIds.size > 0 ? `
      <div class="bulk-bar" id="rosterBulkBar">
        <div class="count-info">
          <span>☑️</span>
          <span>${toBn(selectedRosterIds.size)} জন কারিগর নির্বাচিত</span>
        </div>
        <div class="actions">
          <button class="btn btn-sm btn-primary" id="btnRosterBulkSms" style="background:#0f766e">📱 স্ট্যাটাস SMS</button>
          <button class="btn btn-sm btn-danger" id="btnRosterBulkDelete">🗑️ নির্বাচিত মুছুন</button>
          <button class="btn btn-sm btn-ghost" id="btnRosterBulkCancel" style="color:#fff" title="বাতিল">✕</button>
        </div>
      </div>
    ` : ""}
  `;
}

/**
 * ট্যাব ৩: চলমান কাজের তালিকা
 */
function renderActiveTab(activeTasks, cur) {
  if (!activeTasks.length) {
    return `
      <div class="card" style="padding:32px 14px;text-align:center">
        <div style="font-size:42px;margin-bottom:8px">🎉</div>
        <h3>বর্তমানে কোনো চলমান কাজ বাকি নেই</h3>
        <p class="sub">সব কাজ কারিগররা সম্পন্ন করেছেন। নতুন কাজ দিতে "কাজ দায়িত্ব দিন" বাটনে চাপুন।</p>
      </div>
    `;
  }

  return `
    <div class="card">
      <div class="card-head" style="margin-bottom:10px;justify-content:space-between;flex-wrap:wrap;gap:8px">
        <span class="card-title" style="font-size:14.5px">⏳ কারিগরদের কাছে চলমান কাজ (${toBn(activeTasks.length)}টি)</span>
        <button class="btn btn-sm ${activeTasksSelecting ? "btn-primary" : "btn-outline"}" id="btnActiveTasksSelect" title="চেপে ধরেও সিলেক্ট করতে পারবেন">
          ${activeTasksSelecting ? "✕ বাতিল" : "☑️ সিলেক্ট"}
        </button>
      </div>

      ${activeTasksSelecting ? `
        <div class="bulk-select-strip" style="margin-bottom:8px">
          <div style="display:flex;align-items:center;gap:10px">
            <button class="btn btn-sm btn-soft" id="btnActiveTasksSelectAll">
              ${activeTasks.every((t) => selectedActiveTaskIds.has(t.id)) ? "সব বাতিল করুন" : `সব সিলেক্ট (${toBn(activeTasks.length)})`}
            </button>
            <span class="tiny muted">নির্বাচিত: <b>${toBn(selectedActiveTaskIds.size)}</b>টি কাজ</span>
          </div>
          <span class="tiny muted">💡 সারিতে ট্যাপ বা চেপে ধরে সিলেক্ট করুন</span>
        </div>
      ` : `<div class="tiny muted" style="margin:0 0 8px 2px">💡 একসাথে কাজ জমা নিতে সারিতে চেপে ধরুন (Long press) অথবা "☑️ সিলেক্ট" চাপুন</div>`}

      <div class="table-wrap">
        <table class="table" style="font-size:12.5px">
          <thead>
            <tr>
              ${activeTasksSelecting ? `<th style="width:34px;text-align:center"><input type="checkbox" class="bulk-checkbox" id="activeTaskThAll" ${activeTasks.every((t) => selectedActiveTaskIds.has(t.id)) ? "checked" : ""} /></th>` : ""}
              <th>অর্ডার নং</th>
              <th>কাস্টমার</th>
              <th>কারিগর</th>
              <th>পোশাক ও কাজ</th>
              <th>দেওয়ার তারিখ</th>
              <th style="text-align:right">রেট</th>
              <th style="text-align:right">অ্যাকশন</th>
            </tr>
          </thead>
          <tbody>
            ${activeTasks.map((t) => {
    const isSel = selectedActiveTaskIds.has(t.id);
    return `
              <tr data-active-task-id="${esc(t.id)}" class="${isSel ? "bulk-selected" : ""}" style="cursor:pointer">
                ${activeTasksSelecting ? `<td style="text-align:center"><input type="checkbox" class="bulk-checkbox active-task-chk" data-active-chk="${esc(t.id)}" ${isSel ? "checked" : ""} /></td>` : ""}
                <td><b style="color:#0f766e">#${toBn(t.orderNo || "")}</b></td>
                <td>
                  <b>${esc(t.customerName || "—")}</b>
                  ${t.customerPhone ? `<div class="tiny muted">${formatPhone(t.customerPhone)}</div>` : ""}
                </td>
                <td><b>${esc(t.karigorName || "—")}</b></td>
                <td>
                  <b>${esc(t.itemName || "পোশাক")}</b>
                  <div class="tiny muted">${esc(t.workType || "সেলাই")}</div>
                </td>
                <td>${t.assignedAt ? formatDateShort(t.assignedAt) : "—"}</td>
                <td style="text-align:right;font-weight:700">${money(t.totalBill || t.rate, cur)}</td>
                <td style="text-align:right">
                  <button class="btn btn-sm btn-primary" data-complete-task="${t.id}">
                    ✅ কাজ জমা নিন
                  </button>
                </td>
              </tr>`;
  }).join("")}
          </tbody>
        </table>
      </div>

      ${activeTasksSelecting && selectedActiveTaskIds.size > 0 ? `
        <div class="bulk-bar" id="activeTasksBulkBar">
          <div class="count-info">
            <span>☑️</span>
            <span>${toBn(selectedActiveTaskIds.size)}টি কাজ নির্বাচিত</span>
          </div>
          <div class="actions">
            <button class="btn btn-sm btn-primary" id="btnActiveBulkComplete" style="background:#0f766e">✅ কাজ জমা নিন</button>
            <button class="btn btn-sm btn-danger" id="btnActiveBulkDelete">🗑️ মুছুন</button>
            <button class="btn btn-sm btn-ghost" id="btnActiveBulkCancel" style="color:#fff" title="বাতিল">✕</button>
          </div>
        </div>
      ` : ""}
    </div>
  `;
}

/**
 * তারিখের ব্যাপ্তি নির্ধারণ
 */
function computeDateRange(mode, customStart, customEnd) {
  const now = new Date();
  let fromDate = null;
  let toDate = null;
  let rangeLabel = "সব সময়";

  if (mode === "week") {
    fromDate = toInputDate(addDays(-7, now));
    toDate = toInputDate(now);
    rangeLabel = "গত ৭ দিন";
  } else if (mode === "month") {
    fromDate = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-01`;
    toDate = toInputDate(now);
    rangeLabel = "চলতি মাস";
  } else if (mode === "last_month") {
    const prev = new Date(now.getFullYear(), now.getMonth() - 1, 1);
    fromDate = `${prev.getFullYear()}-${String(prev.getMonth() + 1).padStart(2, "0")}-01`;
    const lastDay = new Date(now.getFullYear(), now.getMonth(), 0);
    toDate = `${lastDay.getFullYear()}-${String(lastDay.getMonth() + 1).padStart(2, "0")}-${String(lastDay.getDate()).padStart(2, "0")}`;
    rangeLabel = "গত মাস";
  } else if (mode === "custom") {
    fromDate = customStart;
    toDate = customEnd;
    rangeLabel = `${formatDateShort(customStart)} হতে ${formatDateShort(customEnd)}`;
  }

  return { fromDate, toDate, rangeLabel };
}

/**
 * কারিগর স্ক্রিনের সকল ইভেন্ট বাইন্ডিং
 */
function bindKarigorEvents(container, ctx, karigors, tasks, payments, settings) {
  const renderFromCache = () => renderKarigor(container, ctx, {}, { useCache: true });

  // ট্যাব সুইচিং (তাৎক্ষণিক ইন-মেমরি রেন্ডার)
  container.querySelector("#tabBtnLedger")?.addEventListener("click", () => {
    activeTab = "ledger";
    renderFromCache();
  });
  container.querySelector("#tabBtnCalendar")?.addEventListener("click", () => {
    activeTab = "calendar";
    renderFromCache();
  });
  container.querySelector("#tabBtnRoster")?.addEventListener("click", () => {
    activeTab = "roster";
    renderFromCache();
  });
  container.querySelector("#tabBtnActive")?.addEventListener("click", () => {
    activeTab = "active";
    renderFromCache();
  });

  // ফিল্টার বদলানো (পিল ক্লিক + লাইভ সার্চ)
  container.querySelectorAll(".karigor-pill-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      selectedKarigorId = btn.dataset.karigorId || "all";
      renderFromCache();
    });
  });

  const searchInput = container.querySelector("#karigorSearchInput");
  const clearSearchBtn = container.querySelector("#btnClearKarigorSearch");
  const applyPillFilter = (qRaw) => {
    const q = (qRaw || "").trim().toLowerCase();
    if (clearSearchBtn) clearSearchBtn.style.display = q ? "inline-flex" : "none";
    container.querySelectorAll(".karigor-pill-btn").forEach((btn) => {
      const id = btn.dataset.karigorId;
      if (id === "all" || id === selectedKarigorId) {
        btn.style.display = "";
        return;
      }
      const hay = btn.dataset.search || "";
      btn.style.display = !q || hay.includes(q) ? "" : "none";
    });
  };
  searchInput?.addEventListener("input", (e) => {
    karigorSearchQuery = e.target.value;
    applyPillFilter(karigorSearchQuery);
  });
  searchInput?.addEventListener("keydown", (e) => {
    if (e.key === "Enter") {
      e.preventDefault();
      const firstMatch = Array.from(container.querySelectorAll(".karigor-pill-btn"))
        .find((b) => b.dataset.karigorId !== "all" && b.style.display !== "none");
      if (firstMatch) {
        selectedKarigorId = firstMatch.dataset.karigorId;
        renderFromCache();
      }
    }
  });
  clearSearchBtn?.addEventListener("click", () => {
    karigorSearchQuery = "";
    if (searchInput) {
      searchInput.value = "";
      searchInput.focus();
    }
    applyPillFilter("");
  });

  container.querySelector("#dateFilterSelect")?.addEventListener("change", (e) => {
    dateFilterMode = e.target.value;
    renderFromCache();
  });

  container.querySelector("#btnApplyCustomDate")?.addEventListener("click", () => {
    customStartDate = container.querySelector("#customStartDate")?.value || customStartDate;
    customEndDate = container.querySelector("#customEndDate")?.value || customEndDate;
    renderFromCache();
  });

  // ক্যালেন্ডার সংশ্লিষ্ট কন্ট্রোল ও ইভেন্ট
  container.querySelector("#calKarigorSelect")?.addEventListener("change", (e) => {
    selectedKarigorId = e.target.value;
    renderFromCache();
  });

  container.querySelector("#calModeMonth")?.addEventListener("click", () => {
    calendarPeriodMode = "month";
    renderFromCache();
  });
  container.querySelector("#calModeWeek")?.addEventListener("click", () => {
    calendarPeriodMode = "week";
    renderFromCache();
  });
  container.querySelector("#calModeDay")?.addEventListener("click", () => {
    calendarPeriodMode = "day";
    renderFromCache();
  });

  container.querySelector("#calBtnPrev")?.addEventListener("click", () => {
    if (calendarPeriodMode === "month") {
      calendarMonth--;
      if (calendarMonth < 0) {
        calendarMonth = 11;
        calendarYear--;
      }
    } else if (calendarPeriodMode === "week") {
      selectedCalendarDate = toInputDate(addDays(-7, selectedCalendarDate));
      const cur = asDate(selectedCalendarDate);
      calendarYear = cur.getFullYear();
      calendarMonth = cur.getMonth();
    } else {
      selectedCalendarDate = toInputDate(addDays(-1, selectedCalendarDate));
      const cur = asDate(selectedCalendarDate);
      calendarYear = cur.getFullYear();
      calendarMonth = cur.getMonth();
    }
    renderFromCache();
  });

  container.querySelector("#calBtnNext")?.addEventListener("click", () => {
    if (calendarPeriodMode === "month") {
      calendarMonth++;
      if (calendarMonth > 11) {
        calendarMonth = 0;
        calendarYear++;
      }
    } else if (calendarPeriodMode === "week") {
      selectedCalendarDate = toInputDate(addDays(7, selectedCalendarDate));
      const cur = asDate(selectedCalendarDate);
      calendarYear = cur.getFullYear();
      calendarMonth = cur.getMonth();
    } else {
      selectedCalendarDate = toInputDate(addDays(1, selectedCalendarDate));
      const cur = asDate(selectedCalendarDate);
      calendarYear = cur.getFullYear();
      calendarMonth = cur.getMonth();
    }
    renderFromCache();
  });

  container.querySelector("#calBtnToday")?.addEventListener("click", () => {
    const now = new Date();
    calendarYear = now.getFullYear();
    calendarMonth = now.getMonth();
    selectedCalendarDate = toInputDate(now);
    renderFromCache();
  });

  container.querySelector("#calDirectDatePicker")?.addEventListener("change", (e) => {
    selectedCalendarDate = e.target.value || selectedCalendarDate;
    renderFromCache();
  });

  container.querySelectorAll("[data-cal-date]").forEach((cell) => {
    cell.addEventListener("click", () => {
      selectedCalendarDate = cell.dataset.calDate;
      renderFromCache();
    });
  });

  // সবার দৈনিক কাজ ও জমার হিসাব একসাথে এন্ট্রি বাটন
  const handleOpenBatchDailyEntry = () => {
    openBatchKarigorDailyEntryModal(ctx, () => renderKarigor(container, ctx));
  };
  container.querySelector("#btnBatchKarigorEntry")?.addEventListener("click", handleOpenBatchDailyEntry);
  container.querySelector("#rosterBtnBatchEntry")?.addEventListener("click", handleOpenBatchDailyEntry);

  // নতুন কারিগর বাটন
  const openNewKarigor = () => openKarigorModal(ctx, null, () => renderKarigor(container, ctx));
  container.querySelector("#btnNewKarigor")?.addEventListener("click", openNewKarigor);
  container.querySelector("#btnEmptyNewKarigor")?.addEventListener("click", openNewKarigor);

  // দৈনিক মোট কাজ এন্ট্রি বাটন
  const handleOpenDailyWork = (kId = null, date = null) => {
    const targetK = kId || (selectedKarigorId !== "all" ? selectedKarigorId : null);
    openDailyWorkModal(ctx, targetK, date || selectedCalendarDate, () => renderKarigor(container, ctx));
  };
  container.querySelector("#btnDailyWork")?.addEventListener("click", () => handleOpenDailyWork());
  container.querySelector("#btnLedgerDailyWork")?.addEventListener("click", () => handleOpenDailyWork());
  container.querySelector("#calBtnAddWork")?.addEventListener("click", () => handleOpenDailyWork(selectedKarigorId !== "all" ? selectedKarigorId : null, selectedCalendarDate));
  container.querySelectorAll("[data-quick-daily]").forEach((btn) => {
    btn.addEventListener("click", () => handleOpenDailyWork(btn.dataset.quickDaily));
  });
  container.querySelectorAll("[data-cal-add-work]").forEach((btn) => {
    btn.addEventListener("click", () => handleOpenDailyWork(selectedKarigorId !== "all" ? selectedKarigorId : null, btn.dataset.calAddWork));
  });

  // কাজ দায়িত্ব দিন বাটন
  const openAssignModal = () => openAssignTaskModal(ctx, selectedKarigorId !== "all" ? selectedKarigorId : null, null, () => renderKarigor(container, ctx));
  container.querySelector("#btnAssignWork")?.addEventListener("click", openAssignModal);
  container.querySelector("#btnQuickAssign")?.addEventListener("click", openAssignModal);

  // অগ্রিম প্রদান বাটন
  const handleOpenAdvance = (kId = null, date = null) => {
    const targetK = kId || (selectedKarigorId !== "all" ? selectedKarigorId : null);
    openKarigorPaymentModal(ctx, targetK, date || selectedCalendarDate, () => renderKarigor(container, ctx));
  };
  container.querySelector("#btnAddAdvance")?.addEventListener("click", () => handleOpenAdvance());
  container.querySelector("#btnQuickAdvance")?.addEventListener("click", () => handleOpenAdvance());
  container.querySelector("#calBtnAddAdvance")?.addEventListener("click", () => handleOpenAdvance(selectedKarigorId !== "all" ? selectedKarigorId : null, selectedCalendarDate));
  container.querySelectorAll("[data-cal-add-advance]").forEach((btn) => {
    btn.addEventListener("click", () => handleOpenAdvance(selectedKarigorId !== "all" ? selectedKarigorId : null, btn.dataset.calAddAdvance));
  });

  // হিসাবের স্লিপ প্রিন্ট বাটন
  container.querySelector("#btnPrintSlip")?.addEventListener("click", () => {
    let targetKarigor = karigors.find((k) => k.id === selectedKarigorId);
    if (!targetKarigor) {
      if (karigors.length === 1) targetKarigor = karigors[0];
      else {
        toast("দয়া করে উপরের তালিকা থেকে একজন নির্দিষ্ট কারিগর নির্বাচন করুন।", "warn", 3500);
        return;
      }
    }

    const { fromDate, toDate, rangeLabel } = computeDateRange(dateFilterMode, customStartDate, customEndDate);
    const kTasks = tasks.filter((t) => {
      if (t.karigorId !== targetKarigor.id) return false;
      const d = (t.completedAt || t.assignedAt || "").slice(0, 10);
      if (fromDate && d < fromDate) return false;
      if (toDate && d > toDate) return false;
      return true;
    });

    const kPays = payments.filter((p) => {
      if (p.karigorId !== targetKarigor.id) return false;
      const d = (p.date || "").slice(0, 10);
      if (fromDate && d < fromDate) return false;
      if (toDate && d > toDate) return false;
      return true;
    });

    printKarigorSettlementSlip(targetKarigor, kTasks, kPays, rangeLabel, fromDate, toDate, settings);
  });

  // খাতার হেডার থেকে নির্বাচিত কারিগরকে স্ট্যাটাস SMS পাঠানো
  const getKarigorStats = (k) => {
    const kTasks = tasks.filter((t) => t.karigorId === k.id);
    const kDone = kTasks.filter((t) => t.status === "completed");
    const kActive = kTasks.filter((t) => t.status === "in_progress");
    const kPays = payments.filter((p) => p.karigorId === k.id);
    const earned = kDone.reduce((s, t) => s + num(t.totalBill || (t.rate * t.quantity)), 0);
    const paid = kPays.reduce((s, p) => s + num(p.amount), 0);
    const netDue = (earned + num(k.openingDue, 0)) - (paid + num(k.openingAdvance, 0));
    const balText = netDue >= 0 ? `পাওনা ${money(netDue, settings?.currency || "৳")}` : `জের ${money(Math.abs(netDue), settings?.currency || "৳")}`;
    return {
      karigorName: k.name,
      work: money(earned, settings?.currency || "৳"),
      paid: money(paid, settings?.currency || "৳"),
      balance: balText,
      activeCount: toBn(kActive.length),
      netDue,
      totalWork: earned,
      totalPaid: paid
    };
  };

  container.querySelector("#btnLedgerSendSms")?.addEventListener("click", () => {
    const k = karigors.find((x) => x.id === selectedKarigorId);
    if (!k) return;
    openSmsComposerModal(ctx, {
      phone: k.phone,
      recipientName: k.name,
      recipientType: "karigor",
      karigorId: k.id,
      defaultCategory: "karigor_status",
      vars: getKarigorStats(k)
    });
  });

  container.querySelectorAll("[data-sms-karigor]").forEach((btn) => {
    btn.addEventListener("click", (e) => {
      e.stopPropagation();
      const k = karigors.find((x) => x.id === btn.dataset.smsKarigor);
      if (!k) return;
      openSmsComposerModal(ctx, {
        phone: k.phone,
        recipientName: k.name,
        recipientType: "karigor",
        karigorId: k.id,
        defaultCategory: "karigor_status",
        vars: getKarigorStats(k)
      });
    });
  });

  container.querySelector("#btnRosterBulkSms")?.addEventListener("click", () => {
    const sel = karigors.filter((k) => selectedRosterIds.has(k.id));
    if (!sel.length) return;
    const recipientsList = sel.map((k) => ({
      phone: k.phone,
      name: k.name,
      type: "karigor",
      karigorId: k.id,
      vars: getKarigorStats(k)
    }));
    openSmsComposerModal(ctx, { recipientsList, defaultCategory: "karigor_status" });
  });

  // রোস্টার থেকে নির্দিষ্ট কারিগরের হিসাব দেখা
  container.querySelectorAll("[data-view-ledger]").forEach((btn) => {
    btn.addEventListener("click", () => {
      selectedKarigorId = btn.dataset.viewLedger;
      activeTab = "ledger";
      renderKarigor(container, ctx);
    });
  });

  // রোস্টার থেকে নির্দিষ্ট কারিগরের ক্যালেন্ডার ভিউ
  container.querySelectorAll("[data-view-calendar]").forEach((btn) => {
    btn.addEventListener("click", () => {
      selectedKarigorId = btn.dataset.viewCalendar;
      activeTab = "calendar";
      renderKarigor(container, ctx);
    });
  });

  // কারিগর এডিট
  container.querySelectorAll("[data-edit-karigor]").forEach((btn) => {
    btn.addEventListener("click", async () => {
      const k = await getKarigor(btn.dataset.editKarigor);
      if (k) openKarigorModal(ctx, k, () => renderKarigor(container, ctx));
    });
  });

  // কারিগর ডিলিট
  container.querySelectorAll("[data-delete-karigor]").forEach((btn) => {
    btn.addEventListener("click", () => guardAction(btn, async () => {
      const id = btn.dataset.deleteKarigor;
      const ok = await confirmDelete("এই কারিগরকে মুছে ফেলতে চান?");
      if (!ok) return;
      try {
        await deleteKarigor(id);
        toast("কারিগর মুছে ফেলা হয়েছে ✅");
        if (selectedKarigorId === id) selectedKarigorId = "all";
        await renderKarigor(container, ctx);
      } catch (err) {
        toast(err?.message || "মুছে ফেলা যায়নি", "err");
      }
    }));
  });

  // কাজ সম্পন্ন মার্ক করা
  container.querySelectorAll("[data-complete-task]").forEach((btn) => {
    btn.addEventListener("click", () => guardAction(btn, async () => {
      const id = btn.dataset.completeTask;
      const ok = await dialog({
        emoji: "✅",
        title: "কাজটি কি সম্পন্ন হয়েছে?",
        message: `আজকের তারিখ (${formatDateShort(new Date().toISOString())}) জমার তারিখ হিসেবে সেভ করা হবে।`,
        okText: "হ্যাঁ, সম্পন্ন",
        cancelText: "বাতিল"
      });
      if (!ok) return;
      try {
        await completeKarigorTask(id, todayISO());
        toast("কাজটি সম্পন্ন হয়েছে ✅");
        await renderKarigor(container, ctx);
      } catch (err) {
        toast(err?.message || "আপডেট করা যায়নি", "err");
      }
    }));
  });

  // কাজ ডিলিট করা
  container.querySelectorAll("[data-delete-task]").forEach((btn) => {
    btn.addEventListener("click", () => guardAction(btn, async () => {
      const id = btn.dataset.deleteTask;
      const ok = await confirmDelete("এই কাজের রেকর্ডটি মুছে ফেলতে চান?");
      if (!ok) return;
      try {
        await deleteKarigorTask(id);
        toast("কাজের রেকর্ড মুছে ফেলা হয়েছে");
        await renderKarigor(container, ctx);
      } catch (err) {
        toast(err?.message || "মুছে ফেলা যায়নি", "err");
      }
    }));
  });

  // পেমেন্ট ডিলিট করা
  container.querySelectorAll("[data-delete-payment]").forEach((btn) => {
    btn.addEventListener("click", () => guardAction(btn, async () => {
      const id = btn.dataset.deletePayment;
      const ok = await confirmDelete("এই অগ্রিম/লেনদেনটি মুছে ফেলতে চান?");
      if (!ok) return;
      try {
        await deleteKarigorPayment(id);
        toast("লেনদেন মুছে ফেলা হয়েছে");
        await renderKarigor(container, ctx);
      } catch (err) {
        toast(err?.message || "মুছে ফেলা যায়নি", "err");
      }
    }));
  });

  // ১. খাতা টেবিলের বাল্ক সিলেকশন ও লং প্রেস
  container.querySelector("#btnKarigorLedgerSelect")?.addEventListener("click", () => {
    ledgerSelecting = !ledgerSelecting;
    if (!ledgerSelecting) selectedLedgerRows.clear();
    renderFromCache();
  });

  const toggleAllKhata = () => {
    const chks = Array.from(container.querySelectorAll(".ledger-khata-chk"));
    const keys = chks.length
      ? chks.map((c) => c.dataset.khataChk)
      : Array.from(container.querySelectorAll("tr[data-khata-key]")).map((tr) => tr.dataset.khataKey);
    const allChecked = keys.length > 0 && keys.every((k) => selectedLedgerRows.has(k));
    keys.forEach((k) => {
      if (allChecked) selectedLedgerRows.delete(k);
      else selectedLedgerRows.add(k);
    });
    renderFromCache();
  };
  container.querySelector("#btnKhataSelectAll")?.addEventListener("click", toggleAllKhata);
  container.querySelector("#ledgerKhataThAll")?.addEventListener("click", (e) => {
    e.stopPropagation();
    toggleAllKhata();
  });

  container.querySelectorAll(".ledger-khata-chk").forEach((chk) => {
    chk.addEventListener("click", (e) => {
      e.stopPropagation();
      const key = chk.dataset.khataChk;
      if (chk.checked) selectedLedgerRows.add(key);
      else selectedLedgerRows.delete(key);
      renderFromCache();
    });
  });

  container.querySelector("#btnKhataBulkCancel")?.addEventListener("click", () => {
    ledgerSelecting = false;
    selectedLedgerRows.clear();
    renderFromCache();
  });

  const btnKhataBulkDel = container.querySelector("#btnKhataBulkDelete");
  btnKhataBulkDel?.addEventListener("click", () => guardAction(btnKhataBulkDel, async () => {
    const keys = Array.from(selectedLedgerRows);
    if (!keys.length) return;
    const ok = await confirmDelete(`নির্বাচিত ${toBn(keys.length)}টি সারির সকল কাজ ও টাকা নেওয়ার এন্ট্রি`);
    if (!ok) return;
    for (const k of keys) {
      const [tId, pId] = k.split("|");
      if (tId) await deleteKarigorTask(tId);
      if (pId) await deleteKarigorPayment(pId);
    }
    toast(`${toBn(keys.length)}টি সারির হিসাব মুছে ফেলা হয়েছে ✅`);
    ledgerSelecting = false;
    selectedLedgerRows.clear();
    await renderKarigor(container, ctx);
  }));

  bindLongPressSelect(container.querySelectorAll("tr[data-khata-key]"), {
    getId: (tr) => tr.dataset.khataKey,
    isSelecting: () => ledgerSelecting,
    onLongPress: (key) => {
      ledgerSelecting = true;
      if (selectedLedgerRows.has(key)) selectedLedgerRows.delete(key);
      else selectedLedgerRows.add(key);
      renderFromCache();
    },
    onTapWhenSelecting: (key) => {
      if (selectedLedgerRows.has(key)) selectedLedgerRows.delete(key);
      else selectedLedgerRows.add(key);
      renderFromCache();
    }
  });

  // ২. রোস্টার (সকল কারিগর) বাল্ক সিলেকশন ও লং প্রেস
  container.querySelector("#btnRosterSelect")?.addEventListener("click", () => {
    rosterSelecting = !rosterSelecting;
    if (!rosterSelecting) selectedRosterIds.clear();
    renderFromCache();
  });

  container.querySelector("#btnRosterSelectAll")?.addEventListener("click", () => {
    const allChecked = karigors.length > 0 && karigors.every((k) => selectedRosterIds.has(k.id));
    karigors.forEach((k) => {
      if (allChecked) selectedRosterIds.delete(k.id);
      else selectedRosterIds.add(k.id);
    });
    renderFromCache();
  });

  container.querySelectorAll(".roster-chk").forEach((chk) => {
    chk.addEventListener("click", (e) => {
      e.stopPropagation();
      const id = chk.dataset.rosterChk;
      if (chk.checked) selectedRosterIds.add(id);
      else selectedRosterIds.delete(id);
      renderFromCache();
    });
  });

  container.querySelector("#btnRosterBulkCancel")?.addEventListener("click", () => {
    rosterSelecting = false;
    selectedRosterIds.clear();
    renderFromCache();
  });

  const btnRosterBulkDel = container.querySelector("#btnRosterBulkDelete");
  btnRosterBulkDel?.addEventListener("click", () => guardAction(btnRosterBulkDel, async () => {
    const ids = Array.from(selectedRosterIds);
    if (!ids.length) return;
    const ok = await confirmDelete(`নির্বাচিত ${toBn(ids.length)} জন কারিগর`);
    if (!ok) return;
    for (const id of ids) {
      await deleteKarigor(id);
      if (selectedKarigorId === id) selectedKarigorId = "all";
    }
    toast(`${toBn(ids.length)} জন কারিগর মুছে ফেলা হয়েছে ✅`);
    rosterSelecting = false;
    selectedRosterIds.clear();
    await renderKarigor(container, ctx);
  }));

  bindLongPressSelect(container.querySelectorAll(".roster-card[data-karigor-id]"), {
    getId: (el) => el.dataset.karigorId,
    isSelecting: () => rosterSelecting,
    onLongPress: (id) => {
      rosterSelecting = true;
      if (selectedRosterIds.has(id)) selectedRosterIds.delete(id);
      else selectedRosterIds.add(id);
      renderFromCache();
    },
    onTapWhenSelecting: (id) => {
      if (selectedRosterIds.has(id)) selectedRosterIds.delete(id);
      else selectedRosterIds.add(id);
      renderFromCache();
    }
  });

  // ৩. চলমান কাজের বাল্ক সিলেকশন ও লং প্রেস
  container.querySelector("#btnActiveTasksSelect")?.addEventListener("click", () => {
    activeTasksSelecting = !activeTasksSelecting;
    if (!activeTasksSelecting) selectedActiveTaskIds.clear();
    renderFromCache();
  });

  const toggleAllActiveTasks = () => {
    const rows = Array.from(container.querySelectorAll("tr[data-active-task-id]"));
    const ids = rows.map((r) => r.dataset.activeTaskId);
    const allChecked = ids.length > 0 && ids.every((id) => selectedActiveTaskIds.has(id));
    ids.forEach((id) => {
      if (allChecked) selectedActiveTaskIds.delete(id);
      else selectedActiveTaskIds.add(id);
    });
    renderFromCache();
  };
  container.querySelector("#btnActiveTasksSelectAll")?.addEventListener("click", toggleAllActiveTasks);
  container.querySelector("#activeTaskThAll")?.addEventListener("click", (e) => {
    e.stopPropagation();
    toggleAllActiveTasks();
  });

  container.querySelectorAll(".active-task-chk").forEach((chk) => {
    chk.addEventListener("click", (e) => {
      e.stopPropagation();
      const id = chk.dataset.activeChk;
      if (chk.checked) selectedActiveTaskIds.add(id);
      else selectedActiveTaskIds.delete(id);
      renderFromCache();
    });
  });

  container.querySelector("#btnActiveBulkCancel")?.addEventListener("click", () => {
    activeTasksSelecting = false;
    selectedActiveTaskIds.clear();
    renderFromCache();
  });

  const btnActiveBulkComplete = container.querySelector("#btnActiveBulkComplete");
  btnActiveBulkComplete?.addEventListener("click", () => guardAction(btnActiveBulkComplete, async () => {
    const ids = Array.from(selectedActiveTaskIds);
    if (!ids.length) return;
    const ok = await dialog({
      emoji: "✅",
      title: `নির্বাচিত ${toBn(ids.length)}টি কাজ জমা নেবেন?`,
      message: `আজকের তারিখ (${formatDateShort(new Date().toISOString())}) জমার তারিখ হিসেবে সেভ করা হবে।`,
      okText: "হ্যাঁ, সব জমা নিন",
      cancelText: "বাতিল"
    });
    if (!ok) return;
    for (const id of ids) {
      await completeKarigorTask(id, todayISO());
    }
    toast(`${toBn(ids.length)}টি কাজ সম্পন্ন হয়েছে ✅`);
    activeTasksSelecting = false;
    selectedActiveTaskIds.clear();
    await renderKarigor(container, ctx);
  }));

  const btnActiveBulkDel = container.querySelector("#btnActiveBulkDelete");
  btnActiveBulkDel?.addEventListener("click", () => guardAction(btnActiveBulkDel, async () => {
    const ids = Array.from(selectedActiveTaskIds);
    if (!ids.length) return;
    const ok = await confirmDelete(`নির্বাচিত ${toBn(ids.length)}টি চলমান কাজ`);
    if (!ok) return;
    for (const id of ids) {
      await deleteKarigorTask(id);
    }
    toast(`${toBn(ids.length)}টি কাজ মুছে ফেলা হয়েছে ✅`);
    activeTasksSelecting = false;
    selectedActiveTaskIds.clear();
    await renderKarigor(container, ctx);
  }));

  bindLongPressSelect(container.querySelectorAll("tr[data-active-task-id]"), {
    getId: (tr) => tr.dataset.activeTaskId,
    isSelecting: () => activeTasksSelecting,
    onLongPress: (id) => {
      activeTasksSelecting = true;
      if (selectedActiveTaskIds.has(id)) selectedActiveTaskIds.delete(id);
      else selectedActiveTaskIds.add(id);
      renderFromCache();
    },
    onTapWhenSelecting: (id) => {
      if (selectedActiveTaskIds.has(id)) selectedActiveTaskIds.delete(id);
      else selectedActiveTaskIds.add(id);
      renderFromCache();
    }
  });

  // Ctrl+A সব সিলেক্ট এবং Esc সিলেকশন বাতিল (সক্রিয় ট্যাব অনুযায়ী)
  registerBulkShortcuts(container, {
    onSelectAll: () => {
      if (activeTab === "ledger") {
        const keys = Array.from(container.querySelectorAll("tr[data-khata-key]")).map((tr) => tr.dataset.khataKey).filter(Boolean);
        if (!keys.length) return;
        ledgerSelecting = true;
        const allChecked = keys.every((k) => selectedLedgerRows.has(k));
        keys.forEach((k) => {
          if (allChecked) selectedLedgerRows.delete(k);
          else selectedLedgerRows.add(k);
        });
        renderFromCache();
      } else if (activeTab === "roster") {
        if (!karigors.length) return;
        rosterSelecting = true;
        const allChecked = karigors.every((k) => selectedRosterIds.has(k.id));
        karigors.forEach((k) => {
          if (allChecked) selectedRosterIds.delete(k.id);
          else selectedRosterIds.add(k.id);
        });
        renderFromCache();
      } else if (activeTab === "active") {
        const ids = Array.from(container.querySelectorAll("tr[data-active-task-id]")).map((tr) => tr.dataset.activeTaskId).filter(Boolean);
        if (!ids.length) return;
        activeTasksSelecting = true;
        const allChecked = ids.every((id) => selectedActiveTaskIds.has(id));
        ids.forEach((id) => {
          if (allChecked) selectedActiveTaskIds.delete(id);
          else selectedActiveTaskIds.add(id);
        });
        renderFromCache();
      }
    },
    onEscape: () => {
      if (activeTab === "ledger" && ledgerSelecting) {
        ledgerSelecting = false;
        selectedLedgerRows.clear();
        renderFromCache();
        return true;
      }
      if (activeTab === "roster" && rosterSelecting) {
        rosterSelecting = false;
        selectedRosterIds.clear();
        renderFromCache();
        return true;
      }
      if (activeTab === "active" && activeTasksSelecting) {
        activeTasksSelecting = false;
        selectedActiveTaskIds.clear();
        renderFromCache();
        return true;
      }
      return false;
    }
  });
}

/**
 * নতুন কারিগর যোগ / এডিট মডাল
 */
export function openKarigorModal(ctx, karigor = null, onSaved = null) {
  const isEdit = Boolean(karigor?.id);
  const rates = karigor?.rates || {};
  const isRatesEnabled = karigor ? karigor.enableRates !== false : true;

  const body = `
    <form id="karigorForm" novalidate autocomplete="off">
      <div class="field">
        <label class="field-label req" for="kName">কারিগরের নাম</label>
        <input class="input" id="kName" value="${esc(karigor?.name || "")}" placeholder="যেমন: মো: রহিম মিয়া" required />
      </div>

      <div class="field">
        <label class="field-label" for="kPhone">মোবাইল নম্বর</label>
        <input class="input" id="kPhone" type="tel" inputmode="numeric" value="${karigor?.phone ? esc(String(karigor.phone).replace(/[—\-]/g, "")) : ""}" placeholder="০১৭১২৩৪৫৬৭৮" />
      </div>

      <!-- পূর্বের পাওনা ও পূর্বের জের (Opening Balances) -->
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-bottom:12px;background:var(--slate-50);padding:10px;border-radius:8px;border:1px solid var(--line)">
        <div class="field" style="margin-bottom:0">
          <label class="field-label" for="kOpeningDue" style="color:#0f766e">পূর্বের পাওনা (৳)</label>
          <input class="input" id="kOpeningDue" type="number" inputmode="numeric" min="0" value="${karigor?.openingDue || 0}" placeholder="০" />
          <div class="tiny muted">দোকানের কাছে কর্মীর আগের পাওনা</div>
        </div>
        <div class="field" style="margin-bottom:0">
          <label class="field-label" for="kOpeningAdvance" style="color:#b45309">পূর্বের জের / অগ্রিম (৳)</label>
          <input class="input" id="kOpeningAdvance" type="number" inputmode="numeric" min="0" value="${karigor?.openingAdvance || 0}" placeholder="০" />
          <div class="tiny muted">কর্মী আগে নেওয়া অগ্রিম / জের</div>
        </div>
      </div>

      <!-- কাজের ধরন ও মজুরি রেট (অন-অফ টগল বাটন) -->
      <div class="field" style="border:1px solid var(--line);border-radius:8px;padding:10px;background:#fcfdfd">
        <div style="display:flex;justify-content:space-between;align-items:center">
          <div>
            <label class="field-label" style="margin-bottom:2px;font-weight:700">কাজের ধরন ও ডিফল্ট মজুরি রেট (টাকা)</label>
            <div class="tiny muted" id="kRateStatusText">${isRatesEnabled ? "মজুরি রেট অপশন চালু আছে" : "মজুরি রেট অপশন বন্ধ আছে (হাইড করা)"}</div>
          </div>
          <label style="display:inline-flex;align-items:center;gap:6px;cursor:pointer;user-select:none;background:${isRatesEnabled ? '#ecfdf5' : '#f1f5f9'};padding:4px 10px;border-radius:20px;border:1px solid ${isRatesEnabled ? '#10b981' : '#cbd5e1'}" id="kRateToggleWrapper">
            <input type="checkbox" id="kEnableRates" ${isRatesEnabled ? "checked" : ""} style="width:16px;height:16px;cursor:pointer;accent-color:#0f766e" />
            <strong id="kRateToggleLabel" style="font-size:12px;color:${isRatesEnabled ? '#059669' : '#64748b'}">${isRatesEnabled ? "চালু (ON)" : "বন্ধ (OFF)"}</strong>
          </label>
        </div>

        <div id="kRatesContainer" style="${isRatesEnabled ? "" : "display:none;"}margin-top:10px">
          <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;background:var(--slate-50);padding:10px;border-radius:8px">
            ${DEFAULT_WORK_RATES.map((r) => `
              <div>
                <label class="tiny" style="font-weight:700" for="rate_${r.key}">${esc(r.label)}:</label>
                <input class="input" id="rate_${r.key}" data-rate-key="${r.key}" type="number" inputmode="numeric"
                  value="${rates[r.key] !== undefined ? esc(rates[r.key]) : r.defaultRate}" placeholder="${r.defaultRate}" style="height:32px;font-size:13px" />
              </div>
            `).join("")}
          </div>
          <div class="tiny muted" style="margin-top:4px">কাজ দেওয়ার সময় এই রেট স্বয়ংক্রিয়ভাবে বসবে, প্রয়োজনে বদলানো যাবে।</div>
        </div>
      </div>

      <div class="field">
        <label class="field-label" for="kStatus">কাজের অবস্থা</label>
        <select class="select" id="kStatus">
          <option value="active" ${karigor?.status !== 'inactive' ? 'selected' : ''}>সক্রিয় (Active)</option>
          <option value="inactive" ${karigor?.status === 'inactive' ? 'selected' : ''}>নিষ্ক্রিয় (Inactive)</option>
        </select>
      </div>

      <div class="field">
        <label class="field-label" for="kNote">বিশেষ নোট (ঐচ্ছিক)</label>
        <input class="input" id="kNote" value="${esc(karigor?.note || "")}" placeholder="যেমন: শুধুমাত্র শার্ট ও পাঞ্জাবি কাটিং করেন" />
      </div>
    </form>
  `;

  const api = sheet({
    title: isEdit ? "কারিগর তথ্য এডিট" : "নতুন কারিগর যোগ",
    body,
    foot: `
      <button class="btn btn-primary" id="btnSaveKarigor">${isEdit ? "আপডেট করুন" : "যোগ করুন"}</button>
      <button class="btn btn-ghost" id="btnCancelKarigor">বাতিল</button>
    `,
    onMount: (a) => {
      a.foot?.querySelector("#btnCancelKarigor")?.addEventListener("click", () => a.close());

      // রেট অপশন অন-অফ টগল লিসেনার
      const enableRatesCb = a.body.querySelector("#kEnableRates");
      const ratesContainer = a.body.querySelector("#kRatesContainer");
      const rateToggleWrapper = a.body.querySelector("#kRateToggleWrapper");
      const rateToggleLabel = a.body.querySelector("#kRateToggleLabel");
      const rateStatusText = a.body.querySelector("#kRateStatusText");

      enableRatesCb?.addEventListener("change", () => {
        const on = enableRatesCb.checked;
        if (ratesContainer) ratesContainer.style.display = on ? "" : "none";
        if (rateToggleLabel) {
          rateToggleLabel.textContent = on ? "চালু (ON)" : "বন্ধ (OFF)";
          rateToggleLabel.style.color = on ? "#059669" : "#64748b";
        }
        if (rateToggleWrapper) {
          rateToggleWrapper.style.background = on ? "#ecfdf5" : "#f1f5f9";
          rateToggleWrapper.style.borderColor = on ? "#10b981" : "#cbd5e1";
        }
        if (rateStatusText) {
          rateStatusText.textContent = on ? "মজুরি রেট অপশন চালু আছে" : "মজুরি রেট অপশন বন্ধ আছে (হাইড করা)";
        }
      });

      const saveKarigorBtn = a.foot?.querySelector("#btnSaveKarigor");
      saveKarigorBtn?.addEventListener("click", () => guardAction(saveKarigorBtn, async () => {
        const form = a.body.querySelector("#karigorForm");
        const name = form.querySelector("#kName").value.trim();
        if (!name) {
          toast("কারিগরের নাম লিখুন।", "err");
          form.querySelector("#kName").focus();
          return;
        }

        const isRatesOn = Boolean(form.querySelector("#kEnableRates")?.checked);
        const ratesObj = {};
        if (isRatesOn) {
          form.querySelectorAll("input[data-rate-key]").forEach((inp) => {
            const val = num(inp.value, 0);
            if (val > 0) ratesObj[inp.dataset.rateKey] = val;
          });
        }

        const payload = {
          id: karigor?.id || "",
          name,
          phone: form.querySelector("#kPhone").value.trim(),
          enableRates: isRatesOn,
          rates: ratesObj,
          openingDue: num(form.querySelector("#kOpeningDue")?.value, 0),
          openingAdvance: num(form.querySelector("#kOpeningAdvance")?.value, 0),
          status: form.querySelector("#kStatus").value,
          note: form.querySelector("#kNote").value.trim()
        };

        try {
          await saveKarigor(payload);
          a.close();
          toast(isEdit ? "কারিগর তথ্য আপডেট হয়েছে ✅" : "নতুন কারিগর যোগ হয়েছে ✅");
          if (onSaved) onSaved();
          if (ctx?.refresh) ctx.refresh();
        } catch (err) {
          toast(err?.message || "সংরক্ষণ করা যায়নি", "err");
        }
      }));
    }
  });
}

/**
 * কাজ দায়িত্ব দিন (Assign Task) মডাল — একক ও একাধিক (বাল্ক) অর্ডার অ্যাসাইন সাপোর্ট
 */
export async function openAssignTaskModal(ctx, defaultKarigorId = null, defaultOrderId = null, onSaved = null) {
  const [karigors, orders] = await Promise.all([
    listKarigors(),
    listOrders()
  ]);

  const activeKarigors = karigors.filter((k) => k.status !== "inactive");
  if (!activeKarigors.length) {
    toast("আগে অন্তত একজন কারিগর যোগ করুন।", "warn", 3500);
    openKarigorModal(ctx, null, onSaved);
    return;
  }

  const cur = ctx?.state?.settings?.currency || "৳";
  let activeAssignMode = defaultOrderId ? "single" : "bulk"; // "bulk" | "single"

  // সক্রিয় বা ডেলিভারি বাকি এমন অর্ডারগুলো প্রথমে দেখানো
  const availableOrders = [...orders].sort((a, b) => {
    // আনডেলিভার্ড আগে
    const aDel = a.status === "delivered";
    const bDel = b.status === "delivered";
    if (aDel !== bDel) return aDel ? 1 : -1;
    return (b.orderNo || 0) - (a.orderNo || 0);
  });

  const selectedOrder = orders.find((o) => o.id === defaultOrderId);
  const orderItems = [];
  if (selectedOrder) {
    if (Array.isArray(selectedOrder.itemsList) && selectedOrder.itemsList.length) {
      selectedOrder.itemsList.forEach((it) => orderItems.push(it.name || "পোশাক"));
    } else if (selectedOrder.items) {
      orderItems.push(selectedOrder.items);
    }
  }

  const body = `
    <div style="font-size:13px">
      <!-- মোড সিলেক্টর ট্যাব -->
      <div style="display:flex;gap:6px;margin-bottom:12px;background:#e2e8f0;padding:3px;border-radius:8px">
        <button type="button" class="btn btn-sm ${activeAssignMode === "bulk" ? "btn-primary" : "btn-ghost"}" id="tabModeBulk" style="flex:1;font-weight:700">
          📦 একাধিক অর্ডার (বাল্ক অ্যাসাইন)
        </button>
        <button type="button" class="btn btn-sm ${activeAssignMode === "single" ? "btn-primary" : "btn-ghost"}" id="tabModeSingle" style="flex:1;font-weight:600">
          📄 একক কাজ / বিশেষ অর্ডার
        </button>
      </div>

      <!-- সার্বজনীন কারিগর নির্বাচন -->
      <div class="field" style="margin-bottom:10px">
        <label class="field-label req" for="assignModalKarigor">কোন কারিগরকে দায়িত্ব দিচ্ছেন?</label>
        <select class="select" id="assignModalKarigor" style="font-weight:700" required>
          <option value="">-- কারিগর নির্বাচন করুন --</option>
          ${activeKarigors.map((k) => `
            <option value="${esc(k.id)}" ${defaultKarigorId === k.id ? "selected" : ""}>
              ${esc(k.name)} (${esc(k.specialty || "কারিগর")}) ${k.phone ? "— " + formatPhone(k.phone) : ""}
            </option>
          `).join("")}
        </select>
      </div>

      <!-- ১. বাল্ক অ্যাসাইন সেকশন -->
      <div id="secBulkAssign" style="${activeAssignMode === "bulk" ? "" : "display:none;"}">
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-bottom:8px">
          <div class="field" style="margin-bottom:0">
            <label class="field-label" for="bulkWorkType">কাজের ধরন</label>
            <select class="select" id="bulkWorkType">
              <option value="সেলাই">সেলাই</option>
              <option value="কাটিং">কাটিং</option>
              <option value="ইস্ত্রি/ফিনিশিং">ইস্ত্রি/ফিনিশিং</option>
              <option value="অন্যান্য">অন্যান্য</option>
            </select>
          </div>
          <div class="field" style="margin-bottom:0">
            <label class="field-label req" for="bulkAssignedAt">কাজ দেওয়ার তারিখ</label>
            <input class="input" id="bulkAssignedAt" type="date" value="${toInputDate(new Date())}" />
          </div>
        </div>

        <div style="margin-bottom:8px">
          <label style="display:inline-flex;align-items:center;gap:6px;font-size:12.5px;cursor:pointer;color:#0f766e;font-weight:700">
            <input type="checkbox" id="bulkAutoMaking" checked /> কাজ দেওয়ার পর অর্ডার স্ট্যাটাস 'তৈরি হচ্ছে (making)' করুন
          </label>
        </div>

        <!-- অর্ডার অনুসন্ধান ও দ্রুত সিলেকশন -->
        <div style="background:var(--card-subtle);padding:8px 10px;border-radius:8px;border:1px solid var(--border);margin-bottom:8px">
          <div style="display:flex;gap:6px;margin-bottom:6px">
            <input class="input" id="bulkOrderSearch" placeholder="🔍 অর্ডার নং, কাস্টমার বা ড্রেস খুঁজুন..." style="height:32px;font-size:12.5px" />
            <button type="button" class="btn btn-xs btn-soft" id="btnBulkSelectAll" style="white-space:nowrap">সব সিলেক্ট</button>
            <button type="button" class="btn btn-xs btn-ghost" id="btnBulkDeselectAll" style="white-space:nowrap">সব বাতিল</button>
          </div>
          <div class="tiny muted" style="display:flex;justify-content:space-between">
            <span>নিচের তালিকা থেকে যেসব অর্ডার কারিগরকে দিচ্ছেন তা টিক দিন:</span>
            <span id="bulkFilterCount">${toBn(availableOrders.length)}টি অর্ডার</span>
          </div>
        </div>

        <!-- স্ক্রলেবল অর্ডার চেকলিস্ট -->
        <div id="bulkOrdersContainer" style="max-height:220px;overflow-y:auto;border:1px solid var(--border);border-radius:8px;padding:4px;background:var(--card);display:flex;flex-direction:column;gap:4px">
          ${availableOrders.map((o) => `
            <div class="bulk-order-row" data-oid="${esc(o.id)}" data-hay="${esc((o.orderNo + ' ' + o.customerName + ' ' + o.items).toLowerCase())}"
              style="display:flex;align-items:center;gap:8px;padding:6px 8px;border-radius:6px;border:1px solid var(--border);background:var(--card-subtle)">
              <input type="checkbox" class="bulk-order-chk" data-oid="${esc(o.id)}" data-items="${esc(o.items)}" ${defaultOrderId === o.id ? "checked" : ""} style="cursor:pointer" />
              <div style="flex:1;min-width:0">
                <div style="font-weight:700;display:flex;gap:6px;align-items:center">
                  <span>#${toBn(o.orderNo)}</span>
                  <span style="color:var(--text-main)">${esc(o.customerName)}</span>
                  <span class="badge" style="font-size:10px;padding:1px 6px">${esc(o.status)}</span>
                </div>
                <div class="tiny muted" style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis">
                  ${esc(o.items)} ${o.deliveryDate ? ` · ডেলিভারি: ${formatDateShort(o.deliveryDate)}` : ""}
                </div>
              </div>
              <div style="display:flex;align-items:center;gap:4px;flex:none">
                <span class="tiny muted">মজুরি:</span>
                <input class="input input-sm bulk-order-rate" data-oid="${esc(o.id)}" data-items="${esc(o.items)}"
                  type="text" inputmode="numeric" value="150" style="width:68px;padding:2px 5px;text-align:right;font-weight:700" />
              </div>
            </div>
          `).join("")}
        </div>

        <div class="field" style="margin-top:8px;margin-bottom:8px">
          <label class="field-label" for="bulkNote">সার্বজনীন কাজের নির্দেশনা/নোট (ঐচ্ছিক)</label>
          <input class="input" id="bulkNote" placeholder="যেমন: কাজ দ্রুত বুঝিয়ে দিতে হবে" />
        </div>

        <div style="display:flex;justify-content:space-between;align-items:center;background:var(--primary-50);padding:8px 12px;border-radius:8px;border:1px solid var(--primary-border)">
          <span>নির্বাচিত: <b id="bulkCountDisplay" style="color:var(--primary)">০টি</b></span>
          <span>সর্বমোট মজুরি বিল: <strong id="bulkWageDisplay" style="color:var(--primary);font-size:15px">০ ${cur}</strong></span>
        </div>
      </div>

      <!-- ২. একক কাজ সেকশন -->
      <div id="secSingleAssign" style="${activeAssignMode === "single" ? "" : "display:none;"}">
        <div class="field">
          <label class="field-label req" for="taskOrder">অর্ডার নির্বাচন করুন</label>
          <select class="select" id="taskOrder">
            <option value="">-- অর্ডার নির্বাচন করুন --</option>
            ${orders.slice(0, 60).map((o) => `
              <option value="${esc(o.id)}" data-order-no="${esc(o.orderNo)}" data-cust-name="${esc(o.customerName)}" data-items="${esc(o.items)}" ${defaultOrderId === o.id ? "selected" : ""}>
                #${toBn(o.orderNo)} - ${esc(o.customerName)} (${esc(o.items)})
              </option>
            `).join("")}
          </select>
        </div>

        <div style="display:grid;grid-template-columns:1.2fr 1fr;gap:8px">
          <div class="field">
            <label class="field-label req" for="taskItemName">পোশাক / কাজের নাম</label>
            <input class="input" id="taskItemName" value="${orderItems[0] || (selectedOrder?.items || 'কামিজ')}" placeholder="যেমন: কামিজ সেলাই" />
          </div>
          <div class="field">
            <label class="field-label" for="taskWorkTypeSingle">কাজের ধাপ/ধরন</label>
            <select class="select" id="taskWorkTypeSingle">
              <option value="সেলাই">সেলাই</option>
              <option value="কাটিং">কাটিং</option>
              <option value="ইস্ত্রি/ফিনিশিং">ইস্ত্রি/ফিনিশিং</option>
              <option value="অন্যান্য">অন্যান্য</option>
            </select>
          </div>
        </div>

        <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px">
          <div class="field">
            <label class="field-label req" for="taskRate">মজুরি রেট (৳)</label>
            <input class="input" id="taskRate" type="text" inputmode="numeric" value="150" placeholder="১৫০" />
          </div>
          <div class="field">
            <label class="field-label req" for="taskQty">পরিমাণ (পিস)</label>
            <input class="input" id="taskQty" type="text" inputmode="numeric" value="১" placeholder="১" />
          </div>
        </div>

        <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px">
          <div class="field">
            <label class="field-label req" for="taskAssignedAt">কাজ দেওয়ার তারিখ</label>
            <input class="input" id="taskAssignedAt" type="date" value="${toInputDate(new Date())}" />
          </div>
          <div class="field">
            <label class="field-label" for="taskCompletedAt">জমার তারিখ (ঐচ্ছিক)</label>
            <input class="input" id="taskCompletedAt" type="date" value="" placeholder="কাজ শেষ হলে দিন" />
          </div>
        </div>

        <div class="field">
          <label class="field-label" for="taskNote">বিশেষ কাজের নির্দেশনা/নোট</label>
          <input class="input" id="taskNote" placeholder="যেমন: গলায় বিশেষ ডিজাইন, দ্রুত জমা দিতে হবে" />
        </div>
      </div>
    </div>
  `;

  sheet({
    title: "🧵 কারিগরকে কাজের দায়িত্ব দেওয়া",
    body,
    foot: `
      <button class="btn btn-primary" id="btnSaveTask">দায়িত্ব দিন ও সেভ করুন</button>
      <button class="btn btn-ghost" data-sheet-close>বাতিল</button>
    `,
    wide: true,
    onMount: (a) => {
      const karigorSelect = a.body.querySelector("#assignModalKarigor");
      const secBulk = a.body.querySelector("#secBulkAssign");
      const secSingle = a.body.querySelector("#secSingleAssign");
      const tabBulk = a.body.querySelector("#tabModeBulk");
      const tabSingle = a.body.querySelector("#tabModeSingle");
      const saveBtn = a.foot?.querySelector("#btnSaveTask");

      // ১. ট্যাব সুইচ
      tabBulk?.addEventListener("click", () => {
        activeAssignMode = "bulk";
        tabBulk.classList.replace("btn-ghost", "btn-primary");
        tabSingle.classList.replace("btn-primary", "btn-ghost");
        secBulk.style.display = "";
        secSingle.style.display = "none";
        saveBtn.textContent = "💾 নির্বাচিত কাজসমূহ দায়িত্ব দিন ও সেভ করুন";
        updateBulkRates();
      });

      tabSingle?.addEventListener("click", () => {
        activeAssignMode = "single";
        tabSingle.classList.replace("btn-ghost", "btn-primary");
        tabBulk.classList.replace("btn-primary", "btn-ghost");
        secSingle.style.display = "";
        secBulk.style.display = "none";
        saveBtn.textContent = "💾 দায়িত্ব দিন ও সেভ করুন";
        updateSingleAutoRate();
      });

      // ২. বাল্ক মোড উপাদানসমূহ
      const bulkWorkType = a.body.querySelector("#bulkWorkType");
      const bulkSearch = a.body.querySelector("#bulkOrderSearch");
      const bulkRows = Array.from(a.body.querySelectorAll(".bulk-order-row"));
      const bulkChks = Array.from(a.body.querySelectorAll(".bulk-order-chk"));
      const bulkRateInps = Array.from(a.body.querySelectorAll(".bulk-order-rate"));
      const bulkCountDisp = a.body.querySelector("#bulkCountDisplay");
      const bulkWageDisp = a.body.querySelector("#bulkWageDisplay");

      const updateBulkRates = () => {
        const kId = karigorSelect.value;
        const targetK = karigors.find((k) => k.id === kId);
        const wType = bulkWorkType?.value || "সেলাই";

        bulkRateInps.forEach((inp) => {
          if (targetK) {
            const items = inp.dataset.items || "";
            const rate = getKarigorRate(targetK, items, wType);
            inp.value = toBn(rate);
          }
        });
        recalculateBulkTotal();
      };

      const recalculateBulkTotal = () => {
        let count = 0;
        let total = 0;
        bulkChks.forEach((chk) => {
          if (chk.checked) {
            count++;
            const oid = chk.dataset.oid;
            const rateInp = a.body.querySelector(`.bulk-order-rate[data-oid="${oid}"]`);
            total += num(rateInp?.value, 0);
          }
        });
        bulkCountDisp.textContent = `${toBn(count)}টি`;
        bulkWageDisp.textContent = money(total, cur);
      };

      bulkChks.forEach((chk) => chk.addEventListener("change", recalculateBulkTotal));
      bulkRateInps.forEach((inp) => {
        inp.addEventListener("input", () => {
          inp.value = toBn(inp.value);
          recalculateBulkTotal();
        });
      });

      // সার্চ ফিল্টার
      bulkSearch?.addEventListener("input", () => {
        const q = bulkSearch.value.trim().toLowerCase();
        let visibleCount = 0;
        bulkRows.forEach((r) => {
          const hay = r.dataset.hay || "";
          const match = !q || hay.includes(q);
          r.style.display = match ? "flex" : "none";
          if (match) visibleCount++;
        });
        const cntEl = a.body.querySelector("#bulkFilterCount");
        if (cntEl) cntEl.textContent = `${toBn(visibleCount)}টি অর্ডার`;
      });

      // সব সিলেক্ট / আনচেক
      a.body.querySelector("#btnBulkSelectAll")?.addEventListener("click", () => {
        bulkRows.forEach((r) => {
          if (r.style.display !== "none") {
            const chk = r.querySelector(".bulk-order-chk");
            if (chk) chk.checked = true;
          }
        });
        recalculateBulkTotal();
      });

      a.body.querySelector("#btnBulkDeselectAll")?.addEventListener("click", () => {
        bulkChks.forEach((chk) => (chk.checked = false));
        recalculateBulkTotal();
      });

      bulkWorkType?.addEventListener("change", updateBulkRates);

      // ৩. একক মোড উপাদানসমূহ
      const orderSelect = a.body.querySelector("#taskOrder");
      const rateInput = a.body.querySelector("#taskRate");
      const itemInput = a.body.querySelector("#taskItemName");
      const workTypeSingle = a.body.querySelector("#taskWorkTypeSingle");

      const updateSingleAutoRate = () => {
        const kId = karigorSelect.value;
        const targetK = karigors.find((k) => k.id === kId);
        if (!targetK || targetK.enableRates === false || !targetK.rates) {
          if (rateInput && targetK?.enableRates === false) rateInput.value = "";
          return;
        }
        const itemVal = (itemInput?.value || "").toLowerCase();
        const typeVal = workTypeSingle?.value || "সেলাই";

        const rate = getKarigorRate(targetK, itemVal, typeVal);
        if (rateInput) rateInput.value = toBn(rate);
      };

      orderSelect?.addEventListener("change", () => {
        const opt = orderSelect.selectedOptions[0];
        if (opt && opt.dataset.items) {
          if (itemInput) itemInput.value = opt.dataset.items.split("+")[0].trim();
          updateSingleAutoRate();
        }
      });
      workTypeSingle?.addEventListener("change", updateSingleAutoRate);
      itemInput?.addEventListener("input", updateSingleAutoRate);

      // কারিগর নির্বাচন পরিবর্তন
      karigorSelect.addEventListener("change", () => {
        if (activeAssignMode === "bulk") updateBulkRates();
        else updateSingleAutoRate();
      });

      // প্রথমবার রেট সেট করা
      if (karigors.length > 0) {
        if (!karigorSelect.value) karigorSelect.value = karigors[0].id;
        if (activeAssignMode === "bulk") updateBulkRates();
        else updateSingleAutoRate();
      }

      // ৪. সেভ বাটন হ্যান্ডলার
      saveBtn?.addEventListener("click", () => guardAction(saveBtn, async () => {
        const kId = karigorSelect.value;
        if (!kId) {
          toast("কারিগর নির্বাচন করুন।", "err");
          karigorSelect.focus();
          return;
        }
        const selectedK = karigors.find((k) => k.id === kId);

        // বাল্ক মোড সেভ
        if (activeAssignMode === "bulk") {
          const checkedChks = bulkChks.filter((c) => c.checked);
          if (!checkedChks.length) {
            toast("অন্তত একটি অর্ডার সিলেক্ট করুন।", "err");
            return;
          }

          const targetIds = checkedChks.map((c) => c.dataset.oid);
          const wType = bulkWorkType.value || "সেলাই";
          const assignDate = a.body.querySelector("#bulkAssignedAt")?.value || todayISO();
          const autoMaking = a.body.querySelector("#bulkAutoMaking")?.checked || false;
          const note = a.body.querySelector("#bulkNote")?.value.trim() || "";

          const ratesMap = {};
          targetIds.forEach((oid) => {
            const rInp = a.body.querySelector(`.bulk-order-rate[data-oid="${oid}"]`);
            ratesMap[oid] = num(rInp?.value, 0);
          });

          try {
            await bulkAssignOrdersToKarigor({
              karigorId: kId,
              orderIds: targetIds,
              workType: wType,
              assignedAt: assignDate,
              rates: ratesMap,
              note,
              updateStatusTo: autoMaking ? "making" : null
            });

            a.close();
            toast(`${toBn(targetIds.length)}টি অর্ডার কারিগর ${selectedK?.name}-কে সফলভাবে দায়িত্ব দেওয়া হয়েছে ✅`, "ok", 3500);
            if (selectedK) {
              triggerKarigorAssignSms(selectedK, {
                orderNo: targetIds.length === 1 ? (orders.find((o) => o.id === targetIds[0])?.orderNo || "") : `${toBn(targetIds.length)}টি অর্ডার`,
                itemName: `${toBn(targetIds.length)}টি পোশাক`,
                workType: wType,
                rate: Object.values(ratesMap).reduce((s, v) => s + num(v, 0), 0),
                quantity: 1
              }, ctx?.state?.settings).catch(() => { });
            }
            if (onSaved) await onSaved();
            if (ctx?.refresh) await ctx.refresh();

            const printOk = await dialog({
              emoji: "🖨️",
              title: "কারিগর কাজের স্লিপ প্রিন্ট করবেন?",
              text: `কারিগর ${selectedK?.name}-কে ${toBn(targetIds.length)}টি কাজ দেওয়া হয়েছে। কারিগর স্লিপসমূহ এখনই প্রিন্ট করবেন?`,
              okText: "🖨️ স্লিপ প্রিন্ট করুন",
              cancelText: "না, পরে করবো"
            });
            if (printOk) {
              const allO = await listOrders();
              const targetOrders = allO.filter((o) => targetIds.includes(o.id));
              printKarigorSlips(targetOrders);
            }
          } catch (err) {
            toast(err?.message || "কাজ দায়িত্ব দেওয়া সম্ভব হয়নি", "err");
          }
          return;
        }

        // একক মোড সেভ
        const oId = orderSelect.value;
        if (!oId) {
          toast("অর্ডার নির্বাচন করুন।", "err");
          orderSelect.focus();
          return;
        }

        const selectedO = orders.find((o) => o.id === oId);
        const rate = num(rateInput.value, 0);
        const qty = num(a.body.querySelector("#taskQty")?.value, 1);
        const assignedAt = a.body.querySelector("#taskAssignedAt")?.value || todayISO();
        const completedAt = a.body.querySelector("#taskCompletedAt")?.value || null;

        const payload = {
          karigorId: kId,
          karigorName: selectedK?.name || "",
          orderId: oId,
          orderNo: selectedO?.orderNo || 0,
          customerName: selectedO?.customerName || "",
          customerPhone: selectedO?.customerPhone || "",
          itemName: itemInput.value.trim() || "পোশাক",
          workType: workTypeSingle.value,
          rate,
          quantity: qty,
          totalBill: rate * qty,
          assignedAt,
          completedAt,
          status: completedAt ? "completed" : "in_progress",
          note: a.body.querySelector("#taskNote")?.value.trim() || ""
        };

        try {
          await saveKarigorTask(payload);
          a.close();
          toast("কাজটি সফলভাবে কারিগরকে দেওয়া হয়েছে ✅");
          if (selectedK) {
            triggerKarigorAssignSms(selectedK, payload, ctx?.state?.settings).catch(() => { });
          }
          if (onSaved) await onSaved();
          if (ctx?.refresh) await ctx.refresh();

          const printOk = await dialog({
            emoji: "🖨️",
            title: "কারিগর কাজের স্লিপ প্রিন্ট করবেন?",
            text: `কারিগর ${selectedK?.name}-কে কাজ দেওয়া হয়েছে। কারিগরের কাজের স্লিপ এখনই প্রিন্ট করবেন?`,
            okText: "🖨️ স্লিপ প্রিন্ট করুন",
            cancelText: "না, পরে করবো"
          });
          if (printOk) {
            const o = (await getOrder(oId)) || selectedO;
            printKarigorSlips(o);
          }
        } catch (err) {
          toast(err?.message || "সংরক্ষণ করা যায়নি", "err");
        }
      }));
    }
  });
}

/**
 * দৈনিক মোট কাজ এন্ট্রি মডাল — কোনো বিস্তারিত পোশাক/মাপ ছাড়াই সরাসরি মোট টাকার হিসাব রাখা
 */
export async function openDailyWorkModal(ctx, defaultKarigorId = null, defaultDate = null, onSaved = null) {
  const karigors = await listKarigors();
  const activeKarigors = karigors.filter((k) => k.status !== "inactive");
  if (!activeKarigors.length) {
    toast("আগে অন্তত একজন কারিগর যোগ করুন।", "warn");
    openKarigorModal(ctx, null, onSaved);
    return;
  }

  const selectedDate = defaultDate || toInputDate(new Date());

  const body = `
    <form id="dailyWorkForm" novalidate autocomplete="off">
      <div class="field" style="margin-bottom:10px">
        <label class="field-label req" for="dwKarigor">কোন কারিগরের কাজ?</label>
        <select class="select" id="dwKarigor" required style="font-weight:700">
          <option value="">-- কারিগর নির্বাচন করুন --</option>
          ${activeKarigors.map((k) => `
            <option value="${esc(k.id)}" ${defaultKarigorId === k.id ? "selected" : ""}>
              ${esc(k.name)} (${esc(k.specialty || "কারিগর")}) ${k.phone ? "— " + formatPhone(k.phone) : ""}
            </option>
          `).join("")}
        </select>
      </div>

      <div class="field" style="margin-bottom:10px">
        <label class="field-label req" for="dwDate">কাজের তারিখ</label>
        <input class="input" id="dwDate" type="date" value="${selectedDate}" required />
      </div>

      <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-bottom:10px">
        <div class="field" style="margin-bottom:0">
          <label class="field-label" for="dwAmount">মোট কাজের টাকা (৳)</label>
          <input class="input" id="dwAmount" type="number" min="0" inputmode="numeric" placeholder="যেমন: ১২০০" style="font-size:16px;font-weight:800;color:#0f766e" />
        </div>
        <div class="field" style="margin-bottom:0">
          <label class="field-label" for="dwPaidAmount">টাকা নিয়েছে (৳)</label>
          <input class="input" id="dwPaidAmount" type="number" min="0" inputmode="numeric" placeholder="যেমন: ৫০০" style="font-size:16px;font-weight:800;color:#dc2626" />
        </div>
      </div>

      <div class="field" style="margin-bottom:10px">
        <label class="field-label" for="dwNote">কাজের সংক্ষিপ্ত নোট / বিবরণ (ঐচ্ছিক)</label>
        <input class="input" id="dwNote" placeholder="যেমন: সারাদিনের মোট সেলাই কাজ, বা ৮টি ব্লাউজ" />
      </div>

      <label style="display:flex;align-items:center;gap:8px;font-size:12.5px;cursor:pointer;margin-bottom:10px;user-select:none">
        <input type="checkbox" id="dwSyncCash" checked style="width:16px;height:16px;accent-color:#0f766e" />
        <span>টাকা নিয়েছে পরিমাণটি <b>ক্যাশ খাতায়</b> খরচ হিসেবে যুক্ত করুন</span>
      </label>

      <div style="background:#f0fdf4;border:1px solid #bbf7d0;padding:8px 12px;border-radius:8px;font-size:12px;color:#166534">
        💡 <b>সহজ এন্ট্রি:</b> এখানে কাজের টাকা, টাকা নিয়েছে বা দুটোই একসাথে সংরক্ষণ করতে পারবেন। এটি কারিগরের মোট হিসাব, পাওনা ও ক্যালেন্ডারে যুক্ত হয়ে যাবে।
      </div>
    </form>
  `;

  sheet({
    title: "💰 দৈনিক মোট কাজের হিসাব এন্ট্রি",
    body,
    foot: `
      <button class="btn btn-primary" id="btnSaveDailyWork">💾 সেভ করুন</button>
      <button class="btn btn-ghost" data-sheet-close>বাতিল</button>
    `,
    onMount: (a) => {
      const form = a.body.querySelector("#dailyWorkForm");
      const kSelect = form.querySelector("#dwKarigor");
      const amountInput = form.querySelector("#dwAmount");
      const paidInput = form.querySelector("#dwPaidAmount");

      if (activeKarigors.length === 1 && !kSelect.value) {
        kSelect.value = activeKarigors[0].id;
      }
      setTimeout(() => amountInput?.focus(), 150);

      const saveDailyWorkBtn = a.foot?.querySelector("#btnSaveDailyWork");
      saveDailyWorkBtn?.addEventListener("click", () => guardAction(saveDailyWorkBtn, async () => {
        const kId = kSelect.value;
        if (!kId) {
          toast("কারিগর নির্বাচন করুন।", "err");
          kSelect.focus();
          return;
        }

        const amt = num(amountInput.value, 0);
        const paidAmt = num(paidInput?.value, 0);
        if (amt <= 0 && paidAmt <= 0) {
          toast("কাজের টাকা অথবা টাকা নিয়েছে — যেকোনো একটি পরিমাণ দিন (০ এর বেশি)।", "err");
          amountInput.focus();
          return;
        }

        const targetK = activeKarigors.find((k) => k.id === kId);
        const workDate = form.querySelector("#dwDate").value || todayISO();
        const note = form.querySelector("#dwNote").value.trim();
        const syncCash = form.querySelector("#dwSyncCash")?.checked ?? true;

        try {
          if (amt > 0) {
            await saveKarigorTask({
              karigorId: kId,
              karigorName: targetK?.name || "",
              itemName: note || "সারাদিনের মোট কাজ",
              workType: "দৈনিক কাজ",
              rate: amt,
              quantity: 1,
              totalBill: amt,
              assignedAt: workDate,
              completedAt: workDate,
              status: "completed",
              note: note ? `দৈনিক কাজ: ${note}` : "সারাদিনের মোট কাজের এন্ট্রি"
            });
          }

          if (paidAmt > 0) {
            await addKarigorPayment({
              karigorId: kId,
              karigorName: targetK?.name || "",
              amount: paidAmt,
              type: "settlement",
              date: workDate,
              method: "ক্যাশ",
              note: note ? `দৈনিক নগদ গ্রহণ: ${note}` : "দৈনিক নগদ গ্রহণ",
              syncCashKhata: syncCash
            });
          }

          a.close();
          const parts = [];
          if (amt > 0) parts.push(`কাজ ৳${toBn(amt)}`);
          if (paidAmt > 0) parts.push(`টাকা নিয়েছে ৳${toBn(paidAmt)}`);
          toast(`কারিগর ${targetK?.name}-এর ${formatDateShort(workDate)}-এর ${parts.join(" ও ")} সেভ হয়েছে ✅`);
          if (targetK) {
            triggerKarigorStatusSms(targetK, { totalWork: amt, totalPaid: paidAmt, netDue: amt - paidAmt, activeCount: 0 }, ctx?.state?.settings).catch(() => { });
          }
          if (onSaved) await onSaved();
          if (ctx?.refresh) await ctx.refresh();
        } catch (err) {
          toast(err?.message || "সেভ করা যায়নি", "err");
        }
      }));
    }
  });
}

/**
 * কারিগরকে অগ্রিম / মজুরি প্রদান মডাল
 */
export async function openKarigorPaymentModal(ctx, defaultKarigorId = null, defaultDate = null, onSaved = null) {
  if (typeof defaultDate === "function") {
    onSaved = defaultDate;
    defaultDate = null;
  }
  const karigors = await listKarigors();
  if (!karigors.length) {
    toast("আগে অন্তত একজন কারিগর যোগ করুন।", "warn");
    return;
  }

  const body = `
    <form id="karigorPayForm" novalidate autocomplete="off">
      <div class="field">
        <label class="field-label req" for="payKarigor">কারিগর নির্বাচন করুন</label>
        <select class="select" id="payKarigor" required>
          <option value="">-- কারিগর নির্বাচন করুন --</option>
          ${karigors.map((k) => `
            <option value="${esc(k.id)}" ${defaultKarigorId === k.id ? "selected" : ""}>
              ${esc(k.name)} (${k.phone ? formatPhone(k.phone) : "ফোন নেই"})
            </option>
          `).join("")}
        </select>
      </div>

      <div style="display:grid;grid-template-columns:1.2fr 1fr;gap:8px">
        <div class="field">
          <label class="field-label req" for="payAmount">টাকার পরিমাণ (৳)</label>
          <input class="input" id="payAmount" type="number" inputmode="numeric" placeholder="৫০০" required />
        </div>
        <div class="field">
          <label class="field-label" for="payType">লেনদেনের ধরন</label>
          <select class="select" id="payType">
            <option value="advance">অগ্রিম টাকা (Advance)</option>
            <option value="settlement">মজুরি পরিশোধ (Bill Pay)</option>
          </select>
        </div>
      </div>

      <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px">
        <div class="field">
          <label class="field-label req" for="payDate">তারিখ</label>
          <input class="input" id="payDate" type="date" value="${defaultDate || toInputDate(new Date())}" required />
        </div>
        <div class="field">
          <label class="field-label" for="payMethod">পরিশোধের মাধ্যম</label>
          <select class="select" id="payMethod">
            <option value="ক্যাশ">ক্যাশ</option>
            <option value="বিকাশ">বিকাশ</option>
            <option value="নগদ">নগদ</option>
            <option value="ব্যাংক">ব্যাংক</option>
          </select>
        </div>
      </div>

      <div class="field">
        <label class="field-label" for="payNote">নোট (ঐচ্ছিক)</label>
        <input class="input" id="payNote" placeholder="যেমন: ঈদের খরচের জন্য অগ্রিম" />
      </div>

      <div class="field">
        <label style="display:inline-flex;align-items:center;gap:6px;cursor:pointer;font-weight:600;font-size:13px">
          <input type="checkbox" id="syncCash" checked />
          দোকানের মূল ক্যাশ খাতায় খরচ হিসেবে যুক্ত করুন
        </label>
        <div class="tiny muted" style="margin-left:22px">চেক থাকলে ক্যাশ আউট খাতার 'কর্মচারীর বেতন' হিসাবে টাকাটি যুক্ত হবে।</div>
      </div>
    </form>
  `;

  sheet({
    title: "💸 কারিগরকে অগ্রিম / মজুরি প্রদান",
    body,
    foot: `
      <button class="btn btn-primary" id="btnSavePayment">টাকা প্রদান নিশ্চিত করুন</button>
      <button class="btn btn-ghost" id="btnCancelPayment">বাতিল</button>
    `,
    onMount: (a) => {
      a.foot?.querySelector("#btnCancelPayment")?.addEventListener("click", () => a.close());
      const savePaymentBtn = a.foot?.querySelector("#btnSavePayment");
      savePaymentBtn?.addEventListener("click", () => guardAction(savePaymentBtn, async () => {
        const form = a.body.querySelector("#karigorPayForm");
        const kId = form.querySelector("#payKarigor").value;
        const amount = num(form.querySelector("#payAmount").value);
        if (!kId) {
          toast("কারিগর নির্বাচন করুন।", "err");
          return;
        }
        if (amount <= 0) {
          toast("টাকার পরিমাণ ০ এর বেশি হতে হবে।", "err");
          form.querySelector("#payAmount").focus();
          return;
        }

        const selectedK = karigors.find((k) => k.id === kId);
        const payload = {
          karigorId: kId,
          karigorName: selectedK?.name || "",
          amount,
          type: form.querySelector("#payType").value,
          date: form.querySelector("#payDate").value || todayISO(),
          method: form.querySelector("#payMethod").value,
          note: form.querySelector("#payNote").value.trim(),
          syncCashKhata: form.querySelector("#syncCash")?.checked
        };

        try {
          await addKarigorPayment(payload);
          a.close();
          toast("টাকা প্রদানের হিসাব সংরক্ষিত হয়েছে ✅");
          if (selectedK) {
            triggerKarigorStatusSms(selectedK, { totalWork: 0, totalPaid: amount, netDue: -amount, activeCount: 0 }, ctx?.state?.settings).catch(() => { });
          }
          if (onSaved) onSaved();
          if (ctx?.refresh) ctx.refresh();
        } catch (err) {
          toast(err?.message || "সংরক্ষণ করা যায়নি", "err");
        }
      }));
    }
  });
}

/**
 * কারিগরের কাজের হিসাব স্লিপ প্রিন্ট (Settlement Slip)
 */
export function printKarigorSettlementSlip(karigor, tasks, payments, rangeLabel, fromDate, toDate, settings = {}) {
  const shopName = settings.shopName || "আমার টেইলার্স";
  const shopPhone = settings.shopPhone || "";
  const shopAddress = settings.shopAddress || "";
  const cur = settings.currency || "৳";

  const opDue = num(karigor?.openingDue, 0);
  const opAdv = num(karigor?.openingAdvance, 0);

  const completed = tasks.filter((t) => t.status === "completed");
  const inProgress = tasks.filter((t) => t.status === "in_progress");

  const totalEarned = completed.reduce((s, t) => s + num(t.totalBill || (t.rate * t.quantity)), 0);
  const totalAdvances = payments.reduce((s, p) => s + num(p.amount), 0);
  const periodNet = totalEarned - totalAdvances;
  const netDue = (totalEarned + opDue) - (totalAdvances + opAdv);

  // তারিখ অনুযায়ী আজকের কাজ ও টাকা নিলো পাশাপাশি সাজানো (ছবির ফরমেট অনুযায়ী)
  const dateMap = new Map();
  const getDateKey = (raw) => toInputDate(raw || new Date()) || "0000-00-00";

  // তারিখ অনুযায়ী উর্ধ্বক্রমে (পুরনো থেকে নতুন) সাজানো
  const sortedTasks = [...completed].sort((a, b) => {
    const da = getDateKey(a.completedAt || a.assignedAt || a.date || a.createdAt);
    const db = getDateKey(b.completedAt || b.assignedAt || b.date || b.createdAt);
    return da.localeCompare(db);
  });
  const sortedPayments = [...payments].sort((a, b) => {
    const da = getDateKey(a.date || a.createdAt);
    const db = getDateKey(b.date || b.createdAt);
    return da.localeCompare(db);
  });

  sortedTasks.forEach((t) => {
    const key = getDateKey(t.completedAt || t.assignedAt || t.date || t.createdAt);
    if (!dateMap.has(key)) dateMap.set(key, { tasks: [], payments: [] });
    dateMap.get(key).tasks.push(t);
  });
  sortedPayments.forEach((p) => {
    const key = getDateKey(p.date || p.createdAt);
    if (!dateMap.has(key)) dateMap.set(key, { tasks: [], payments: [] });
    dateMap.get(key).payments.push(p);
  });

  const pairedRows = [];
  const sortedDates = Array.from(dateMap.keys()).sort((a, b) => a.localeCompare(b));
  sortedDates.forEach((dKey) => {
    const bucket = dateMap.get(dKey);
    const maxLen = Math.max(bucket.tasks.length, bucket.payments.length);
    for (let i = 0; i < maxLen; i++) {
      pairedRows.push({
        dateKey: dKey,
        isSameDateRepeat: i > 0,
        task: bucket.tasks[i] || null,
        payment: bucket.payments[i] || null
      });
    }
  });

  // লেখার পরিমাণ অনুযায়ী সাইজ স্বয়ংক্রিয় নির্ধারণ
  const totalEntries = pairedRows.length;
  const defaultSize = totalEntries <= 6 ? "quarter" : "half";

  const doc = `<!DOCTYPE html>
<html lang="bn-BD" dir="ltr">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>কারিগরের মজুরি হিসাব স্লিপ - ${esc(karigor.name)}</title>
  <link href="https://fonts.googleapis.com/css2?family=Noto+Sans+Bengali:wght@500;600;700;800;900&family=Hind+Siliguri:wght@500;600;700;800&display=swap" rel="stylesheet" />
  <style id="printPageStyle">
    @page {
      size: ${defaultSize === 'quarter' ? '105mm 148mm' : defaultSize === 'half' ? '210mm 148mm' : 'A4 portrait'};
      margin: ${defaultSize === 'quarter' ? '2mm' : '4mm'};
    }
  </style>
  <style>
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body {
      font-family: "Noto Sans Bengali", "Hind Siliguri", "Kalpurush", "SolaimanLipi", Arial, sans-serif;
      font-size: 13px;
      color: #0f172a;
      background: #f1f5f9;
      -webkit-print-color-adjust: exact;
      print-color-adjust: exact;
    }

    .toolbar {
      position: sticky;
      top: 0;
      background: #b91c1c;
      color: #fff;
      padding: 8px 16px;
      display: flex;
      justify-content: space-between;
      align-items: center;
      flex-wrap: wrap;
      gap: 10px;
      box-shadow: 0 2px 10px rgba(0,0,0,0.15);
      z-index: 100;
    }
    .toolbar-left {
      display: flex;
      align-items: center;
      gap: 12px;
      flex-wrap: wrap;
    }
    .size-btn-group {
      display: inline-flex;
      background: rgba(0,0,0,0.22);
      padding: 3px;
      border-radius: 6px;
      gap: 3px;
    }
    .btn-size {
      font-family: inherit;
      font-size: 12px;
      font-weight: 700;
      padding: 5px 12px;
      border: 0;
      border-radius: 4px;
      cursor: pointer;
      background: transparent;
      color: #e2e8f0;
      transition: all 0.15s ease;
    }
    .btn-size:hover {
      background: rgba(255,255,255,0.15);
      color: #fff;
    }
    .btn-size.active {
      background: #fff;
      color: #b91c1c;
      font-weight: 800;
      box-shadow: 0 1px 3px rgba(0,0,0,0.2);
    }

    .toolbar-right button {
      font-family: inherit;
      font-size: 13px;
      font-weight: 700;
      padding: 6px 16px;
      border: 0;
      border-radius: 6px;
      cursor: pointer;
      margin-left: 6px;
    }
    .btn-print { background: #fff; color: #b91c1c; }
    .btn-close { background: rgba(255,255,255,0.2); color: #fff; }

    /* মূল স্লিপ কার্ড */
    .print-page {
      background: #fff;
      margin: 14px auto;
      border-radius: 6px;
      box-shadow: 0 4px 18px rgba(0,0,0,0.08);
      transition: all 0.2s ease;
    }

    /* সংখ্যা ও ডিজিট বোল্ড ডিসপ্লে */
    .digit-badge {
      font-family: "Noto Sans Bengali", "Hind Siliguri", "Kalpurush", sans-serif;
      font-size: 13.5px !important;
      font-weight: 800 !important;
      color: #0f172a !important;
      display: inline-block;
      line-height: 1;
    }

    /* ১/৪ A4 সাইজ (চার ভাগের এক ভাগ - Quarter A4 / A6: 105mm x 148mm) */
    body.size-quarter .print-page {
      width: 100mm;
      max-width: 100mm;
      max-height: 144mm;
      padding: 3mm 4.5mm 2.5mm 4.5mm;
      font-size: 10.5px;
      line-height: 1.25;
      border: 1.5px dashed #b91c1c;
      overflow: hidden;
    }
    body.size-quarter .shop-header {
      padding-bottom: 2px;
      margin-bottom: 3px;
      border-bottom: 1.5px solid #b91c1c;
    }
    body.size-quarter .shop-name { font-size: 15px; font-weight: 900; }
    body.size-quarter .shop-meta { font-size: 9px; line-height: 1.2; }
    body.size-quarter .slip-title-box {
      padding: 2.5px 6px;
      margin-bottom: 3px;
      border-radius: 4px;
    }
    body.size-quarter .slip-title { font-size: 11px; font-weight: 800; }
    body.size-quarter .slip-date { font-size: 9.5px; font-weight: 700; }
    body.size-quarter .info-grid {
      font-size: 10px;
      padding: 3px 6px;
      margin-bottom: 4px;
      gap: 3px;
      line-height: 1.25;
    }
    body.size-quarter .section-head { font-size: 10.5px; margin-bottom: 2px; font-weight: 800; }
    body.size-quarter table { font-size: 10px; margin-bottom: 4px; }
    body.size-quarter th { padding: 2.5px 3.5px; font-size: 9.5px; }
    body.size-quarter td { padding: 2.5px 3.5px; font-size: 10px; }
    body.size-quarter .col-wide-only { display: none !important; }
    body.size-quarter .desc-compact-meta { display: block; font-size: 9px; color: #64748b; margin-top: 1px; }
    body.size-quarter .summary-box { margin-bottom: 5px; }
    body.size-quarter .summary-table { width: 195px; font-size: 10px; }
    body.size-quarter .sum-row { padding: 2px 6px; }
    body.size-quarter .sum-row.total { font-size: 11.5px; padding: 2.5px 6px; }
    body.size-quarter .sign-row { margin-top: 12px; padding-top: 3px; }
    body.size-quarter .sign-box { width: 85px; font-size: 9px; padding-top: 2px; }
    body.size-quarter .cut-guide-quarter { display: block; }
    body.size-quarter .cut-guide-half { display: none; }

    /* ২/৪ A4 সাইজ (চার ভাগের দুই ভাগ - হাফ পেপার / অর্ধেক A4 / A5) */
    body.size-half .print-page {
      width: 195mm;
      max-width: 195mm;
      max-height: 144mm;
      padding: 6mm 8mm;
      font-size: 12px;
      line-height: 1.35;
      border-bottom: 2px dashed #b91c1c;
      overflow: hidden;
    }
    body.size-half .shop-name { font-size: 20px; font-weight: 900; }
    body.size-half .shop-meta { font-size: 11px; }
    body.size-half .slip-title { font-size: 14px; font-weight: 800; }
    body.size-half .slip-date { font-size: 11px; }
    body.size-half .info-grid { font-size: 12px; padding: 6px 10px; margin-bottom: 8px; gap: 6px; }
    body.size-half .section-head { font-size: 12.5px; margin-bottom: 4px; font-weight: 800; }
    body.size-half table { font-size: 11.5px; margin-bottom: 8px; }
    body.size-half th { padding: 5px 6px; }
    body.size-half td { padding: 4.5px 6px; }
    body.size-half .col-wide-only { display: table-cell !important; }
    body.size-half .desc-compact-meta { display: none !important; }
    body.size-half .summary-table { width: 250px; font-size: 12px; }
    body.size-half .sum-row { padding: 4px 8px; }
    body.size-half .sum-row.total { font-size: 13.5px; }
    body.size-half .sign-row { margin-top: 24px; padding-top: 6px; }
    body.size-half .sign-box { width: 140px; font-size: 11px; }
    body.size-half .cut-guide-quarter { display: none; }
    body.size-half .cut-guide-half { display: block; }

    /* ফুল A4 সাইজ (Full Page) */
    body.size-full .print-page {
      width: 205mm;
      max-width: 205mm;
      padding: 12mm 14mm;
      font-size: 13px;
      border: none;
    }
    body.size-full .shop-name { font-size: 24px; font-weight: 900; }
    body.size-full .shop-meta { font-size: 12px; }
    body.size-full .slip-title { font-size: 16px; font-weight: 800; }
    body.size-full .slip-date { font-size: 12px; }
    body.size-full .info-grid { font-size: 13px; padding: 10px 14px; margin-bottom: 14px; gap: 10px; }
    body.size-full .section-head { font-size: 13.5px; margin-bottom: 6px; }
    body.size-full table { font-size: 12.5px; margin-bottom: 14px; }
    body.size-full th { padding: 7px 8px; }
    body.size-full td { padding: 6px 8px; }
    body.size-full .col-wide-only { display: table-cell !important; }
    body.size-full .desc-compact-meta { display: none !important; }
    body.size-full .summary-table { width: 280px; font-size: 13px; }
    body.size-full .sum-row { padding: 6px 12px; }
    body.size-full .sum-row.total { font-size: 15px; }
    body.size-full .sign-row { margin-top: 40px; padding-top: 8px; }
    body.size-full .sign-box { width: 170px; font-size: 12px; }
    body.size-full .cut-guide-quarter { display: none; }
    body.size-full .cut-guide-half { display: none; }

    /* সাধারণ উপাদানসমূহ */
    .shop-header {
      text-align: center;
      border-bottom: 2px solid #b91c1c;
      padding-bottom: 5px;
      margin-bottom: 8px;
    }
    .shop-name { font-weight: 900; color: #b91c1c; }
    .shop-meta { color: #475569; }

    .slip-title-box {
      display: flex;
      justify-content: space-between;
      align-items: center;
      background: #fff1f2;
      border: 1px solid #fecdd3;
      padding: 5px 8px;
      border-radius: 5px;
      margin-bottom: 8px;
    }
    .slip-title { font-weight: 800; color: #991b1b; }
    .slip-date { color: #334155; }

    .info-grid {
      display: grid;
      grid-template-columns: 1fr 1fr;
      background: #f8fafc;
      border: 1px solid #e2e8f0;
      border-radius: 6px;
    }

    table { width: 100%; border-collapse: collapse; }
    th { background: #b91c1c; color: #fff; text-align: left; font-weight: 800; }
    td { border-bottom: 1px solid #e2e8f0; color: #0f172a; font-weight: 600; }
    tr:nth-child(even) { background: #f8fafc; }

    .summary-box {
      display: flex;
      justify-content: flex-end;
      margin-bottom: 12px;
    }
    .summary-table {
      border: 1px solid #cbd5e1;
      border-radius: 6px;
      background: #fff;
      overflow: hidden;
    }
    .sum-row { display: flex; justify-content: space-between; font-weight: 600; }
    .sum-row.total {
      background: #fff1f2;
      border-top: 2px solid #b91c1c;
      font-weight: 900;
      color: #b91c1c;
    }

    .sign-row {
      display: flex;
      justify-content: space-between;
    }
    .sign-box {
      text-align: center;
      border-top: 1px dashed #475569;
      padding-top: 3px;
      font-weight: 700;
      color: #334155;
    }

    /* কাটার দাগ নির্দেশিকা */
    .cut-guide {
      text-align: center;
      color: #64748b;
      margin-top: 8px;
      border-top: 1px dashed #94a3b8;
      padding-top: 3px;
      font-weight: 700;
    }
    .cut-guide-quarter { font-size: 8.5px; }
    .cut-guide-half { font-size: 10.5px; }

    @media print {
      .toolbar { display: none !important; }
      body { background: #fff !important; margin: 0 !important; padding: 0 !important; }

      body.size-quarter .print-page {
        margin: 0 auto !important;
        border: 1px dashed #64748b !important;
        box-shadow: none !important;
        page-break-inside: avoid !important;
        break-inside: avoid !important;
        page-break-after: avoid !important;
        break-after: avoid !important;
      }

      body.size-half .print-page {
        margin: 0 auto !important;
        border-bottom: 2px dashed #64748b !important;
        box-shadow: none !important;
        page-break-inside: avoid !important;
        break-inside: avoid !important;
        page-break-after: avoid !important;
        break-after: avoid !important;
      }

      body.size-full .print-page {
        margin: 0 !important;
        border: none !important;
        box-shadow: none !important;
      }
    }
  </style>
</head>
<body class="size-${defaultSize}">
  <div class="toolbar">
    <div class="toolbar-left">
      <h2 style="font-size:15px;margin:0">কারিগরের মজুরি হিসাব স্লিপ</h2>
      <div class="size-btn-group">
        <button type="button" class="btn-size ${defaultSize === 'quarter' ? 'active' : ''}" onclick="setSlipSize('quarter', this)">
          📄 ১/৪ A4 (কম লেখা)
        </button>
        <button type="button" class="btn-size ${defaultSize === 'half' ? 'active' : ''}" onclick="setSlipSize('half', this)">
          📄 ২/৪ A4 (বেশি লেখা - হাফ পেপার)
        </button>
        <button type="button" class="btn-size ${defaultSize === 'full' ? 'active' : ''}" onclick="setSlipSize('full', this)">
          📄 ফুল A4
        </button>
      </div>
    </div>
    <div class="toolbar-right">
      <button class="btn-print" onclick="window.print()">🖨️ প্রিন্ট করুন</button>
      <button class="btn-close" onclick="window.close()">বন্ধ করুন</button>
    </div>
  </div>

  <div class="print-page">
    <div class="shop-header">
      <div class="shop-name">🧵 ${esc(shopName)}</div>
      <div class="shop-meta">
        ${shopPhone ? `ফোন: ${formatPhone(shopPhone)}` : ""}
        ${shopAddress ? ` · ঠিকানা: ${esc(shopAddress)}` : ""}
      </div>
    </div>

    <div class="slip-title-box">
      <div class="slip-title">কারিগরের কাজের মজুরি হিসাব স্লিপ</div>
      <div class="slip-date">তারিখ: ${formatDateShort(new Date().toISOString())}</div>
    </div>

    <div class="info-grid">
      <div>
        <div style="font-size:1.1em"><b>নাম:</b> ${esc(karigor.name)}</div>
        <div><b>মোবাইল:</b> ${karigor.phone ? formatPhone(karigor.phone) : "—"}</div>
        <div style="font-size:0.9em;color:#475569"><b>সময়কাল:</b> ${esc(rangeLabel)}</div>
      </div>
      <div style="text-align:right;display:flex;flex-direction:column;justify-content:center;align-items:flex-end">
        ${opAdv > 0 ? `
          <div style="font-size:1.15em;font-weight:900;color:#dc2626;background:#fef2f2;border:1px solid #fecaca;padding:2px 8px;border-radius:4px">
            জের: ${money(opAdv, cur)}
          </div>
        ` : opDue > 0 ? `
          <div style="font-size:1.1em;font-weight:900;color:#0f766e;background:#f0fdf4;border:1px solid #bbf7d0;padding:2px 8px;border-radius:4px">
            পূর্বের পাওনা: ${money(opDue, cur)}
          </div>
        ` : `
          <div style="font-size:1.05em;font-weight:800;color:#334155;background:#f1f5f9;border:1px solid #cbd5e1;padding:2px 8px;border-radius:4px">
            জের: ০ ${cur}
          </div>
        `}
        <div style="font-size:0.9em;margin-top:3px;color:#475569"><b>মোট কাজ:</b> ${toBn(completed.length)} টি</div>
      </div>
    </div>

    <!-- পাশাপাশি ছক: ক্রমিক | তারিখ | আজকের কাজ | টাকা নিলো -->
    <table>
      <thead>
        <tr>
          <th style="width:32px;text-align:center">ক্র.</th>
          <th style="width:76px">তারিখ</th>
          <th style="text-align:right">আজকের কাজ (${cur})</th>
          <th style="text-align:right">টাকা নিলো (${cur})</th>
        </tr>
      </thead>
      <tbody>
        ${pairedRows.length === 0 ? `
          <tr><td colspan="4" style="text-align:center;color:#64748b;padding:8px">কোনো কাজের বা টাকা নেওয়ার রেকর্ড নেই।</td></tr>
        ` : pairedRows.map((row, idx) => {
    const t = row.task;
    const p = row.payment;
    const taskAmt = t ? num(t.totalBill || (t.rate * t.quantity), 0) : 0;
    const payAmt = p ? num(p.amount, 0) : 0;

    const taskMeta = t ? [
      t.orderNo ? `#${toBn(t.orderNo)}` : "",
      t.itemName && t.itemName !== "দৈনিক কাজ" && t.itemName !== "সারাদিনের মোট কাজ" ? esc(t.itemName) : ""
    ].filter(Boolean).join(" · ") : "";

    const payMeta = p ? [
      p.method && p.method !== "ক্যাশ" ? esc(p.method) : "",
      p.note && p.note !== "দৈনিক নগদ গ্রহণ" ? esc(p.note) : ""
    ].filter(Boolean).join(" · ") : "";

    return `
            <tr>
              <td style="text-align:center"><strong class="digit-badge">${toBn(idx + 1)}</strong></td>
              <td style="white-space:nowrap;font-weight:700;color:#0f766e">
                ${row.isSameDateRepeat ? `<span style="color:#94a3b8;padding-left:14px">,,</span>` : formatDateShort(row.dateKey)}
              </td>
              <td style="text-align:right;font-weight:800;color:#0f172a">
                ${t ? `${money(taskAmt, cur)}${taskMeta ? `<div class="desc-compact-meta">${taskMeta}</div>` : ""}` : "—"}
              </td>
              <td style="text-align:right;font-weight:800;color:#dc2626">
                ${p ? `${money(payAmt, cur)}${payMeta ? `<div class="desc-compact-meta">${payMeta}</div>` : ""}` : "—"}
              </td>
            </tr>
          `;
  }).join("")}
      </tbody>
      <tfoot>
        <tr style="background:#f0fdf4;border-top:2px solid #0f766e">
          <td colspan="2" style="font-weight:900;color:#0f766e">মোট হিসাব</td>
          <td style="text-align:right;font-weight:900;color:#0f172a">${money(totalEarned, cur)}</td>
          <td style="text-align:right;font-weight:900;color:#dc2626">${money(totalAdvances, cur)}</td>
        </tr>
      </tfoot>
    </table>

    <!-- হিসাবের সারাংশ -->
    <div class="summary-box">
      <div class="summary-table">
        <div class="sum-row">
          <span>মোট কাজ:</span>
          <b>${money(totalEarned, cur)}</b>
        </div>
        <div class="sum-row">
          <span>মোট টাকা নিলো:</span>
          <b style="color:#dc2626">-${money(totalAdvances, cur)}</b>
        </div>
        <div class="sum-row" style="border-top:1px dashed #cbd5e1;color:#0f766e">
          <span>কাজ বাবদ পাবে:</span>
          <b>${periodNet >= 0 ? money(periodNet, cur) : `-${money(Math.abs(periodNet), cur)}`}</b>
        </div>
        ${opDue > 0 ? `
          <div class="sum-row" style="color:#0f766e">
            <span>পূর্বের পাওনা (+):</span>
            <b>+${money(opDue, cur)}</b>
          </div>
        ` : ""}
        ${opAdv > 0 ? `
          <div class="sum-row" style="color:#dc2626">
            <span>পূর্বের জের (-):</span>
            <b>-${money(opAdv, cur)}</b>
          </div>
        ` : ""}
        <div class="sum-row total">
          <span>${netDue >= 0 ? "চূড়ান্ত পাওনা:" : "নতুন জের:"}</span>
          <span>${money(Math.abs(netDue), cur)}</span>
        </div>
      </div>
    </div>

    <!-- স্বাক্ষর -->
    <div class="sign-row">
      <div class="sign-box">কারিগরের স্বাক্ষর</div>
      <div class="sign-box">দোকানদার / ক্যাশিয়ার</div>
    </div>

    <!-- কাটার দাগ নির্দেশিকা (প্রিন্টের সময় A4 পেপার থেকে কাটার জন্য) -->
    <div class="cut-guide cut-guide-quarter">✂️ ১/৪ A4 কাটার দাগ (চার ভাগের এক ভাগ সাইজ) - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - -</div>
    <div class="cut-guide cut-guide-half">✂️ ২/৪ A4 কাটার দাগ — পেপারের ঠিক অর্ধেক (Half Page Cut-Line) - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - -</div>
  </div>

  <script>
    function setSlipSize(size, el) {
      document.body.className = 'size-' + size;
      document.querySelectorAll('.btn-size').forEach(btn => btn.classList.remove('active'));
      if (el) el.classList.add('active');

      var styleEl = document.getElementById('printPageStyle');
      if (styleEl) {
        if (size === 'quarter') {
          styleEl.innerHTML = '@page { size: 105mm 148mm; margin: 2mm; }';
        } else if (size === 'half') {
          styleEl.innerHTML = '@page { size: 210mm 148mm; margin: 4mm; }';
        } else {
          styleEl.innerHTML = '@page { size: A4 portrait; margin: 6mm; }';
        }
      }
    }
  </script>
</body>
</html>`;

  const w = window.open("", "_blank");
  if (!w) {
    toast("পপ-আপ উইন্ডো ব্লক করা আছে। দয়া করে ব্রাউজার সেটিংসে পপ-আপ অ্যালাউ করুন।", "warn", 4000);
    return;
  }
  w.document.open();
  w.document.write(doc);
  w.document.close();
}

/**
 * একাধিক কারিগরের একসাথে দৈনিক কাজ ও জমার হিসাব এন্ট্রি করার মডাল
 */
export async function openBatchKarigorDailyEntryModal(ctx, onSaved = null) {
  const cur = ctx?.state?.settings?.currency || "৳";
  let allKarigors = [];
  let allTasks = [];
  let allPayments = [];

  try {
    const [kList, tList, pList] = await Promise.all([
      listKarigors(),
      listKarigorTasks(),
      listKarigorPayments()
    ]);
    allKarigors = (kList || []).filter((k) => k.status !== "inactive");
    allTasks = tList || [];
    allPayments = pList || [];
  } catch (err) {
    console.error("Failed to load karigors for batch entry:", err);
    toast("তথ্য লোড করা যায়নি", "err");
    return;
  }

  if (!allKarigors.length) {
    await dialog({
      emoji: "⚠️",
      title: "কোনো কারিগর নেই",
      message: "হিসাব এন্ট্রি করার জন্য অন্তত একজন সক্রিয় কারিগর থাকতে হবে। আগে কারিগর তালিকায় নতুন কারিগর যোগ করুন।",
      okText: "ঠিক আছে"
    });
    return;
  }

  // কারিগরদের নাম অনুযায়ী সাজানো
  allKarigors.sort((a, b) => (a.name || "").localeCompare(b.name || "", "bn"));

  // ব্যালেন্স হিসাব করা
  const karigorBalances = new Map();
  allKarigors.forEach((k) => {
    const kTasks = allTasks.filter((t) => t.karigorId === k.id && t.status === "completed");
    const kPays = allPayments.filter((p) => p.karigorId === k.id);
    const earned = kTasks.reduce((s, t) => s + num(t.totalBill || (t.rate * t.quantity)), 0);
    const adv = kPays.reduce((s, p) => s + num(p.amount), 0);
    const opDue = num(k.openingDue, 0);
    const opAdv = num(k.openingAdvance, 0);
    const netDue = (earned + opDue) - (adv + opAdv);
    karigorBalances.set(k.id, netDue);
  });

  const todayStr = todayISO();

  const body = `
    <div class="batch-karigor-modal-wrap">
      <!-- টপ কন্ট্রোল বার -->
      <div class="batch-karigor-topbar">
        <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap">
          <label style="font-size:12.5px;font-weight:700;display:flex;align-items:center;gap:6px">
            📅 তারিখ:
            <input type="date" id="batchDate" class="form-control" value="${todayStr}" style="width:140px;height:34px;padding:4px 8px;font-size:13px" />
          </label>
          <div style="position:relative">
            <input type="text" id="batchSearchKarigor" class="form-control" placeholder="🔍 কারিগর খুঁজুন..." style="width:170px;height:34px;padding:4px 8px 4px 28px;font-size:12px" />
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" style="position:absolute;left:9px;top:50%;transform:translateY(-50%);color:var(--text-muted);pointer-events:none"><circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/></svg>
          </div>
        </div>
        <div>
          <label style="display:inline-flex;align-items:center;gap:6px;font-size:12.5px;cursor:pointer;user-select:none;font-weight:600;color:var(--text-main)">
            <input type="checkbox" id="batchSyncCash" checked style="width:16px;height:16px;accent-color:#0f766e;cursor:pointer" />
            <span>ক্যাশ খাতা (ক্যাশ ড্রয়ার) থেকেও টাকা বাদ দিন</span>
          </label>
        </div>
      </div>

      <div style="font-size:12px;color:var(--text-muted);display:flex;align-items:center;justify-content:space-between;padding:0 2px">
        <span>💡 আজকের কাজ বা নগদ টাকার পরিমাণ বসিয়ে নিচে সেভ বাটনে চাপ দিন (যেগুলো ফাঁকা থাকবে সেগুলো স্কিপ হবে)।</span>
        <span>মোট কারিগর: <b>${toBn(allKarigors.length)} জন</b></span>
      </div>

      <!-- কারিগরদের লিস্ট টেবিল -->
      <div class="batch-karigor-table-wrap">
        <table class="batch-karigor-table">
          <thead>
            <tr>
              <th style="text-align:left;min-width:180px">কারিগর</th>
              <th style="text-align:right;width:150px">আজকের কাজ (৳)</th>
              <th style="text-align:right;width:150px">টাকা নিয়েছে (৳)</th>
              <th style="text-align:left;min-width:160px">নোট / কাজের বিবরণ</th>
            </tr>
          </thead>
          <tbody id="batchKarigorTbody">
            ${allKarigors.map((k) => {
    const net = karigorBalances.get(k.id) || 0;
    let balBadge = "";
    if (net > 0) {
      balBadge = `<span style="color:#16a34a;font-weight:600">পাওনা: ${money(net, cur)}</span>`;
    } else if (net < 0) {
      balBadge = `<span style="color:#d97706;font-weight:600">অগ্রিম: ${money(Math.abs(net), cur)}</span>`;
    } else {
      balBadge = `<span style="color:var(--text-muted)">ব্যালেন্স: ০ ${cur}</span>`;
    }

    return `
                <tr class="batch-karigor-row" data-karigor-id="${esc(k.id)}" data-name="${esc(k.name || '').toLowerCase()}" data-phone="${esc(k.phone || '')}">
                  <td>
                    <div style="display:flex;align-items:center;gap:10px">
                      <div class="worker-avatar" style="width:34px;height:34px;font-size:14px;flex-shrink:0">${esc((k.name || "ক").charAt(0))}</div>
                      <div style="min-width:0">
                        <div style="font-weight:700;font-size:13.5px;color:var(--text-main);white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${esc(k.name)}</div>
                        <div style="font-size:11px;color:var(--text-muted);display:flex;align-items:center;gap:6px;flex-wrap:wrap">
                          <span>${esc(k.specialty || "কারিগর")}</span>
                          <span>•</span>
                          <span>${balBadge}</span>
                        </div>
                      </div>
                    </div>
                  </td>
                  <td>
                    <label class="batch-input-label-mobile">আজকের কাজের টাকা (৳):</label>
                    <div style="position:relative">
                      <input type="number" min="0" step="1" class="form-control batch-work-input" data-karigor-id="${esc(k.id)}" placeholder="০" style="width:100%;text-align:right;font-weight:700;padding-right:24px;height:36px;font-size:14px" />
                      <span style="position:absolute;right:8px;top:50%;transform:translateY(-50%);font-size:12px;color:var(--text-muted);pointer-events:none">৳</span>
                    </div>
                  </td>
                  <td>
                    <label class="batch-input-label-mobile">টাকা নিয়েছে / প্রদান (৳):</label>
                    <div style="position:relative">
                      <input type="number" min="0" step="1" class="form-control batch-paid-input" data-karigor-id="${esc(k.id)}" placeholder="০" style="width:100%;text-align:right;font-weight:700;color:#0f766e;padding-right:24px;height:36px;font-size:14px" />
                      <span style="position:absolute;right:8px;top:50%;transform:translateY(-50%);font-size:12px;color:var(--text-muted);pointer-events:none">৳</span>
                    </div>
                  </td>
                  <td>
                    <label class="batch-input-label-mobile">নোট / বিবরণ:</label>
                    <input type="text" class="form-control batch-note-input" data-karigor-id="${esc(k.id)}" placeholder="যেমন: ৩টি শার্ট বা দৈনিক খরচ" style="width:100%;font-size:12px;height:36px" />
                  </td>
                </tr>
              `;
  }).join("")}
          </tbody>
        </table>
      </div>

      <!-- রিয়েল-টাইম হিসাব সারসংক্ষেপ -->
      <div class="batch-karigor-summary-bar">
        <div style="display:flex;align-items:center;gap:16px;flex-wrap:wrap">
          <div style="font-size:13px">মোট কাজ: <b id="batchTotalWork" style="color:#0f766e;font-size:15px">০ ${cur}</b></div>
          <div style="font-size:13px">মোট নিয়েছে: <b id="batchTotalPaid" style="color:#2563eb;font-size:15px">০ ${cur}</b></div>
        </div>
        <div style="font-size:12.5px;color:var(--text-muted)">
          ইনপুট দেওয়া হয়েছে: <b id="batchCount" style="color:var(--text-main);font-size:13px">০ জন</b>
        </div>
      </div>
    </div>
  `;

  sheet({
    title: "📋 সকল কারিগরের দৈনিক কাজ ও জমার হিসাব",
    body,
    foot: `
      <button class="btn btn-primary" id="btnSaveBatchDailyEntry" style="background:#0f766e;border-color:#0f766e;font-weight:700">💾 সবার হিসাব একসাথে সেভ করুন</button>
      <button class="btn btn-ghost" data-sheet-close>বাতিল</button>
    `,
    wide: true,
    onMount: (a) => {
      const tbody = a.body.querySelector("#batchKarigorTbody");
      const rows = Array.from(tbody?.querySelectorAll(".batch-karigor-row") || []);
      const totalWorkEl = a.body.querySelector("#batchTotalWork");
      const totalPaidEl = a.body.querySelector("#batchTotalPaid");
      const countEl = a.body.querySelector("#batchCount");
      const searchInput = a.body.querySelector("#batchSearchKarigor");

      function updateSummary() {
        let totalWork = 0;
        let totalPaid = 0;
        let activeCount = 0;

        rows.forEach((r) => {
          const wInput = r.querySelector(".batch-work-input");
          const pInput = r.querySelector(".batch-paid-input");
          const w = num(wInput?.value, 0);
          const p = num(pInput?.value, 0);

          totalWork += w;
          totalPaid += p;
          if (w > 0 || p > 0) {
            activeCount++;
            r.classList.add("has-input");
          } else {
            r.classList.remove("has-input");
          }
        });

        if (totalWorkEl) totalWorkEl.textContent = money(totalWork, cur);
        if (totalPaidEl) totalPaidEl.textContent = money(totalPaid, cur);
        if (countEl) countEl.textContent = `${toBn(activeCount)} জন`;
      }

      // ইনপুট পরিবর্তন হলে রিয়েল-টাইম হিসাব আপডেট
      tbody?.addEventListener("input", (e) => {
        if (e.target.matches(".batch-work-input, .batch-paid-input")) {
          updateSummary();
        }
      });

      // সার্চ ফিল্টার
      searchInput?.addEventListener("input", (e) => {
        const q = (e.target.value || "").trim().toLowerCase();
        rows.forEach((r) => {
          const name = r.dataset.name || "";
          const phone = r.dataset.phone || "";
          if (!q || name.includes(q) || phone.includes(q)) {
            r.style.display = "";
          } else {
            r.style.display = "none";
          }
        });
      });

      // প্রথম ইনপুটে ফোকাস
      setTimeout(() => {
        rows[0]?.querySelector(".batch-work-input")?.focus();
      }, 150);

      // সেভ বাটন
      const saveBtn = a.foot?.querySelector("#btnSaveBatchDailyEntry");
      saveBtn?.addEventListener("click", async () => {
        const workDate = a.body.querySelector("#batchDate")?.value || todayISO();
        const syncCash = a.body.querySelector("#batchSyncCash")?.checked ?? true;

        const entriesToSave = [];
        rows.forEach((r) => {
          const kId = r.dataset.karigorId;
          const kObj = allKarigors.find((k) => k.id === kId);
          if (!kObj) return;

          const workAmt = num(r.querySelector(".batch-work-input")?.value, 0);
          const paidAmt = num(r.querySelector(".batch-paid-input")?.value, 0);
          const note = (r.querySelector(".batch-note-input")?.value || "").trim();

          if (workAmt > 0 || paidAmt > 0) {
            entriesToSave.push({
              karigor: kObj,
              workAmt,
              paidAmt,
              note
            });
          }
        });

        if (!entriesToSave.length) {
          toast("অন্তত একজন কারিগরের কাজের টাকা বা জমার পরিমাণ লিখুন।", "warn");
          return;
        }

        saveBtn.disabled = true;
        saveBtn.textContent = "সেভ হচ্ছে...";

        try {
          for (const item of entriesToSave) {
            // ১. কাজের টাকা রেকর্ড (টাস্ক হিসেবে সম্পূর্ণ মার্ক করা)
            if (item.workAmt > 0) {
              await saveKarigorTask({
                karigorId: item.karigor.id,
                karigorName: item.karigor.name,
                itemName: item.note ? item.note : "দৈনিক কাজ",
                workType: item.karigor.specialty || "দৈনিক কাজ",
                rate: item.workAmt,
                quantity: 1,
                totalBill: item.workAmt,
                assignedAt: workDate,
                completedAt: workDate,
                status: "completed",
                note: item.note ? `দৈনিক কাজ: ${item.note}` : "দৈনিক কাজ এন্ট্রি"
              });
            }

            // ২. নগদ টাকা গ্রহণ / প্রদান রেকর্ড
            if (item.paidAmt > 0) {
              await addKarigorPayment({
                karigorId: item.karigor.id,
                karigorName: item.karigor.name,
                amount: item.paidAmt,
                type: "settlement",
                date: workDate,
                method: "ক্যাশ",
                note: item.note ? `দৈনিক নগদ গ্রহণ: ${item.note}` : "দৈনিক নগদ গ্রহণ",
                syncCashKhata: syncCash
              });
            }
          }

          toast(`${toBn(entriesToSave.length)} জন কারিগরের হিসাব সফলভাবে সংরক্ষিত হয়েছে ✅`, "success");
          a.close();
          if (typeof onSaved === "function") {
            onSaved();
          }
        } catch (err) {
          console.error("Batch karigor entry error:", err);
          toast(err?.message || "হিসাব সেভ করতে সমস্যা হয়েছে।", "err");
          saveBtn.disabled = false;
          saveBtn.textContent = "💾 সবার হিসাব একসাথে সেভ করুন";
        }
      });
    }
  });
}
