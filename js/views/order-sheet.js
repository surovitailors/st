/* =============================================================
   অর্ডার বিস্তারিত শিট — স্ট্যাটাস বদল, বাকি পরিশোধ, এডিট, ডিলিট
   ============================================================= */

import { money, toBn, esc, formatDate, formatTime, formatPhone, num, todayISO, toInputDate, formatDateShort } from "../utils.js";
import { ORDER_STATUSES, PAYMENT_METHODS, getUserPermissions, canUser } from "../config.js";
import { getOrder, orderDue, updateOrderStatus, deleteOrder, payOrderDue, listPayments, listKarigors, listKarigorTasks, completeKarigorTask, getCurrentUser } from "../store.js";
import { sheet, dialog, confirmDelete, toast, statusPill, phoneActions, busy, guardAction } from "../ui.js";
import { MEASUREMENTS } from "./orders-list.js";
import { openOrderForm } from "./order-form.js";
import { printOrderReceipt } from "./print-receipt.js";
import { printKarigorSlips } from "./karigor-slip.js";
import { openAssignTaskModal, DEFAULT_WORK_RATES } from "./karigor.js";
import { openDeliveryModal } from "./delivery-modal.js";
import { openSmsComposerModal, buildOrderVars, triggerKarigorAssignSms, triggerOrderStatusSms } from "../sms.js";

/** হিস্ট্রিতে নির্দিষ্ট ধাপ কখন হয়েছে */
function statusTime(history, statusId) {
  const rows = Array.isArray(history) ? history : [];
  for (let i = rows.length - 1; i >= 0; i--) {
    if (rows[i]?.status === statusId) return rows[i].at;
  }
  return null;
}

/** অর্ডারের বিস্তারিত শিট খোলা */
export async function openOrderSheet(ctx, orderId) {
  const order = (await getOrder(orderId)) || ctx.state.data.orders.find((o) => o.id === orderId);
  if (!order) {
    toast("অর্ডারটি পাওয়া যায়নি।", "err");
    return;
  }
  const cur = ctx.state.settings.currency || "৳";
  const due = orderDue(order);
  const payments = (await listPayments()).filter((p) => p.orderId === order.id);
  const paid = payments.filter((p) => p.type === "in").reduce((s, p) => s + num(p.amount), 0);
  const karigorTasks = await listKarigorTasks(null, order.id);

  const steps = ORDER_STATUSES.filter((s) => s.id !== "cancelled");
  const currentIndex = steps.findIndex((s) => s.id === order.status);

  const deliveryReceiptTag = order.status === "delivered" ? (
    order.hasReceipt === false
      ? `<span class="pill" style="font-size:11.5px;background:#fef2f2;color:#991b1b;border:1px solid #fecaca;margin-left:6px" title="রিসিট ছাড়া ডেলিভারি">⚠️ রিসিট ছাড়া (গ্রহীতা: ${esc(order.receivedBy || "নাম নেই")})</span>`
      : (order.hasReceipt === true
        ? `<span class="pill pill-green" style="font-size:11.5px;margin-left:6px" title="গ্রাহক রিসিট এনেছেন">🧾 রিসিট সহ</span>`
        : "")
  ) : "";

  const body = `
    <div class="card">
      <div style="display:flex;gap:12px;align-items:flex-start">
        <div style="flex:1;min-width:0">
          <div class="item-title" style="font-size:17px">${esc(order.customerName)}</div>
          <div class="item-sub">${formatPhone(order.customerPhone)} · অর্ডার #${toBn(order.orderNo || "")}</div>
          <div class="item-meta">${statusPill(order.status)}${deliveryReceiptTag}</div>
        </div>
        <div style="text-align:right">
          <div class="amount" style="font-size:18px">${money(order.total, cur)}</div>
          <div class="tiny ${due > 0 ? "amount neg" : "amount pos"}">${due > 0 ? `বাকি ${money(due, cur)}` : "সম্পূর্ণ পরিশোধিত"}</div>
        </div>
      </div>
      <div class="btn-row" style="margin-top:12px">${phoneActions(order.customerPhone)}</div>
    </div>

    <!-- কাজের অবস্থা টাইমলাইন -->
    <div class="card" style="margin-top:12px">
      <div class="card-title" style="margin-bottom:10px">কাজের অবস্থা</div>
      <ul class="timeline">
        ${steps.map((s, i) => {
    const done = currentIndex > i || order.status === "delivered";
    const current = currentIndex === i && order.status !== "delivered";
    const at = statusTime(order.history, s.id);
    const historyNote = (s.id === "delivered" && order.hasReceipt === false && order.receivedBy)
      ? `<div class="tiny" style="color:#b45309;font-weight:700">⚠️ রিসিট ছাড়া (গ্রহীতা: ${esc(order.receivedBy)})</div>`
      : "";
    return `<li class="${done ? "done" : ""}${current ? " current" : ""}">
            <div class="tl-title">${s.icon} ${esc(s.label)}</div>
            <div class="tl-time">${at ? `${formatDate(at)} · ${formatTime(at)}` : current ? "এখন এই ধাপে" : "—"}</div>
            ${historyNote}
          </li>`;
  }).join("")}
      </ul>
      <div class="order-status-btn-group" style="margin-top:14px">
        ${steps.map((s) => `<button class="btn btn-sm ${order.status === s.id ? "" : "btn-ghost"}" data-set-status="${s.id}">${s.icon} ${esc(s.label)}</button>`).join("")}
        ${canUser("canCancelOrders", getCurrentUser()) ? `<button class="btn btn-sm btn-danger-soft" data-set-status="cancelled">✖️ বাতিল</button>` : ""}
      </div>
    </div>

    <!-- কারিগর ও কাজের ট্র্যাকিং -->
    <div class="card" style="margin-top:12px">
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px">
        <span class="card-title" style="font-size:14px;margin-bottom:0">✂️ কারিগর ও কাজের ট্র্যাকিং (${toBn(karigorTasks.length)}টি)</span>
        <button class="btn btn-sm btn-primary" data-assign-karigor>➕ কারিগর দিন</button>
      </div>

      ${karigorTasks.length === 0 ? `
        <div class="tiny muted" style="padding:10px 0;text-align:center">এখনও কোনো কারিগর নির্ধারণ করা হয়নি। সেকশন পরিবর্তনের সময় বা উপরের বাটনে চাপ দিয়ে কারিগর নির্বাচন করুন।</div>
      ` : `
        <div style="display:flex;flex-direction:column;gap:8px">
          ${karigorTasks.map((t) => {
    const isDone = t.status === "completed";
    return `
              <div style="background:var(--slate-50);border:1px solid var(--line);border-radius:8px;padding:8px 10px;display:flex;justify-content:space-between;align-items:center;font-size:12.5px">
                <div>
                  <div style="font-weight:700;color:var(--primary)">
                    🧑‍🔧 ${esc(t.karigorName)} — <span style="color:var(--text-main)">${esc(t.itemName)}</span> (${esc(t.workType)})
                  </div>
                  <div class="tiny muted">
                    দেওয়া: ${t.assignedAt ? formatDateShort(t.assignedAt) : "—"} · 
                    ${isDone ? `<span style="color:#059669;font-weight:700">জমা: ${formatDateShort(t.completedAt)}</span>` : '<span style="color:#f59e0b;font-weight:700">চলমান</span>'} ·
                    মজুরি: <b>${money(t.totalBill || t.rate, cur)}</b>
                  </div>
                </div>
                <div>
                  ${!isDone ? `
                    <button class="btn btn-sm btn-primary" data-sheet-complete-task="${t.id}" title="কাজ সম্পন্ন হিসেবে মার্ক করুন">
                      ✅ জমা
                    </button>
                  ` : `
                    <span class="pill pill-green" style="font-size:11px">সম্পন্ন</span>
                  `}
                </div>
              </div>
            `;
  }).join("")}
        </div>
      `}
    </div>
  `;

  const isDelivered = order.status === "delivered";
  const isCancelled = order.status === "cancelled";
  const user = getCurrentUser();
  const perms = getUserPermissions(user);

  const foot = `
    <div class="order-sheet-foot-actions">
      <div class="order-sheet-actions-primary">
        ${!isDelivered && !isCancelled && (perms.canCreateOrders || perms.canAccessCash) ? `<button class="btn btn-primary" data-deliver style="background:#059669;font-weight:700" title="অর্ডার ডেলিভারি করুন">📦 ডেলিভারি</button>` : ""}
        ${perms.canAccessCash && due > 0 ? `<button class="btn btn-soft" data-pay>💰 বাকি নিন</button>` : ""}
      </div>
      <div class="order-sheet-actions-secondary">
        <button class="btn btn-soft" data-sms title="গ্রাহককে ফোনের সিম দিয়ে SMS পাঠান" style="color:#0f766e">📱 SMS</button>
        <button class="btn btn-soft" data-print title="কাস্টমার মানি রিসিপ্ট প্রিন্ট">🧾 রিসিপ্ট</button>
        <button class="btn btn-soft" data-print-karigor title="কারিগরের কাজের স্লিপ প্রিন্ট">✂️ কারিগর স্লিপ</button>
        ${perms.canEditOrders ? `<button class="btn btn-soft" data-edit title="অর্ডার এডিট">✏️ এডিট</button>` : ""}
        ${perms.canCancelOrders ? `<button class="btn btn-danger-soft btn-icon" data-del title="মুছুন">🗑️</button>` : ""}
      </div>
    </div>`;

  const api = sheet({
    title: `অর্ডার #${toBn(order.orderNo || "")}`,
    body: body + detailCards(order, payments, paid, due, cur),
    foot,
    onMount: (a) => bindOrderSheet(a, ctx, order, due, payments)
  });
  return api;
}

/** বিবরণ, মাপ ও লেনদেনের কার্ড */
function detailCards(order, payments, paid, due, cur) {
  const itemsList = Array.isArray(order.itemsList) && order.itemsList.length
    ? order.itemsList
    : [{
      name: order.items || "পোশাক",
      quantity: order.quantity || 1,
      fabric: order.fabric || "",
      styleNote: order.styleNote || "",
      waistType: order.waistType || "",
      measurements: order.measurements || {}
    }];

  const itemsCardsHtml = `
    <div class="card" style="margin-top:12px">
      <div class="card-title" style="margin-bottom:10px">পোশাক ও পরিমাপ (${toBn(itemsList.length)}টি পোশাক)</div>
      ${itemsList.map((it, idx) => {
    const m = it.measurements || {};
    const itMeasHtml = MEASUREMENTS.filter((meas) => m[meas.key])
      .map((meas) => {
        const isRange = meas.key === "neck" && String(m[meas.key]).includes("-");
        return `<div class="meas"><b>${esc(meas.label)}</b><i>${toBn(m[meas.key])}${isRange ? "" : '"'}</i></div>`;
      })
      .join("");
    const waist = it.waistType === "rabar_fita" ? "রাবার ও ফিতা" : it.waistType === "rabar" ? "রাবার" : it.waistType === "fita" ? "ফিতা" : "";

    const optSummary = [];
    if (it.options) {
      const o = it.options;
      if (o.orna) optSummary.push(o.orna);
      if (o.ornaPiping) optSummary.push("ওড়নায় পিকো");
      if (o.piping?.length) optSummary.push(`পাইপিন: ${o.piping.join(",")}`);
      if (o.cordPiping) optSummary.push("কর্ড পাইপিন");
      if (o.zipper) optSummary.push(`চেন: ${o.zipper}`);
      if (o.sleeveStyle && o.sleeveStyle !== "সাধারণ") optSummary.push(`হাতা: ${o.sleeveStyle}`);
      if (o.plate && o.plate !== "সাধারণ") optSummary.push(`প্লেট: ${o.plate}`);
      if (o.sleeveType) optSummary.push(o.sleeveType);
      if (o.type && o.type !== "সাধারণ শার্ট") optSummary.push(o.type);
      if (o.pocket) optSummary.push(o.pocket);
      if (o.backPocket && o.backPocket !== "নেই") optSummary.push(`ব্যাক: ${o.backPocket}`);
      if (o.folding) optSummary.push(o.folding);
      if (o.cutStyle && o.cutStyle !== "সাধারণ") optSummary.push(`কাটিং: ${o.cutStyle}`);
      if (o.fasten) optSummary.push(`আটকাতে: ${o.fasten}`);
      if (o.cutting) optSummary.push(o.cutting);
      if (o.layer) optSummary.push(o.layer);
      if (o.falseFabric === "কেনা লাগছে") optSummary.push("ফলস কাপড় লাগছে");
      if (o.strings?.length) optSummary.push(`ফিতা: ${o.strings.join(",")}`);
    }

    return `
          <div style="${idx > 0 ? "margin-top:14px;padding-top:12px;border-top:1px dashed var(--border);" : ""}">
            <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px">
              <strong style="font-size:15px;color:var(--brand)">${it.isComboPart ? `${esc(it.name)}র মাপ (কম্বো অন্তর্ভুক্ত)` : `পোশাক #${toBn(idx + 1)}: ${esc(it.name)}${it.pieceType && !it.name?.includes("থ্রি-পিস") && !it.name?.includes("টু-পিস") ? ` (${esc(it.pieceType)})` : ""}`}</strong>
              <span class="badge">${it.isComboPart ? "কম্বোর অংশ" : `${toBn(it.quantity || 1)} ${(it.pieceType && !it.isComboPart && /থ্রি[\s-]*পিস|টু[\s-]*পিস/.test(it.name || "")) ? "সেট" : "পিস"}`}</span>
            </div>
            ${it.karigorName ? `
              <div style="display:inline-flex;align-items:center;gap:4px;margin-bottom:6px;background:var(--primary-50);border:1px solid var(--primary-border);padding:2px 8px;border-radius:6px;font-size:12px;color:var(--primary);font-weight:700">
                🧑‍🔧 কারিগর: ${esc(it.karigorName)} ${it.workType ? `(${esc(it.workType)})` : ""}
              </div>
            ` : ""}
            <div class="tiny muted" style="margin-bottom:6px">
              ${it.fabric ? `কাপড়: ${esc(it.fabric === "কাপড় ছাড়া শুধু সেলাই" ? "শুধু সেলাই" : it.fabric)}` : ""}
              ${waist ? ` · কোমর: ${waist}` : ""}
              ${optSummary.length ? ` · ${esc(optSummary.join(" · "))}` : ""}
              ${it.styleNote ? ` · নোট: ${esc(it.styleNote)}` : ""}
            </div>
            ${itMeasHtml ? `<div class="meas-grid" style="margin-top:6px">${itMeasHtml}</div>` : `<p class="tiny muted">কোনো মাপ দেওয়া নেই।</p>`}
          </div>
        `;
  }).join("")}
    </div>
  `;

  const payHtml = payments.length
    ? payments
      .map(
        (p) => `<div class="kv">
            <span>${formatDate(p.date || p.createdAt)} · ${esc(p.method || "ক্যাশ")}</span>
            <strong class="amount ${p.type === "in" ? "pos" : "neg"}">${p.type === "in" ? "+" : "-"} ${money(p.amount, cur)}</strong>
          </div>`
      )
      .join("")
    : `<p class="tiny muted">এখনো কোনো লেনদেন নেই।</p>`;

  return `
    <div class="card" style="margin-top:12px">
      <div class="card-title" style="margin-bottom:10px">অর্ডারের বিবরণ</div>
      <div class="kv"><span>পোশাক</span><strong>${esc(order.items)} (${toBn(order.quantity || 1)} ${!/\+\s*(পায়জামা|পায়জামা|পাজামা)/.test(String(order.items || "").normalize("NFC")) && /(থ্রি[\s-]*পিস|টু[\s-]*পিস)/.test(String(order.items || "").normalize("NFC")) ? "সেট" : "পিস"})</strong></div>
      <div class="kv"><span>কাপড়</span><strong>${esc((order.fabric === "কাপড় ছাড়া শুধু সেলাই" ? "শুধু সেলাই" : order.fabric) || "—")}</strong></div>
      ${order.styleNote ? `<div class="kv"><span>স্টাইল</span><strong>${esc(order.styleNote)}</strong></div>` : ""}
      ${order.deliverTo ? `<div class="kv"><span>কে নেবে</span><strong>${esc(order.deliverTo)}</strong></div>` : ""}
      <div class="kv"><span>অর্ডারের তারিখ</span><strong>${formatDate(order.orderDate || order.createdAt)}</strong></div>
      <div class="kv"><span>অর্ডার গ্রহণকারী কর্মী</span><strong style="color:#0f766e">👤 ${esc(order.createdByStaffName || order.createdBy?.name || "কাউন্টার")}</strong></div>
      ${order.status === "delivered" ? `<div class="kv"><span>ডেলিভারি প্রদানকারী কর্মী</span><strong style="color:#059669">📦 ${esc(order.deliveredByStaffName || order.deliveredBy?.name || "রেকর্ড নেই")}</strong></div>` : ""}
      ${order.updatedBy?.name ? `<div class="kv"><span>সর্বশেষ তথ্য পরিবর্তন</span><strong class="tiny muted">✏️ ${esc(order.updatedBy.name)} (${formatDate(order.updatedAt)})</strong></div>` : ""}
      <div class="kv"><span>ডেলিভারি</span><strong>${order.deliveryDate ? formatDate(order.deliveryDate) : "ঠিক হয়নি"}</strong></div>
      <div class="kv"><span>মোট</span><strong>${money(order.total, cur)}</strong></div>
      ${order.discount ? `<div class="kv"><span>ছাড় (ডিসকাউন্ট)</span><strong style="color:#b45309">-${money(order.discount, cur)}</strong></div>` : ""}
      <div class="kv"><span>জমা হয়েছে</span><strong class="amount pos">${money(paid, cur)}</strong></div>
      <div class="kv total"><span>বাকি</span><strong class="${due > 0 ? "amount neg" : "amount pos"}">${money(due, cur)}</strong></div>
    </div>

    ${itemsCardsHtml}

    <!-- অডিট ট্রেইল ও কার্যক্রম হিস্ট্রি -->
    <div class="card" style="margin-top:12px">
      <div class="card-title" style="margin-bottom:8px">📋 অডিট ট্রেইল ও কার্যক্রম হিস্ট্রি (${toBn(Array.isArray(order.history) ? order.history.length : 0)}টি)</div>
      ${(!Array.isArray(order.history) || !order.history.length) ? `
        <p class="tiny muted" style="text-align:center;padding:8px 0">কোনো হিস্ট্রি লগ পাওয়া যায়নি।</p>
      ` : `
        <div style="display:flex;flex-direction:column;gap:8px">
          ${order.history.map((h) => `
            <div style="background:var(--card-subtle);border:1.5px solid var(--border);border-radius:8px;padding:8px 12px;font-size:12.5px">
              <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:4px">
                <strong style="color:var(--text-main);font-size:13px">${esc(h.note || h.status)}</strong>
                <span class="tiny muted">🕒 ${formatDate(h.at)} · ${formatTime(h.at)}</span>
              </div>
              <div style="margin-top:4px;display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:4px">
                <span style="font-size:11.5px;color:var(--primary);font-weight:700">
                  👤 সম্পাদনকারী কর্মী: ${esc(h.by || "সিস্টেম / অপারেটর")}
                </span>
                <span class="badge" style="font-size:11px;background:var(--card);color:var(--text-muted);border:1px solid var(--border)">${esc(h.status || "তথ্য")}</span>
              </div>
            </div>
          `).reverse().join("")}
        </div>
      `}
    </div>

    <div class="card" style="margin-top:12px">
      <div class="card-title" style="margin-bottom:6px">টাকার লেনদেন</div>
      ${payHtml}
    </div>`;
}

/** শিটের সব বাটনে ইভেন্ট */
function bindOrderSheet(api, ctx, order, due, payments) {
  // কারিগর এসাইন বাটন
  api.el.querySelector("[data-assign-karigor]")?.addEventListener("click", () => {
    openAssignTaskModal(ctx, null, order.id, async () => {
      api.close();
      await ctx.refresh();
      openOrderSheet(ctx, order.id);
    });
  });

  // চলমান কাজ সম্পন্ন করা
  api.el.querySelectorAll("[data-sheet-complete-task]").forEach((btn) => {
    btn.addEventListener("click", async () => {
      const taskId = btn.dataset.sheetCompleteTask;
      try {
        await completeKarigorTask(taskId, todayISO());
        toast("কাজটি সম্পন্ন হিসেবে জমা নেওয়া হয়েছে ✅");
        api.close();
        await ctx.refresh();
        openOrderSheet(ctx, order.id);
      } catch (err) {
        toast(err?.message || "আপডেট করা যায়নি", "err");
      }
    });
  });

  api.el.querySelectorAll("[data-set-status]").forEach((btn) =>
    btn.addEventListener("click", async () => {
      const status = btn.dataset.setStatus;
      if (status === order.status) return;
      const label = ORDER_STATUSES.find((s) => s.id === status)?.label || status;

      // ১. যদি ডেলিভারি (delivered) হয়, তবে ডেলিভারি ও বকেয়া আদায় মডাল ওপেন করা
      if (status === "delivered") {
        api.close();
        openDeliveryModal(ctx, order, () => {
          openOrderSheet(ctx, order.id);
        });
        return;
      }

      // ২. যদি সেকশন কাটিং বা সেলাই হয়, তবে কারিগর নির্ধারণ মডাল ওপেন করা
      if (status === "cutting" || status === "stitching") {
        const karigors = (await listKarigors()).filter((k) => k.status !== "inactive");
        if (karigors.length > 0) {
          api.close();
          openSectionTransitionModal(ctx, order, status, label);
          return;
        }
      }

      // ৩. যদি সেকশন তৈরি (ready) হয় এবং চলমান কাজ থাকে
      if (status === "ready") {
        const activeTasks = (await listKarigorTasks(null, order.id)).filter((t) => t.status === "in_progress");
        if (activeTasks.length > 0) {
          const taskNames = activeTasks.map((t) => `${t.karigorName} (${t.itemName})`).join(", ");
          const res = await dialog({
            emoji: "✅",
            title: "কারিগরদের কাজ সম্পন্ন মার্ক করবেন?",
            message: `অর্ডারের ধাপ "${label}" করা হচ্ছে। চলমান কাজগুলো (${taskNames}) কি সম্পন্ন হিসেবে জমা নেবেন?`,
            okText: "হ্যাঁ, কাজ জমা ও অবস্থা বদলান",
            cancelText: "শুধু অবস্থা বদলান",
            checkboxLabel: order.customerPhone ? "📱 কাস্টমারকে SMS পাঠান" : "",
            checkboxDefault: true,
            returnDetails: true
          });

          try {
            await updateOrderStatus(order.id, status, `ধাপ: ${label}`, { completeActiveTasks: res.ok, skipSms: true });
            if (res.checked && order.customerPhone) {
              triggerOrderStatusSms(order, status, ctx.state?.settings, { force: true }).catch(() => {});
            }
            toast("অবস্থা আপডেট হয়েছে ✅");
            api.close();
            await ctx.refresh();
            openOrderSheet(ctx, order.id);
          } catch (err) {
            toast(err?.message || "আপডেট হয়নি", "err");
          }
          return;
        }
      }

      // অন্যান্য অবস্থার জন্য সাধারণ ডায়ালগ
      const res = await dialog({
        emoji: "🔄",
        title: "অবস্থা বদলাবেন?",
        message: `অর্ডারটি "${label}" ধাপে যাবে। কাস্টমারের ট্র্যাকিং পেজেও এটি দেখা যাবে।`,
        okText: "হ্যাঁ, বদলান",
        checkboxLabel: order.customerPhone ? "📱 কাস্টমারকে SMS পাঠান" : "",
        checkboxDefault: status === "ready",
        returnDetails: true
      });
      if (!res.ok) return;
      try {
        await updateOrderStatus(order.id, status, "", { skipSms: true });
        if (res.checked && order.customerPhone) {
          triggerOrderStatusSms(order, status, ctx.state?.settings, { force: true }).catch(() => {});
        }
        toast("অবস্থা আপডেট হয়েছে ✅");
        api.close();
        await ctx.refresh();
        openOrderSheet(ctx, order.id);
      } catch (err) {
        toast(err?.message || "আপডেট হয়নি", "err");
      }
    })
  );

  api.el.querySelector("[data-deliver]")?.addEventListener("click", () => {
    api.close();
    openDeliveryModal(ctx, order, () => {
      openOrderSheet(ctx, order.id);
    });
  });

  api.el.querySelector("[data-edit]")?.addEventListener("click", () => {
    api.close();
    openOrderForm(ctx, order);
  });

  api.el.querySelector("[data-print]")?.addEventListener("click", () => {
    printOrderReceipt(order, payments);
  });

  api.el.querySelector("[data-print-karigor]")?.addEventListener("click", () => {
    printKarigorSlips(order);
  });

  api.el.querySelector("[data-sms]")?.addEventListener("click", () => {
    const s = ctx.state?.settings || {};
    const defaultCat = order.status === "ready" ? "order_ready" : (due > 0 ? "due_reminder" : "order_create");
    openSmsComposerModal(ctx, {
      phone: order.customerPhone,
      recipientName: order.customerName,
      recipientType: "customer",
      defaultCategory: defaultCat,
      vars: buildOrderVars(order, s),
      orderId: order.id,
      orderNo: order.orderNo
    });
  });

  api.el.querySelector("[data-del]")?.addEventListener("click", async () => {
    const ok = await confirmDelete(`অর্ডার #${order.orderNo} (${order.customerName})`);
    if (!ok) return;
    try {
      await deleteOrder(order.id);
      api.close();
      toast("অর্ডার মুছে ফেলা হয়েছে");
      await ctx.refresh();
    } catch (err) {
      toast(err?.message || "মুছে ফেলা যায়নি", "err");
    }
  });

  api.el.querySelector("[data-pay]")?.addEventListener("click", () =>
    openDuePayForm(ctx, order, due, api)
  );
}

/** বাকি টাকা নেওয়ার ছোট ফর্ম */
function openDuePayForm(ctx, order, due, parentSheet) {
  const cur = ctx.state.settings.currency || "৳";
  const body = `
    <form id="dueForm">
      <div class="banner ok">অর্ডার #${toBn(order.orderNo || "")} — বাকি ${money(due, cur)}</div>
      <div class="field">
        <label class="field-label req" for="amount">কত টাকা নিচ্ছেন?</label>
        <input class="input" id="amount" name="amount" inputmode="decimal" value="${toBn(due)}" required />
      </div>
      <div class="field">
        <label class="field-label" for="method">কীভাবে?</label>
        <select class="select" id="method" name="method">
          ${PAYMENT_METHODS.map((m) => `<option value="${esc(m)}">${esc(m)}</option>`).join("")}
        </select>
      </div>
    </form>`;

  const api = sheet({
    title: "বাকি টাকা জমা",
    body,
    foot: `<button class="btn" type="submit" form="dueForm">জমা করুন</button>`
  });

  let isSubmittingDue = false;
  api.body.querySelector("#dueForm").addEventListener("submit", async (e) => {
    e.preventDefault();
    if (isSubmittingDue) return;
    const amount = num(api.body.querySelector("#amount").value);
    const method = api.body.querySelector("#method").value;
    if (amount <= 0) {
      toast("টাকার পরিমাণ লিখুন", "err");
      return;
    }
    const submitBtn = api.foot?.querySelector('button[type="submit"]');
    isSubmittingDue = true;
    busy(submitBtn, true);
    try {
      await payOrderDue(order.id, amount, { method });
      api.close();
      parentSheet?.close();
      toast("টাকা জমা হয়েছে ✅");
      await ctx.refresh();
    } catch (err) {
      toast(err?.message || "জমা হয়নি", "err");
    } finally {
      isSubmittingDue = false;
      busy(submitBtn, false);
    }
  });
}

/**
 * সেকশন পরিবর্তন ও কারিগর নির্বাচন মডাল
 */
async function openSectionTransitionModal(ctx, order, targetStatus, targetLabel) {
  const karigors = (await listKarigors()).filter((k) => k.status !== "inactive");
  const isCutting = targetStatus === "cutting";
  const defaultWorkType = isCutting ? "কাটিং" : "সেলাই";

  // অর্ডারের পোশাকসমূহ
  const items = [];
  if (Array.isArray(order.itemsList) && order.itemsList.length) {
    order.itemsList.forEach((it) => items.push(it.name || "পোশাক"));
  } else if (order.items) {
    items.push(order.items);
  }

  const body = `
    <form id="transForm" novalidate autocomplete="off">
      <div style="background:#f0fdf4;border:1px solid #bbf7d0;padding:10px 12px;border-radius:8px;margin-bottom:14px">
        <div style="font-weight:700;font-size:14px;color:#166534">
          ${isCutting ? "✂️ কাটিং" : "🧵 সেলাই"} সেকশনে স্থানান্তর ও কারিগর নির্ধারণ
        </div>
        <div class="tiny muted">অর্ডার #${toBn(order.orderNo)} — ${esc(order.customerName)} (${esc(order.items)})</div>
      </div>

      <div class="field">
        <label class="field-label req" for="trKarigor">কোন কারিগরকে দিচ্ছেন?</label>
        <select class="select" id="trKarigor" style="font-weight:600">
          <option value="none">-- কারিগর ছাড়া শুধু অবস্থা বদলান --</option>
          ${karigors.map((k) => `
            <option value="${esc(k.id)}">
              🧑‍🔧 ${esc(k.name)} (${k.phone ? formatPhone(k.phone) : "ফোন নেই"})
            </option>
          `).join("")}
        </select>
      </div>

      <div id="trKarigorDetails" style="display:none">
        <div style="display:grid;grid-template-columns:1.2fr 1fr;gap:8px">
          <div class="field">
            <label class="field-label req" for="trItem">পোশাক / কাজ</label>
            <select class="select" id="trItem">
              ${items.map((it) => `<option value="${esc(it)}">${esc(it)}</option>`).join("")}
              ${items.length > 1 ? `<option value="${esc(order.items)}">সব পোশাক (${esc(order.items)})</option>` : ""}
            </select>
          </div>
          <div class="field">
            <label class="field-label req" for="trWorkType">কাজের ধরন</label>
            <select class="select" id="trWorkType">
              <option value="${defaultWorkType}" selected>${defaultWorkType}</option>
              <option value="${isCutting ? 'সেলাই' : 'কাটিং'}">${isCutting ? 'সেলাই' : 'কাটিং'}</option>
              <option value="ইস্ত্রি/ফিনিশিং">ইস্ত্রি/ফিনিশিং</option>
            </select>
          </div>
        </div>

        <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px">
          <div class="field">
            <label class="field-label req" for="trRate">মজুরি রেট (৳)</label>
            <input class="input" id="trRate" type="number" inputmode="numeric" value="${isCutting ? '40' : '150'}" placeholder="রেট" />
          </div>
          <div class="field">
            <label class="field-label req" for="trDate">দেওয়ার তারিখ</label>
            <input class="input" id="trDate" type="date" value="${toInputDate(new Date())}" />
          </div>
        </div>

        <div class="field">
          <label class="field-label" for="trNote">বিশেষ নির্দেশনা (ঐচ্ছিক)</label>
          <input class="input" id="trNote" placeholder="যেমন: দ্রুত কাজ দিতে হবে" />
        </div>
      </div>
    </form>
  `;

  sheet({
    title: `ধাপ পরিবর্তন: ${targetLabel}`,
    body,
    foot: `
      <button class="btn btn-primary" id="btnSaveTrans">নিশ্চিত করুন</button>
      <button class="btn btn-ghost" id="btnCancelTrans">বাতিল</button>
    `,
    onMount: (a) => {
      const form = a.body.querySelector("#transForm");
      const kSelect = form.querySelector("#trKarigor");
      const detailsBox = form.querySelector("#trKarigorDetails");
      const rateInput = form.querySelector("#trRate");
      const itemSelect = form.querySelector("#trItem");
      const workTypeSelect = form.querySelector("#trWorkType");

      const updateRate = () => {
        const kId = kSelect.value;
        if (kId === "none") {
          detailsBox.style.display = "none";
          return;
        }
        detailsBox.style.display = "";
        const targetK = karigors.find((k) => k.id === kId);
        if (!targetK || targetK.enableRates === false || !targetK.rates) {
          if (targetK?.enableRates === false) rateInput.value = "";
          return;
        }
        const wt = workTypeSelect.value;
        const it = itemSelect.value.toLowerCase();

        if (wt === "কাটিং" && targetK.rates.cutting) {
          rateInput.value = targetK.rates.cutting;
          return;
        }
        for (const r of DEFAULT_WORK_RATES) {
          if (r.key !== "cutting" && it.includes(r.label.split(" ")[0].toLowerCase())) {
            if (targetK.rates[r.key]) {
              rateInput.value = targetK.rates[r.key];
              return;
            }
          }
        }
        if (targetK.rates.general) rateInput.value = targetK.rates.general;
      };

      kSelect.addEventListener("change", updateRate);
      itemSelect.addEventListener("change", updateRate);
      workTypeSelect.addEventListener("change", updateRate);

      if (karigors.length > 0) {
        kSelect.value = karigors[0].id;
        updateRate();
      }

      a.foot?.querySelector("#btnCancelTrans")?.addEventListener("click", () => a.close());
      const saveTransBtn = a.foot?.querySelector("#btnSaveTrans");
      saveTransBtn?.addEventListener("click", () => guardAction(saveTransBtn, async () => {
        const kId = kSelect.value;
        try {
          if (kId !== "none") {
            const selectedK = karigors.find((k) => k.id === kId);
            const assignment = {
              karigorId: kId,
              karigorName: selectedK?.name || "",
              itemName: itemSelect.value || "পোশাক",
              workType: workTypeSelect.value,
              rate: num(rateInput.value, 0),
              quantity: 1,
              assignedAt: form.querySelector("#trDate").value || todayISO(),
              note: form.querySelector("#trNote").value.trim()
            };
            await updateOrderStatus(order.id, targetStatus, `সেকশন: ${targetLabel} (কারিগর: ${selectedK?.name})`, assignment);
            if (selectedK) {
              triggerKarigorAssignSms(selectedK, { ...assignment, orderId: order.id, orderNo: order.orderNo }, ctx.state?.settings).catch(() => {});
            }
            toast(`অর্ডারটি "${targetLabel}" ধাপে নেওয়া হয়েছে ও ${selectedK?.name}-কে দেওয়া হয়েছে ✅`);
          } else {
            await updateOrderStatus(order.id, targetStatus, `সেকশন: ${targetLabel}`);
            toast(`অর্ডারটি "${targetLabel}" ধাপে নেওয়া হয়েছে ✅`);
          }
          a.close();
          await ctx.refresh();
          openOrderSheet(ctx, order.id);

          if (kId !== "none") {
            const printOk = await dialog({
              emoji: "🖨️",
              title: "কারিগর কাজের স্লিপ প্রিন্ট করবেন?",
              text: `অর্ডারটি "${targetLabel}" ধাপে নেওয়া হয়েছে ও কারিগর ${selectedK?.name}-কে দেওয়া হয়েছে। কারিগরের কাজের স্লিপ এখনই প্রিন্ট করতে চান?`,
              okText: "🖨️ স্লিপ প্রিন্ট করুন",
              cancelText: "পরে করবো"
            });
            if (printOk) {
              const freshOrder = (await getOrder(order.id)) || order;
              printKarigorSlips(freshOrder);
            }
          }
        } catch (err) {
          toast(err?.message || "আপডেট করা যায়নি", "err");
        }
      }));
    }
  });
}

