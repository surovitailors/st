/* =============================================================
   ভিউ: কাস্টমার — তালিকা, বিস্তারিত, ফর্ম
   ============================================================= */

import { money, toBn, toEn, esc, avatarColor, formatPhone, normalizePhone, num } from "../utils.js";
import { orderDue, saveCustomer, deleteCustomer, listOrders } from "../store.js";
import {
  sheet, toast, confirmDelete, avatarHtml, emptyState, phoneActions,
  statusPill, duePill, dialog, busy, guardAction, bindLongPressSelect, registerBulkShortcuts
} from "../ui.js";
import { MEASUREMENTS } from "./orders-list.js";
import { openOrderForm } from "./order-form.js";
import { openSmsComposerModal } from "../sms.js";

let custSelecting = false;
const selectedCustIds = new Set();

export async function renderCustomers(root, ctx, params = {}) {
  const cur = ctx.state.settings.currency || "৳";
  const { customers, orders } = ctx.state.data;
  const search = params.q ?? ctx.state.customerQuery ?? "";
  ctx.state.customerQuery = search;

  const rows = filterCustomers(customers, search);
  const withStats = rows.map((c) => {
    const mine = orders.filter((o) => o.customerId === c.id || normalizePhone(o.customerPhone) === normalizePhone(c.phone));
    const due = mine.reduce((s, o) => s + (o.status === "cancelled" ? 0 : orderDue(o)), 0);
    const active = mine.filter((o) => o.status !== "delivered" && o.status !== "cancelled").length;
    const orderNos = mine.map((o) => o.orderNo).filter(Boolean).sort((a, b) => Number(b) - Number(a));
    return { ...c, _orders: mine.length, _active: active, _due: due, _orderNos: orderNos };
  });

  root.innerHTML = `
    <div class="page-head">
      <div>
        <div class="page-title">কাস্টমার</div>
        <div class="page-sub" id="custCount">${toBn(withStats.length)} জন কাস্টমার</div>
      </div>
      <div style="display:flex;gap:8px;align-items:center">
        <button class="btn btn-sm ${custSelecting ? "btn-primary" : "btn-soft"}" id="btnCustSelectMode" title="চেপে ধরেও সিলেক্ট করতে পারবেন">
          ${custSelecting ? "✕ বাতিল" : "☑️ সিলেক্ট"}
        </button>
        <button class="btn btn-sm" data-new-customer>➕ নতুন</button>
      </div>
    </div>

    <div class="search">
      <input class="input" id="custSearch" type="search" placeholder="নাম বা মোবাইল নম্বর দিয়ে খুঁজুন…" value="${esc(search)}" />
    </div>

    ${custSelecting ? `
      <div class="bulk-select-strip">
        <div style="display:flex;align-items:center;gap:10px">
          <button class="btn btn-sm btn-soft" id="btnCustSelectAll">
            ${withStats.length > 0 && withStats.every((c) => selectedCustIds.has(c.id)) ? "সব বাতিল করুন" : `সব সিলেক্ট (${toBn(withStats.length)})`}
          </button>
          <span class="tiny muted">নির্বাচিত: <b>${toBn(selectedCustIds.size)}</b> জন</span>
        </div>
        <span class="tiny muted">💡 কার্ডে ট্যাপ বা চেপে ধরে সিলেক্ট করুন</span>
      </div>
    ` : `<div class="tiny muted" style="margin:-6px 0 8px 2px">💡 একাধিক সিলেক্ট করতে যেকোনো কাস্টমার কার্ড চেপে ধরুন (Long press)</div>`}

    <div class="list grid" id="custList">${custListHtml(withStats, cur, search)}</div>

    ${custSelecting && selectedCustIds.size > 0 ? `
      <div class="bulk-bar" id="custBulkBar">
        <div class="count-info">
          <span>☑️</span>
          <span>${toBn(selectedCustIds.size)} জন কাস্টমার নির্বাচিত</span>
        </div>
        <div class="actions">
          <button class="btn btn-sm btn-primary" id="btnCustBulkSms" style="background:#D92338;border-color:#D92338">📱 বাল্ক SMS</button>
          <button class="btn btn-sm btn-danger" id="btnCustBulkDelete">🗑️ নির্বাচিত মুছুন</button>
          <button class="btn btn-sm btn-ghost" id="btnCustBulkCancel" style="color:#fff" title="বাতিল">✕</button>
        </div>
      </div>
    ` : ""}
  `;

  root.querySelectorAll("[data-new-customer]").forEach((b) =>
    b.addEventListener("click", () => openCustomerForm(ctx))
  );

  root.querySelector("#btnCustSelectMode")?.addEventListener("click", () => {
    custSelecting = !custSelecting;
    if (!custSelecting) selectedCustIds.clear();
    renderCustomers(root, ctx, params);
  });

  root.querySelector("#btnCustSelectAll")?.addEventListener("click", () => {
    const visible = filterCustomers(customers, ctx.state.customerQuery || "");
    const allChecked = visible.length > 0 && visible.every((c) => selectedCustIds.has(c.id));
    visible.forEach((c) => {
      if (allChecked) selectedCustIds.delete(c.id);
      else selectedCustIds.add(c.id);
    });
    renderCustomers(root, ctx, params);
  });

  root.querySelector("#btnCustBulkCancel")?.addEventListener("click", () => {
    custSelecting = false;
    selectedCustIds.clear();
    renderCustomers(root, ctx, params);
  });

  root.querySelector("#btnCustBulkSms")?.addEventListener("click", () => {
    const sel = withStats.filter((c) => selectedCustIds.has(c.id));
    if (!sel.length) return;
    const recipientsList = sel.map((c) => ({
      phone: c.phone,
      name: c.name,
      type: "customer",
      vars: {
        customerName: c.name,
        due: money(c._due || 0, cur),
        orderRef: ""
      }
    }));
    openSmsComposerModal(ctx, {
      recipientsList,
      defaultCategory: sel.some((c) => c._due > 0) ? "due_reminder" : "custom"
    });
  });

  const bulkCustDelBtn = root.querySelector("#btnCustBulkDelete");
  bulkCustDelBtn?.addEventListener("click", () => guardAction(bulkCustDelBtn, async () => {
    const ids = Array.from(selectedCustIds);
    if (!ids.length) return;
    const ok = await confirmDelete(`নির্বাচিত ${toBn(ids.length)} জন কাস্টমার`);
    if (!ok) return;
    for (const id of ids) {
      await deleteCustomer(id);
    }
    toast(`${toBn(ids.length)} জন কাস্টমার মুছে ফেলা হয়েছে ✅`);
    custSelecting = false;
    selectedCustIds.clear();
    await ctx.refresh();
  }));

  const input = root.querySelector("#custSearch");
  input?.addEventListener("input", () => {
    const q = input.value.trim();
    ctx.state.customerQuery = q;
    const filtered = filterCustomers(customers, q).map((c) => withStats.find((w) => w.id === c.id)).filter(Boolean);
    root.querySelector("#custList").innerHTML = custListHtml(filtered, cur, q);
    root.querySelector("#custCount").textContent = `${toBn(filtered.length)} জন কাস্টমার`;
    bindCustomerCards(root, ctx, params);
  });

  bindCustomerCards(root, ctx, params);

  registerBulkShortcuts(root, {
    onSelectAll: () => {
      const ids = Array.from(root.querySelectorAll("[data-customer]")).map((el) => el.dataset.customer).filter(Boolean);
      if (!ids.length) return;
      custSelecting = true;
      const allChecked = ids.every((id) => selectedCustIds.has(id));
      ids.forEach((id) => {
        if (allChecked) selectedCustIds.delete(id);
        else selectedCustIds.add(id);
      });
      renderCustomers(root, ctx, params);
    },
    onEscape: () => {
      if (!custSelecting) return false;
      custSelecting = false;
      selectedCustIds.clear();
      renderCustomers(root, ctx, params);
      return true;
    }
  });
}

function filterCustomers(customers, search) {
  const rawQ = String(search || "").trim();
  if (!rawQ) return [...customers].sort((a, b) => String(a.name).localeCompare(String(b.name), "bn"));

  const qLower = rawQ.toLowerCase();
  const qDigits = toEn(rawQ).replace(/[^0-9]/g, "");

  return customers
    .filter((c) => {
      // ফোন নাম্বার ম্যাচ (বাংলা ও ইংরেজি সংখ্যা)
      const rawPhone = String(c.phone || "");
      const phoneDigits = toEn(rawPhone).replace(/[^0-9]/g, "");
      if (qDigits && qDigits.length >= 2 && phoneDigits.includes(qDigits)) {
        return true;
      }

      // টেক্সট ম্যাচ (নাম, ফোন, ঠিকানা)
      const hay = `${c.name || ""} ${c.phone || ""} ${c.address || ""}`.toLowerCase();
      if (hay.includes(qLower)) return true;

      return false;
    })
    .sort((a, b) => String(a.name).localeCompare(String(b.name), "bn"));
}

function custListHtml(rows, cur, search) {
  if (!rows.length) {
    return emptyState({
      emoji: search ? "🔍" : "👥",
      title: search ? "কিছু পাওয়া যায়নি" : "এখনো কোনো কাস্টমার নেই",
      text: search ? "অন্য নাম বা নম্বর দিয়ে খুঁজুন।" : "অর্ডার যোগ করলেই কাস্টমার নিজে থেকে তৈরি হবে।"
    });
  }
  return rows
    .map(
      (c) => {
        const isSel = selectedCustIds.has(c.id);
        return `
    <div class="item customer-card ${isSel ? "bulk-selected" : ""}" data-customer="${esc(c.id)}" role="button" tabindex="0">
      ${custSelecting ? `<input type="checkbox" class="bulk-checkbox cust-chk" data-cust-chk="${esc(c.id)}" ${isSel ? "checked" : ""} />` : ""}
      ${avatarHtml(c.name, avatarColor(c.name))}
      <div class="item-main">
        <div class="item-title">${esc(c.name)}</div>
        <div class="item-sub">${formatPhone(c.phone)}${c.address ? ` · ${esc(c.address)}` : ""}</div>
        <div class="item-meta">
          <span class="pill pill-teal">${toBn(c._orders)} টি অর্ডার</span>
          ${c._active ? `<span class="pill pill-warn">${toBn(c._active)} চলমান</span>` : ""}
          ${c._due > 0 ? `<span class="pill pill-danger">বাকি ${money(c._due, cur)}</span>` : ""}
          ${Array.isArray(c.savedDresses) && c.savedDresses.length ? `<span class="pill" style="font-size:10.5px">📏 ${toBn(c.savedDresses.length)}টি মাপ</span>` : ""}
        </div>
        ${c._orderNos?.length ? `
          <div class="item-meta" style="margin-top:4px">
            ${c._orderNos.slice(0, 6).map((no) => `<span class="order-card-no" style="margin-top:0">#${toBn(no)}</span>`).join("")}
            ${c._orderNos.length > 6 ? `<span class="tiny muted">+${toBn(c._orderNos.length - 6)}টি</span>` : ""}
          </div>
        ` : ""}
      </div>
      <div class="item-right"><span class="tiny muted">${custSelecting ? "" : "বিস্তারিত ›"}</span></div>
    </div>`;
      }
    )
    .join("");
}

function bindCustomerCards(root, ctx, params = {}) {
  root.querySelectorAll(".cust-chk").forEach((chk) => {
    chk.addEventListener("click", (e) => {
      e.stopPropagation();
      const id = chk.dataset.custChk;
      if (chk.checked) selectedCustIds.add(id);
      else selectedCustIds.delete(id);
      renderCustomers(root, ctx, params);
    });
  });

  bindLongPressSelect(root.querySelectorAll("[data-customer]"), {
    getId: (el) => el.dataset.customer,
    isSelecting: () => custSelecting,
    onLongPress: (id) => {
      custSelecting = true;
      if (selectedCustIds.has(id)) selectedCustIds.delete(id);
      else selectedCustIds.add(id);
      renderCustomers(root, ctx, params);
    },
    onTapWhenSelecting: (id) => {
      if (selectedCustIds.has(id)) selectedCustIds.delete(id);
      else selectedCustIds.add(id);
      renderCustomers(root, ctx, params);
    },
    onTapNormal: (id) => openCustomerSheet(ctx, id)
  });
}

// ------------------------------------------------------------
//  কাস্টমারের বিস্তারিত
// ------------------------------------------------------------

export async function openCustomerSheet(ctx, customerId) {
  const customer = ctx.state.data.customers.find((c) => c.id === customerId);
  if (!customer) {
    toast("কাস্টমার পাওয়া যায়নি", "err");
    return;
  }
  const cur = ctx.state.settings.currency || "৳";
  const orders = (await listOrders()).filter(
    (o) => o.customerId === customer.id || normalizePhone(o.customerPhone) === normalizePhone(customer.phone)
  );
  const due = orders.reduce((s, o) => s + (o.status === "cancelled" ? 0 : orderDue(o)), 0);
  const meas = customer.measurements || {};

  const body = `
    <div class="card">
      <div style="display:flex;gap:12px;align-items:center">
        ${avatarHtml(customer.name, avatarColor(customer.name))}
        <div style="flex:1;min-width:0">
          <div class="item-title" style="font-size:17px">${esc(customer.name)}</div>
          <div class="item-sub">${formatPhone(customer.phone)}</div>
          ${customer.address ? `<div class="tiny muted">${esc(customer.address)}</div>` : ""}
        </div>
      </div>
      <div class="btn-row" style="margin-top:12px">
        ${phoneActions(customer.phone)}
        ${customer.phone ? `<button class="btn btn-soft btn-sm" id="btnCustSheetSms" style="color:#0f766e;font-weight:700">📱 SMS</button>` : ""}
        <button class="btn btn-soft btn-sm" data-new-order>➕ অর্ডার</button>
      </div>
    </div>

    <div class="stat-grid" style="margin-top:12px">
      <div class="stat"><div class="ico">🧾</div><div><div class="val">${toBn(orders.length)}</div><div class="lbl">মোট অর্ডার</div></div></div>
      <div class="stat ${due > 0 ? "danger" : "ok"}"><div class="ico">💰</div><div><div class="val">${money(due, cur)}</div><div class="lbl">মোট বাকি</div></div></div>
    </div>

    ${Object.keys(meas).length ? `
      <div class="card" style="margin-top:12px">
        <div class="card-title" style="margin-bottom:10px">সংরক্ষিত মাপ</div>
        <div class="meas-grid">
          ${MEASUREMENTS.filter((m) => meas[m.key]).map((m) => `<div class="meas"><b>${esc(m.label)}</b><i>${toBn(meas[m.key])}"</i></div>`).join("")}
        </div>
      </div>` : ""}

    ${customer.note ? `<div class="card" style="margin-top:12px"><div class="card-title">নোট</div><p class="tiny">${esc(customer.note)}</p></div>` : ""}

    <div class="section-title">অর্ডারের ইতিহাস</div>
    <div class="list">
      ${orders.length
      ? orders.map((o) => `
          <div class="item" data-order="${esc(o.id)}" role="button" tabindex="0">
            <div class="item-main">
              <div class="item-title">${esc(o.items)} <span class="no">#${toBn(o.orderNo || "")}</span></div>
              <div class="item-sub">${toBn(o.quantity || 1)} পিস · ${money(o.total, cur)}</div>
              <div class="item-meta">${statusPill(o.status)} ${duePill(o)}</div>
            </div>
            <div class="item-right"><span class="tiny muted">বিস্তারিত ›</span></div>
          </div>`).join("")
      : `<p class="tiny muted">এখনো কোনো অর্ডার নেই।</p>`}
    </div>
  `;

  const foot = `
    <button class="btn btn-soft" data-edit>✏️ এডিট</button>
    <button class="btn btn-danger-soft btn-icon" data-del title="মুছুন">🗑️</button>`;

  const api = sheet({ title: "কাস্টমারের হিসাব", body, foot });

  api.el.querySelector("[data-new-order]")?.addEventListener("click", () => {
    api.close();
    openOrderForm(ctx, null, { phone: customer.phone, name: customer.name });
  });

  api.el.querySelector("#btnCustSheetSms")?.addEventListener("click", () => {
    openSmsComposerModal(ctx, {
      phone: customer.phone,
      recipientName: customer.name,
      recipientType: "customer",
      defaultCategory: due > 0 ? "due_reminder" : "custom",
      vars: { customerName: customer.name, due: money(due, cur), orderRef: "" }
    });
  });

  api.el.querySelector("[data-edit]")?.addEventListener("click", () => {
    api.close();
    openCustomerForm(ctx, customer);
  });

  api.el.querySelector("[data-del]")?.addEventListener("click", async () => {
    const ok = await confirmDelete(customer.name);
    if (!ok) return;
    try {
      await deleteCustomer(customer.id);
      api.close();
      toast("কাস্টমার মুছে ফেলা হয়েছে");
      await ctx.refresh();
    } catch (err) {
      toast(err?.message || "মুছে ফেলা যায়নি", "err");
    }
  });

  api.el.querySelectorAll("[data-order]").forEach((el) =>
    el.addEventListener("click", () => {
      api.close();
      ctx.openOrderSheet(el.dataset.order);
    })
  );
}

// ------------------------------------------------------------
//  কাস্টমার ফর্ম (নতুন / এডিট)
// ------------------------------------------------------------

export function openCustomerForm(ctx, customer = null) {
  return openOrderForm(ctx, null, {
    customerProfileOnly: true,
    customer
  });
}


