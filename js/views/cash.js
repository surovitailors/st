/* =============================================================
   ভিউ: ক্যাশ খাতা ও আর্থিক লেনদেন ম্যানেজমেন্ট ড্যাশবোর্ড
   ============================================================= */

import {
  money,
  toBn,
  esc,
  formatDate,
  formatTime,
  monthKey,
  todayISO,
  toInputDate
} from "../utils.js";
import {
  listPayments,
  deletePayment,
  cashSummary,
  savePayment,
  getCurrentUser
} from "../store.js";
import {
  sheet,
  toast,
  confirmDelete,
  emptyState,
  dialog,
  guardAction,
  bindLongPressSelect,
  registerBulkShortcuts
} from "../ui.js";
import { CASH_CATEGORIES, PAYMENT_METHODS, getUserPermissions, canUser, getRoleNameBn } from "../config.js";
import { openPaymentForm } from "./payment-form.js";

let cashSearchTimer = null;
let cashSelecting = false;
const selectedPayIds = new Set();

/**
 * প্রধান ক্যাশ খাতা রেন্ডার ফাংশন
 */
export async function renderCash(root, ctx, params = {}) {
  const currentUser = getCurrentUser();
  const perms = getUserPermissions(currentUser);
  if (!perms.canAccessCash) {
    root.innerHTML = `
      <div class="page-head">
        <div>
          <h1 class="page-title">ক্যাশ খাতা</h1>
          <p class="page-sub">দোকানের আর্থিক লেনদেন ও ড্রয়ার ব্যালেন্স</p>
        </div>
      </div>
      <div class="empty" style="padding:48px 16px;text-align:center">
        <div style="font-size:42px;margin-bottom:12px">🔒</div>
        <h2 style="font-size:18px;font-weight:700;color:var(--text-main)">অনুমতি সীমাবদ্ধ</h2>
        <p class="muted" style="max-width:400px;margin:8px auto 16px">
          আপনার আইডিতে (${esc(currentUser.name)} - ${getRoleNameBn(currentUser.role)}) ক্যাশ খাতা ব্যবহারের অনুমতি নেই।
        </p>
        <button class="btn btn-primary" onclick="window.location.hash='#/dashboard'">ড্যাশবোর্ডে ফিরে যান</button>
      </div>
    `;
    return;
  }

  const cur = ctx.state.settings.currency || "৳";
  const shopSettings = ctx.state.settings || {};
  const payments = await listPayments();

  // ফিল্টার স্টেট
  const tab = ctx.state.cashTab || "all"; // "all" | "in" | "out"
  const rawRange = ctx.state.cashRange || "this_month";
  const range = rawRange === "month" ? "this_month" : rawRange; // "today" | "yesterday" | "this_week" | "this_month" | "last_month" | "all" | "custom"
  const categoryFilter = ctx.state.cashCategory || "all";
  const methodFilter = ctx.state.cashMethod || "all";
  const search = ctx.state.cashQuery || "";
  const startDate = ctx.state.cashStartDate || "";
  const endDate = ctx.state.cashEndDate || "";
  const viewMode = localStorage.getItem("tailor_cash_view") || "card";

  // ১. বর্তমান সর্বমোট ক্যাশ ব্যালেন্স (All-time Cash in Hand — ফিল্টারে অপরিবর্তিত থাকবে)
  const allTimeSummary = cashSummary(payments);
  const currentCashBalance = allTimeSummary.balance;

  // ২. ফিল্টারকৃত লেনদেনসমূহ
  const filtered = filterPayments(payments, {
    range,
    type: tab,
    category: categoryFilter,
    method: methodFilter,
    search,
    startDate,
    endDate
  });

  // ৩. নির্বাচিত সময়ের জমা, খরচ ও নিট ব্যালেন্স হিসাব
  const periodInPayments = filtered.filter((p) => p.type === "in");
  const periodOutPayments = filtered.filter((p) => p.type === "out");
  const periodIn = periodInPayments.reduce((s, p) => s + (Number(p.amount) || 0), 0);
  const periodOut = periodOutPayments.reduce((s, p) => s + (Number(p.amount) || 0), 0);
  const periodNet = periodIn - periodOut;

  // ৪. আজকের মোট লেনদেন হিসাব
  const todayStr = toInputDate(new Date());
  const todayPayments = payments.filter((p) => toInputDate(p.date || p.createdAt) === todayStr);
  const todayIn = todayPayments.filter((p) => p.type === "in").reduce((s, p) => s + (Number(p.amount) || 0), 0);
  const todayOut = todayPayments.filter((p) => p.type === "out").reduce((s, p) => s + (Number(p.amount) || 0), 0);

  // ৫. প্রতিটি লেনদেনের রানিং ব্যালেন্স (Running Balance) হিসাব
  const balanceMap = calculateRunningBalances(payments);

  // রেঞ্জ লেবেল তৈরি
  const rangeLabel = getRangeLabel(range, startDate, endDate);
  const hasActiveFilters = range !== "this_month" || tab !== "all" || categoryFilter !== "all" || methodFilter !== "all" || search || startDate || endDate;

  // ক্যাটাগরি তালিকা (ডাটার ভিত্তিতে ডায়নামিক অপশন)
  const allCategories = Array.from(new Set([
    ...CASH_CATEGORIES.in,
    ...CASH_CATEGORIES.out,
    ...payments.map((p) => p.category).filter(Boolean)
  ]));

  root.innerHTML = `
    <!-- ১. পেজ হেডার -->
    <div class="page-head" style="margin-bottom:14px">
      <div>
        <div class="page-title">ক্যাশ খাতা ও লেনদেন</div>
        <div class="page-sub">দোকানের দৈনিক নগদ জমা, খরচ ও চলমান ব্যালেন্সের হিসাব</div>
      </div>
      <div class="btn-row" style="flex:none">
        <button class="btn btn-sm btn-soft" id="btnPrintCashbook" title="ক্যাশ খাতা প্রিন্ট করুন">
          🖨️ প্রিন্ট খাতা
        </button>
        <button class="btn btn-sm btn-soft" id="btnExportCSV" title="এক্সেল বা সিএসভি ডাউনলোড">
          📥 এক্সেল / CSV
        </button>
        <button class="btn btn-sm btn-primary" data-new-payment>
          ➕ নতুন জমা / খরচ
        </button>
      </div>
    </div>

    <!-- ২. ক্যাশ সামারি গ্রিড (৫টি ডায়নামিক KPI কার্ড) -->
    <div class="cash-summary-container">
      <!-- ১. মেইন কার্ড: বর্তমান সর্বমোট ক্যাশ ব্যালেন্স -->
      <div class="cash-main-card">
        <div class="cash-main-label">
          <span>বর্তমান ক্যাশ ব্যালেন্স</span>
          <span style="background:rgba(255,255,255,0.2);padding:2px 8px;border-radius:12px;font-size:11px">সর্বমোট হাতে নগদ</span>
        </div>
        <div class="cash-main-value">${money(currentCashBalance, cur)}</div>
        <div class="cash-main-sub">
          <span>আজকের জমা: <b>+${money(todayIn, cur)}</b></span>
          <span>·</span>
          <span>খরচ: <b>-${money(todayOut, cur)}</b></span>
        </div>
      </div>

      <!-- ২. নির্বাচিত সময়ের মোট জমা -->
      <div class="cash-kpi-card">
        <div class="cash-kpi-head">
          <span class="cash-kpi-title">মোট জমা (${rangeLabel})</span>
          <div class="cash-kpi-icon" style="background:#ecfdf5;color:#059669">⬇</div>
        </div>
        <div class="cash-kpi-val" style="color:#059669">+${money(periodIn, cur)}</div>
        <div class="cash-kpi-sub">মোট ${toBn(periodInPayments.length)}টি জমা লেনদেন</div>
      </div>

      <!-- ৩. নির্বাচিত সময়ের মোট খরচ -->
      <div class="cash-kpi-card">
        <div class="cash-kpi-head">
          <span class="cash-kpi-title">মোট খরচ (${rangeLabel})</span>
          <div class="cash-kpi-icon" style="background:#fef2f2;color:#dc2626">⬆</div>
        </div>
        <div class="cash-kpi-val" style="color:#dc2626">-${money(periodOut, cur)}</div>
        <div class="cash-kpi-sub">মোট ${toBn(periodOutPayments.length)}টি খরচ লেনদেন</div>
      </div>

      <!-- ৪. নির্বাচিত সময়ের নিট ব্যালেন্স -->
      <div class="cash-kpi-card">
        <div class="cash-kpi-head">
          <span class="cash-kpi-title">নিট ব্যালেন্স (${rangeLabel})</span>
          <div class="cash-kpi-icon" style="background:${periodNet >= 0 ? "#eff6ff" : "#fffbeb"};color:${periodNet >= 0 ? "#2563eb" : "#d97706"}">⚖️</div>
        </div>
        <div class="cash-kpi-val" style="color:${periodNet >= 0 ? "#059669" : "#dc2626"}">
          ${periodNet >= 0 ? "+" : ""}${money(periodNet, cur)}
        </div>
        <div class="cash-kpi-sub">${periodNet >= 0 ? "উদ্বৃত্ত / লাভজনক অবস্থা" : "ঘাটতি অবস্থা"}</div>
      </div>
    </div>

    <!-- ৩. সার্চ ও ফিল্টার টুলবার -->
    <div class="cash-toolbar">
      <div class="cash-toolbar-top">
        <div class="cash-search-box">
          <span class="search-icon">
            <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="11" cy="11" r="8"></circle><line x1="21" y1="21" x2="16.65" y2="16.65"></line></svg>
          </span>
          <input class="input" id="cashSearch" type="search" inputmode="search" placeholder="খাত, কাস্টমার, অর্ডার নং বা নোট খুঁজুন…" value="${esc(search)}" />
          ${search ? `<button id="btnClearCashSearch" style="position:absolute;right:10px;background:none;border:none;color:#94a3b8;cursor:pointer">✕</button>` : ""}
        </div>

        <div class="cash-toolbar-actions" style="display:flex;gap:8px;align-items:center">
          <button class="btn btn-sm ${cashSelecting ? "btn-primary" : "btn-soft"}" id="btnCashSelectMode" title="চেপে ধরেও সিলেক্ট করতে পারবেন">
            ${cashSelecting ? "✕ বাতিল" : "☑️ সিলেক্ট"}
          </button>
          <!-- ভিউ টগল (কার্ড / তালিকা) -->
          <div class="view-toggle-wrap">
            <button class="view-toggle-btn ${viewMode === 'card' ? 'active' : ''}" id="btnCashCardView" title="কার্ড ভিউ">
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="3" width="7" height="7"></rect><rect x="14" y="3" width="7" height="7"></rect><rect x="14" y="14" width="7" height="7"></rect><rect x="3" y="14" width="7" height="7"></rect></svg>
              কার্ড
            </button>
            <button class="view-toggle-btn ${viewMode === 'table' ? 'active' : ''}" id="btnCashTableView" title="টেবিল ভিউ">
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="8" y1="6" x2="21" y2="6"></line><line x1="8" y1="12" x2="21" y2="12"></line><line x1="8" y1="18" x2="21" y2="18"></line><line x1="3" y1="6" x2="3.01" y2="6"></line><line x1="3" y1="12" x2="3.01" y2="12"></line><line x1="3" y1="18" x2="3.01" y2="18"></line></svg>
              টেবিল
            </button>
          </div>
        </div>
      </div>

      <!-- ফিল্টার কন্ট্রোল রো -->
      <div class="cash-filter-row">
        <!-- লেনদেনের ধরন ট্যাব -->
        <div class="tabs" style="margin-bottom:0">
          <button data-tab="all" class="${tab === "all" ? "active" : ""}">সব (${toBn(filtered.length)})</button>
          <button data-tab="in" class="${tab === "in" ? "active" : ""}">⬇ জমা (${toBn(periodInPayments.length)})</button>
          <button data-tab="out" class="${tab === "out" ? "active" : ""}">⬆ খরচ (${toBn(periodOutPayments.length)})</button>
        </div>

        <div class="cash-filter-group" style="margin-left:auto">
          <span>খাত:</span>
          <select class="select" id="filterCategory">
            <option value="all">সব খাত</option>
            ${allCategories.map((c) => `<option value="${esc(c)}" ${categoryFilter === c ? "selected" : ""}>${esc(c)}</option>`).join("")}
          </select>
        </div>

        <div class="cash-filter-group">
          <span>মাধ্যম:</span>
          <select class="select" id="filterMethod">
            <option value="all">সব মাধ্যম</option>
            ${PAYMENT_METHODS.map((m) => `<option value="${esc(m)}" ${methodFilter === m ? "selected" : ""}>${esc(m)}</option>`).join("")}
          </select>
        </div>

        ${hasActiveFilters ? `
          <button class="btn btn-sm btn-ghost" id="btnResetCashFilters" style="color:#DC2626;font-weight:600">
            🔄 ফিল্টার রিসেট
          </button>
        ` : ""}
      </div>

      <!-- কাস্টম তারিখ ইনপুট (যদি রেঞ্জ custom হয়) -->
      ${range === "custom" ? `
        <div style="display:flex;align-items:center;gap:10px;padding-top:10px;border-top:1px dashed #e2e8f0;flex-wrap:wrap">
          <div class="cash-filter-group">
            <span>শুরুর তারিখ:</span>
            <input class="input" type="date" id="customStartDate" value="${esc(startDate)}" />
          </div>
          <div class="cash-filter-group">
            <span>শেষ তারিখ:</span>
            <input class="input" type="date" id="customEndDate" value="${esc(endDate)}" />
          </div>
          <button class="btn btn-sm btn-primary" id="btnApplyCustomDate">ফিল্টার করুন</button>
        </div>
      ` : ""}
    </div>

    <!-- ৪. দ্রুত সময় ফিল্টার চিপস -->
    <div class="chips" style="margin-bottom:14px">
      ${[
        ["this_month", "এই মাস"],
        ["today", "আজ"],
        ["yesterday", "গতকাল"],
        ["this_week", "এই সপ্তাহ"],
        ["last_month", "গত মাস"],
        ["all", "শুরু থেকে"],
        ["custom", "📅 কাস্টম তারিখ"]
      ].map(([id, label]) => `
        <button class="chip ${range === id ? "active" : ""}" data-range="${id}">${label}</button>
      `).join("")}
    </div>

    ${cashSelecting ? `
      <div class="bulk-select-strip">
        <div style="display:flex;align-items:center;gap:10px">
          <button class="btn btn-sm btn-soft" id="btnCashSelectAll">
            ${filtered.length > 0 && filtered.every((p) => selectedPayIds.has(p.id)) ? "সব বাতিল করুন" : `সব সিলেক্ট (${toBn(filtered.length)})`}
          </button>
          <span class="tiny muted">নির্বাচিত: <b>${toBn(selectedPayIds.size)}</b>টি লেনদেন</span>
        </div>
        <span class="tiny muted">💡 কার্ড বা রো-তে ট্যাপ বা চেপে ধরে সিলেক্ট করুন</span>
      </div>
    ` : `<div class="tiny muted" style="margin:-6px 0 10px 2px">💡 একাধিক সিলেক্ট করতে যেকোনো লেনদেনে চেপে ধরুন (Long press)</div>`}

    <!-- ৫. লেনদেনের তালিকা (কার্ড ভিউ অথবা টেবিল ভিউ) -->
    <div id="cashListContainer">
      ${filtered.length === 0
        ? emptyCashState(search, hasActiveFilters)
        : (viewMode === "table"
          ? renderCashTableView(filtered, cur, balanceMap)
          : renderCashCardView(filtered, cur, balanceMap))
      }
    </div>

    ${cashSelecting && selectedPayIds.size > 0 ? `
      <div class="bulk-bar" id="cashBulkBar">
        <div class="count-info">
          <span>☑️</span>
          <span>${toBn(selectedPayIds.size)}টি লেনদেন নির্বাচিত</span>
        </div>
        <div class="actions">
          <button class="btn btn-sm btn-soft" id="btnCashBulkCSV">📥 CSV</button>
          <button class="btn btn-sm btn-soft" id="btnCashBulkPrint">🖨️ প্রিন্ট</button>
          <button class="btn btn-sm btn-danger" id="btnCashBulkDelete">🗑️ মুছুন</button>
          <button class="btn btn-sm btn-ghost" id="btnCashBulkCancel" style="color:#fff" title="বাতিল">✕</button>
        </div>
      </div>
    ` : ""}
  `;

  // ইভেন্ট লিসেনার বাইন্ডিং
  bindCashEvents(root, ctx, payments, filtered, balanceMap, shopSettings, cur);
}

/**
 * সকল ইভেন্ট বাইন্ডিং
 */
function bindCashEvents(root, ctx, allPayments, filteredPayments, balanceMap, shopSettings, cur) {
  // নতুন জমা/খরচ বাটন
  root.querySelectorAll("[data-new-payment]").forEach((b) =>
    b.addEventListener("click", () => openPaymentForm(ctx))
  );

  // ট্যাব ফিল্টার (সব, জমা, খরচ)
  root.querySelectorAll("[data-tab]").forEach((b) =>
    b.addEventListener("click", () => {
      ctx.state.cashTab = b.dataset.tab;
      renderCash(root, ctx);
    })
  );

  // সময় রেঞ্জ চিপস
  root.querySelectorAll("[data-range]").forEach((b) =>
    b.addEventListener("click", () => {
      ctx.state.cashRange = b.dataset.range;
      renderCash(root, ctx);
    })
  );

  // কাস্টম তারিখ প্রয়োগ
  root.querySelector("#btnApplyCustomDate")?.addEventListener("click", () => {
    ctx.state.cashStartDate = root.querySelector("#customStartDate")?.value || "";
    ctx.state.cashEndDate = root.querySelector("#customEndDate")?.value || "";
    renderCash(root, ctx);
  });

  // খাত ফিল্টার
  root.querySelector("#filterCategory")?.addEventListener("change", (e) => {
    ctx.state.cashCategory = e.target.value;
    renderCash(root, ctx);
  });

  // মাধ্যম ফিল্টার
  root.querySelector("#filterMethod")?.addEventListener("change", (e) => {
    ctx.state.cashMethod = e.target.value;
    renderCash(root, ctx);
  });

  // ফিল্টার রিসেট
  const resetFilters = () => {
    ctx.state.cashTab = "all";
    ctx.state.cashRange = "this_month";
    ctx.state.cashCategory = "all";
    ctx.state.cashMethod = "all";
    ctx.state.cashQuery = "";
    ctx.state.cashStartDate = "";
    ctx.state.cashEndDate = "";
    renderCash(root, ctx);
  };
  root.querySelector("#btnResetCashFilters")?.addEventListener("click", resetFilters);
  root.querySelector("#btnEmptyResetCash")?.addEventListener("click", resetFilters);

  // সার্চ ইনপুট (Debounced)
  const searchInput = root.querySelector("#cashSearch");
  searchInput?.addEventListener("input", () => {
    clearTimeout(cashSearchTimer);
    cashSearchTimer = setTimeout(() => {
      ctx.state.cashQuery = searchInput.value.trim();
      renderCash(root, ctx);
    }, 220);
  });

  root.querySelector("#btnClearCashSearch")?.addEventListener("click", () => {
    ctx.state.cashQuery = "";
    renderCash(root, ctx);
  });

  // ভিউ টগল (কার্ড / টেবিল)
  root.querySelector("#btnCashCardView")?.addEventListener("click", () => {
    localStorage.setItem("tailor_cash_view", "card");
    renderCash(root, ctx);
  });
  root.querySelector("#btnCashTableView")?.addEventListener("click", () => {
    localStorage.setItem("tailor_cash_view", "table");
    renderCash(root, ctx);
  });

  // এক্সেল / CSV ডাউনলোড
  root.querySelector("#btnExportCSV")?.addEventListener("click", () => {
    exportCashbookCSV(filteredPayments, balanceMap, cur);
  });

  // খাতা প্রিন্ট
  root.querySelector("#btnPrintCashbook")?.addEventListener("click", () => {
    printCashbookSheet(filteredPayments, cur, shopSettings, ctx.state.cashRange);
  });

  // বিস্তারিত শিট দেখানো
  root.querySelectorAll("[data-pay-view]").forEach((btn) => {
    btn.addEventListener("click", (e) => {
      e.stopPropagation();
      const p = allPayments.find((x) => x.id === btn.dataset.payView);
      if (p) showPaymentInfo(p, cur, balanceMap.get(p.id));
    });
  });

  // সিলেকশন মোড ও বাল্ক অ্যাকশন
  root.querySelector("#btnCashSelectMode")?.addEventListener("click", () => {
    cashSelecting = !cashSelecting;
    if (!cashSelecting) selectedPayIds.clear();
    renderCash(root, ctx);
  });

  root.querySelector("#btnCashSelectAll")?.addEventListener("click", () => {
    const allChecked = filteredPayments.length > 0 && filteredPayments.every((p) => selectedPayIds.has(p.id));
    filteredPayments.forEach((p) => {
      if (allChecked) selectedPayIds.delete(p.id);
      else selectedPayIds.add(p.id);
    });
    renderCash(root, ctx);
  });

  root.querySelector("#cashThSelectAll")?.addEventListener("click", (e) => {
    e.stopPropagation();
    const allChecked = filteredPayments.length > 0 && filteredPayments.every((p) => selectedPayIds.has(p.id));
    filteredPayments.forEach((p) => {
      if (allChecked) selectedPayIds.delete(p.id);
      else selectedPayIds.add(p.id);
    });
    renderCash(root, ctx);
  });

  root.querySelectorAll(".cash-chk").forEach((chk) => {
    chk.addEventListener("click", (e) => {
      e.stopPropagation();
      const id = chk.dataset.payChk;
      if (chk.checked) selectedPayIds.add(id);
      else selectedPayIds.delete(id);
      renderCash(root, ctx);
    });
  });

  root.querySelector("#btnCashBulkCancel")?.addEventListener("click", () => {
    cashSelecting = false;
    selectedPayIds.clear();
    renderCash(root, ctx);
  });

  root.querySelector("#btnCashBulkCSV")?.addEventListener("click", () => {
    const sel = filteredPayments.filter((p) => selectedPayIds.has(p.id));
    if (sel.length) exportCashbookCSV(sel, balanceMap, cur);
  });

  root.querySelector("#btnCashBulkPrint")?.addEventListener("click", () => {
    const sel = filteredPayments.filter((p) => selectedPayIds.has(p.id));
    if (sel.length) printCashbookSheet(sel, cur, shopSettings, ctx.state.cashRange);
  });

  const bulkCashDelBtn = root.querySelector("#btnCashBulkDelete");
  bulkCashDelBtn?.addEventListener("click", () => guardAction(bulkCashDelBtn, async () => {
    const currentUser = getCurrentUser();
    const perms = getUserPermissions(currentUser);
    if (!perms.canManageStaff && currentUser.role !== "manager" && currentUser.role !== "admin") {
      toast("ক্যাশ লেনদেন মুছে ফেলার অনুমতি শুধুমাত্র অ্যাডমিনের রয়েছে 🔒", "err", 4000);
      return;
    }
    const ids = Array.from(selectedPayIds);
    if (!ids.length) return;
    const ok = await confirmDelete(`নির্বাচিত ${toBn(ids.length)}টি ক্যাশ লেনদেন`);
    if (!ok) return;
    for (const id of ids) {
      await deletePayment(id);
    }
    toast(`${toBn(ids.length)}টি লেনদেন মুছে ফেলা হয়েছে ✅`);
    cashSelecting = false;
    selectedPayIds.clear();
    await ctx.refresh();
  }));

  // কার্ড/রো-তে ক্লিক অথবা লং-প্রেসে বাল্ক সিলেকশন
  bindLongPressSelect(root.querySelectorAll("[data-pay-id]"), {
    getId: (el) => el.dataset.payId,
    isSelecting: () => cashSelecting,
    onLongPress: (id) => {
      cashSelecting = true;
      if (selectedPayIds.has(id)) selectedPayIds.delete(id);
      else selectedPayIds.add(id);
      renderCash(root, ctx);
    },
    onTapWhenSelecting: (id) => {
      if (selectedPayIds.has(id)) selectedPayIds.delete(id);
      else selectedPayIds.add(id);
      renderCash(root, ctx);
    },
    onTapNormal: (id) => {
      const p = allPayments.find((x) => x.id === id);
      if (p) showPaymentInfo(p, cur, balanceMap.get(p.id));
    }
  });

  registerBulkShortcuts(root, {
    onSelectAll: () => {
      if (!filteredPayments.length) return;
      cashSelecting = true;
      const allChecked = filteredPayments.every((p) => selectedPayIds.has(p.id));
      filteredPayments.forEach((p) => {
        if (allChecked) selectedPayIds.delete(p.id);
        else selectedPayIds.add(p.id);
      });
      renderCash(root, ctx);
    },
    onEscape: () => {
      if (!cashSelecting) return false;
      cashSelecting = false;
      selectedPayIds.clear();
      renderCash(root, ctx);
      return true;
    }
  });

  // লেনদেন এডিট
  root.querySelectorAll("[data-pay-edit]").forEach((btn) => {
    btn.addEventListener("click", (e) => {
      e.stopPropagation();
      const p = allPayments.find((x) => x.id === btn.dataset.payEdit);
      if (p) openPaymentForm(ctx, p.type, null, p);
    });
  });

  // লেনদেন ডুপ্লিকেট
  root.querySelectorAll("[data-pay-dup]").forEach((btn) => {
    btn.addEventListener("click", (e) => {
      e.stopPropagation();
      const p = allPayments.find((x) => x.id === btn.dataset.payDup);
      if (p) {
        const copy = { ...p, id: undefined, createdAt: undefined, updatedAt: undefined, date: todayISO() };
        openPaymentForm(ctx, p.type, null, copy);
      }
    });
  });

  // রসিদ প্রিন্ট
  root.querySelectorAll("[data-pay-print]").forEach((btn) => {
    btn.addEventListener("click", (e) => {
      e.stopPropagation();
      const p = allPayments.find((x) => x.id === btn.dataset.payPrint);
      if (p) printPaymentVoucher(p, cur, shopSettings);
    });
  });

  // লেনদেন ডিলিট
  root.querySelectorAll("[data-pay-del]").forEach((btn) => {
    btn.addEventListener("click", async (e) => {
      e.stopPropagation();
      const currentUser = getCurrentUser();
      const perms = getUserPermissions(currentUser);
      if (!perms.canManageStaff && currentUser.role !== "manager" && currentUser.role !== "admin") {
        toast("ক্যাশ লেনদেন মুছে ফেলার অনুমতি শুধুমাত্র অ্যাডমিনের রয়েছে 🔒", "err", 4000);
        return;
      }
      const p = allPayments.find((x) => x.id === btn.dataset.payDel);
      if (!p) return;
      const typeLabel = p.type === "in" ? "জমা" : "খরচ";
      const ok = await confirmDelete(`${formatDate(p.date || p.createdAt)} এর ${typeLabel} (${money(p.amount, cur)})`);
      if (!ok) return;
      try {
        await deletePayment(p.id);
        toast("লেনদেন সফলভাবে মুছে ফেলা হয়েছে");
        await ctx.refresh();
      } catch (err) {
        toast(err?.message || "মুছে ফেলা যায়নি", "err");
      }
    });
  });
}

/**
 * কার্ড ভিউ HTML
 */
function renderCashCardView(rows, cur, balanceMap) {
  return `
    <div class="cash-cards-list">
      ${rows.map((p) => {
        const isIncome = p.type === "in";
        const runBal = balanceMap.get(p.id);
        const isSel = selectedPayIds.has(p.id);
        return `
          <div class="cash-tx-card ${isSel ? "bulk-selected" : ""}" data-pay-id="${esc(p.id)}" role="button" tabindex="0">
            ${cashSelecting ? `<input type="checkbox" class="bulk-checkbox cash-chk" data-pay-chk="${esc(p.id)}" ${isSel ? "checked" : ""} />` : ""}
            <div class="cash-tx-icon-box ${isIncome ? "income" : "expense"}">
              ${isIncome ? "⬇" : "⬆"}
            </div>

            <div class="cash-tx-main">
              <div class="cash-tx-title-row">
                <span class="cash-tx-title">${esc(p.category)}</span>
                ${p.orderNo ? `<span class="cash-tx-badge" style="background:#ccfbf1;color:#0f766e">অর্ডার #${toBn(p.orderNo)}</span>` : ""}
                ${p.customerName ? `<span class="cash-tx-badge">👤 ${esc(p.customerName)}</span>` : ""}
              </div>

              <div class="cash-tx-meta">
                <span>📅 ${formatDate(p.date || p.createdAt)}</span>
                <span>·</span>
                <span>🕒 ${formatTime(p.date || p.createdAt)}</span>
                <span>·</span>
                <span>💳 ${esc(p.method || "ক্যাশ")}</span>
                ${p.note ? `<span>·</span><span class="tiny muted">📝 ${esc(p.note)}</span>` : ""}
              </div>
            </div>

            <div class="cash-tx-right">
              <div class="cash-tx-amount ${isIncome ? "income" : "expense"}">
                ${isIncome ? "+" : "-"}${money(p.amount, cur)}
              </div>
              ${runBal !== undefined ? `
                <div class="cash-tx-running">হাতে জের: ${money(runBal, cur)}</div>
              ` : ""}
            </div>

            <div class="cash-tx-actions" onclick="event.stopPropagation()">
              <button class="btn btn-sm btn-ghost" data-pay-view="${esc(p.id)}" title="বিস্তারিত দেখুন">👁️</button>
              <button class="btn btn-sm btn-ghost" data-pay-edit="${esc(p.id)}" title="সম্পাদনা">✏️</button>
              <button class="btn btn-sm btn-ghost" data-pay-print="${esc(p.id)}" title="ভাউচার প্রিন্ট">🖨️</button>
              <button class="btn btn-sm btn-danger-soft" data-pay-del="${esc(p.id)}" title="মুছুন">🗑️</button>
            </div>
          </div>
        `;
      }).join("")}
    </div>
  `;
}

/**
 * টেবিল ভিউ HTML
 */
function renderCashTableView(rows, cur, balanceMap) {
  const allChecked = rows.length > 0 && rows.every((p) => selectedPayIds.has(p.id));
  return `
    <div class="cash-table-container">
      <table class="cash-table">
        <thead>
          <tr>
            ${cashSelecting ? `<th style="width:34px;text-align:center"><input type="checkbox" class="bulk-checkbox" id="cashThSelectAll" ${allChecked ? "checked" : ""} /></th>` : ""}
            <th style="width:40px;text-align:center">#</th>
            <th style="width:130px">তারিখ ও সময়</th>
            <th>খাত / বিবরণ</th>
            <th>মাধ্যম</th>
            <th>সংশ্লিষ্ট ব্যক্তি / অর্ডার</th>
            <th style="text-align:right">জমা (+)</th>
            <th style="text-align:right">খরচ (-)</th>
            <th style="text-align:right">হাতে জের</th>
            <th style="text-align:right;width:130px">অ্যাকশন</th>
          </tr>
        </thead>
        <tbody>
          ${rows.map((p, idx) => {
            const isIncome = p.type === "in";
            const runBal = balanceMap.get(p.id);
            const isSel = selectedPayIds.has(p.id);
            return `
              <tr data-pay-id="${esc(p.id)}" class="${isSel ? "bulk-selected" : ""}" style="cursor:pointer">
                ${cashSelecting ? `<td style="text-align:center"><input type="checkbox" class="bulk-checkbox cash-chk" data-pay-chk="${esc(p.id)}" ${isSel ? "checked" : ""} /></td>` : ""}
                <td style="text-align:center">${toBn(idx + 1)}</td>
                <td style="white-space:nowrap">
                  <div>${formatDate(p.date || p.createdAt)}</div>
                  <div class="tiny muted">${formatTime(p.date || p.createdAt)}</div>
                </td>
                <td>
                  <div style="font-weight:700;color:var(--text-main)">${esc(p.category)}</div>
                  ${p.note ? `<div class="tiny muted">${esc(p.note)}</div>` : ""}
                </td>
                <td>
                  <span class="pill" style="font-size:11px">${esc(p.method || "ক্যাশ")}</span>
                </td>
                <td>
                  ${p.customerName ? `<div>👤 ${esc(p.customerName)}</div>` : ""}
                  ${p.orderNo ? `<div class="tiny muted" style="color:var(--primary);font-weight:700">অর্ডার #${toBn(p.orderNo)}</div>` : ""}
                  ${!p.customerName && !p.orderNo ? `<span class="tiny muted">—</span>` : ""}
                </td>
                <td style="text-align:right;font-weight:700;color:var(--ok)">
                  ${isIncome ? `+${money(p.amount, cur)}` : "—"}
                </td>
                <td style="text-align:right;font-weight:700;color:var(--danger)">
                  ${!isIncome ? `-${money(p.amount, cur)}` : "—"}
                </td>
                <td style="text-align:right;font-weight:800;color:var(--text-main)">
                  ${runBal !== undefined ? money(runBal, cur) : "—"}
                </td>
                <td style="text-align:right" onclick="event.stopPropagation()">
                  <div style="display:inline-flex;align-items:center;gap:3px">
                    <button class="btn btn-sm btn-ghost" data-pay-view="${esc(p.id)}" title="বিস্তারিত">👁️</button>
                    <button class="btn btn-sm btn-ghost" data-pay-edit="${esc(p.id)}" title="এডিট">✏️</button>
                    <button class="btn btn-sm btn-ghost" data-pay-print="${esc(p.id)}" title="ভাউচার প্রিন্ট">🖨️</button>
                    <button class="btn btn-sm btn-danger-soft" data-pay-del="${esc(p.id)}" title="মুছুন">🗑️</button>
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
 * রানিং ব্যালেন্স হিসাব করা (পুরাতন থেকে নতুন ক্রমে)
 */
function calculateRunningBalances(payments) {
  const sorted = [...payments].sort((a, b) => {
    return new Date(a.date || a.createdAt || 0) - new Date(b.date || b.createdAt || 0);
  });

  const map = new Map();
  let cumulative = 0;
  sorted.forEach((p) => {
    const amt = Number(p.amount) || 0;
    if (p.type === "in") cumulative += amt;
    else cumulative -= amt;
    map.set(p.id, cumulative);
  });

  return map;
}

/**
 * খালি তালিকার এম্পটি স্টেট
 */
function emptyCashState(search, hasFilters) {
  if (search || hasFilters) {
    return `
      <div class="card" style="text-align:center;padding:48px 24px;border-radius:14px;background:var(--card);border:1px dashed var(--border)">
        <div style="font-size:42px;margin-bottom:12px">🔍</div>
        <h3 style="font-size:18px;font-weight:700;color:var(--text-main);margin-bottom:6px">কোনো লেনদেন মেলেনি</h3>
        <p style="font-size:13.5px;color:var(--text-muted);max-width:380px;margin:0 auto 18px">
          আপনার নির্বাচিত সময় বা ফিল্টারের সাথে কোনো জমা/খরচ পাওয়া যায়নি। ফিল্টার রিসেট করে পুনরায় দেখুন।
        </p>
        <button class="btn btn-primary" id="btnEmptyResetCash" style="margin:0 auto">🔄 ফিল্টার রিসেট করুন</button>
      </div>
    `;
  }
  return emptyState({
    emoji: "💰",
    title: "কোনো লেনদেন নেই",
    text: "নতুন জমা বা খরচ যোগ করুন। অর্ডারের অগ্রিম ও বকেয়া নিজে থেকেই এখানে রেকর্ড হয়ে যায়।",
    action: `<button class="btn btn-primary" data-new-payment style="margin-top:12px">➕ জমা / খরচ যোগ করুন</button>`
  });
}

/**
 * ফিল্টার অনুযায়ী পেমেন্ট লিস্ট বাছাই
 */
export function filterPayments(payments, rangeOrOptions) {
  let range = "this_month";
  let type = "all";
  let category = "all";
  let method = "all";
  let search = "";
  let startDate = "";
  let endDate = "";

  if (typeof rangeOrOptions === "object" && rangeOrOptions !== null) {
    range = rangeOrOptions.range || "this_month";
    type = rangeOrOptions.type || "all";
    category = rangeOrOptions.category || "all";
    method = rangeOrOptions.method || "all";
    search = rangeOrOptions.search || "";
    startDate = rangeOrOptions.startDate || "";
    endDate = rangeOrOptions.endDate || "";
  } else if (typeof rangeOrOptions === "string") {
    range = rangeOrOptions === "month" ? "this_month" : rangeOrOptions;
  }

  let rows = [...payments];
  const now = new Date();
  const todayStr = toInputDate(now);

  // ১. সময় ভিত্তিক ফিল্টারিং
  if (range === "today") {
    rows = rows.filter((p) => toInputDate(p.date || p.createdAt) === todayStr);
  } else if (range === "yesterday") {
    const yest = new Date(now);
    yest.setDate(yest.getDate() - 1);
    const yestStr = toInputDate(yest);
    rows = rows.filter((p) => toInputDate(p.date || p.createdAt) === yestStr);
  } else if (range === "this_week") {
    const startOfWeek = new Date(now);
    startOfWeek.setDate(startOfWeek.getDate() - 6);
    startOfWeek.setHours(0, 0, 0, 0);
    rows = rows.filter((p) => new Date(p.date || p.createdAt) >= startOfWeek);
  } else if (range === "this_month" || range === "month") {
    const mk = monthKey(now);
    rows = rows.filter((p) => monthKey(p.date || p.createdAt) === mk);
  } else if (range === "last_month") {
    const lastMonthDate = new Date(now.getFullYear(), now.getMonth() - 1, 1);
    const lastMk = monthKey(lastMonthDate);
    rows = rows.filter((p) => monthKey(p.date || p.createdAt) === lastMk);
  } else if (range === "custom" && (startDate || endDate)) {
    rows = rows.filter((p) => {
      const pDate = toInputDate(p.date || p.createdAt);
      if (startDate && pDate < startDate) return false;
      if (endDate && pDate > endDate) return false;
      return true;
    });
  }

  // ২. ধরন ভিত্তিক ফিল্টার (জমা / খরচ)
  if (type === "in" || type === "out") {
    rows = rows.filter((p) => p.type === type);
  }

  // ৩. খাত ভিত্তিক ফিল্টার
  if (category && category !== "all") {
    rows = rows.filter((p) => p.category === category);
  }

  // ৪. মাধ্যম ভিত্তিক ফিল্টার
  if (method && method !== "all") {
    rows = rows.filter((p) => p.method === method);
  }

  // ৫. সার্চ ফিল্টার
  const q = String(search || "").trim().toLowerCase();
  if (q) {
    rows = rows.filter((p) => {
      const hay = `${p.category || ""} ${p.customerName || ""} ${p.orderNo || ""} ${p.note || ""} ${p.method || ""}`.toLowerCase();
      return hay.includes(q);
    });
  }

  // নতুন লেনদেন আগে দেখানো
  return rows.sort((a, b) => new Date(b.date || b.createdAt || 0) - new Date(a.date || a.createdAt || 0));
}

/**
 * নির্দিষ্ট লেনদেনের বিস্তারিত মডাল
 */
export function showPaymentInfo(p, cur, runningBal) {
  if (!p) return;
  const isIncome = p.type === "in";
  sheet({
    title: isIncome ? "জমা লেনদেনের বিস্তারিত" : "খরচ লেনদেনের বিস্তারিত",
    body: `
      <div class="card" style="padding:16px">
        <div style="display:flex;align-items:center;gap:12px;margin-bottom:14px;padding-bottom:12px;border-bottom:1px solid #e2e8f0">
          <div class="cash-tx-icon-box ${isIncome ? "income" : "expense"}" style="width:48px;height:48px;font-size:22px">
            ${isIncome ? "⬇" : "⬆"}
          </div>
          <div>
            <div style="font-size:18px;font-weight:800;color:${isIncome ? "#059669" : "#dc2626"}">
              ${isIncome ? "+" : "-"}${money(p.amount, cur)}
            </div>
            <div style="font-size:12.5px;color:#64748b">${isIncome ? "জমা আয়" : "ব্যবসায়িক খরচ"}</div>
          </div>
        </div>

        <div class="kv"><span>খাত / বিবরণ</span><strong>${esc(p.category)}</strong></div>
        <div class="kv"><span>তারিখ</span><strong>${formatDate(p.date || p.createdAt)}</strong></div>
        <div class="kv"><span>সময়</span><strong>${formatTime(p.date || p.createdAt)}</strong></div>
        <div class="kv"><span>পরিশোধের মাধ্যম</span><strong>${esc(p.method || "ক্যাশ")}</strong></div>
        ${p.customerName ? `<div class="kv"><span>সংশ্লিষ্ট ব্যক্তি / গ্রাহক</span><strong>${esc(p.customerName)}</strong></div>` : ""}
        ${p.orderNo ? `<div class="kv"><span>অর্ডার নং</span><strong>#${toBn(p.orderNo)}</strong></div>` : ""}
        ${p.note ? `<div class="kv"><span>নোট / মন্তব্য</span><strong>${esc(p.note)}</strong></div>` : ""}
        ${runningBal !== undefined ? `<div class="kv" style="border-top:1px dashed #cbd5e1;margin-top:8px;padding-top:8px"><span>ওই সময়ের হাতে জের</span><strong style="color:#0f766e;font-size:15px">${money(runningBal, cur)}</strong></div>` : ""}
      </div>
    `
  });
}

/**
 * একক লেনদেনের মানি রসিদ বা ভাউচার প্রিন্ট
 */
function printPaymentVoucher(p, cur, shopSettings) {
  const isIncome = p.type === "in";
  const title = isIncome ? "জমা ভাউচার / মানি রসিদ" : "খরচ ভাউচার / ডেবিট ভাউচার";
  const win = window.open("", "_blank");
  if (!win) {
    toast("পপআপ উইন্ডো ব্লক করা আছে। অনুমতি দিন।", "warn");
    return;
  }

  win.document.write(`
    <!DOCTYPE html>
    <html lang="bn">
    <head>
      <meta charset="UTF-8">
      <title>${title} #${toBn(p.orderNo || p.id || "")}</title>
      <style>
        body { font-family: 'Noto Sans Bengali', 'Hind Siliguri', sans-serif; padding: 24px; color: #0f172a; max-width: 440px; margin: 0 auto; }
        .voucher-box { border: 2px solid #b91c1c; border-radius: 12px; padding: 20px; background: #fff; }
        .head { text-align: center; border-bottom: 2px dashed #fecdd3; padding-bottom: 12px; margin-bottom: 14px; }
        .shop-name { font-size: 20px; font-weight: 800; color: #b91c1c; }
        .voucher-title { font-size: 13.5px; font-weight: 700; background: ${isIncome ? '#ecfdf5' : '#fef2f2'}; color: ${isIncome ? '#059669' : '#dc2626'}; display: inline-block; padding: 3px 12px; border-radius: 20px; margin-top: 6px; }
        .row { display: flex; justify-content: space-between; padding: 6px 0; border-bottom: 1px solid #f1f5f9; font-size: 13.5px; }
        .amount-row { font-size: 18px; font-weight: 800; color: ${isIncome ? '#059669' : '#dc2626'}; padding: 10px 0; border-top: 2px solid #b91c1c; border-bottom: 2px solid #b91c1c; margin: 12px 0; }
        .foot { display: flex; justify-content: space-between; margin-top: 36px; padding-top: 10px; font-size: 12px; }
        .sign { border-top: 1px dashed #64748b; padding-top: 4px; width: 120px; text-align: center; }
        @media print { .no-print { display: none; } }
      </style>
    </head>
    <body>
      <div class="voucher-box">
        <div class="head">
          <div class="shop-name">${esc(shopSettings?.shopName || "টেইলার্স শপ")}</div>
          <div style="font-size:12px;color:#64748b">${esc(shopSettings?.shopPhone || "")} · ${esc(shopSettings?.shopAddress || "")}</div>
          <div class="voucher-title">${title}</div>
        </div>
        <div class="row"><span>তারিখ ও সময়:</span><strong>${formatDate(p.date || p.createdAt)} ${formatTime(p.date || p.createdAt)}</strong></div>
        <div class="row"><span>খাত / বিবরণ:</span><strong>${esc(p.category)}</strong></div>
        <div class="row"><span>পরিশোধের মাধ্যম:</span><strong>${esc(p.method || "ক্যাশ")}</strong></div>
        ${p.customerName ? `<div class="row"><span>গ্রাহক / সংশ্লিষ্ট ব্যক্তি:</span><strong>${esc(p.customerName)}</strong></div>` : ""}
        ${p.orderNo ? `<div class="row"><span>অর্ডার নং:</span><strong>#${toBn(p.orderNo)}</strong></div>` : ""}
        ${p.note ? `<div class="row"><span>নোট:</span><span>${esc(p.note)}</span></div>` : ""}
        <div class="row amount-row">
          <span>টাকার পরিমাণ:</span>
          <span>${money(p.amount, cur)}</span>
        </div>
        <div class="foot">
          <div class="sign">প্রদানকারী / গ্রাহক</div>
          <div class="sign">ক্যাশিয়ার / দোকানদার</div>
        </div>
      </div>
      <script>window.onload = function() { window.print(); };</script>
    </body>
    </html>
  `);
  win.document.close();
}

/**
 * ক্যাশ খাতার সম্পূর্ণ শিট প্রিন্ট
 */
function printCashbookSheet(payments, cur, shopSettings, range) {
  const win = window.open("", "_blank");
  if (!win) {
    toast("পপআপ উইন্ডো ব্লক করা আছে। অনুমতি দিন।", "warn");
    return;
  }

  const tin = payments.filter((p) => p.type === "in").reduce((s, p) => s + (Number(p.amount) || 0), 0);
  const tout = payments.filter((p) => p.type === "out").reduce((s, p) => s + (Number(p.amount) || 0), 0);
  const tnet = tin - tout;

  win.document.write(`
    <!DOCTYPE html>
    <html lang="bn">
    <head>
      <meta charset="UTF-8">
      <title>ক্যাশ খাতা বিবরণী - ${todayISO()}</title>
      <style>
        body { font-family: 'Noto Sans Bengali', 'Hind Siliguri', sans-serif; padding: 24px; color: #0f172a; }
        .header { text-align: center; border-bottom: 2px solid #0f766e; padding-bottom: 12px; margin-bottom: 16px; }
        .shop-name { font-size: 24px; font-weight: 800; color: #0f766e; }
        .summary-box { display: flex; justify-content: space-between; background: #f8fafc; border: 1px solid #cbd5e1; border-radius: 8px; padding: 12px 16px; margin-bottom: 16px; font-size: 14px; }
        table { width: 100%; border-collapse: collapse; font-size: 13px; }
        th, td { border: 1px solid #cbd5e1; padding: 8px 10px; text-align: left; }
        th { background: #f1f5f9; font-weight: 700; }
        .num { text-align: right; }
        .income { color: #059669; font-weight: 700; }
        .expense { color: #dc2626; font-weight: 700; }
      </style>
    </head>
    <body>
      <div class="header">
        <div class="shop-name">${esc(shopSettings?.shopName || "টেইলার্স শপ")}</div>
        <div style="font-size:13px;color:#64748b">${esc(shopSettings?.shopPhone || "")} · ${esc(shopSettings?.shopAddress || "")}</div>
        <h3 style="margin:8px 0 0">দৈনিক ক্যাশ খাতা ও লেনদেন বিবরণী</h3>
        <div style="font-size:12px;color:#64748b">প্রিন্টের তারিখ: ${formatDate(new Date())}</div>
      </div>

      <div class="summary-box">
        <div>মোট জমা: <strong class="income">+${money(tin, cur)}</strong></div>
        <div>মোট খরচ: <strong class="expense">-${money(tout, cur)}</strong></div>
        <div>নিট উদ্বৃত্ত: <strong>${money(tnet, cur)}</strong></div>
        <div>মোট লেনদেন: <strong>${toBn(payments.length)}টি</strong></div>
      </div>

      <table>
        <thead>
          <tr>
            <th style="width:30px;text-align:center">#</th>
            <th>তারিখ ও সময়</th>
            <th>খাত / বিবরণ</th>
            <th>মাধ্যম</th>
            <th>ব্যক্তি / অর্ডার</th>
            <th class="num">জমা (+)</th>
            <th class="num">খরচ (-)</th>
            <th>নোট</th>
          </tr>
        </thead>
        <tbody>
          ${payments.map((p, idx) => `
            <tr>
              <td style="text-align:center">${toBn(idx + 1)}</td>
              <td>${formatDate(p.date || p.createdAt)} ${formatTime(p.date || p.createdAt)}</td>
              <td><b>${esc(p.category)}</b></td>
              <td>${esc(p.method || "ক্যাশ")}</td>
              <td>${esc(p.customerName || (p.orderNo ? `#${p.orderNo}` : "—"))}</td>
              <td class="num income">${p.type === "in" ? money(p.amount, cur) : "—"}</td>
              <td class="num expense">${p.type === "out" ? money(p.amount, cur) : "—"}</td>
              <td>${esc(p.note || "")}</td>
            </tr>
          `).join("")}
        </tbody>
      </table>
      <script>window.onload = function() { window.print(); };</script>
    </body>
    </html>
  `);
  win.document.close();
}

/**
 * এক্সেল / CSV ডাউনলোড (UTF-8 BOM সহ বাংলা অক্ষরের নিরাপত্তা)
 */
function exportCashbookCSV(payments, balanceMap, cur) {
  const headers = ["ক্রমিক", "তারিখ ও সময়", "ধরন", "খাত / বিবরণ", "মাধ্যম", "সংশ্লিষ্ট ব্যক্তি / গ্রাহক", "অর্ডার নং", "জমা", "খরচ", "হাতে জের", "নোট"];
  const rows = payments.map((p, idx) => {
    const isIncome = p.type === "in";
    const runBal = balanceMap.get(p.id) ?? "";
    return [
      idx + 1,
      `${formatDate(p.date || p.createdAt)} ${formatTime(p.date || p.createdAt)}`,
      isIncome ? "জমা" : "খরচ",
      p.category || "",
      p.method || "ক্যাশ",
      p.customerName || "",
      p.orderNo ? `#${p.orderNo}` : "",
      isIncome ? p.amount : 0,
      !isIncome ? p.amount : 0,
      runBal,
      (p.note || "").replace(/"/g, '""')
    ];
  });

  const csvContent = "\uFEFF" + [
    headers.join(","),
    ...rows.map((row) => row.map((v) => `"${v}"`).join(","))
  ].join("\r\n");

  const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `cashbook_${todayISO()}.csv`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
  toast("ক্যাশ খাতা CSV ডাউনলোড শুরু হয়েছে ✅");
}

/**
 * রেঞ্জ টেক্সট লেবেল হেল্পার
 */
function getRangeLabel(range, startDate, endDate) {
  switch (range) {
    case "today": return "আজ";
    case "yesterday": return "গতকাল";
    case "this_week": return "এই সপ্তাহ";
    case "this_month":
    case "month": return "এই মাস";
    case "last_month": return "গত মাস";
    case "all": return "শুরু থেকে";
    case "custom":
      if (startDate && endDate) return `${formatDate(startDate)} - ${formatDate(endDate)}`;
      if (startDate) return `${formatDate(startDate)} থেকে`;
      if (endDate) return `${formatDate(endDate)} পর্যন্ত`;
      return "কাস্টম সময়";
    default: return "এই মাস";
  }
}
