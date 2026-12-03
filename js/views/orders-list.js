/* =============================================================
   ভিউ: প্রিমিয়াম অর্ডার ম্যানেজমেন্ট ড্যাশবোর্ড ও বাল্ক অ্যাকশন
   ============================================================= */

import {
  money,
  toBn,
  toEn,
  num,
  dateLabel,
  esc,
  avatarColor,
  formatPhone,
  normalizePhone,
  relativeDay,
  toInputDate,
  todayISO,
  daysLeftLabel,
  formatDate,
  formatDateShort,
  asDate,
  BN_MONTHS,
  BN_WEEKDAYS
} from "../utils.js";
import { ORDER_STATUSES, getUserPermissions, canUser } from "../config.js";
import {
  orderDue,
  bulkUpdateOrderStatus,
  listKarigors,
  bulkAssignOrdersToKarigor,
  getKarigorRate,
  updateOrderStatus,
  getCurrentUser,
  getSettings
} from "../store.js";
import {
  statusPill,
  avatarHtml,
  emptyState,
  dialog,
  toast,
  sheet,
  registerBulkShortcuts
} from "../ui.js";
import { printKarigorSlips } from "./karigor-slip.js";
import { printOrderReceipt, printCombinedFamilyReceipt } from "./print-receipt.js";
import { openPaymentForm } from "./payment-form.js";
import { openDeliveryModal } from "./delivery-modal.js";
import { openSmsComposerModal, buildOrderVars, sendPhoneSms, triggerOrderStatusSms, resolveSmsShopLabel, asciiFallback } from "../sms.js";

/** মাপ নেওয়ার ফিল্ডগুলো (অন্যান্য ভিউয়ের সাথে সামঞ্জস্যপূর্ণ) */
export const MEASUREMENTS = [
  { key: "length", label: "লম্বা" },
  { key: "chest", label: "বডি" },
  { key: "waist", label: "কোমর" },
  { key: "shoulder", label: "পুট/কাঁধ" },
  { key: "sleeve", label: "হাতা" },
  { key: "bottom", label: "মুখ" },
  { key: "frontNeck", label: "সামনের গলা" },
  { key: "backNeck", label: "পিছনের গলা" },
  { key: "neck", label: "গলা" },
  { key: "collar", label: "কলার" },
  { key: "hip", label: "হিপ" },
  { key: "high", label: "হাই" },
  { key: "thigh", label: "থাই" },
  { key: "gher", label: "ঘের" },
  { key: "slit", label: "ফাড়া" },
  { key: "armhole", label: "আর্মহোল/মহড়া" },
  { key: "halfBody", label: "হাফ বডি" }
];

/** কাপড় ফরম্যাটিং হেল্পার */
export const formatFabric = (f) => (!f ? "" : (f === "কাপড় ছাড়া শুধু সেলাই" ? "শুধু সেলাই" : f));

/** কী কী বানানো হয় (datalist) */
export const ORDER_ITEMS = [
  "কামিজ", "কুর্তি", "থ্রি-পিস", "পাঞ্জাবি", "শার্ট", "প্যান্ট", "পাজামা", "ট্রাউজার",
  "ব্লেজার", "স্যুট", "ব্লাউজ", "ফ্রক", "লেহেঙ্গা", "শাড়ির ব্লাউজ",
  "পেটিকোট", "স্কার্ট", "বাচ্চার পোশাক", "এপ্রন", "অন্যান্য"
];

export const STATUS_FILTERS = [
  { id: "all", label: "সব" },
  { id: "active", label: "চলমান" },
  { id: "overdue", label: "দেরি হয়েছে" },
  ...ORDER_STATUSES.map((s) => ({ id: s.id, label: s.label }))
];

const GARMENT_FILTER_OPTIONS = [
  { id: "all", label: "সব পোশাক" },
  { id: "কামিজ", label: "👗 কামিজ / কুর্তি" },
  { id: "পায়জামা", label: "👖 পায়জামা / প্লাজো" },
  { id: "ব্লাউজ", label: "🧥 ব্লাউজ" },
  { id: "শার্ট", label: "👔 শার্ট" },
  { id: "প্যান্ট", label: "👖 প্যান্ট" },
  { id: "পাঞ্জাবি", label: "✨ পাঞ্জাবি" },
  { id: "বোরখা", label: "🧕 বোরখা" },
  { id: "ম্যাক্সি", label: "👗 ম্যাক্সি / নাইটি" },
  { id: "কোটি", label: "🧥 কোটি / ওয়াস্কোট" },
  { id: "ফ্রক", label: "👗 ফ্রক" },
  { id: "গাউন", label: "💃 গাউন" },
  { id: "লেহেঙ্গা", label: "👘 লেহেঙ্গা" }
];

const PAYMENT_FILTER_OPTIONS = [
  { id: "all", label: "সব পেমেন্ট" },
  { id: "due", label: "⚠️ বাকি আছে" },
  { id: "paid", label: "✅ সম্পূর্ণ পরিশোধিত" }
];

const SORT_OPTIONS = [
  { id: "newest", label: "🕒 নতুন অর্ডার আগে" },
  { id: "oldest", label: "🕒 পুরনো অর্ডার আগে" },
  { id: "amount_desc", label: "💰 সর্বোচ্চ টাকা আগে" },
  { id: "amount_asc", label: "💰 সর্বনিম্ন টাকা আগে" },
  { id: "delivery_asc", label: "📅 আসন্ন ডেলিভারি আগে" },
  { id: "overdue_first", label: "🚨 বিলম্বিত অর্ডার আগে" }
];

const PER_PAGE_OPTIONS = [
  { id: "12", label: "১২ টি / পৃষ্ঠা" },
  { id: "24", label: "২৪ টি / পৃষ্ঠা" },
  { id: "48", label: "৪৮ টি / পৃষ্ঠা" },
  { id: "all", label: "সব অর্ডার" }
];

// সিলেকশন মোড স্টেট (মডিউল স্কোপে সংরক্ষিত)
let isSelecting = false;
const selectedIds = new Set();
let searchDebounceTimer = null;

// ক্যালেন্ডার ভিউ স্টেট (অর্ডার রিসিভ ও ডেলিভারি ক্যালেন্ডার)
let orderCalYear = new Date().getFullYear();
let orderCalMonth = new Date().getMonth(); // 0-11
let orderCalType = "all"; // "all" | "receive" | "delivery"
let orderCalSelectedDate = toInputDate(new Date());

/**
 * প্রধান রেন্ডার ফাংশন: প্রিমিয়াম অর্ডার ড্যাশবোর্ড
 */
export async function renderOrders(root, ctx, params = {}) {
  const cur = ctx.state.settings.currency || "৳";
  const orders = ctx.state.data.orders || [];

  // ফিল্টার ও সার্চ স্টেট
  const filter = params.filter || ctx.state.ordersFilter || "active";
  const search = params.q ?? ctx.state.ordersQuery ?? "";
  const garment = params.garment || ctx.state.ordersGarment || "all";
  const payment = params.payment || ctx.state.ordersPayment || "all";
  const sort = params.sort || ctx.state.ordersSort || "newest";
  const perPageSetting = ctx.state.ordersPerPage || "12";
  const viewMode = (params.view === "list" || localStorage.getItem("tailor_orders_view") === "list") ? "list" : "grid";
  ctx.state.ordersView = viewMode;

  ctx.state.ordersFilter = filter;
  ctx.state.ordersQuery = search;
  ctx.state.ordersGarment = garment;
  ctx.state.ordersPayment = payment;
  ctx.state.ordersSort = sort;
  ctx.state.ordersPerPage = perPageSetting;

  const counts = countByFilter(orders);
  const rows = filterOrders(orders, { filter, search, garment, payment, sort });

  // পেজিনেশন হিসাব
  const totalCount = rows.length;
  const perPage = perPageSetting === "all" ? Math.max(1, totalCount) : (Number(perPageSetting) || 12);
  const totalPages = Math.max(1, Math.ceil(totalCount / perPage));
  let currentPage = Math.min(Math.max(1, Number(ctx.state.ordersPage) || 1), totalPages);
  ctx.state.ordersPage = currentPage;

  const startIndex = (currentPage - 1) * perPage;
  const pagedRows = perPageSetting === "all" ? rows : rows.slice(startIndex, startIndex + perPage);

  // ফিল্টারে না থাকা আইডিগুলো সিলেকশন থেকে বাদ দেওয়া
  const rowIdSet = new Set(rows.map((r) => String(r.id)));
  for (const id of Array.from(selectedIds)) {
    if (!rowIdSet.has(String(id))) selectedIds.delete(id);
  }

  const hasActiveFilters = filter !== "active" || search || garment !== "all" || payment !== "all" || sort !== "newest";

  root.innerHTML = `
    <!-- ১. পেজ হেডার -->
    <div class="page-head" style="margin-bottom:14px">
      <div>
        <div class="page-title">অর্ডার ড্যাশবোর্ড</div>
        <div class="page-sub" id="orderCount">মোট ${toBn(orders.length)} টি অর্ডার নথিবদ্ধ (চলমান: ${toBn(counts.active || 0)} টি)</div>
      </div>
      <div class="btn-row" style="flex:none">
        <button class="btn btn-sm ${isSelecting ? "btn-warn" : "btn-soft"}" id="btnToggleSelect">
          ${isSelecting ? "✕ নির্বাচন বন্ধ" : "☑️ বাল্ক নির্বাচন"}
        </button>
        <button class="btn btn-sm btn-primary" data-new-order>➕ নতুন অর্ডার</button>
      </div>
    </div>

    <!-- ২. টপ সামারি কার্ডস (৪টি ডায়নামিক KPI কার্ড) -->
    <div class="order-summary-grid">
      <!-- ১. মোট অর্ডার -->
      <div class="order-summary-card ${filter === 'all' ? 'active' : ''}" data-summary-filter="all" title="সব অর্ডার দেখতে ক্লিক করুন">
        <div class="order-summary-icon" style="background:#F0FDFA;color:#0F766E">
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2"></path><rect x="8" y="2" width="8" height="4" rx="1" ry="1"></rect></svg>
        </div>
        <div class="order-summary-content">
          <div class="order-summary-title">মোট অর্ডার</div>
          <div class="order-summary-count">${toBn(counts.all || 0)} <span style="font-size:12.5px;font-weight:600;color:#64748b">টি</span></div>
        </div>
      </div>

      <!-- ২. চলমান অর্ডার -->
      <div class="order-summary-card ${filter === 'active' ? 'active' : ''}" data-summary-filter="active" title="চলমান অর্ডার দেখতে ক্লিক করুন">
        <div class="order-summary-icon" style="background:#EFF6FF;color:#2563EB">
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"></circle><polyline points="12 6 12 12 16 14"></polyline></svg>
        </div>
        <div class="order-summary-content">
          <div class="order-summary-title">চলমান অর্ডার</div>
          <div class="order-summary-count" style="color:#2563EB">${toBn(counts.active || 0)} <span style="font-size:12.5px;font-weight:600;color:#64748b">টি</span></div>
        </div>
      </div>

      <!-- ৩. বিলম্বিত ডেলিভারি -->
      <div class="order-summary-card ${filter === 'overdue' ? 'active' : ''}" data-summary-filter="overdue" title="দেরি হওয়া অর্ডার দেখতে ক্লিক করুন">
        <div class="order-summary-icon" style="background:#FEF2F2;color:#DC2626">
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"></circle><line x1="12" y1="8" x2="12" y2="12"></line><line x1="12" y1="16" x2="12.01" y2="16"></line></svg>
        </div>
        <div class="order-summary-content">
          <div class="order-summary-title">বিলম্বিত ডেলিভারি</div>
          <div class="order-summary-count" style="color:#DC2626">${toBn(counts.overdue || 0)} <span style="font-size:12.5px;font-weight:600;color:#64748b">টি</span></div>
        </div>
      </div>

      <!-- ৪. সম্পন্ন অর্ডার -->
      <div class="order-summary-card ${filter === 'delivered' ? 'active' : ''}" data-summary-filter="delivered" title="ডেলিভারি হওয়া অর্ডার দেখতে ক্লিক করুন">
        <div class="order-summary-icon" style="background:#ECFDF5;color:#059669">
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"></path><polyline points="22 4 12 14.01 9 11.01"></polyline></svg>
        </div>
        <div class="order-summary-content">
          <div class="order-summary-title">সম্পন্ন অর্ডার</div>
          <div class="order-summary-count" style="color:#059669">${toBn(counts.delivered || 0)} <span style="font-size:12.5px;font-weight:600;color:#64748b">টি</span></div>
        </div>
      </div>
    </div>

    <!-- ৩. সার্চ ও অ্যাডভান্সড ফিল্টার টুলবার -->
    <div class="order-toolbar">
      <div class="order-toolbar-top">
        <div class="order-search-box">
          <span class="search-icon">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="11" cy="11" r="8"></circle><line x1="21" y1="21" x2="16.65" y2="16.65"></line></svg>
          </span>
          <input class="input" id="orderSearch" type="search" inputmode="search" placeholder="কাস্টমারের নাম, মোবাইল, অর্ডার নং বা ঠিকানা খুঁজুন…" value="${esc(search)}" autocomplete="off" />
          <button class="order-search-clear" id="btnOrderSearchClear" title="মুছুন" style="display:${search ? 'inline-flex' : 'none'}">✕</button>
        </div>
        <div class="view-toggle-wrap">
          <button class="view-toggle-btn ${viewMode === 'grid' ? 'active' : ''}" id="btnViewGrid" title="গ্রিড কার্ড ভিউ">
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="3" width="7" height="7"></rect><rect x="14" y="3" width="7" height="7"></rect><rect x="14" y="14" width="7" height="7"></rect><rect x="3" y="14" width="7" height="7"></rect></svg>
            গ্রিড
          </button>
          <button class="view-toggle-btn ${viewMode === 'list' ? 'active' : ''}" id="btnViewList" title="তালিকা টেবিল ভিউ">
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="8" y1="6" x2="21" y2="6"></line><line x1="8" y1="12" x2="21" y2="12"></line><line x1="8" y1="18" x2="21" y2="18"></line><line x1="3" y1="6" x2="3.01" y2="6"></line><line x1="3" y1="12" x2="3.01" y2="12"></line><line x1="3" y1="18" x2="3.01" y2="18"></line></svg>
            তালিকা
          </button>
          <button class="view-toggle-btn ${viewMode === 'calendar' ? 'active' : ''}" id="btnViewCalendar" title="অর্ডার রিসিভ ও ডেলিভারি ক্যালেন্ডার">
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="4" width="18" height="18" rx="2" ry="2"></rect><line x1="16" y1="2" x2="16" y2="6"></line><line x1="8" y1="2" x2="8" y2="6"></line><line x1="3" y1="10" x2="21" y2="10"></line></svg>
            📅 ক্যালেন্ডার
          </button>
        </div>
      </div>

      <div class="order-filter-row">
        <div class="order-filter-group">
          <span>পোশাক:</span>
          <select class="select" id="filterGarment">
            ${GARMENT_FILTER_OPTIONS.map((g) => `<option value="${g.id}" ${garment === g.id ? "selected" : ""}>${g.label}</option>`).join("")}
          </select>
        </div>

        <div class="order-filter-group">
          <span>পেমেন্ট:</span>
          <select class="select" id="filterPayment">
            ${PAYMENT_FILTER_OPTIONS.map((p) => `<option value="${p.id}" ${payment === p.id ? "selected" : ""}>${p.label}</option>`).join("")}
          </select>
        </div>

        <div class="order-filter-group">
          <span>সাজানো:</span>
          <select class="select" id="filterSort">
            ${SORT_OPTIONS.map((s) => `<option value="${s.id}" ${sort === s.id ? "selected" : ""}>${s.label}</option>`).join("")}
          </select>
        </div>

        ${hasActiveFilters ? `
          <button class="btn btn-sm btn-ghost" id="btnResetFilters" style="color:#DC2626;font-weight:600;margin-left:auto">
            🔄 ফিল্টার রিসেট
          </button>
        ` : ""}
      </div>
    </div>

    <!-- ৪. স্ট্যাটাস ফিল্টার চিপস -->
    <div class="chips" id="filterChips" style="margin-bottom:14px">
      ${STATUS_FILTERS.map(
    (f) => `<button class="chip ${f.id === filter ? "active" : ""}" data-filter="${f.id}">${esc(f.label)}<span class="count">${toBn(counts[f.id] ?? 0)}</span></button>`
  ).join("")}
    </div>

    <!-- ৫. বাল্ক সিলেকশন হেডার (যদি সিলেকশন মোড চালু থাকে) -->
    ${isSelecting ? `
      <div style="display:flex;justify-content:space-between;align-items:center;background:#fff;padding:10px 16px;border-radius:12px;border:1px solid #e2e8f0;margin-bottom:14px">
        <button class="btn btn-sm btn-ghost" id="btnSelectAll">
          ${selectedIds.size === rows.length && rows.length > 0 ? "সব বাতিল করুন" : `সব সিলেক্ট (${toBn(rows.length)})`}
        </button>
        <span class="tiny muted">সিলেক্ট করা: <strong style="color:var(--teal-700);font-size:14px">${toBn(selectedIds.size)}</strong> টি</span>
      </div>
    ` : ""}

    <!-- ৬. অর্ডার লিস্ট বা গ্রিড কন্টেইনার -->
    <div id="ordersContainer">
      ${rows.length === 0
      ? emptyStateHtml(search, hasActiveFilters)
      : (viewMode === "list"
        ? tableViewHtml(pagedRows, cur, isSelecting, selectedIds)
        : gridViewHtml(pagedRows, cur, isSelecting, selectedIds))
    }
    </div>

    <!-- ৭. পেজিনেশন বার -->
    <div id="paginationContainer">
      ${rows.length > 0 ? paginationHtml(totalCount, perPage, currentPage, totalPages, perPageSetting) : ""}
    </div>

    <!-- ৮. বাল্ক ফ্লোটিং অ্যাকশন বার -->
    ${isSelecting && selectedIds.size > 0 ? `
      <div class="bulk-bar" id="bulkBar">
        <div class="count-info">
          <span>🏷️</span>
          <span>${toBn(selectedIds.size)}টি নির্বাচিত</span>
        </div>
        <div class="actions">
          <button class="btn btn-sm btn-primary" id="btnBulkAssignKarigor" style="background:#D92338;color:#fff;font-weight:700">
            🧵 কারিগর অ্যাসাইন
          </button>
          <button class="btn btn-sm btn-primary" id="btnBulkSms" style="background:#b91c1c;color:#fff;font-weight:700">
            📱 বাল্ক SMS
          </button>
          <button class="btn btn-sm btn-warn" id="btnBulkStatus">
            🔄 স্ট্যাটাস পরিবর্তন
          </button>
          <button class="btn btn-sm btn-soft" id="btnBulkKarigor" title="A4 পেজে ৪টি করে কারিগর স্লিপ প্রিন্ট">
            ✂️ কারিগর স্লিপ
          </button>
          <button class="btn btn-sm btn-soft" id="btnBulkFamilyReceipt" style="background:#991b1b;color:#fff;font-weight:700" title="নির্বাচিত সকল ড্রেসের ১ পেজে সমন্বিত যৌথ ফ্যামিলি ক্যাশ মেমো প্রিন্ট">
            👨‍👩‍👧‍👦 যৌথ ফ্যামিলি রসিদ
          </button>
          <button class="btn btn-sm btn-soft" id="btnBulkReceipt" title="A4 পেজে ৪টি করে গ্রাহক রিসিপ্ট প্রিন্ট">
            🧾 পৃথক রসিদ
          </button>
          <button class="btn btn-sm btn-ghost" id="btnBulkCancel" title="নির্বাচন বাতিল" style="color:#fff">
            ✕
          </button>
        </div>
      </div>
    ` : ""}
  `;

  // ইভেন্ট লিসেনার বাইন্ডিং
  bindDashboardEvents(root, ctx, orders, rows, cur, viewMode);
}

/**
 * সকল ইভেন্ট হ্যান্ডলার সেটআপ
 */
function bindDashboardEvents(root, ctx, allOrders, currentRows, cur, viewMode) {
  // নতুন অর্ডার বাটন
  root.querySelectorAll("[data-new-order]").forEach((b) =>
    b.addEventListener("click", () => ctx.openOrderForm())
  );

  // টপ সামারি কার্ডে ক্লিক করে ফিল্টারিং
  root.querySelectorAll("[data-summary-filter]").forEach((card) => {
    card.addEventListener("click", () => {
      const f = card.dataset.summaryFilter;
      ctx.state.ordersFilter = f;
      ctx.state.ordersPage = 1;
      renderOrders(root, ctx, { filter: f });
    });
  });

  // স্ট্যাটাস ফিল্টার চিপস
  root.querySelectorAll("[data-filter]").forEach((chip) => {
    chip.addEventListener("click", () => {
      ctx.state.ordersFilter = chip.dataset.filter;
      ctx.state.ordersPage = 1;
      renderOrders(root, ctx, { filter: chip.dataset.filter });
    });
  });

  // পোশাক ফিল্টার পরিবর্তন
  root.querySelector("#filterGarment")?.addEventListener("change", (e) => {
    ctx.state.ordersGarment = e.target.value;
    ctx.state.ordersPage = 1;
    renderOrders(root, ctx);
  });

  // পেমেন্ট ফিল্টার পরিবর্তন
  root.querySelector("#filterPayment")?.addEventListener("change", (e) => {
    ctx.state.ordersPayment = e.target.value;
    ctx.state.ordersPage = 1;
    renderOrders(root, ctx);
  });

  // সর্টিং পরিবর্তন
  root.querySelector("#filterSort")?.addEventListener("change", (e) => {
    ctx.state.ordersSort = e.target.value;
    renderOrders(root, ctx);
  });

  // ফিল্টার রিসেট বাটন
  const doReset = () => {
    ctx.state.ordersFilter = "active";
    ctx.state.ordersQuery = "";
    ctx.state.ordersGarment = "all";
    ctx.state.ordersPayment = "all";
    ctx.state.ordersSort = "newest";
    ctx.state.ordersPage = 1;
    renderOrders(root, ctx);
  };
  root.querySelector("#btnResetFilters")?.addEventListener("click", doReset);
  root.querySelector("#btnEmptyReset")?.addEventListener("click", doReset);

  // সার্চ ইনপুট (স্মুথ ও রিয়েল-টাইম — ফোকাস ও কার্সর নষ্ট হওয়া ছাড়া)
  const searchInput = root.querySelector("#orderSearch");
  const clearBtn = root.querySelector("#btnOrderSearchClear");

  const performSearch = (val) => {
    ctx.state.ordersQuery = val.trim();
    ctx.state.ordersPage = 1;
    updateOrderListDOM(root, ctx, allOrders, cur, isSelecting, selectedIds);
  };

  searchInput?.addEventListener("input", () => {
    const val = searchInput.value;
    if (clearBtn) clearBtn.style.display = val ? "inline-flex" : "none";

    clearTimeout(searchDebounceTimer);
    searchDebounceTimer = setTimeout(() => {
      performSearch(val);
    }, 120);
  });

  searchInput?.addEventListener("keydown", (e) => {
    if (e.key === "Enter") {
      e.preventDefault();
      clearTimeout(searchDebounceTimer);
      performSearch(searchInput.value);
    } else if (e.key === "Escape") {
      e.preventDefault();
      searchInput.value = "";
      if (clearBtn) clearBtn.style.display = "none";
      clearTimeout(searchDebounceTimer);
      performSearch("");
    }
  });

  clearBtn?.addEventListener("click", () => {
    searchInput.value = "";
    if (clearBtn) clearBtn.style.display = "none";
    clearTimeout(searchDebounceTimer);
    performSearch("");
    searchInput.focus();
  });

  // ভিউ টগল (গ্রিড / তালিকা / ক্যালেন্ডার)
  root.querySelector("#btnViewGrid")?.addEventListener("click", () => {
    localStorage.setItem("tailor_orders_view", "grid");
    ctx.state.ordersView = "grid";
    renderOrders(root, ctx);
  });
  root.querySelector("#btnViewList")?.addEventListener("click", () => {
    localStorage.setItem("tailor_orders_view", "list");
    ctx.state.ordersView = "list";
    renderOrders(root, ctx);
  });
  root.querySelector("#btnViewCalendar")?.addEventListener("click", () => {
    window.location.hash = "#/calendar";
  });

  // সিলেকশন মোড টগল
  root.querySelector("#btnToggleSelect")?.addEventListener("click", () => {
    isSelecting = !isSelecting;
    if (!isSelecting) selectedIds.clear();
    renderOrders(root, ctx);
  });

  // সব সিলেক্ট বা বাতিল
  root.querySelector("#btnSelectAll")?.addEventListener("click", () => {
    if (selectedIds.size === currentRows.length) {
      selectedIds.clear();
    } else {
      currentRows.forEach((r) => selectedIds.add(String(r.id)));
    }
    renderOrders(root, ctx);
  });

  // পেজিনেশন ইভেন্টস
  bindPaginationEvents(root, ctx, allOrders);

  // কার্ড এবং টেবিল রো অ্যাকশন ইভেন্টস
  bindCardAndRowActions(root, ctx, allOrders);

  // বাল্ক অ্যাকশন বার ইভেন্টস
  bindBulkActions(root, ctx, allOrders);

  // Ctrl+A সব সিলেক্ট এবং Esc সিলেকশন বাতিল
  registerBulkShortcuts(root, {
    onSelectAll: () => {
      if (!currentRows.length) return;
      isSelecting = true;
      const allSelected = currentRows.every((r) => selectedIds.has(String(r.id)));
      if (allSelected) {
        selectedIds.clear();
      } else {
        currentRows.forEach((r) => selectedIds.add(String(r.id)));
      }
      renderOrders(root, ctx);
    },
    onEscape: () => {
      if (!isSelecting) return false;
      isSelecting = false;
      selectedIds.clear();
      renderOrders(root, ctx);
      return true;
    }
  });
}

/**
 * সার্চ ও ফিল্টারের পর শুধুমাত্র তালিকা ও পেজিনেশন ইন-প্লেস আপডেট
 */
function updateOrderListDOM(root, ctx, allOrders, cur, selecting, selectedSet) {
  const container = root.querySelector("#ordersContainer");
  const countEl = root.querySelector("#orderCount");
  const paginationContainer = root.querySelector("#paginationContainer");

  const filter = ctx.state.ordersFilter || "active";
  const search = ctx.state.ordersQuery || "";
  const garment = ctx.state.ordersGarment || "all";
  const payment = ctx.state.ordersPayment || "all";
  const sort = ctx.state.ordersSort || "newest";
  const perPageSetting = ctx.state.ordersPerPage || "12";
  const viewMode = (localStorage.getItem("tailor_orders_view") === "list") ? "list" : "grid";

  const rows = filterOrders(allOrders, { filter, search, garment, payment, sort });

  const totalCount = rows.length;
  const perPage = perPageSetting === "all" ? Math.max(1, totalCount) : (Number(perPageSetting) || 12);
  const totalPages = Math.max(1, Math.ceil(totalCount / perPage));
  let currentPage = Math.min(Math.max(1, Number(ctx.state.ordersPage) || 1), totalPages);
  ctx.state.ordersPage = currentPage;

  const startIndex = (currentPage - 1) * perPage;
  const pagedRows = perPageSetting === "all" ? rows : rows.slice(startIndex, startIndex + perPage);

  const hasActiveFilters = filter !== "active" || search || garment !== "all" || payment !== "all" || sort !== "newest";

  if (container) {
    container.innerHTML = rows.length === 0
      ? emptyStateHtml(search, hasActiveFilters)
      : (viewMode === "list"
        ? tableViewHtml(pagedRows, cur, selecting, selectedSet)
        : gridViewHtml(pagedRows, cur, selecting, selectedSet));

    bindCardAndRowActions(root, ctx, allOrders);
  }

  if (countEl) {
    const activeCount = allOrders.filter((o) => o.status !== "delivered" && o.status !== "cancelled").length;
    countEl.textContent = search || hasActiveFilters
      ? `সার্চ অনুযায়ী ${toBn(totalCount)} টি অর্ডার প্রদর্শিত (মোট: ${toBn(allOrders.length)} টি)`
      : `মোট ${toBn(allOrders.length)} টি অর্ডার নথিবদ্ধ (চলমান: ${toBn(activeCount)} টি)`;
  }

  if (paginationContainer) {
    paginationContainer.innerHTML = rows.length > 0
      ? paginationHtml(totalCount, perPage, currentPage, totalPages, perPageSetting)
      : "";
    bindPaginationEvents(root, ctx, allOrders);
  }
}

/**
 * পেজিনেশন বাটনের ইভেন্ট হ্যান্ডলার বাইন্ডিং
 */
function bindPaginationEvents(root, ctx, allOrders) {
  root.querySelector("#selectPerPage")?.addEventListener("change", (e) => {
    ctx.state.ordersPerPage = e.target.value;
    ctx.state.ordersPage = 1;
    renderOrders(root, ctx);
  });

  root.querySelector("#btnPagePrev")?.addEventListener("click", () => {
    if (ctx.state.ordersPage > 1) {
      ctx.state.ordersPage -= 1;
      renderOrders(root, ctx);
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  });

  root.querySelector("#btnPageNext")?.addEventListener("click", () => {
    ctx.state.ordersPage = (Number(ctx.state.ordersPage) || 1) + 1;
    renderOrders(root, ctx);
    window.scrollTo({ top: 0, behavior: "smooth" });
  });

  root.querySelectorAll("[data-goto-page]").forEach((btn) => {
    btn.addEventListener("click", () => {
      ctx.state.ordersPage = Number(btn.dataset.gotoPage);
      renderOrders(root, ctx);
      window.scrollTo({ top: 0, behavior: "smooth" });
    });
  });
}

/**
 * কার্ড এবং টেবিলের বোতাম ও ড্রপডাউন অ্যাকশন হ্যান্ডলার
 */
function bindCardAndRowActions(root, ctx, allOrders) {
  // কার্ড বা রো-তে ক্লিক ও লং-প্রেস ডিটেকশন (মাল্টিপল সিলেকশন)
  const LONG_PRESS_DURATION = 480;
  root.querySelectorAll("[data-order]").forEach((el) => {
    let pressTimer = null;
    let startX = 0;
    let startY = 0;
    let didLongPress = false;

    const cancelPress = () => {
      if (pressTimer) {
        clearTimeout(pressTimer);
        pressTimer = null;
      }
    };

    const triggerLongPress = (id) => {
      cancelPress();
      didLongPress = true;
      if (navigator.vibrate) {
        try { navigator.vibrate(50); } catch (_) { }
      }
      isSelecting = true;
      const strId = String(id);
      if (selectedIds.has(strId)) {
        selectedIds.delete(strId);
      } else {
        selectedIds.add(strId);
      }
      renderOrders(root, ctx);
    };

    // মোবাইল টাচ ইভেন্ট (লং-প্রেস)
    el.addEventListener("touchstart", (e) => {
      if (e.target.closest("button") || e.target.closest(".order-menu-dropdown") || e.target.closest("input") || e.target.closest("a")) return;
      const t = e.touches[0];
      startX = t.clientX;
      startY = t.clientY;
      didLongPress = false;
      const id = el.dataset.order;
      if (!id) return;

      pressTimer = setTimeout(() => {
        triggerLongPress(id);
      }, LONG_PRESS_DURATION);
    }, { passive: true });

    el.addEventListener("touchmove", (e) => {
      if (!pressTimer) return;
      const t = e.touches[0];
      if (Math.abs(t.clientX - startX) > 10 || Math.abs(t.clientY - startY) > 10) {
        cancelPress();
      }
    }, { passive: true });

    el.addEventListener("touchend", () => cancelPress());
    el.addEventListener("touchcancel", () => cancelPress());

    // ডেস্কটপ মাউস হোল্ড ইভেন্ট (লং-প্রেস)
    el.addEventListener("mousedown", (e) => {
      if (e.button !== 0 || e.ctrlKey || e.metaKey) return;
      if (e.target.closest("button") || e.target.closest(".order-menu-dropdown") || e.target.closest("input") || e.target.closest("a")) return;
      startX = e.clientX;
      startY = e.clientY;
      didLongPress = false;
      const id = el.dataset.order;
      if (!id) return;

      pressTimer = setTimeout(() => {
        triggerLongPress(id);
      }, LONG_PRESS_DURATION);
    });

    el.addEventListener("mousemove", (e) => {
      if (!pressTimer) return;
      if (Math.abs(e.clientX - startX) > 8 || Math.abs(e.clientY - startY) > 8) {
        cancelPress();
      }
    });

    el.addEventListener("mouseup", () => cancelPress());
    el.addEventListener("mouseleave", () => cancelPress());

    // সাধারণ ক্লিক ও Ctrl+Click (লং-প্রেস ঘটে থাকলে ক্লিক ইভেন্ট বাতিল)
    el.addEventListener("click", (e) => {
      if (didLongPress) {
        e.preventDefault();
        e.stopImmediatePropagation();
        didLongPress = false;
        return;
      }
      // যদি কোনো বোতাম বা মেনুতে ক্লিক হয় তবে কার্ড ক্লিক হবে না
      if (e.target.closest("button") || e.target.closest(".order-menu-dropdown") || e.target.closest("input")) {
        return;
      }
      const id = el.dataset.order;
      if (e.ctrlKey || e.metaKey) {
        e.preventDefault();
        e.stopPropagation();
        try { globalThis.getSelection?.()?.removeAllRanges(); } catch (_) { }
        isSelecting = true;
        const strId = String(id);
        if (selectedIds.has(strId)) selectedIds.delete(strId);
        else selectedIds.add(strId);
        renderOrders(root, ctx);
        return;
      }
      if (isSelecting) {
        const strId = String(id);
        if (selectedIds.has(strId)) selectedIds.delete(strId);
        else selectedIds.add(strId);
        renderOrders(root, ctx);
      } else {
        ctx.openOrderSheet(id);
      }
    });
  });

  // সরাসরি চেকবক্সে ক্লিক
  root.querySelectorAll(".order-checkbox").forEach((cb) => {
    cb.addEventListener("click", (e) => {
      e.stopPropagation();
      const strId = String(cb.dataset.cbId);
      if (cb.checked) selectedIds.add(strId);
      else selectedIds.delete(strId);
      renderOrders(root, ctx);
    });
  });

  // টেবিল হেডার সব সিলেক্ট
  root.querySelector("#thSelectAll")?.addEventListener("click", (e) => {
    e.stopPropagation();
    const rows = root.querySelectorAll(".order-checkbox");
    const allChecked = Array.from(rows).every((cb) => cb.checked);
    rows.forEach((cb) => {
      const strId = String(cb.dataset.cbId);
      if (allChecked) selectedIds.delete(strId);
      else selectedIds.add(strId);
    });
    renderOrders(root, ctx);
  });

  // কার্ডের 'বিস্তারিত' বাটন
  root.querySelectorAll('[data-order-action="view"]').forEach((btn) => {
    btn.addEventListener("click", (e) => {
      e.stopPropagation();
      const oid = btn.dataset.oid;
      ctx.openOrderSheet(oid);
    });
  });

  // কার্ডের 'গ্রাহক রসিদ প্রিন্ট' সরাসরি বাটন (আইকন)
  root.querySelectorAll('[data-order-action="receipt"]').forEach((btn) => {
    btn.addEventListener("click", (e) => {
      e.stopPropagation();
      const oid = btn.dataset.oid;
      const target = allOrders.find((o) => o.id === oid || String(o.id) === String(oid));
      if (target) printOrderReceipt(target, ctx.state?.settings);
    });
  });

  // কার্ডের 'কারিগর স্লিপ প্রিন্ট' সরাসরি বাটন (আইকন)
  root.querySelectorAll('[data-order-action="karigor-slip"]').forEach((btn) => {
    btn.addEventListener("click", (e) => {
      e.stopPropagation();
      const oid = btn.dataset.oid;
      const target = allOrders.find((o) => o.id === oid || String(o.id) === String(oid));
      if (target) printKarigorSlips([target]);
    });
  });

  // কার্ডের 'অর্ডার স্ট্যাটাস পরিবর্তন' সরাসরি বাটন (আইকন)
  root.querySelectorAll('[data-order-action="quick-status"]').forEach((btn) => {
    btn.addEventListener("click", (e) => {
      e.stopPropagation();
      const oid = btn.dataset.oid;
      const target = allOrders.find((o) => o.id === oid || String(o.id) === String(oid));
      if (target) openQuickStatusModal(ctx, target, allOrders);
    });
  });

  // কার্ডের 'এডিট' বাটন
  root.querySelectorAll('[data-order-action="edit"]').forEach((btn) => {
    btn.addEventListener("click", (e) => {
      e.stopPropagation();
      if (!canUser("canEditOrders", getCurrentUser())) {
        toast("আপনার আইডিতে অর্ডার সম্পাদনার অনুমতি নেই 🔒", "err");
        return;
      }
      const oid = btn.dataset.oid;
      const target = allOrders.find((o) => o.id === oid || String(o.id) === String(oid));
      if (target) ctx.openOrderForm(target);
    });
  });

  // কার্ড বা রো থেকে সরাসরি ফ্যামিলি ব্যাচ রসিদ প্রিন্ট বাটন
  root.querySelectorAll(".btn-print-family-group").forEach((btn) => {
    btn.addEventListener("click", (e) => {
      e.stopPropagation();
      e.preventDefault();
      const gid = btn.dataset.famGroup;
      if (!gid) return;
      const ordersPool = (ctx.state?.data?.orders && ctx.state.data.orders.length) ? ctx.state.data.orders : (allOrders || []);
      const groupOrders = ordersPool.filter((o) => o.familyGroupId === gid);
      if (groupOrders.length) {
        groupOrders.sort((a, b) => (Number(a.orderNo) || 0) - (Number(b.orderNo) || 0));
        printCombinedFamilyReceipt(groupOrders, ctx.state?.settings);
      } else {
        toast("এই ফ্যামিলির কোনো অর্ডার পাওয়া যায়নি।", "warn");
      }
    });
  });

  // থ্রি-ডট মেনু বাটন টগল
  root.querySelectorAll('[data-order-action="menu"]').forEach((btn) => {
    btn.addEventListener("click", (e) => {
      e.stopPropagation();
      const oid = btn.dataset.oid;
      const dropdown = root.querySelector(`#menu-${oid}`);
      const wasOpen = dropdown?.classList.contains("open");

      // অন্য সব মেনু ও অ্যাক্টিভ ক্লাস বন্ধ করা
      root.querySelectorAll(".order-menu-dropdown.open").forEach((d) => d.classList.remove("open"));
      root.querySelectorAll(".order-card-modern.menu-active, tr.menu-active").forEach((c) => c.classList.remove("menu-active"));

      if (!wasOpen && dropdown) {
        const cardOrRow = btn.closest(".order-card-modern") || btn.closest("tr");
        if (cardOrRow) cardOrRow.classList.add("menu-active");

        // স্ক্রিনের নিচে জায়গা কম থাকলে মেনু উপরে খোলা
        const rect = btn.getBoundingClientRect();
        const spaceBelow = window.innerHeight - rect.bottom;
        if (spaceBelow < 280 && rect.top > 280) {
          dropdown.style.top = "auto";
          dropdown.style.bottom = "calc(100% + 4px)";
        } else {
          dropdown.style.top = "calc(100% + 4px)";
          dropdown.style.bottom = "auto";
        }

        dropdown.classList.add("open");
      }
    });
  });

  // স্ক্রিনের বাইরে ক্লিক করলে খোলা মেনু স্বয়ংক্রিয় বন্ধ
  document.addEventListener("click", (e) => {
    if (!e.target.closest(".order-menu-container")) {
      root.querySelectorAll(".order-menu-dropdown.open").forEach((d) => d.classList.remove("open"));
      root.querySelectorAll(".order-card-modern.menu-active, tr.menu-active").forEach((c) => c.classList.remove("menu-active"));
    }
  });

  // মেনু অপশন অ্যাকশন হ্যান্ডলারসমূহ
  root.querySelectorAll("[data-menu-action]").forEach((item) => {
    item.addEventListener("click", async (e) => {
      e.stopPropagation();
      const action = item.dataset.menuAction;
      const oid = item.dataset.oid;
      const order = allOrders.find((o) => o.id === oid);
      root.querySelectorAll(".order-menu-dropdown.open").forEach((d) => d.classList.remove("open"));
      root.querySelectorAll(".order-card-modern.menu-active, tr.menu-active").forEach((c) => c.classList.remove("menu-active"));

      if (!order) return;

      switch (action) {
        case "view":
        case "measurements":
          ctx.openOrderSheet(order.id);
          break;
        case "deliver":
          if (!canUser("canCreateOrders", getCurrentUser()) && !canUser("canAccessCash", getCurrentUser())) {
            toast("আপনার আইডিতে ডেলিভারি করার অনুমতি নেই 🔒", "err");
            break;
          }
          openDeliveryModal(ctx, order);
          break;
        case "quick-status":
          if (!canUser("canEditOrders", getCurrentUser())) {
            toast("আপনার আইডিতে স্ট্যাটাস পরিবর্তনের অনুমতি নেই 🔒", "err");
            break;
          }
          openQuickStatusModal(ctx, order, allOrders);
          break;
        case "edit":
          if (!canUser("canEditOrders", getCurrentUser())) {
            toast("আপনার আইডিতে অর্ডার সম্পাদনার অনুমতি নেই 🔒", "err");
            break;
          }
          ctx.openOrderForm(order);
          break;
        case "pay":
          if (!canUser("canAccessCash", getCurrentUser())) {
            toast("আপনার আইডিতে পেমেন্ট গ্রহণের অনুমতি নেই 🔒", "err");
            break;
          }
          openPaymentForm(ctx, "in", order);
          break;
        case "receipt":
          printOrderReceipt(order);
          break;
        case "sms":
          openSmsComposerModal(ctx, {
            phone: order.customerPhone,
            recipientName: order.customerName,
            recipientType: "customer",
            defaultCategory: order.status === "ready" ? "order_ready" : (orderDue(order) > 0 ? "due_reminder" : "order_create"),
            vars: buildOrderVars(order, ctx.state?.settings || {}),
            orderId: order.id,
            orderNo: order.orderNo
          });
          break;
        case "karigor-slip":
          printKarigorSlips([order]);
          break;
        case "duplicate":
          if (!canUser("canCreateOrders", getCurrentUser())) {
            toast("আপনার আইডিতে নতুন অর্ডার তৈরির অনুমতি নেই 🔒", "err");
            break;
          }
          duplicateOrder(ctx, order);
          break;
        case "cancel":
          if (!canUser("canCancelOrders", getCurrentUser())) {
            toast("আপনার আইডিতে অর্ডার বাতিল করার অনুমতি নেই 🔒", "err");
            break;
          }
          await cancelOrder(ctx, order);
          break;
      }
    });
  });
}

/**
 * অর্ডার ডুপ্লিকেট (সব মাপ ও কাস্টমার তথ্যসহ নতুন অর্ডার ফর্ম খোলা)
 */
function duplicateOrder(ctx, order) {
  const copy = JSON.parse(JSON.stringify(order));
  delete copy.id;
  delete copy.orderNo;
  delete copy.createdAt;
  delete copy.updatedAt;
  delete copy.history;
  delete copy.deliveryDate;
  delete copy.assignedKarigors;
  delete copy.karigorId;
  delete copy.karigorName;

  if (Array.isArray(copy.itemsList)) {
    copy.itemsList.forEach((it) => {
      delete it.karigorId;
      delete it.karigorName;
      delete it.assignedAt;
    });
  }
  copy.status = "received";
  copy.advance = 0;
  ctx.openOrderForm(copy);
}

/**
 * অর্ডার বাতিল
 */
async function cancelOrder(ctx, order) {
  const ok = await dialog({
    emoji: "⚠️",
    title: "অর্ডার বাতিল করবেন?",
    message: `#${toBn(order.orderNo || "")} (${order.customerName}) অর্ডারটি বাতিল করতে চান?`,
    okText: "হ্যাঁ, বাতিল করুন",
    cancelText: "না",
    danger: true
  });
  if (ok) {
    try {
      await updateOrderStatus(order.id, "cancelled", "তালিকা থেকে বাতিল করা হয়েছে");
      toast(`অর্ডার #${toBn(order.orderNo || "")} বাতিল করা হয়েছে`, "ok");
      await ctx.refresh();
    } catch (err) {
      toast(err?.message || "বাতিল করা সম্ভব হয়নি", "err");
    }
  }
}

/**
 * গ্রিড ভিউ কার্ডস HTML
 */
function gridViewHtml(rows, cur, selecting, selectedSet) {
  return `
    <div class="order-cards-grid">
      ${rows.map((o) => orderCardModern(o, cur, selecting, selectedSet.has(String(o.id)))).join("")}
    </div>
  `;
}

function formatFamilyMember(fm) {
  if (!fm) return "";
  if (fm === "নিজের" || fm === "নিজের/মা" || fm === "মা") return "স্ত্রী";
  return fm;
}

/**
 * আধুনিক গ্রিড অর্ডার কার্ড
 */
function orderCardModern(o, cur, selecting = false, isChecked = false) {
  const due = orderDue(o);
  const user = getCurrentUser();
  const perms = getUserPermissions(user);
  return `
    <div class="order-card-modern ${selecting ? "selectable" : ""} ${isChecked ? "selected" : ""}" data-order="${esc(o.id)}" role="button" tabindex="0">
      <div class="order-card-header">
        <div class="order-card-customer">
          ${selecting ? `
            <input type="checkbox" class="order-checkbox" data-cb-id="${esc(o.id)}" ${isChecked ? "checked" : ""} aria-label="অর্ডার নির্বাচন" />
          ` : ""}
          ${avatarHtml(o.customerName, avatarColor(o.customerName))}
          <div style="min-width:0">
            <div class="order-card-name" title="${esc(o.customerName)}">
              ${esc(o.customerName)}
              ${o.familyGroupId && o.familyMember ? `<span class="badge" style="background:#f0fdf4;color:#166534;font-size:10px;padding:1px 5px;border-radius:4px;border:1px solid #bbf7d0">${esc(formatFamilyMember(o.familyMember))}</span>` : ""}
            </div>
            <div style="display:flex;align-items:center;gap:4px">
              <span class="order-card-no">#${toBn(o.orderNo || "")}</span>
              ${o.familyGroupId ? `<button type="button" class="btn btn-xs btn-print-family-group" data-fam-group="${esc(o.familyGroupId)}" title="এই ফ্যামিলির সব ড্রেস একসাথে যৌথ রসিদ প্রিন্ট করুন" style="padding:0.5px 5px;font-size:9.5px;background:#0f766e;color:#fff;border-radius:3px;border:none;cursor:pointer">👨‍👩‍👧‍👦 যৌথ রসিদ</button>` : ""}
            </div>
          </div>
        </div>
        <div class="order-card-amount-box">
          <div class="order-card-total">${money(o.total, cur)}</div>
          <div class="order-card-date">${dateLabel(o.orderDate || o.createdAt)}</div>
        </div>
      </div>

      <div class="order-card-body">
        <div class="order-card-info-row">
          <span>📞</span>
          <strong style="color:var(--text-main)">${formatPhone(o.customerPhone)}</strong>
        </div>

        <div class="order-card-info-row">
          <span>👗</span>
          ${(() => {
      const normItems = String(o.items || "").normalize("NFC");
      const hasSepPajama = /\+\s*(পায়জামা|পায়জামা|পাজামা)/.test(normItems);
      const isComboSet = !hasSepPajama && /(থ্রি[\s-]*পিস|টু[\s-]*পিস|৩\s*পিস|২\s*পিস)/.test(`${normItems} ${o.pieceType || ""}`);
      const unitLabel = isComboSet ? "সেট" : "পিস";
      return `<span style="font-weight:600;color:var(--text-main)">${esc(o.items)} · ${toBn(o.quantity || 1)} ${unitLabel}</span>`;
    })()}
          ${formatFabric(o.fabric) ? `<span class="tiny muted">(${esc(formatFabric(o.fabric))})</span>` : ""}
        </div>

        ${getOrderKarigorBadgesHtml(o)}

        <div class="order-card-badges-row">
          ${statusPill(o.status)}
          ${getDeliveryBadgeHtml(o)}
          ${getDueBadgeHtml(o, cur)}
          ${(o.createdByStaffName || o.createdBy?.name) ? `<span class="pill" style="font-size:11px;background:#fff1f2;color:#b91c1c;border:1px solid #fecdd3" title="অর্ডার গ্রহণকারী কর্মী">👤 ${esc(o.createdByStaffName || o.createdBy?.name)}</span>` : ""}
        </div>
      </div>

      <div class="order-card-footer">
        <div class="order-card-left-actions" style="display:inline-flex;align-items:center;gap:5px">
          <button class="btn btn-sm btn-soft btn-view-order" data-order-action="view" data-oid="${esc(o.id)}" title="বিস্তারিত দেখুন">
            👁️ বিস্তারিত
          </button>
          <button class="btn btn-sm btn-soft btn-receipt-action" data-order-action="receipt" data-oid="${esc(o.id)}" title="গ্রাহক মেমো রসিদ প্রিন্ট" style="padding:6px 9px;min-width:34px" aria-label="গ্রাহক মেমো রসিদ প্রিন্ট">
            🧾
          </button>
          <button class="btn btn-sm btn-soft btn-karigor-slip-action" data-order-action="karigor-slip" data-oid="${esc(o.id)}" title="কারিগর স্লিপ প্রিন্ট" style="padding:6px 9px;min-width:34px" aria-label="কারিগর স্লিপ প্রিন্ট">
            ✂️
          </button>
          ${perms.canEditOrders ? `
          <button class="btn btn-sm btn-soft btn-status-change-action" data-order-action="quick-status" data-oid="${esc(o.id)}" title="অর্ডার স্ট্যাটাস পরিবর্তন" style="padding:6px 9px;min-width:34px" aria-label="অর্ডার স্ট্যাটাস পরিবর্তন">
            🔄
          </button>
          ` : ""}
        </div>
        <div class="order-card-actions">
          ${perms.canEditOrders ? `
          <button class="btn btn-sm btn-ghost btn-edit-order" data-order-action="edit" data-oid="${esc(o.id)}" title="অর্ডার এডিট">
            ✏️ এডিট
          </button>
          ` : ""}
          <div class="order-menu-container">
            <button class="order-menu-btn" data-order-action="menu" data-oid="${esc(o.id)}" title="আরও অ্যাকশন">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><circle cx="12" cy="12" r="1.5"></circle><circle cx="12" cy="5" r="1.5"></circle><circle cx="12" cy="19" r="1.5"></circle></svg>
            </button>
            <div class="order-menu-dropdown" id="menu-${esc(o.id)}">
              <button class="order-menu-item" data-menu-action="view" data-oid="${esc(o.id)}">👁️ বিস্তারিত বিবরণ</button>
              ${(perms.canCreateOrders || perms.canAccessCash) && o.status !== "delivered" && o.status !== "cancelled" ? `<button class="order-menu-item" data-menu-action="deliver" data-oid="${esc(o.id)}">📦 ডেলিভারি সম্পন্ন করুন</button>` : ""}
              ${perms.canEditOrders ? `<button class="order-menu-item" data-menu-action="quick-status" data-oid="${esc(o.id)}">🔄 স্ট্যাটাস পরিবর্তন</button>` : ""}
              <button class="order-menu-item" data-menu-action="karigor-slip" data-oid="${esc(o.id)}">✂️ কারিগর স্লিপ প্রিন্ট</button>
              ${perms.canEditOrders ? `<button class="order-menu-item" data-menu-action="edit" data-oid="${esc(o.id)}">✏️ অর্ডার সম্পাদনা</button>` : ""}
              <button class="order-menu-item" data-menu-action="measurements" data-oid="${esc(o.id)}">📐 মাপ দেখুন</button>
              ${perms.canAccessCash && due > 0 ? `<button class="order-menu-item" data-menu-action="pay" data-oid="${esc(o.id)}">💰 পেমেন্ট গ্রহণ</button>` : ""}
              <button class="order-menu-item" data-menu-action="receipt" data-oid="${esc(o.id)}">🧾 গ্রাহক রসিদ</button>
              <button class="order-menu-item" data-menu-action="sms" data-oid="${esc(o.id)}" style="color:#0f766e;font-weight:700">📱 ফোনের SMS পাঠান</button>
              ${perms.canCreateOrders ? `<button class="order-menu-item" data-menu-action="duplicate" data-oid="${esc(o.id)}">📋 অর্ডার ডুপ্লিকেট</button>` : ""}
              ${perms.canCancelOrders && o.status !== "cancelled" ? `<button class="order-menu-item danger" data-menu-action="cancel" data-oid="${esc(o.id)}">✖️ অর্ডার বাতিল</button>` : ""}
            </div>
          </div>
        </div>
      </div>
    </div>`;
}

/**
 * তালিকা / টেবিল ভিউ HTML
 */
function tableViewHtml(rows, cur, selecting, selectedSet) {
  const user = getCurrentUser();
  const perms = getUserPermissions(user);
  return `
    <div class="order-table-container">
      <table class="order-table">
        <thead>
          <tr>
            ${selecting ? `<th style="width:38px;text-align:center"><input type="checkbox" id="thSelectAll" title="সব নির্বাচন" /></th>` : ""}
            <th style="width:85px">অর্ডার নং</th>
            <th>গ্রাহকের তথ্য</th>
            <th>পোশাক</th>
            <th>কারিগর</th>
            <th>অর্ডারের তারিখ</th>
            <th>ডেলিভারি</th>
            <th style="text-align:right">মোট টাকা</th>
            <th style="text-align:right">বাকি টাকা</th>
            <th style="text-align:center">কাজের অবস্থা</th>
            <th style="text-align:right;width:125px">অ্যাকশন</th>
          </tr>
        </thead>
        <tbody>
          ${rows.map((o) => {
    const due = orderDue(o);
    const isChecked = selectedSet.has(String(o.id));
    return `
              <tr data-order="${esc(o.id)}" class="${isChecked ? "selected" : ""}" style="cursor:pointer">
                ${selecting ? `
                  <td style="text-align:center" onclick="event.stopPropagation()">
                    <input type="checkbox" class="order-checkbox" data-cb-id="${esc(o.id)}" ${isChecked ? "checked" : ""} />
                  </td>
                ` : ""}
                <td><span class="order-card-no">#${toBn(o.orderNo || "")}</span></td>
                <td>
                  <div style="display:flex;align-items:center;gap:8px">
                    ${avatarHtml(o.customerName, avatarColor(o.customerName))}
                    <div>
                      <div style="font-weight:700;color:#0f172a">
                        ${esc(o.customerName)}
                        ${o.familyGroupId && o.familyMember ? `<span class="badge" style="background:#f0fdf4;color:#166534;font-size:10px;padding:1px 5px;border-radius:4px;border:1px solid #bbf7d0">${esc(formatFamilyMember(o.familyMember))}</span>` : ""}
                        ${o.familyGroupId ? `<button type="button" class="btn btn-xs btn-print-family-group" data-fam-group="${esc(o.familyGroupId)}" title="এই ফ্যামিলির সব ড্রেস একসাথে যৌথ রসিদ প্রিন্ট করুন" style="padding:0.5px 5px;font-size:9.5px;background:#0f766e;color:#fff;border-radius:3px;border:none;cursor:pointer;margin-left:3px">👨‍👩‍👧‍👦 যৌথ রসিদ</button>` : ""}
                      </div>
                      <div class="tiny muted">${formatPhone(o.customerPhone)}</div>
                    </div>
                  </div>
                </td>
                <td>
                  <div style="font-weight:600">${esc(o.items)}</div>
                  <div class="tiny muted">${toBn(o.quantity || 1)} পিস ${formatFabric(o.fabric) ? `· ${esc(formatFabric(o.fabric))}` : ""}</div>
                </td>
                <td>
                  ${getOrderKarigorBadgesHtml(o) || '<span class="tiny muted">—</span>'}
                </td>
                <td style="white-space:nowrap">${dateLabel(o.orderDate || o.createdAt)}</td>
                <td style="white-space:nowrap">${getDeliveryBadgeHtml(o) || "—"}</td>
                <td style="text-align:right;font-weight:700;color:#0f172a">${money(o.total, cur)}</td>
                <td style="text-align:right">${getDueBadgeHtml(o, cur)}</td>
                <td style="text-align:center">${statusPill(o.status)}</td>
                <td style="text-align:right" onclick="event.stopPropagation()">
                  <div style="display:inline-flex;align-items:center;gap:4px">
                    <button class="btn btn-sm btn-soft" data-order-action="view" data-oid="${esc(o.id)}" title="বিস্তারিত দেখুন">
                      👁️
                    </button>
                    <button class="btn btn-sm btn-soft" data-order-action="receipt" data-oid="${esc(o.id)}" title="গ্রাহক মেমো রসিদ প্রিন্ট" style="padding:4px 7px">
                      🧾
                    </button>
                    <button class="btn btn-sm btn-soft" data-order-action="karigor-slip" data-oid="${esc(o.id)}" title="কারিগর স্লিপ প্রিন্ট" style="padding:4px 7px">
                      ✂️
                    </button>
                    ${perms.canEditOrders ? `
                    <button class="btn btn-sm btn-soft" data-order-action="quick-status" data-oid="${esc(o.id)}" title="অর্ডার স্ট্যাটাস পরিবর্তন" style="padding:4px 7px">
                      🔄
                    </button>
                    <button class="btn btn-sm btn-ghost" data-order-action="edit" data-oid="${esc(o.id)}" title="সম্পাদনা">
                      ✏️
                    </button>
                    ` : ""}
                    <div class="order-menu-container">
                      <button class="order-menu-btn" data-order-action="menu" data-oid="${esc(o.id)}" title="আরও অপশন">
                        ⋮
                      </button>
                      <div class="order-menu-dropdown" id="menu-${esc(o.id)}">
                        <button class="order-menu-item" data-menu-action="view" data-oid="${esc(o.id)}">👁️ বিস্তারিত বিবরণ</button>
                        ${(perms.canCreateOrders || perms.canAccessCash) && o.status !== "delivered" && o.status !== "cancelled" ? `<button class="order-menu-item" data-menu-action="deliver" data-oid="${esc(o.id)}">📦 ডেলিভারি সম্পন্ন করুন</button>` : ""}
                        ${perms.canEditOrders ? `<button class="order-menu-item" data-menu-action="quick-status" data-oid="${esc(o.id)}">🔄 স্ট্যাটাস পরিবর্তন</button>` : ""}
                        <button class="order-menu-item" data-menu-action="karigor-slip" data-oid="${esc(o.id)}">✂️ কারিগর স্লিপ প্রিন্ট</button>
                        ${perms.canEditOrders ? `<button class="order-menu-item" data-menu-action="edit" data-oid="${esc(o.id)}">✏️ অর্ডার সম্পাদনা</button>` : ""}
                        <button class="order-menu-item" data-menu-action="measurements" data-oid="${esc(o.id)}">📐 মাপ দেখুন</button>
                        ${perms.canAccessCash && due > 0 ? `<button class="order-menu-item" data-menu-action="pay" data-oid="${esc(o.id)}">💰 পেমেন্ট গ্রহণ</button>` : ""}
                        <button class="order-menu-item" data-menu-action="receipt" data-oid="${esc(o.id)}">🧾 গ্রাহক রসিদ</button>
                        <button class="order-menu-item" data-menu-action="sms" data-oid="${esc(o.id)}" style="color:#0f766e;font-weight:700">📱 ফোনের SMS পাঠান</button>
                        ${perms.canCreateOrders ? `<button class="order-menu-item" data-menu-action="duplicate" data-oid="${esc(o.id)}">📋 অর্ডার ডুপ্লিকেট</button>` : ""}
                        ${perms.canCancelOrders && o.status !== "cancelled" ? `<button class="order-menu-item danger" data-menu-action="cancel" data-oid="${esc(o.id)}">✖️ অর্ডার বাতিল</button>` : ""}
                      </div>
                    </div>
                  </div>
                </td>
              </tr>
            `;
  }).join("")}
        </tbody>
      </table>
    </div>
  `;
}

/**
 * তারিখ থেকে YYYY-MM-DD স্ট্রিং বের করার নিরাপদ হেল্পার
 */
function getOrderDateStr(val) {
  if (!val) return "";
  if (typeof val === "string") return val.slice(0, 10);
  const d = asDate(val);
  return d ? toInputDate(d) : "";
}

/**
 * নির্বাচিত তারিখ চলতি মাসের সাথে মেলানো
 */
function syncSelectedDateToMonth() {
  const curMonthPrefix = `${orderCalYear}-${String(orderCalMonth + 1).padStart(2, "0")}`;
  const todayStr = toInputDate(new Date());
  if (todayStr.startsWith(curMonthPrefix)) {
    orderCalSelectedDate = todayStr;
  } else {
    orderCalSelectedDate = `${curMonthPrefix}-01`;
  }
}

/**
 * প্রধান রেন্ডার ফাংশন: ডেডিকেটেড অর্ডার রিসিভ ও ডেলিভারি ক্যালেন্ডার ভিউ
 */
export async function renderOrderCalendarView(root, ctx, params = {}) {
  const cur = ctx.state?.settings?.currency || "৳";
  const allOrders = ctx.state?.data?.orders || [];

  // ক্যালেন্ডার সার্চ ফিল্টার
  let calSearch = ctx.state?.orderCalSearch ?? "";

  let filteredOrders = allOrders;
  if (calSearch) {
    filteredOrders = filterOrders(allOrders, { filter: "all", search: calSearch, garment: "all", payment: "all", sort: "newest" });
  }

  // নিশ্চিত করা যে নির্বাচিত তারিখ চলতি মাসের ভিতরে রয়েছে
  const curMonthPrefix = `${orderCalYear}-${String(orderCalMonth + 1).padStart(2, "0")}`;
  if (!orderCalSelectedDate || !orderCalSelectedDate.startsWith(curMonthPrefix)) {
    syncSelectedDateToMonth();
  }

  root.innerHTML = `
    <!-- ১. ক্যালেন্ডার পেজ হেডার -->
    <div class="page-head" style="margin-bottom:14px">
      <div>
        <div class="page-title">📅 অর্ডার রিসিভ ও ডেলিভারি ক্যালেন্ডার</div>
        <div class="page-sub">অর্ডার গ্রহণ ও ডেলিভারি শিডিউল ট্র্যাকিং (মোট ${toBn(allOrders.length)} টি অর্ডার নথিবদ্ধ)</div>
      </div>
      <div class="btn-row" style="flex:none">
        <button class="btn btn-sm btn-soft" id="btnCalGoToOrders" title="অর্ডার তালিকা ও গ্রিড ভিউতে ফিরে যান">
          📋 অর্ডার তালিকা
        </button>
        <button class="btn btn-sm btn-primary" data-new-order>➕ নতুন অর্ডার</button>
      </div>
    </div>

    <!-- ২. ক্যালেন্ডার ভিউ কন্টেন্ট -->
    ${calendarViewHtml(allOrders, filteredOrders, cur, orderCalYear, orderCalMonth, orderCalType, orderCalSelectedDate, calSearch)}
  `;

  // ক্যালেন্ডার ইভেন্ট বাইন্ডিং
  bindOrderCalendarViewEvents(root, ctx, allOrders, filteredOrders, cur);
}

/**
 * অর্ডার রিসিভ ও ডেলিভারি ক্যালেন্ডার ভিউ HTML
 */
function calendarViewHtml(allOrders, rows, cur, year, month, type, selectedDate, calSearch = "") {
  const ordersToDisplay = rows;

  const firstDay = new Date(year, month, 1);
  const lastDayNum = new Date(year, month + 1, 0).getDate();
  const monthStartStr = `${year}-${String(month + 1).padStart(2, "0")}-01`;
  const monthEndStr = `${year}-${String(month + 1).padStart(2, "0")}-${String(lastDayNum).padStart(2, "0")}`;
  const todayStr = toInputDate(new Date());

  // তারিখ অনুযায়ী অর্ডার গ্রুপিং
  const receivesByDate = {};
  const deliveriesByDate = {};

  let monthReceiveCount = 0;
  let monthReceiveTotal = 0;
  let monthDeliveryCount = 0;
  let monthDeliveryDue = 0;
  let monthOverdueCount = 0;
  let monthDeliveredCount = 0;

  ordersToDisplay.forEach((o) => {
    const recDate = getOrderDateStr(o.orderDate || o.createdAt);
    if (recDate) {
      if (!receivesByDate[recDate]) receivesByDate[recDate] = [];
      receivesByDate[recDate].push(o);

      if (recDate >= monthStartStr && recDate <= monthEndStr) {
        monthReceiveCount++;
        monthReceiveTotal += Number(o.total) || 0;
      }
    }

    const delDate = getOrderDateStr(o.deliveryDate);
    if (delDate) {
      if (!deliveriesByDate[delDate]) deliveriesByDate[delDate] = [];
      deliveriesByDate[delDate].push(o);

      if (delDate >= monthStartStr && delDate <= monthEndStr) {
        monthDeliveryCount++;
        monthDeliveryDue += orderDue(o);
        if (delDate < todayStr && o.status !== "delivered" && o.status !== "cancelled") {
          monthOverdueCount++;
        }
        if (o.status === "delivered") {
          monthDeliveredCount++;
        }
      }
    }
  });

  // শনিবার (Saturday) থেকে সপ্তাহ শুরু
  const weekdayNames = ["শনিবার", "রবিবার", "সোমবার", "মঙ্গলবার", "বুধবার", "বৃহস্পতিবার", "শুক্রবার"];
  const firstDayDow = firstDay.getDay(); // 0=Sun ... 6=Sat
  const emptyOffset = (firstDayDow + 1) % 7;

  const cells = [];
  for (let i = 0; i < emptyOffset; i++) {
    cells.push(`<div class="order-cal-cell empty"></div>`);
  }

  for (let d = 1; d <= lastDayNum; d++) {
    const dStr = `${year}-${String(month + 1).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
    const dayReceives = receivesByDate[dStr] || [];
    const dayDeliveries = deliveriesByDate[dStr] || [];
    const isToday = (dStr === todayStr);
    const isSelected = (dStr === selectedDate);

    // ডেলিভারি পরিসংখ্যান
    const overdueCount = dayDeliveries.filter((o) => dStr < todayStr && o.status !== "delivered" && o.status !== "cancelled").length;
    const pendingCount = dayDeliveries.filter((o) => dStr >= todayStr && o.status !== "delivered" && o.status !== "cancelled").length;
    const deliveredCount = dayDeliveries.filter((o) => o.status === "delivered").length;

    let badgesHtml = "";
    if (type === "all" || type === "receive") {
      if (dayReceives.length > 0) {
        badgesHtml += `<div class="cal-badge-receive" title="${toBn(dayReceives.length)}টি অর্ডার গ্রহণ">📥 ${toBn(dayReceives.length)}টি রিসিভ</div>`;
      }
    }
    if (type === "all" || type === "delivery") {
      if (dayDeliveries.length > 0) {
        if (overdueCount > 0) {
          badgesHtml += `<div class="cal-badge-overdue" title="${toBn(overdueCount)}টি ডেলিভারি বিলম্বিত">⚠️ ${toBn(overdueCount)}টি দেরি</div>`;
        }
        if (pendingCount > 0) {
          badgesHtml += `<div class="cal-badge-delivery" title="${toBn(pendingCount)}টি ডেলিভারি বাকি">🚚 ${toBn(pendingCount)}টি বাকি</div>`;
        }
        if (deliveredCount > 0 && overdueCount === 0 && pendingCount === 0) {
          badgesHtml += `<div class="cal-badge-done" title="${toBn(deliveredCount)}টি সম্পন্ন">✅ ${toBn(deliveredCount)}টি সম্পন্ন</div>`;
        }
      }
    }

    cells.push(`
      <div class="order-cal-cell ${isToday ? "today" : ""} ${isSelected ? "selected" : ""}" data-cal-order-date="${dStr}" tabindex="0" role="button" aria-label="${formatDateShort(dStr)}">
        <div class="order-cal-cell-head">
          <span class="order-cal-day-num">${toBn(d)}</span>
          ${isToday ? `<span class="order-cal-today-tag">আজ</span>` : ""}
        </div>
        <div class="order-cal-badges">
          ${badgesHtml}
        </div>
      </div>
    `);
  }

  return `
    <div class="order-cal-wrap">
      <!-- ১. ক্যালেন্ডার কন্ট্রোল ও ফিল্টার বার -->
      <div class="order-cal-toolbar">
        <div class="order-cal-nav">
          <button class="order-cal-nav-btn" id="btnCalPrevMonth" title="পূর্ববর্তী মাস">‹</button>
          <div class="order-cal-month-title">${BN_MONTHS[month]} ${toBn(year)}</div>
          <button class="order-cal-nav-btn" id="btnCalNextMonth" title="পরবর্তী মাস">›</button>
          <button class="btn btn-sm btn-soft" id="btnCalToday" style="margin-left:4px">
            আজ (${toBn(new Date().getDate())} ${BN_MONTHS[new Date().getMonth()]})
          </button>
        </div>

        <div class="order-search-box" style="flex:1;max-width:320px;min-width:180px">
          <span class="search-icon">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="11" cy="11" r="8"></circle><line x1="21" y1="21" x2="16.65" y2="16.65"></line></svg>
          </span>
          <input class="input" id="orderCalSearchInput" type="search" placeholder="ক্যালেন্ডারে নাম, ফোন বা পোশাক খুঁজুন…" value="${esc(calSearch || "")}" />
          ${calSearch ? `<button class="order-search-clear" id="btnCalSearchClear" title="মুছুন">✕</button>` : ""}
        </div>

        <div class="order-cal-type-tabs">
          <button class="order-cal-type-btn ${type === "all" ? "active" : ""}" data-cal-type="all">
            সব (${toBn(monthReceiveCount + monthDeliveryCount)})
          </button>
          <button class="order-cal-type-btn ${type === "receive" ? "active" : ""}" data-cal-type="receive">
            📥 অর্ডার রিসিভ (${toBn(monthReceiveCount)})
          </button>
          <button class="order-cal-type-btn ${type === "delivery" ? "active" : ""}" data-cal-type="delivery">
            🚚 ডেলিভারি (${toBn(monthDeliveryCount)})
          </button>
        </div>
      </div>

      <!-- ২. চলতি মাসের KPI সারসংক্ষেপ -->
      <div class="order-cal-summary-strip">
        <div class="order-cal-kpi-item">
          <div class="order-cal-kpi-icon" style="background:#F0FDFA;color:#0F766E">📥</div>
          <div class="order-cal-kpi-meta">
            <span class="order-cal-kpi-label">চলতি মাসে গৃহীত</span>
            <span class="order-cal-kpi-val">${toBn(monthReceiveCount)} টি <span style="font-size:12px;font-weight:600;color:var(--text-muted)">(${money(monthReceiveTotal, cur)})</span></span>
          </div>
        </div>

        <div class="order-cal-kpi-item">
          <div class="order-cal-kpi-icon" style="background:#EFF6FF;color:#2563EB">🚚</div>
          <div class="order-cal-kpi-meta">
            <span class="order-cal-kpi-label">চলতি মাসে ডেলিভারি শিডিউল</span>
            <span class="order-cal-kpi-val">${toBn(monthDeliveryCount)} টি <span style="font-size:12px;font-weight:600;color:var(--text-muted)">(বকেয়া: ${money(monthDeliveryDue, cur)})</span></span>
          </div>
        </div>

        <div class="order-cal-kpi-item">
          <div class="order-cal-kpi-icon" style="background:#FEF2F2;color:#DC2626">⚠️</div>
          <div class="order-cal-kpi-meta">
            <span class="order-cal-kpi-label">বিলম্বিত ডেলিভারি</span>
            <span class="order-cal-kpi-val" style="color:#DC2626">${toBn(monthOverdueCount)} টি</span>
          </div>
        </div>

        <div class="order-cal-kpi-item">
          <div class="order-cal-kpi-icon" style="background:#ECFDF5;color:#059669">✅</div>
          <div class="order-cal-kpi-meta">
            <span class="order-cal-kpi-label">ডেলিভারি সম্পন্ন</span>
            <span class="order-cal-kpi-val" style="color:#059669">${toBn(monthDeliveredCount)} টি</span>
          </div>
        </div>
      </div>

      <!-- ৩. ক্যালেন্ডার গ্রিড কার্ড -->
      <div class="order-cal-grid-card">
        <div class="order-cal-grid">
          ${weekdayNames.map((w, idx) => {
    const shortNames = ["শনি", "রবি", "সোম", "মঙ্গল", "বুধ", "বৃহঃ", "শুক্র"];
    return `
            <div class="order-cal-weekday ${idx === 6 ? "weekend" : ""}">
              <span class="cal-wd-full">${w}</span>
              <span class="cal-wd-short">${shortNames[idx] || w}</span>
            </div>
          `;
  }).join("")}
          ${cells.join("")}
        </div>
      </div>

      <!-- ৪. নির্বাচিত তারিখের বিস্তারিত প্যানেল -->
      <div id="orderCalDayDetails">
        ${renderCalendarDayDetails(ordersToDisplay, cur, selectedDate)}
      </div>
    </div>
  `;
}

/**
 * ক্যালেন্ডারে নির্বাচিত দিনের বিস্তারিত প্যানেল HTML
 */
function renderCalendarDayDetails(orders, cur, selectedDate) {
  const dayReceives = orders.filter((o) => getOrderDateStr(o.orderDate || o.createdAt) === selectedDate);
  const dayDeliveries = orders.filter((o) => getOrderDateStr(o.deliveryDate) === selectedDate);
  const rel = relativeDay(selectedDate);

  return `
    <div class="order-cal-day-panel">
      <!-- দিন হেডার -->
      <div class="order-cal-day-header">
        <div class="order-cal-day-title-box">
          <span style="font-size:18px">📅</span>
          <div class="order-cal-day-title">${formatDate(selectedDate, { weekday: true })}</div>
          ${rel && rel !== "—" ? `<span class="order-cal-day-rel">${rel}</span>` : ""}
        </div>
        <div class="order-cal-day-counts">
          <span class="order-cal-count-pill receive">📥 গৃহীত: ${toBn(dayReceives.length)}টি</span>
          <span class="order-cal-count-pill delivery">🚚 ডেলিভারি: ${toBn(dayDeliveries.length)}টি</span>
        </div>
      </div>

      <!-- দুই কলাম গ্রিড: রিসিভ ও ডেলিভারি -->
      <div class="order-cal-columns-grid">
        <!-- ১. এই দিনে গৃহীত অর্ডার -->
        <div class="order-cal-col">
          <div class="order-cal-col-header">
            <span>📥 এই দিনে গৃহীত অর্ডারসমূহ</span>
            <span class="badge" style="background:#f0fdfa;color:#0f766e">${toBn(dayReceives.length)}টি</span>
          </div>

          ${dayReceives.length === 0 ? `
            <div class="order-cal-empty-box">
              <span>📭 এই তারিখে কোনো নতুন অর্ডার গ্রহণ করা হয়নি।</span>
            </div>
          ` : dayReceives.map((o) => {
    const due = orderDue(o);
    return `
              <div class="cal-order-item" data-cal-order="${esc(o.id)}" role="button" tabindex="0">
                <div class="cal-order-item-head">
                  <div class="cal-order-customer">
                    ${avatarHtml(o.customerName, avatarColor(o.customerName))}
                    <div>
                      <div class="cal-order-cust-name" title="${esc(o.customerName)}">${esc(o.customerName)}</div>
                      <div class="tiny muted" style="display:flex;align-items:center;gap:4px">
                        <span>📞 ${formatPhone(o.customerPhone)}</span>
                        ${o.address ? `<span>· 📍 ${esc(o.address)}</span>` : ""}
                      </div>
                    </div>
                  </div>
                  <span class="cal-order-no">#${toBn(o.orderNo || "")}</span>
                </div>

                <div class="cal-order-details">
                  <div style="font-weight:600;color:var(--text-main)">
                    👗 ${esc(o.items)} · ${toBn(o.quantity || 1)} পিস
                    ${formatFabric(o.fabric) ? `<span class="tiny muted">(${esc(formatFabric(o.fabric))})</span>` : ""}
                  </div>
                  <div class="cal-order-money">
                    <span>বিল: <strong>${money(o.total, cur)}</strong></span>
                    ${o.advance > 0 ? `<span class="tiny muted">(জমা: ${money(o.advance, cur)})</span>` : ""}
                    ${due > 0 ? `<span class="cal-order-due-tag">বাকি: ${money(due, cur)}</span>` : `<span class="cal-order-paid-tag">পরিশোধিত</span>`}
                  </div>
                </div>

                <div style="display:flex;align-items:center;justify-content:space-between;margin-top:2px">
                  ${statusPill(o.status)}
                  <div class="cal-order-actions">
                    <button class="btn btn-sm btn-soft" data-cal-action="view" data-oid="${esc(o.id)}" title="বিস্তারিত দেখুন">
                      👁️ বিস্তারিত
                    </button>
                    <button class="btn btn-sm btn-soft" data-cal-action="receipt" data-oid="${esc(o.id)}" title="গ্রাহক রসিদ প্রিন্ট">
                      🧾 রসিদ
                    </button>
                    <button class="btn btn-sm btn-soft" data-cal-action="karigor-slip" data-oid="${esc(o.id)}" title="কারিগর স্লিপ প্রিন্ট">
                      ✂️ স্লিপ
                    </button>
                  </div>
                </div>
              </div>
            `;
  }).join("")}
        </div>

        <!-- ২. এই দিনে ডেলিভারির অর্ডার -->
        <div class="order-cal-col">
          <div class="order-cal-col-header">
            <span>🚚 এই দিনে ডেলিভারির অর্ডারসমূহ</span>
            <span class="badge" style="background:#eff6ff;color:#1d4ed8">${toBn(dayDeliveries.length)}টি</span>
          </div>

          ${dayDeliveries.length === 0 ? `
            <div class="order-cal-empty-box">
              <span>📦 এই তারিখে কোনো অর্ডারের ডেলিভারি শিডিউল নেই।</span>
            </div>
          ` : dayDeliveries.map((o) => {
    const due = orderDue(o);
    const isDelivered = (o.status === "delivered");
    const isCancelled = (o.status === "cancelled");
    return `
              <div class="cal-order-item" data-cal-order="${esc(o.id)}" role="button" tabindex="0">
                <div class="cal-order-item-head">
                  <div class="cal-order-customer">
                    ${avatarHtml(o.customerName, avatarColor(o.customerName))}
                    <div>
                      <div class="cal-order-cust-name" title="${esc(o.customerName)}">${esc(o.customerName)}</div>
                      <div class="tiny muted" style="display:flex;align-items:center;gap:4px">
                        <span>📞 ${formatPhone(o.customerPhone)}</span>
                        ${o.address ? `<span>· 📍 ${esc(o.address)}</span>` : ""}
                      </div>
                    </div>
                  </div>
                  <span class="cal-order-no">#${toBn(o.orderNo || "")}</span>
                </div>

                <div class="cal-order-details">
                  <div style="font-weight:600;color:var(--text-main)">
                    👗 ${esc(o.items)} · ${toBn(o.quantity || 1)} পিস
                  </div>
                  <div class="cal-order-money">
                    <span>মোট: <strong>${money(o.total, cur)}</strong></span>
                    ${due > 0 ? `<span class="cal-order-due-tag">বাকি: ${money(due, cur)}</span>` : `<span class="cal-order-paid-tag">পরিশোধিত</span>`}
                  </div>
                </div>

                <div style="display:flex;align-items:center;justify-content:space-between;margin-top:2px">
                  ${statusPill(o.status)}
                  <div class="cal-order-actions">
                    <button class="btn btn-sm btn-soft" data-cal-action="view" data-oid="${esc(o.id)}" title="বিস্তারিত দেখুন">
                      👁️ বিস্তারিত
                    </button>
                    ${!isDelivered && !isCancelled ? `
                      <button class="btn btn-sm btn-primary" data-cal-action="deliver" data-oid="${esc(o.id)}" title="ডেলিভারি করুন ও বকেয়া টাকা নিন" style="background:#0d9488;color:#fff;font-weight:700">
                        📦 ডেলিভারি ও পেমেন্ট
                      </button>
                    ` : ""}
                    <button class="btn btn-sm btn-soft" data-cal-action="receipt" data-oid="${esc(o.id)}" title="গ্রাহক রসিদ প্রিন্ট">
                      🧾 রসিদ
                    </button>
                    <button class="btn btn-sm btn-soft" data-cal-action="karigor-slip" data-oid="${esc(o.id)}" title="কারিগর স্লিপ প্রিন্ট">
                      ✂️ স্লিপ
                    </button>
                  </div>
                </div>
              </div>
            `;
  }).join("")}
        </div>
      </div>
    </div>
  `;
}

/**
 * ক্যালেন্ডার ভিউ ইভেন্ট লিসেনার সেটআপ
 */
function bindOrderCalendarViewEvents(root, ctx, allOrders, filteredOrders, cur) {
  // অর্ডার তালিকায় ফিরে যাওয়ার বোতাম
  root.querySelector("#btnCalGoToOrders")?.addEventListener("click", () => {
    window.location.hash = "#/orders";
  });

  // নতুন অর্ডার বাটন
  root.querySelectorAll("[data-new-order]").forEach((b) =>
    b.addEventListener("click", () => ctx.openOrderForm())
  );

  // পূর্ববর্তী মাস
  root.querySelector("#btnCalPrevMonth")?.addEventListener("click", () => {
    orderCalMonth--;
    if (orderCalMonth < 0) {
      orderCalMonth = 11;
      orderCalYear--;
    }
    syncSelectedDateToMonth();
    renderOrderCalendarView(root, ctx);
  });

  // পরবর্তী মাস
  root.querySelector("#btnCalNextMonth")?.addEventListener("click", () => {
    orderCalMonth++;
    if (orderCalMonth > 11) {
      orderCalMonth = 0;
      orderCalYear++;
    }
    syncSelectedDateToMonth();
    renderOrderCalendarView(root, ctx);
  });

  // আজ বাটন
  root.querySelector("#btnCalToday")?.addEventListener("click", () => {
    const now = new Date();
    orderCalYear = now.getFullYear();
    orderCalMonth = now.getMonth();
    orderCalSelectedDate = toInputDate(now);
    renderOrderCalendarView(root, ctx);
  });

  // ক্যালেন্ডার সার্চ ইনপুট (ফোকাস ও কার্সর পজিশন অক্ষুণ্ণ রেখে)
  let calSearchTimer = null;
  const searchInput = root.querySelector("#orderCalSearchInput");
  const clearBtn = root.querySelector("#btnCalSearchClear");

  const performCalSearch = (val) => {
    ctx.state.orderCalSearch = val.trim();
    renderOrderCalendarView(root, ctx);
    const restored = root.querySelector("#orderCalSearchInput");
    if (restored) {
      restored.focus();
      const len = restored.value.length;
      restored.setSelectionRange(len, len);
    }
  };

  searchInput?.addEventListener("input", () => {
    const val = searchInput.value;
    if (clearBtn) clearBtn.style.display = val ? "inline-flex" : "none";
    clearTimeout(calSearchTimer);
    calSearchTimer = setTimeout(() => {
      performCalSearch(val);
    }, 150);
  });

  searchInput?.addEventListener("keydown", (e) => {
    if (e.key === "Enter") {
      e.preventDefault();
      clearTimeout(calSearchTimer);
      performCalSearch(searchInput.value);
    } else if (e.key === "Escape") {
      e.preventDefault();
      searchInput.value = "";
      if (clearBtn) clearBtn.style.display = "none";
      clearTimeout(calSearchTimer);
      performCalSearch("");
    }
  });

  // সার্চ ক্লিয়ার
  clearBtn?.addEventListener("click", () => {
    searchInput.value = "";
    if (clearBtn) clearBtn.style.display = "none";
    clearTimeout(calSearchTimer);
    performCalSearch("");
    searchInput.focus();
  });

  // ফিল্টার টাইপ (সব, রিসিভ, ডেলিভারি)
  root.querySelectorAll("[data-cal-type]").forEach((btn) => {
    btn.addEventListener("click", () => {
      orderCalType = btn.dataset.calType;
      renderOrderCalendarView(root, ctx);
    });
  });

  // তারিখ সেল ক্লিক (স্মুথ ডোম আপডেট)
  root.querySelectorAll("[data-cal-order-date]").forEach((cell) => {
    cell.addEventListener("click", () => {
      const dt = cell.dataset.calOrderDate;
      if (!dt) return;
      orderCalSelectedDate = dt;
      root.querySelectorAll("[data-cal-order-date].selected").forEach((c) => c.classList.remove("selected"));
      cell.classList.add("selected");

      const detailContainer = root.querySelector("#orderCalDayDetails");
      if (detailContainer) {
        detailContainer.innerHTML = renderCalendarDayDetails(filteredOrders, cur, dt);
        bindCalendarDetailActions(detailContainer, ctx, allOrders, root, cur);
      }
    });
  });

  // ডিটেইল প্যানেল বোতাম অ্যাকশন বাইন্ডিং
  const detailContainer = root.querySelector("#orderCalDayDetails");
  if (detailContainer) {
    bindCalendarDetailActions(detailContainer, ctx, allOrders, root, cur);
  }
}

/**
 * ক্যালেন্ডার ডিটেইল প্যানেলের ভেতরের অ্যাকশন বাইন্ডিং
 */
function bindCalendarDetailActions(container, ctx, allOrders, root, cur) {
  // ডেলিভারি ও পেমেন্ট
  container.querySelectorAll('[data-cal-action="deliver"]').forEach((btn) => {
    btn.addEventListener("click", (e) => {
      e.stopPropagation();
      const oid = btn.dataset.oid;
      const target = allOrders.find((o) => o.id === oid);
      if (target) {
        openDeliveryModal(ctx, target, () => renderOrderCalendarView(root, ctx));
      }
    });
  });

  // বিস্তারিত
  container.querySelectorAll('[data-cal-action="view"]').forEach((btn) => {
    btn.addEventListener("click", (e) => {
      e.stopPropagation();
      const oid = btn.dataset.oid;
      ctx.openOrderSheet(oid);
    });
  });

  // গ্রাহক রসিদ প্রিন্ট
  container.querySelectorAll('[data-cal-action="receipt"]').forEach((btn) => {
    btn.addEventListener("click", (e) => {
      e.stopPropagation();
      const oid = btn.dataset.oid;
      const target = allOrders.find((o) => o.id === oid);
      if (target) printOrderReceipt(target, ctx.state?.settings);
    });
  });

  // কারিগর স্লিপ প্রিন্ট
  container.querySelectorAll('[data-cal-action="karigor-slip"]').forEach((btn) => {
    btn.addEventListener("click", (e) => {
      e.stopPropagation();
      const oid = btn.dataset.oid;
      const target = allOrders.find((o) => o.id === oid);
      if (target) printKarigorSlips([target]);
    });
  });

  // কার্ডে ক্লিক করলে অর্ডার বিবরণ শিট খোলা
  container.querySelectorAll(".cal-order-item").forEach((item) => {
    item.addEventListener("click", (e) => {
      if (e.target.closest("button") || e.target.closest("a") || e.target.closest("input")) return;
      const oid = item.dataset.calOrder;
      if (oid) ctx.openOrderSheet(oid);
    });
  });
}

/**
 * পেজিনেশন কন্ট্রোল HTML
 */
function paginationHtml(totalCount, perPage, currentPage, totalPages, perPageSetting) {
  const startIndex = (currentPage - 1) * perPage;
  const pageNumbers = [];
  const maxButtons = 5;
  let startPage = Math.max(1, currentPage - Math.floor(maxButtons / 2));
  let endPage = Math.min(totalPages, startPage + maxButtons - 1);
  if (endPage - startPage + 1 < maxButtons) {
    startPage = Math.max(1, endPage - maxButtons + 1);
  }

  for (let i = startPage; i <= endPage; i++) {
    pageNumbers.push(i);
  }

  return `
    <div class="order-pagination">
      <div style="display:flex;align-items:center;gap:12px;font-size:13px;color:#475569">
        <span>দেখাচ্ছে: <b>${toBn(totalCount > 0 ? startIndex + 1 : 0)} - ${toBn(Math.min(startIndex + perPage, totalCount))}</b> (মোট ${toBn(totalCount)}টি)</span>
        <select class="select" id="selectPerPage" style="height:32px;padding:2px 8px;font-size:12px">
          ${PER_PAGE_OPTIONS.map((p) => `<option value="${p.id}" ${String(perPageSetting) === p.id ? "selected" : ""}>${p.label}</option>`).join("")}
        </select>
      </div>

      ${totalPages > 1 ? `
        <div class="pagination-controls">
          <button class="page-btn" id="btnPagePrev" ${currentPage <= 1 ? "disabled" : ""} title="পূর্ববর্তী পৃষ্ঠা">‹ পূর্ববর্তী</button>
          ${pageNumbers.map((p) => `
            <button class="page-btn ${p === currentPage ? "active" : ""}" data-goto-page="${p}">${toBn(p)}</button>
          `).join("")}
          <button class="page-btn" id="btnPageNext" ${currentPage >= totalPages ? "disabled" : ""} title="পরবর্তী পৃষ্ঠা">পরবর্তী ›</button>
        </div>
      ` : ""}
    </div>
  `;
}

/**
 * খালি তালিকার আধুনিক এম্পটি স্টেট
 */
function emptyStateHtml(search, hasFilters) {
  if (search || hasFilters) {
    return `
      <div class="card" style="text-align:center;padding:48px 24px;border-radius:14px;background:var(--card);border:1px dashed var(--border)">
        <div style="font-size:42px;margin-bottom:12px">🔍</div>
        <h3 style="font-size:18px;font-weight:700;color:var(--text-main);margin-bottom:6px">কোনো অর্ডার মেলেনি</h3>
        <p style="font-size:13.5px;color:var(--text-muted);max-width:380px;margin:0 auto 18px">
          আপনার বর্তমান সার্চ বা ফিল্টারের সাথে কোনো অর্ডার পাওয়া যায়নি। ফিল্টার রিসেট করে পুনরায় চেষ্টা করুন।
        </p>
        <button class="btn btn-primary" id="btnEmptyReset" style="margin:0 auto">🔄 ফিল্টার রিসেট করুন</button>
      </div>
    `;
  }
  return emptyState({
    emoji: "🧾",
    title: "কোনো অর্ডার নেই",
    text: "নতুন অর্ডার তৈরি করে দর্জির কাজের হিসাব শুরু করুন।",
    action: `<button class="btn btn-primary" data-new-order style="margin-top:12px">➕ নতুন অর্ডার তৈরি করুন</button>`
  });
}

/**
 * ডেলিভারি ব্যাজ
 */
function getDeliveryBadgeHtml(o) {
  if (!o.deliveryDate) return "";
  const { text, tone } = daysLeftLabel(o.deliveryDate);
  const icon = tone === "danger" ? "🚨 " : tone === "warn" ? "⏰ " : "📅 ";
  const cls = tone === "danger" ? "pill-danger" : tone === "warn" ? "pill-warn" : "pill-teal";
  return `<span class="pill ${cls}">${icon}${esc(text)}</span>`;
}

/**
 * পেমেন্ট / বাকি ব্যাজ
 */
function getDueBadgeHtml(o, cur) {
  const due = orderDue(o);
  if (due <= 0 && Number(o.total) > 0) {
    return `<span class="pill pill-ok">✅ পরিশোধিত</span>`;
  }
  if (due > 0) {
    return `<span class="pill pill-warn">⚠️ বাকি ${money(due, cur)}</span>`;
  }
  return `<span class="pill pill-ok">পরিশোধিত</span>`;
}

/**
 * কারিগর লাইন ব্যাজ
 */
function getOrderKarigorBadgesHtml(o) {
  const parts = [];
  if (Array.isArray(o.itemsList) && o.itemsList.length) {
    o.itemsList.forEach((it) => {
      if (it.karigorName) {
        parts.push(`${esc(it.name || "পোশাক")}: <b>${esc(it.karigorName)}</b>${it.workType ? ` (${esc(it.workType)})` : ""}`);
      }
    });
  }
  if (!parts.length && Array.isArray(o.assignedKarigors) && o.assignedKarigors.length) {
    o.assignedKarigors.forEach((ak) => {
      parts.push(`${ak.itemName ? `${esc(ak.itemName)}: ` : ""}<b>${esc(ak.karigorName)}</b>${ak.workType ? ` (${esc(ak.workType)})` : ""}`);
    });
  }
  if (!parts.length && o.karigorName) {
    parts.push(`<b>${esc(o.karigorName)}</b>`);
  }
  if (!parts.length) return "";
  return `
    <div class="item-karigor-line" style="font-size:12px;color:#b91c1c;display:flex;align-items:center;gap:4px;flex-wrap:wrap">
      <span style="background:#fff1f2;color:#b91c1c;border:1px solid #fecdd3;padding:1px 6px;border-radius:4px;font-weight:700">🧑‍🔧 কারিগর:</span>
      <span>${parts.join(" · ")}</span>
    </div>
  `;
}

/**
 * ফিল্টার অনুযায়ী সংখ্যা হিসাব (অলওয়েজ রিয়েল ডাটা)
 */
export function countByFilter(orders) {
  const today = new Date(new Date().setHours(0, 0, 0, 0));
  const active = orders.filter((o) => o.status !== "delivered" && o.status !== "cancelled");
  const counts = {
    all: orders.length,
    active: active.length,
    overdue: active.filter((o) => o.deliveryDate && new Date(o.deliveryDate) < today).length
  };
  ORDER_STATUSES.forEach((s) => {
    counts[s.id] = orders.filter((o) => o.status === s.id).length;
  });
  return counts;
}

/**
 * ফিল্টার ও সর্টিং লজিক (অনুকূলিত এবং ব্যাকওয়ার্ড-কম্প্যাটিবল)
 */
export function filterOrders(orders, filterOrOptions, maybeSearch = "") {
  let filter = "active";
  let search = "";
  let garment = "all";
  let payment = "all";
  let sort = "newest";

  if (typeof filterOrOptions === "object" && filterOrOptions !== null) {
    filter = filterOrOptions.filter || "active";
    search = filterOrOptions.search || "";
    garment = filterOrOptions.garment || "all";
    payment = filterOrOptions.payment || "all";
    sort = filterOrOptions.sort || "newest";
  } else {
    filter = filterOrOptions || "active";
    search = maybeSearch || "";
  }

  let rows = [...orders];
  const today = new Date(new Date().setHours(0, 0, 0, 0));

  // ১. স্ট্যাটাস ফিল্টারিং
  if (filter === "active") {
    rows = rows.filter((o) => o.status !== "delivered" && o.status !== "cancelled");
  } else if (filter === "overdue") {
    rows = rows.filter(
      (o) => o.status !== "delivered" && o.status !== "cancelled" && o.deliveryDate && new Date(o.deliveryDate) < today
    );
  } else if (filter && filter !== "all") {
    rows = rows.filter((o) => o.status === filter);
  }

  // ২. পোশাক ফিল্টারিং
  if (garment && garment !== "all") {
    const gLower = garment.toLowerCase();
    rows = rows.filter((o) => {
      const inItems = String(o.items || "").toLowerCase().includes(gLower);
      const inList = Array.isArray(o.itemsList) && o.itemsList.some((it) => String(it.name || "").toLowerCase().includes(gLower));
      return inItems || inList;
    });
  }

  // ৩. পেমেন্ট ফিল্টারিং
  if (payment === "due") {
    rows = rows.filter((o) => orderDue(o) > 0);
  } else if (payment === "paid") {
    rows = rows.filter((o) => orderDue(o) <= 0);
  }

  // ৪. সার্বজনীন ও বুদ্ধিমান সার্চ (নাম, ফোন, অর্ডার নং, ঠিকানা, পোশাক, কাপড়, কারিগর)
  const rawQ = String(search || "").trim();
  if (rawQ) {
    const qLower = rawQ.toLowerCase();
    const qNoHash = qLower.replace(/^#+/, "").trim();
    const qEn = toEn(qNoHash);
    const qBn = toBn(qNoHash);
    const qDigits = toEn(rawQ).replace(/[^0-9]/g, "");

    rows = rows.filter((o) => {
      // অর্ডার নং ম্যাচ (ইংরেজি সংখ্যা, বাংলা সংখ্যা, বা #সহ: যেমন '#101', '101', '১০১')
      const oNoStr = String(o.orderNo || "").trim();
      const oNoEn = toEn(oNoStr);
      const oNoBn = toBn(oNoStr);
      if (qNoHash && (oNoEn === qEn || oNoBn === qBn || oNoEn.includes(qEn) || oNoBn.includes(qBn))) {
        return true;
      }

      // ফোন নাম্বার ম্যাচ (বাংলা ও ইংরেজি সংখ্যা, স্পেস/ড্যাশ বা আংশিক)
      const rawPhone = String(o.customerPhone || "");
      const phoneDigits = toEn(rawPhone).replace(/[^0-9]/g, "");
      if (qDigits && qDigits.length >= 2 && phoneDigits.includes(qDigits)) {
        return true;
      }

      // টেক্সট ফিল্ডস ম্যাচ (নাম, পোশাক, কাপড়, ঠিকানা, কারিগর, নোট)
      const itemsListNames = Array.isArray(o.itemsList)
        ? o.itemsList.map((it) => `${it.name || it.item || ""} ${it.fabric || ""}`).join(" ")
        : "";

      const karigorNames = [
        o.karigorName,
        ...(Array.isArray(o.assignedKarigors) ? o.assignedKarigors.map((k) => k.name || k.karigorName || "") : [])
      ].filter(Boolean).join(" ");

      const textHaystack = [
        o.customerName,
        o.items,
        itemsListNames,
        o.fabric,
        o.address,
        o.deliverTo,
        o.notes,
        karigorNames
      ].filter(Boolean).join(" ").toLowerCase();

      if (textHaystack.includes(qLower) || textHaystack.includes(qNoHash)) {
        return true;
      }

      return false;
    });
  }

  // ৫. সাজানো (Sorting)
  if (sort === "oldest") {
    rows.sort((a, b) => new Date(a.createdAt || a.orderDate || 0) - new Date(b.createdAt || b.orderDate || 0));
  } else if (sort === "amount_desc") {
    rows.sort((a, b) => (Number(b.total) || 0) - (Number(a.total) || 0));
  } else if (sort === "amount_asc") {
    rows.sort((a, b) => (Number(a.total) || 0) - (Number(b.total) || 0));
  } else if (sort === "delivery_asc") {
    rows.sort((a, b) => {
      if (!a.deliveryDate) return 1;
      if (!b.deliveryDate) return -1;
      return new Date(a.deliveryDate) - new Date(b.deliveryDate);
    });
  } else if (sort === "overdue_first") {
    rows.sort((a, b) => {
      const aOverdue = a.deliveryDate && new Date(a.deliveryDate) < today;
      const bOverdue = b.deliveryDate && new Date(b.deliveryDate) < today;
      if (aOverdue && !bOverdue) return -1;
      if (!aOverdue && bOverdue) return 1;
      return new Date(b.createdAt || b.orderDate || 0) - new Date(a.createdAt || a.orderDate || 0);
    });
  } else {
    // ডিফল্ট: নতুন অর্ডার আগে
    rows.sort((a, b) => new Date(b.createdAt || b.orderDate || 0) - new Date(a.createdAt || a.orderDate || 0));
  }

  return rows;
}

/**
 * বাল্ক অ্যাকশন বার সেটআপ
 */
function bindBulkActions(root, ctx, allOrders) {
  const getSelectedOrders = () => {
    const ordersPool = (ctx.state?.data?.orders && ctx.state.data.orders.length) ? ctx.state.data.orders : (allOrders || []);
    return ordersPool.filter((o) => selectedIds.has(String(o.id)) || selectedIds.has(o.id));
  };

  // বাল্ক কারিগর অ্যাসাইন
  root.querySelector("#btnBulkAssignKarigor")?.addEventListener("click", () => {
    if (!selectedIds.size) return;
    openBulkAssignKarigorModal(ctx, Array.from(selectedIds), allOrders);
  });

  // বাল্ক ফোনের সিম SMS
  root.querySelector("#btnBulkSms")?.addEventListener("click", () => {
    const list = getSelectedOrders();
    if (!list.length) return;
    const s = ctx.state?.settings || {};
    const recipientsList = list.map((o) => ({
      phone: o.customerPhone,
      name: o.customerName,
      type: "customer",
      orderId: o.id,
      orderNo: o.orderNo,
      vars: buildOrderVars(o, s)
    }));
    const hasDue = list.some((o) => orderDue(o) > 0);
    const hasReady = list.every((o) => o.status === "ready");
    openSmsComposerModal(ctx, {
      recipientsList,
      defaultCategory: hasReady ? "order_ready" : (hasDue ? "due_reminder" : "order_create")
    });
  });

  // বাল্ক স্ট্যাটাস আপডেট
  root.querySelector("#btnBulkStatus")?.addEventListener("click", () => {
    if (!selectedIds.size) return;
    openBulkStatusModal(ctx, Array.from(selectedIds), allOrders);
  });

  // বাল্ক কারিগর স্লিপ প্রিন্ট
  root.querySelector("#btnBulkKarigor")?.addEventListener("click", () => {
    const list = getSelectedOrders();
    if (!list.length) {
      toast("প্রিন্ট করার জন্য কোনো অর্ডার নির্বাচন করা নেই।", "err");
      return;
    }
    printKarigorSlips(list);
  });

  // বাল্ক ১ পেজে সমন্বিত যৌথ ফ্যামিলি রসিদ প্রিন্ট
  root.querySelector("#btnBulkFamilyReceipt")?.addEventListener("click", () => {
    const list = getSelectedOrders();
    if (!list.length) {
      toast("যৌথ ফ্যামিলি রসিদ প্রিন্ট করার জন্য অন্তত একটি অর্ডার নির্বাচন করুন।", "err");
      return;
    }
    list.sort((a, b) => (Number(a.orderNo) || 0) - (Number(b.orderNo) || 0));
    printCombinedFamilyReceipt(list, ctx.state?.settings);
  });

  // বাল্ক পৃথক গ্রাহক রসিদ প্রিন্ট
  root.querySelector("#btnBulkReceipt")?.addEventListener("click", () => {
    const list = getSelectedOrders();
    if (!list.length) {
      toast("প্রিন্ট করার জন্য কোনো অর্ডার নির্বাচন করা নেই।", "err");
      return;
    }
    printOrderReceipt(list);
  });

  // কার্ড বা রো থেকে সরাসরি ফ্যামিলি ব্যাচ রসিদ প্রিন্ট বাটন
  root.querySelectorAll(".btn-print-family-group").forEach((btn) => {
    btn.addEventListener("click", (e) => {
      e.stopPropagation();
      const gid = btn.dataset.famGroup;
      if (!gid) return;
      const ordersPool = (ctx.state?.data?.orders && ctx.state.data.orders.length) ? ctx.state.data.orders : (allOrders || []);
      const groupOrders = ordersPool.filter((o) => o.familyGroupId === gid);
      if (groupOrders.length) {
        groupOrders.sort((a, b) => (Number(a.orderNo) || 0) - (Number(b.orderNo) || 0));
        printCombinedFamilyReceipt(groupOrders, ctx.state?.settings);
      }
    });
  });

  // বাল্ক সিলেকশন বাতিল
  root.querySelector("#btnBulkCancel")?.addEventListener("click", () => {
    selectedIds.clear();
    isSelecting = false;
    renderOrders(root, ctx);
  });
}

/**
 * নির্বাচিত একাধিক অর্ডার একসাথে কারিগরকে দায়িত্ব দেওয়ার মডাল (Bulk Assign Modal)
 */
export async function openBulkAssignKarigorModal(ctx, targetIds, allOrders) {
  const karigors = (await listKarigors()).filter((k) => k.status !== "inactive");
  if (!karigors.length) {
    toast("আগে মেনুবার থেকে 'কারিগর' অপশনে গিয়ে অন্তত একজন কারিগর যোগ করুন।", "warn", 3500);
    return;
  }

  const targetSet = new Set(targetIds.map(String));
  const ordersPool = (ctx.state?.data?.orders && ctx.state.data.orders.length) ? ctx.state.data.orders : (allOrders || []);
  const selectedOrders = ordersPool.filter((o) => targetSet.has(String(o.id)) || targetIds.includes(o.id));
  const countBn = toBn(selectedOrders.length);
  const cur = ctx?.state?.settings?.currency || "৳";

  const body = `
    <div style="font-size:13px">
      <div class="card" style="margin-bottom:10px;background:var(--primary-50);border:1px solid var(--primary-border);padding:10px 14px">
        <div style="font-weight:700;color:var(--primary);font-size:14px;margin-bottom:2px">
          🧵 ${countBn}টি অর্ডার কারিগরের দায়িত্বে দেওয়া
        </div>
        <p class="tiny muted" style="margin-bottom:0">
          নিচের তথ্যসমূহ দিয়ে একসাথে সকল নির্বাচিত অর্ডার একজন কারিগরকে দায়িত্ব দিন।
        </p>
      </div>

      <div class="field" style="margin-bottom:8px">
        <label class="field-label req" for="bulkKarigorSelect">কারিগর নির্বাচন করুন</label>
        <select class="select" id="bulkKarigorSelect" style="font-weight:700">
          <option value="">-- কারিগর নির্বাচন করুন --</option>
          ${karigors.map((k) => `
            <option value="${esc(k.id)}">
              ${esc(k.name)} (${esc(k.specialty || "কারিগর")}) ${k.phone ? "— " + formatPhone(k.phone) : ""}
            </option>
          `).join("")}
        </select>
      </div>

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
          <label class="field-label req" for="bulkAssignDate">কাজ দেওয়ার তারিখ</label>
          <input class="input" id="bulkAssignDate" type="date" value="${toInputDate(new Date())}" />
        </div>
      </div>

      <div class="field" style="margin-bottom:10px">
        <label class="field-label" for="bulkStatusUpdate">অর্ডার স্ট্যাটাস আপডেট</label>
        <select class="select" id="bulkStatusUpdate">
          <option value="making" selected>🔄 তৈরি হচ্ছে (making) — স্বয়ংক্রিয়ভাবে স্ট্যাটাস আপডেট করুন</option>
          <option value="cutting">✂️ কাটিং (cutting)</option>
          <option value="">অর্ডার স্ট্যাটাস অপরিবর্তিত রাখুন</option>
        </select>
      </div>

      <!-- অর্ডারের তালিকা ও মজুরি টেবিল -->
      <div style="margin-bottom:8px">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px">
          <strong style="font-size:13px;color:var(--text-main)">নির্বাচিত অর্ডারসমূহ (${countBn}টি):</strong>
          <span class="tiny muted">প্রতি অর্ডারের মজুরি পরিবর্তন করতে ঘরে টাইপ করুন</span>
        </div>
        <div style="max-height:220px;overflow-y:auto;border:1px solid var(--border);border-radius:8px">
          <table class="table" style="font-size:12px;margin-bottom:0">
            <thead style="position:sticky;top:0;background:var(--card-subtle);z-index:2">
              <tr>
                <th style="width:35px;text-align:center">#</th>
                <th>অর্ডার নং ও কাস্টমার</th>
                <th>পোশাক</th>
                <th style="width:95px;text-align:right">মজুরি রেট (${cur})</th>
              </tr>
            </thead>
            <tbody id="bulkOrdersTableBody">
              ${selectedOrders.map((o, idx) => `
                <tr data-row-oid="${esc(o.id)}">
                  <td style="text-align:center">${toBn(idx + 1)}</td>
                  <td>
                    <b>#${toBn(o.orderNo)}</b> - ${esc(o.customerName)}
                    ${o.deliveryDate ? `<div class="tiny muted">ডেলিভারি: ${dateLabel(o.deliveryDate)}</div>` : ""}
                  </td>
                  <td>${esc(o.items)}</td>
                  <td style="text-align:right">
                    <input class="input input-sm task-rate-inp" data-oid="${esc(o.id)}" data-items="${esc(o.items)}"
                      type="text" inputmode="numeric" value="150" style="width:75px;padding:3px 6px;text-align:right;font-weight:700" />
                  </td>
                </tr>
              `).join("")}
            </tbody>
          </table>
        </div>
      </div>

      <div class="field" style="margin-top:6px;margin-bottom:8px">
        <label class="field-label" for="bulkTaskNote">সার্বজনীন নোট (ঐচ্ছিক)</label>
        <input class="input" id="bulkTaskNote" placeholder="যেমন: কাজ দ্রুত বুঝিয়ে দিতে হবে" />
      </div>

      <div style="display:flex;justify-content:space-between;align-items:center;background:var(--card-subtle);padding:10px 14px;border-radius:8px;border:1px solid var(--border)">
        <span>মোট অর্ডার: <b>${countBn}টি</b></span>
        <span>সর্বমোট মজুরি বিল: <strong id="bulkTotalWagePreview" style="color:var(--primary);font-size:15px">০ ${cur}</strong></span>
      </div>
    </div>
  `;

  sheet({
    title: `🧵 কারিগরকে বাল্ক কাজ দেওয়া (${countBn}টি)`,
    body,
    foot: `
      <button class="btn btn-primary" id="btnConfirmBulkAssign">💾 দায়িত্ব দিন ও সেভ করুন</button>
      <button class="btn btn-ghost" data-sheet-close>বাতিল</button>
    `,
    wide: true,
    onMount: (a) => {
      const karigorSelect = a.body.querySelector("#bulkKarigorSelect");
      const workTypeSelect = a.body.querySelector("#bulkWorkType");
      const rateInputs = Array.from(a.body.querySelectorAll(".task-rate-inp"));
      const totalWageEl = a.body.querySelector("#bulkTotalWagePreview");

      const updateRates = () => {
        const kId = karigorSelect.value;
        const targetK = karigors.find((k) => k.id === kId);
        const wType = workTypeSelect.value;
        let total = 0;

        rateInputs.forEach((inp) => {
          if (targetK) {
            const items = inp.dataset.items || "";
            const rate = getKarigorRate(targetK, items, wType);
            inp.value = toBn(rate);
            total += rate;
          } else {
            total += Number(inp.value) || 0;
          }
        });
        totalWageEl.textContent = money(total, cur);
      };

      const recalculateTotal = () => {
        let total = 0;
        rateInputs.forEach((inp) => {
          total += Number(inp.value) || 0;
        });
        totalWageEl.textContent = money(total, cur);
      };

      karigorSelect.addEventListener("change", updateRates);
      workTypeSelect.addEventListener("change", updateRates);
      rateInputs.forEach((inp) => {
        inp.addEventListener("input", () => {
          inp.value = toBn(inp.value);
          recalculateTotal();
        });
      });

      if (karigors.length > 0) {
        karigorSelect.value = karigors[0].id;
        updateRates();
      }

      a.foot?.querySelector("#btnConfirmBulkAssign")?.addEventListener("click", async () => {
        const kId = karigorSelect.value;
        if (!kId) {
          toast("কারিগর নির্বাচন করুন।", "err");
          karigorSelect.focus();
          return;
        }

        const selectedK = karigors.find((k) => k.id === kId);
        const wType = workTypeSelect.value;
        const assignDate = a.body.querySelector("#bulkAssignDate")?.value || todayISO();
        const updateStatus = a.body.querySelector("#bulkStatusUpdate")?.value || null;
        const note = a.body.querySelector("#bulkTaskNote")?.value.trim() || "";

        const ratesMap = {};
        rateInputs.forEach((inp) => {
          const oid = inp.dataset.oid;
          ratesMap[oid] = Number(inp.value) || 0;
        });

        try {
          await bulkAssignOrdersToKarigor({
            karigorId: kId,
            orderIds: targetIds,
            workType: wType,
            assignedAt: assignDate,
            rates: ratesMap,
            note,
            updateStatusTo: updateStatus
          });

          a.close();
          toast(`${countBn}টি অর্ডার কারিগর ${selectedK?.name}-কে সফলভাবে দায়িত্ব দেওয়া হয়েছে ✅`, "ok", 3500);
          selectedIds.clear();
          isSelecting = false;
          await ctx.refresh();

          const printOk = await dialog({
            emoji: "🖨️",
            title: "কারিগর কাজের স্লিপ প্রিন্ট করবেন?",
            text: `কারিগর ${selectedK?.name}-কে দায়িত্ব দেওয়া হয়েছে। আপনি কি এখনই ${countBn}টি অর্ডারের কারিগর স্লিপ প্রিন্ট করতে চান?`,
            okText: "🖨️ স্লিপ প্রিন্ট করুন",
            cancelText: "পরে করবো"
          });
          if (printOk) {
            const targetSet = new Set(targetIds.map(String));
            const updatedOrders = (ctx.state.data.orders || []).filter((o) => targetSet.has(String(o.id)) || targetIds.includes(o.id));
            printKarigorSlips(updatedOrders.length ? updatedOrders : selectedOrders);
          }
        } catch (err) {
          toast(err?.message || "কাজ দায়িত্ব দেওয়া সম্ভব হয়নি", "err");
        }
      });
    }
  });
}

/**
 * একক অর্ডারের দ্রুত স্ট্যাটাস পরিবর্তন মডাল (আইকন ক্লিকে সরাসরি ওপেন)
 */
export async function openQuickStatusModal(ctx, order, allOrders) {
  const currentStatus = order.status || "received";
  const settings = ctx?.state?.settings || getSettings();
  const body = `
    <div style="font-size:14px">
      <div style="padding:12px 14px;background:var(--card-subtle,#f8fafc);border-radius:10px;border:1px solid var(--border,#e2e8f0);margin-bottom:14px">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:4px">
          <strong style="color:var(--primary,#D92338);font-size:15px">অর্ডার #${toBn(order.orderNo || "")}</strong>
          <div>${statusPill(currentStatus)}</div>
        </div>
        <div style="color:var(--text-main,#0f172a);font-weight:700">${esc(order.customerName)}</div>
        <div class="tiny muted" style="margin-top:2px">
          ${esc(order.items)} · ${toBn(order.quantity || 1)} পিস
          ${formatFabric(order.fabric) ? `· (${esc(formatFabric(order.fabric))})` : ""}
          ${order.customerPhone ? `· 📞 ${formatPhone(order.customerPhone)}` : ""}
        </div>
      </div>

      <p style="font-weight:700;margin-bottom:10px;color:var(--text-main,#1e293b);font-size:13.5px">
        নতুন স্ট্যাটাস নির্বাচন করুন:
      </p>

      <div style="display:grid;grid-template-columns:repeat(auto-fit, minmax(135px, 1fr));gap:8px" id="quickStatusBtnGrid">
        ${ORDER_STATUSES.map((s) => {
    const isCurrent = s.id === currentStatus;
    return `
            <button type="button" class="btn ${isCurrent ? "btn-primary" : "btn-soft"}" data-select-status="${s.id}" style="justify-content:flex-start;padding:10px 12px;font-size:13px;border-radius:10px;border:1.5px solid ${isCurrent ? "#D92338" : "var(--border,#cbd5e1)"};${isCurrent ? "box-shadow:0 0 0 2px rgba(217,35,56,0.2);" : ""}">
              <span style="font-size:16px;margin-right:6px">${s.icon}</span>
              <span style="font-weight:700">${esc(s.label)}</span>
              ${isCurrent ? `<span style="margin-left:auto;font-size:10.5px;background:#ffffff;color:#b91c1c;padding:1px 6px;border-radius:6px">বর্তমান</span>` : ""}
            </button>
          `;
  }).join("")}
      </div>

      <label style="display:flex;align-items:center;gap:8px;margin-top:12px;padding:9px 12px;background:var(--card-subtle,#f8fafc);border:1px solid var(--border,#e2e8f0);border-radius:10px;font-size:12.5px;font-weight:600;cursor:pointer">
        <input type="checkbox" id="chkQuickStatusSms" style="width:16px;height:16px;accent-color:#D92338" ${settings?.smsEnabled && settings?.autoSmsOrderReady !== false ? "checked" : ""} />
        <span>📱 স্ট্যাটাস পরিবর্তনের পর কাস্টমারকে <b>SMS</b> পাঠান (বিশেষ করে ড্রেস রেডি হলে)</span>
      </label>
    </div>
  `;

  sheet({
    title: `🔄 অর্ডার স্ট্যাটাস পরিবর্তন`,
    body,
    foot: `
      <button class="btn btn-ghost" data-sheet-close>বাতিল</button>
    `,
    onMount: (a) => {
      a.body.querySelectorAll("[data-select-status]").forEach((btn) => {
        btn.addEventListener("click", async () => {
          const newStatus = btn.dataset.selectStatus;
          if (newStatus === currentStatus) {
            a.close();
            return;
          }

          // যদি ডেলিভারি (delivered) স্ট্যাটাস নির্বাচন করা হয়
          if (newStatus === "delivered") {
            a.close();
            openDeliveryModal(ctx, order);
            return;
          }

          const wantSms = Boolean(a.body.querySelector("#chkQuickStatusSms")?.checked);
          const statusObj = ORDER_STATUSES.find((s) => s.id === newStatus) || { label: newStatus };
          try {
            await updateOrderStatus(order.id, newStatus, `স্ট্যাটাস পরিবর্তন: ${statusObj.label}`);
            toast(`অর্ডার #${toBn(order.orderNo || "")}-এর স্ট্যাটাস "${statusObj.label}"-এ পরিবর্তন করা হয়েছে`, "ok");
            if (wantSms && order.customerPhone) {
              if (newStatus === "ready") {
                triggerOrderStatusSms({ ...order, status: "ready" }, "ready", { ...settings, smsEnabled: true, autoSmsOrderReady: true }).catch(() => { });
              } else {
                const shopLabel = resolveSmsShopLabel(settings.shopName, settings);
                const msg = settings.smsCompactEnglish
                  ? `Order #${order.orderNo || ""} status: ${newStatus} -${asciiFallback(shopLabel, "Shop")}`
                  : `অর্ডার #${toBn(order.orderNo || "")} এখন "${statusObj.label}" ধাপে আছে -${shopLabel}`;
                sendPhoneSms({
                  phone: order.customerPhone,
                  recipientName: order.customerName,
                  recipientType: "customer",
                  message: msg,
                  category: `status_${newStatus}`,
                  orderId: order.id || "",
                  orderNo: order.orderNo || "",
                  settings
                }).catch(() => { });
              }
            }
            a.close();
            await ctx.refresh();
          } catch (err) {
            toast(err?.message || "স্ট্যাটাস পরিবর্তন করা সম্ভব হয়নি", "err");
          }
        });
      });
    }
  });
}

/**
 * বাল্ক স্ট্যাটাস পরিবর্তন ও ঐচ্ছিক কারিগর অ্যাসাইন মডাল
 */
export async function openBulkStatusModal(ctx, targetIds, allOrders) {
  const [karigors] = await Promise.all([listKarigors()]);
  const activeKarigors = karigors.filter((k) => k.status !== "inactive");
  const countBn = toBn(targetIds.length);

  const body = `
    <div style="font-size:13.5px">
      <div class="card" style="margin-bottom:12px">
        <p class="tiny muted" style="margin-bottom:10px">
          নির্বাচিত <strong>${countBn}টি</strong> অর্ডারের বর্তমান অবস্থা কী করতে চান? নিচের যেকোনো একটি ধাপ নির্বাচন করুন:
        </p>
        <div style="display:grid;grid-template-columns:repeat(auto-fit, minmax(130px, 1fr));gap:6px" id="bulkStatusChoiceGrid">
          ${ORDER_STATUSES.map((s, idx) => `
            <label style="display:flex;align-items:center;gap:6px;padding:8px 10px;border-radius:8px;border:1px solid var(--border);cursor:pointer;background:var(--card);color:var(--text-main);font-size:13px">
              <input type="radio" name="bulkStatusRadio" value="${s.id}" ${s.id === "making" ? "checked" : (idx === 0 ? "checked" : "")} />
              <span>${s.icon} <b>${esc(s.label)}</b></span>
            </label>
          `).join("")}
        </div>
      </div>

      <!-- কারিগর অ্যাসাইন করার ঐচ্ছিক সেকশন -->
      <div class="card" style="background:var(--card-subtle);border:1px solid var(--border)">
        <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:8px">
          <span style="font-weight:700;font-size:13.5px;color:var(--primary)">🧵 একই সাথে কারিগরকে দায়িত্ব দিন (ঐচ্ছিক)</span>
          <span class="badge" style="background:var(--primary-50);color:var(--primary);border:1px solid var(--primary-border)">বাল্ক অ্যাসাইন</span>
        </div>
        <div class="field" style="margin-bottom:8px">
          <label class="field-label" for="bulkStatusKarigor">কারিগর নির্বাচন করুন</label>
          <select class="select" id="bulkStatusKarigor">
            <option value="">-- কোনো কারিগর নির্ধারণ নয় (শুধু স্ট্যাটাস পরিবর্তন) --</option>
            ${activeKarigors.map((k) => `
              <option value="${esc(k.id)}">${esc(k.name)} (${esc(k.specialty || "কারিগর")}) ${k.phone ? "— " + formatPhone(k.phone) : ""}</option>
            `).join("")}
          </select>
        </div>

        <div id="bulkStatusKarigorWrap" style="display:none;padding-top:6px;border-top:1px dashed #cbd5e1">
          <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px">
            <div class="field" style="margin-bottom:0">
              <label class="field-label" for="bulkStatusWorkType">কাজের ধরন</label>
              <select class="select" id="bulkStatusWorkType">
                <option value="সেলাই">সেলাই</option>
                <option value="কাটিং">কাটিং</option>
                <option value="ইস্ত্রি/ফিনিশিং">ইস্ত্রি/ফিনিশিং</option>
                <option value="অন্যান্য">অন্যান্য</option>
              </select>
            </div>
            <div class="field" style="margin-bottom:0">
              <label class="field-label" for="bulkStatusAssignedAt">কাজ দেওয়ার তারিখ</label>
              <input class="input" id="bulkStatusAssignedAt" type="date" value="${toInputDate(new Date())}" />
            </div>
          </div>
          <div class="tiny muted" style="margin-top:6px;color:#059669">
            💡 কারিগরের নিজস্ব রেট অনুযায়ী স্বয়ংক্রিয়ভাবে নির্বাচিত প্রতিটি অর্ডারের মজুরি হিসাবভুক্ত হবে।
          </div>
        </div>
      </div>

      <label style="display:flex;align-items:center;gap:8px;margin-top:10px;padding:9px 12px;background:var(--card-subtle,#f8fafc);border:1px solid var(--border,#e2e8f0);border-radius:10px;font-size:12.5px;font-weight:600;cursor:pointer">
        <input type="checkbox" id="chkBulkStatusSms" style="width:16px;height:16px;accent-color:#D92338" />
        <span>📱 স্ট্যাটাস পরিবর্তনের পর কাস্টমারদেরকে <b>SMS</b> পাঠান (ঐচ্ছিক)</span>
      </label>
    </div>
  `;

  sheet({
    title: `বাল্ক স্ট্যাটাস আপডেট (${countBn}টি)`,
    body,
    foot: `
      <button class="btn btn-primary" id="btnConfirmBulkStatus">🔄 স্ট্যাটাস পরিবর্তন করুন</button>
      <button class="btn btn-ghost" data-sheet-close>বাতিল</button>
    `,
    onMount: (a) => {
      const karigorSelect = a.body.querySelector("#bulkStatusKarigor");
      const karigorWrap = a.body.querySelector("#bulkStatusKarigorWrap");
      const confirmBtn = a.foot?.querySelector("#btnConfirmBulkStatus");

      karigorSelect?.addEventListener("change", () => {
        const hasK = !!karigorSelect.value;
        if (karigorWrap) karigorWrap.style.display = hasK ? "block" : "none";
        if (confirmBtn) {
          confirmBtn.textContent = hasK ? "🔄 স্ট্যাটাস পরিবর্তন ও কারিগর অ্যাসাইন করুন" : "🔄 স্ট্যাটাস পরিবর্তন করুন";
        }
      });

      confirmBtn?.addEventListener("click", async () => {
        const checkedRadio = a.body.querySelector("input[name='bulkStatusRadio']:checked");
        const statusId = checkedRadio?.value || "making";
        const statusObj = ORDER_STATUSES.find((s) => s.id === statusId) || { label: statusId, icon: "🔄" };
        const kId = karigorSelect?.value;
        const selectedK = karigors.find((k) => k.id === kId);

        let assignmentData = null;
        if (kId && selectedK) {
          assignmentData = {
            karigorId: kId,
            karigorName: selectedK.name,
            workType: a.body.querySelector("#bulkStatusWorkType")?.value || "সেলাই",
            assignedAt: a.body.querySelector("#bulkStatusAssignedAt")?.value || todayISO()
          };
        }

        const targetSet = new Set(targetIds.map(String));
        // যদি বাল্ক ডেলিভারি হয় এবং বকেয়া থাকে
        if (statusId === "delivered") {
          const selectedOrders = allOrders.filter((o) => targetSet.has(String(o.id)) || targetIds.includes(o.id));
          const withDue = selectedOrders.filter((o) => orderDue(o) > 0);
          if (withDue.length > 0) {
            const totalDue = withDue.reduce((sum, o) => sum + orderDue(o), 0);
            const proceed = await dialog({
              emoji: "⚠️",
              title: "বকেয়াসহ বাল্ক ডেলিভারি করবেন?",
              message: `নির্বাচিত ${countBn}টি অর্ডারের মধ্যে ${toBn(withDue.length)}টি অর্ডারে মোট ৳${toBn(totalDue)} বকেয়া রয়েছে। আপনি কি বকেয়া রেখেই ডেলিভারি মার্ক করতে চান? (টাকা জমা নিয়ে ডেলিভারি করতে একক অর্ডারে ডেলিভারি করুন)`,
              okText: "হ্যাঁ, বকেয়া রেখে বাল্ক ডেলিভারি",
              cancelText: "না, ফিরে যান"
            });
            if (!proceed) return;
          }
        }

        const wantBulkSms = Boolean(a.body.querySelector("#chkBulkStatusSms")?.checked);
        try {
          await bulkUpdateOrderStatus(targetIds, statusId, "বাল্ক আপডেটের মাধ্যমে পরিবর্তিত", assignmentData);
          if (wantBulkSms) {
            const s = ctx?.state?.settings || getSettings();
            const shopLabel = resolveSmsShopLabel(s.shopName, s);
            const selectedOrders = allOrders.filter((o) => targetSet.has(String(o.id)) || targetIds.includes(o.id));
            selectedOrders.forEach((ord) => {
              if (!ord.customerPhone) return;
              if (statusId === "ready" || statusId === "delivered") {
                triggerOrderStatusSms({ ...ord, status: statusId }, statusId, {
                  ...s,
                  smsEnabled: true,
                  autoSmsOrderReady: true,
                  autoSmsOrderDelivered: true
                }).catch(() => { });
              } else {
                const msg = s.smsCompactEnglish
                  ? `Order #${ord.orderNo || ""} status: ${statusId} -${asciiFallback(shopLabel, "Shop")}`
                  : `অর্ডার #${toBn(ord.orderNo || "")} এখন "${statusObj.label}" ধাপে আছে -${shopLabel}`;
                sendPhoneSms({
                  phone: ord.customerPhone,
                  recipientName: ord.customerName,
                  recipientType: "customer",
                  message: msg,
                  category: `status_${statusId}`,
                  orderId: ord.id || "",
                  orderNo: ord.orderNo || "",
                  settings: s,
                  silent: true
                }).catch(() => { });
              }
            });
          }
          a.close();
          const extraMsg = selectedK ? ` ও কারিগর ${selectedK.name}-কে দায়িত্ব দেওয়া হয়েছে` : "";
          toast(`${countBn}টি অর্ডারের অবস্থা '${statusObj.label}' করা হয়েছে${extraMsg} ✅`, "ok", 3500);
          selectedIds.clear();
          isSelecting = false;
          await ctx.refresh();

          if (selectedK) {
            const printOk = await dialog({
              emoji: "🖨️",
              title: "কারিগর কাজের স্লিপ প্রিন্ট করবেন?",
              text: `অর্ডারসমূহ '${statusObj.label}' ধাপে নেওয়া হয়েছে এবং কারিগর ${selectedK.name}-কে দায়িত্ব দেওয়া হয়েছে। কারিগর স্লিপসমূহ এখনই প্রিন্ট করতে চান?`,
              okText: "🖨️ স্লিপ প্রিন্ট করুন",
              cancelText: "পরে করবো"
            });
            if (printOk) {
              const updatedOrders = (ctx.state.data.orders || []).filter((o) => targetSet.has(String(o.id)) || targetIds.includes(o.id));
              printKarigorSlips(updatedOrders.length ? updatedOrders : allOrders.filter((o) => targetSet.has(String(o.id)) || targetIds.includes(o.id)));
            }
          }
        } catch (err) {
          toast(err?.message || "বাল্ক আপডেট করা যায়নি", "err");
        }
      });
    }
  });
}
