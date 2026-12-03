/* =============================================================
   ভিউ: ড্যাশবোর্ড — আজকের হিসাব এক নজরে (আধুনিক SaaS রিডিজাইন)
   ============================================================= */

import { money, toBn, formatDate, dateLabel, avatarColor, esc } from "../utils.js";
import { dashboardStats, orderDue, getCurrentUser } from "../store.js";
import { getUserPermissions } from "../config.js";
import { statusPill, deliveryPill, duePill, avatarHtml, emptyState } from "../ui.js";
import { openBatchKarigorDailyEntryModal } from "./karigor.js";

/**
 * @param {HTMLElement} root
 * @param {{state:object, refresh:Function, navigate:Function}} ctx
 */
export async function renderDashboard(root, ctx) {
  const { orders, customers, payments } = ctx.state.data;
  const settings = ctx.state.settings;
  const currentUser = getCurrentUser();
  const perms = getUserPermissions(currentUser);
  const st = dashboardStats({ orders, customers, payments });
  const cur = settings.currency || "৳";

  const recentOrders = [...orders]
    .sort((a, b) => new Date(b.createdAt || b.orderDate) - new Date(a.createdAt || a.orderDate))
    .slice(0, 5);

  const dueOrders = orders
    .filter((o) => o.status !== "delivered" && o.status !== "cancelled" && orderDue(o) > 0)
    .sort((a, b) => orderDue(b) - orderDue(a))
    .slice(0, 5);

  root.innerHTML = `
    <!-- পেজ হেডার ও দ্রুত কাজ (Quick Actions) -->
    <div class="dashboard-header-row">
      <div>
        <h1 class="page-title">আজকের হিসাব</h1>
        <div class="page-sub" style="display:flex;align-items:center;gap:6px">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect width="18" height="18" x="3" y="4" rx="2" ry="2"/><line x1="16" x2="16" y1="2" y2="6"/><line x1="8" x2="8" y1="2" y2="6"/><line x1="3" x2="21" y1="10" y2="10"/></svg>
          <span>${esc(formatDate(new Date(), { weekday: true }))}</span>
        </div>
      </div>
      <div class="quick-actions-bar">
        ${perms.canCreateOrders ? `
        <button class="btn btn-primary" data-new-order>
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>
          নতুন অর্ডার
        </button>
        ` : ""}
        ${perms.canAccessCash ? `
        <button class="btn btn-outline" data-new-payment>
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect width="20" height="14" x="2" y="5" rx="2"/><line x1="2" x2="22" y1="10" y2="10"/></svg>
          জমা/খরচ
        </button>
        ` : ""}
        ${perms.canAccessKarigor ? `
        <button class="btn btn-outline" data-batch-karigor style="border-color:#0f766e;color:#0f766e;font-weight:700" title="সকল কারিগরের দৈনিক কাজ ও জমার হিসাব একসাথেই এন্ট্রি করুন">
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="6" cy="6" r="3"/><circle cx="6" cy="18" r="3"/><line x1="20" y1="4" x2="8.12" y2="15.88"/><line x1="14.47" y1="14.48" x2="20" y2="20"/><line x1="8.12" y1="8.12" x2="12" y2="12"/></svg>
          কারিগরদের দৈনিক হিসাব
        </button>
        ` : ""}
        <button class="btn btn-outline" data-new-customer>
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><line x1="19" y1="8" x2="19" y2="14"/><line x1="22" y1="11" x2="16" y2="11"/></svg>
          নতুন কাস্টমার
        </button>
      </div>
    </div>

    ${perms.canAccessCash ? `
    <!-- আর্থিক সারসংক্ষেপ (Financial Summary Card) -->
    <section class="financial-summary-card">
      <div class="fin-main-box ${st.cashBalance < 0 ? 'fin-neg' : 'fin-pos'}">
        <div class="fin-main-label">
          <span class="fin-icon-wrap">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect width="20" height="14" x="2" y="5" rx="2"/><line x1="2" x2="22" y1="10" y2="10"/></svg>
          </span>
          <span>বর্তমান ক্যাশ ব্যালেন্স</span>
          <span class="fin-status-pill ${st.cashBalance < 0 ? 'pill-danger' : 'pill-green'}">
            ${st.cashBalance < 0 ? 'ঘাটতি / ঋণাত্মক' : 'হাতে আছে'}
          </span>
        </div>
        <div class="fin-main-value">${money(st.cashBalance, cur)}</div>
        <div class="fin-main-note">দোকানের বর্তমান নগদ ক্যাশ ড্রয়ার হিসাব</div>
      </div>

      <div class="fin-supporting-grid">
        <div class="fin-sub-card fin-income">
          <div class="fin-sub-header">
            <span class="fin-sub-label">মোট জমা</span>
            <div class="fin-sub-icon">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><line x1="12" y1="19" x2="12" y2="5"/><polyline points="5 12 12 5 19 12"/></svg>
            </div>
          </div>
          <div class="fin-sub-val">${money(st.cashIn, cur)}</div>
          <div class="fin-sub-hint">গৃহীত অগ্রিম ও পরিশোধ</div>
        </div>

        <div class="fin-sub-card fin-expense">
          <div class="fin-sub-header">
            <span class="fin-sub-label">মোট খরচ</span>
            <div class="fin-sub-icon">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><line x1="12" y1="5" x2="12" y2="19"/><polyline points="19 12 12 19 5 12"/></svg>
            </div>
          </div>
          <div class="fin-sub-val">${money(st.cashOut, cur)}</div>
          <div class="fin-sub-hint">দোকান খরচ ও কারিগর মজুরি</div>
        </div>

        <div class="fin-sub-card fin-due">
          <div class="fin-sub-header">
            <span class="fin-sub-label">মোট বাকি (কাস্টমার)</span>
            <div class="fin-sub-icon">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>
            </div>
          </div>
          <div class="fin-sub-val">${money(st.totalDue, cur)}</div>
          <div class="fin-sub-hint">অর্ডারের বকেয়া পাওনা</div>
        </div>
      </div>
    </section>
    ` : ""}

    <!-- পরিসংখ্যান কার্ডসমূহ (Statistics Cards) -->
    <div class="stat-grid">
      <div class="stat stat-active" data-go="orders" role="button" tabindex="0">
        <div class="ico">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/></svg>
        </div>
        <div>
          <div class="val">${toBn(st.activeOrders)}</div>
          <div class="lbl">চলমান অর্ডার</div>
        </div>
      </div>

      <div class="stat stat-new" data-go="orders?filter=today" role="button" tabindex="0">
        <div class="ico">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></svg>
        </div>
        <div>
          <div class="val">${toBn(st.newOrdersToday)}</div>
          <div class="lbl">আজকের নতুন</div>
        </div>
      </div>

      <div class="stat stat-due-today" data-go="orders?filter=dueToday" role="button" tabindex="0">
        <div class="ico">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>
        </div>
        <div>
          <div class="val">${toBn(st.dueTodayOrders)}</div>
          <div class="lbl">আজ ডেলিভারি</div>
        </div>
      </div>

      <div class="stat ${st.overdueOrders ? 'stat-overdue' : 'stat-ontime'}" data-go="orders?filter=overdue" role="button" tabindex="0">
        <div class="ico">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3Z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg>
        </div>
        <div>
          <div class="val">${toBn(st.overdueOrders)}</div>
          <div class="lbl">সময় পেরিয়েছে</div>
        </div>
      </div>
    </div>

    <!-- ড্যাশবোর্ড গ্রিড (৭০% সাম্প্রতিক অর্ডার / ৩০% বেশি যার বাকি) -->
    <div class="dashboard-columns">
      <!-- বাম কলাম (৭০%): সাম্প্রতিক অর্ডার -->
      <div>
        <div class="section-title">
          <span style="display:flex;align-items:center;gap:8px">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="16" y1="13" x2="8" y2="13"/></svg>
            সাম্প্রতিক অর্ডার
          </span>
          <button class="btn btn-sm btn-ghost" data-go="orders" style="font-weight:700;color:var(--primary)">
            সব দেখুন →
          </button>
        </div>
        <div class="list">
          ${recentOrders.length
            ? recentOrders.map((o) => orderRow(o, cur)).join("")
            : emptyState({ emoji: "🧾", title: "এখনো কোনো অর্ডার নেই", text: "উপরের ➕ নতুন অর্ডার বাটনে চেপে প্রথম অর্ডারটি যোগ করুন।" })}
        </div>
      </div>

      <!-- ডান কলাম (৩০%): বেশি যার বাকি -->
      <div>
        <div class="section-title">
          <span style="display:flex;align-items:center;gap:8px">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><path d="M16 8h-6a2 2 0 1 0 0 4h4a2 2 0 1 1 0 4H8"/><line x1="12" y1="6" x2="12" y2="8"/><line x1="12" y1="16" x2="12" y2="18"/></svg>
            বেশি যার বাকি
          </span>
          <button class="btn btn-sm btn-ghost" data-go="cash" style="font-weight:700;color:var(--primary)">
            ক্যাশ খাতা →
          </button>
        </div>
        <div class="list">
          ${dueOrders.length
            ? dueOrders.map((o) => dueOrderRow(o, cur)).join("")
            : emptyState({ emoji: "🎉", title: "সব টাকা উসুল হয়েছে", text: "কোনো কাস্টমারের বাকি নেই।" })}
        </div>
      </div>
    </div>
  `;

  // ইভেন্ট লিসেনার বাইন্ডিং
  root.querySelectorAll("[data-go]").forEach((el) =>
    el.addEventListener("click", () => ctx.navigate(el.dataset.go))
  );
  root.querySelector("[data-new-order]")?.addEventListener("click", () => ctx.openOrderForm());
  root.querySelector("[data-new-payment]")?.addEventListener("click", () => ctx.openPaymentForm());
  root.querySelector("[data-batch-karigor]")?.addEventListener("click", () => {
    openBatchKarigorDailyEntryModal(ctx, () => ctx.refresh?.());
  });
  root.querySelector("[data-new-customer]")?.addEventListener("click", () => ctx.openCustomerForm());
  root.querySelectorAll("[data-order]").forEach((el) =>
    el.addEventListener("click", () => ctx.openOrderSheet(el.dataset.order))
  );
}

/**
 * সাম্প্রতিক অর্ডার কার্ড (উন্নত হায়ারার্কি ও ভিজ্যুয়াল ব্যাজ)
 */
function orderRow(o, cur) {
  const total = Number(o.total || 0);
  const normItems = String(o.items || "").normalize("NFC");
  const hasSepPajama = /\+\s*(পায়জামা|পায়জামা|পাজামা)/.test(normItems);
  const isComboSet = !hasSepPajama && /(থ্রি[\s-]*পিস|টু[\s-]*পিস|৩\s*পিস|২\s*পিস)/.test(`${normItems} ${o.pieceType || ""}`);
  const unitLabel = isComboSet ? "সেট" : "পিস";

  return `
    <div class="order-card" data-order="${esc(o.id)}" role="button" tabindex="0">
      <div class="order-card-header">
        <div class="order-customer-info">
          ${avatarHtml(o.customerName, avatarColor(o.customerName), "avatar-sm")}
          <div style="min-width:0;flex:1">
            <div class="order-customer-name">${esc(o.customerName)}</div>
            <div class="order-no">অর্ডার #${toBn(o.orderNo || "")}</div>
          </div>
        </div>
        <div class="order-amount-box">
          <div class="order-amount">${money(total, cur)}</div>
          <div class="order-date">${dateLabel(o.orderDate || o.createdAt)}</div>
        </div>
      </div>

      <div class="order-card-body">
        <span class="order-items-badge">
          <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M20.38 3.46 16 2a4 4 0 0 1-8 0L3.62 3.46a2 2 0 0 0-1.34 2.23l.58 3.47a1 1 0 0 0 .99.84H6v10c0 1.1.9 2 2 2h8a2 2 0 0 0 2-2V10h2.15a1 1 0 0 0 .99-.84l.58-3.47a2 2 0 0 0-1.34-2.23z"/></svg>
          ${esc(o.items || "পোশাক")}
        </span>
        <span class="order-qty-pill">${toBn(o.quantity || 1)} ${unitLabel}</span>
        ${o.karigorName ? `<span class="order-karigor-pill">✂️ ${esc(o.karigorName)}</span>` : ""}
      </div>

      <div class="order-card-footer">
        <div class="order-status-group">
          ${statusPill(o.status)}
          ${deliveryPill(o)}
        </div>
        <div class="order-due-group">
          ${duePill(o)}
        </div>
      </div>
    </div>
  `;
}

/**
 * বেশি যার বাকি কার্ড (বকেয়া টাকার স্পষ্ট লাল রঙের ইন্ডিকেটরসহ)
 */
function dueOrderRow(o, cur) {
  const due = orderDue(o);
  const paid = Number(o.advance || 0);
  const total = Number(o.total || 0);

  return `
    <div class="due-order-item" data-order="${esc(o.id)}" role="button" tabindex="0">
      <div style="display:flex;align-items:center;gap:10px;min-width:0;flex:1">
        ${avatarHtml(o.customerName, avatarColor(o.customerName), "avatar-sm")}
        <div style="min-width:0;flex:1">
          <div class="item-title" style="margin-bottom:2px">
            <span style="font-weight:700;color:var(--text-main);white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${esc(o.customerName)}</span>
            <span class="no">#${toBn(o.orderNo || "")}</span>
          </div>
          <div class="item-sub" style="font-size:12px">
            <span>${esc(o.items || "পোশাক")}</span>
            <span>·</span>
            <span>${toBn(o.quantity || 1)} পিস</span>
          </div>
          <div style="font-size:11px;color:var(--text-muted);margin-top:2px">
            মোট: ${money(total, cur)} ${paid > 0 ? `· জমা: ${money(paid, cur)}` : ""}
          </div>
        </div>
      </div>
      <div class="item-right">
        <span class="amount" style="color:var(--danger);font-size:16px;font-weight:800">
          ${money(due, cur)}
        </span>
        <span class="pill pill-danger" style="font-size:10.5px;padding:2px 6px">বাকি</span>
      </div>
    </div>
  `;
}
