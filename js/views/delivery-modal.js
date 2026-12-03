/* =============================================================
   অর্ডার ডেলিভারি ও বকেয়া টাকা আদায় মডাল
   ডেলিভারি করার সময় টাকা বকেয়া থাকলে টাকা ও ডিসকাউন্টের অপশন
   ============================================================= */

import { esc, num, toBn, todayISO, money, formatPhone } from "../utils.js";
import { PAYMENT_METHODS, getRoleNameBn } from "../config.js";
import { getOrder, orderDue, payOrderDue, updateOrderStatus, updateOrderDiscount, listKarigorTasks, getActiveUsers, getCurrentUser } from "../store.js";
import { sheet, dialog, toast, busy } from "../ui.js";
import { printOrderReceipt } from "./print-receipt.js";

/**
 * অর্ডার ডেলিভারি করার হ্যান্ডলার
 * বকেয়া থাকলে টাকা নেওয়ার ও ডিসকাউন্টের অপশনসহ মডাল খোলে, অন্যথায় সরাসরি কনফার্মেশন নেয়।
 * @param {object} ctx অ্যাপ কনটেক্সট
 * @param {object} order যে অর্ডার ডেলিভারি করা হচ্ছে
 * @param {Function} [onComplete] কাজ শেষ হলে কলব্যাক
 */
export async function openDeliveryModal(ctx, order, onComplete = null) {
  if (!order || !order.id) return;

  // ডাটাবেজ থেকে সর্বশেষ অর্ডার ডেটা লোড
  const freshOrder = (await getOrder(order.id)) || order;
  const due = orderDue(freshOrder);
  const cur = ctx.state?.settings?.currency || "৳";
  const activeUsers = getActiveUsers();
  const currentOperator = getCurrentUser();

  // চলমান কোনো কারিগর কাজ আছে কি না তা নির্ধারণ
  const activeTasks = (await listKarigorTasks(null, freshOrder.id)).filter((t) => t.status === "in_progress");
  const hasActiveTasks = activeTasks.length > 0;
  const taskNames = activeTasks.map((t) => `${t.karigorName} (${t.itemName || "পোশাক"})`).join(", ");

  // ১. যদি কোনো বকেয়া টাকা না থাকে (সম্পূর্ণ পরিশোধিত)
  if (due <= 0) {
    const zeroBody = `
      <div style="font-size:13.5px">
        <div class="card" style="margin-bottom:12px;background:var(--ok-bg);border:1px solid var(--ok)">
          <div style="display:flex;justify-content:space-between;align-items:flex-start">
            <div>
              <div style="font-size:16px;font-weight:800;color:var(--primary, #D92338)">
                অর্ডার #${toBn(freshOrder.orderNo || "")}
              </div>
              <div style="font-weight:700;color:var(--text-main);margin-top:2px">
                👤 ${esc(freshOrder.customerName)} ${freshOrder.customerPhone ? `<span class="tiny muted">· 📞 ${formatPhone(freshOrder.customerPhone)}</span>` : ""}
              </div>
              <div class="tiny muted" style="margin-top:2px">
                👗 ${esc(freshOrder.items || "পোশাক")} · ${toBn(freshOrder.quantity || 1)} পিস
              </div>
            </div>
            <div style="text-align:right">
              <span class="badge" style="background:var(--ok-bg);color:var(--ok);border:1px solid var(--ok);font-size:12px;font-weight:800;padding:4px 8px">
                ✓ সম্পূর্ণ পরিশোধিত (${money(freshOrder.total, cur)})
              </span>
            </div>
          </div>
        </div>

        <!-- ডেলিভারি প্রদানকারী কর্মী -->
        <div class="card" style="margin-bottom:12px;background:var(--card-subtle);border:1px solid var(--border);padding:8px 12px;display:flex;align-items:center;justify-content:space-between">
          <span style="font-size:12.5px;font-weight:700;color:var(--primary)">👤 ডেলিভারি প্রদানকারী:</span>
          <span style="font-size:13px;font-weight:800;color:var(--text-main)">${esc(currentOperator.name)} (${getRoleNameBn(currentOperator.role)})</span>
        </div>
          <div style="font-weight:700;color:var(--text-main);margin-bottom:8px;font-size:13.5px">
            🧾 গ্রাহক কি অর্ডার রিসিট এনেছেন?
          </div>
          <div style="display:flex;gap:20px;align-items:center;margin-bottom:6px">
            <label style="display:inline-flex;align-items:center;gap:6px;cursor:pointer;font-weight:700;font-size:13px;color:#059669">
              <input type="radio" name="delivZeroHasReceipt" value="yes" checked /> হ্যাঁ, রিসিট এনেছেন
            </label>
            <label style="display:inline-flex;align-items:center;gap:6px;cursor:pointer;font-weight:700;font-size:13px;color:#b45309">
              <input type="radio" name="delivZeroHasReceipt" value="no" /> না, রিসিট ছাড়া ডেলিভারি
            </label>
          </div>

          <div id="delivZeroReceiverWrap" style="display:none;margin-top:10px">
            <label class="field-label req" for="delivZeroReceiverName" style="font-size:12.5px;font-weight:700;color:#991b1b">
              কে রিসিট ছাড়া ডেলিভারি নিচ্ছেন? (নাম লিখুন)
            </label>
            <input class="input" id="delivZeroReceiverName" placeholder="গ্রহীতার নাম (যেমন: ভাই, বোন, বন্ধু ইত্যাদি)" style="font-size:13px;padding:7px 10px" />
            <div class="error-text" id="delivZeroReceiverErr" style="display:none;color:#dc2626;font-size:11.5px;margin-top:3px">রিসিট ছাড়া ডেলিভারির ক্ষেত্রে গ্রহীতার নাম লেখা আবশ্যক।</div>
          </div>
        </div>

        ${hasActiveTasks ? `
          <div style="background:var(--primary-50);border:1px solid var(--primary-border);padding:8px 10px;border-radius:8px;margin-bottom:12px">
            <label style="display:inline-flex;align-items:center;gap:6px;cursor:pointer;font-size:12.5px;font-weight:600;color:var(--primary)">
              <input type="checkbox" id="delivZeroCompleteTasks" checked />
              কারিগরদের চলমান কাজগুলো (${esc(taskNames)}) সম্পন্ন মার্ক করুন
            </label>
          </div>
        ` : ""}
      </div>
    `;

    const zeroFoot = `
      <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;width:100%;flex-wrap:wrap">
        <button class="btn btn-ghost" type="button" data-sheet-close>✕ বাতিল</button>
        <button class="btn btn-primary" type="button" id="btnZeroDeliver" style="background:#059669;font-weight:700">
          📦 ডেলিভারি সম্পন্ন করুন
        </button>
      </div>
    `;

    const zeroApi = sheet({
      title: "📦 অর্ডার ডেলিভারি নিশ্চিতকরণ",
      body: zeroBody,
      foot: zeroFoot
    });

    const zeroReceiverWrap = zeroApi.body.querySelector("#delivZeroReceiverWrap");
    const zeroReceiverInput = zeroApi.body.querySelector("#delivZeroReceiverName");
    const zeroReceiverErr = zeroApi.body.querySelector("#delivZeroReceiverErr");
    const zeroRadios = zeroApi.body.querySelectorAll('input[name="delivZeroHasReceipt"]');

    zeroRadios.forEach((r) => {
      r.addEventListener("change", () => {
        if (r.value === "no" && r.checked) {
          zeroReceiverWrap.style.display = "block";
          zeroReceiverInput.focus();
        } else if (r.value === "yes" && r.checked) {
          zeroReceiverWrap.style.display = "none";
          if (zeroReceiverErr) zeroReceiverErr.style.display = "none";
        }
      });
    });

    const btnZeroDeliver = zeroApi.foot.querySelector("#btnZeroDeliver");
    btnZeroDeliver?.addEventListener("click", async () => {
      const hasReceipt = zeroApi.body.querySelector('input[name="delivZeroHasReceipt"]:checked')?.value === "yes";
      let receivedBy = "";
      if (hasReceipt) {
        receivedBy = freshOrder.customerName || "গ্রাহক নিজে";
      } else {
        receivedBy = zeroReceiverInput.value.trim();
        if (!receivedBy) {
          if (zeroReceiverErr) zeroReceiverErr.style.display = "block";
          zeroReceiverInput.focus();
          toast("রিসিট ছাড়া ডেলিভারি নিতে হলে গ্রহীতার নাম লেখা আবশ্যক।", "err", 3000);
          return;
        }
      }

      const completeTasksCb = zeroApi.body.querySelector("#delivZeroCompleteTasks");
      const completeActiveTasks = completeTasksCb ? completeTasksCb.checked : true;
      const delivStaffName = currentOperator.name;
      const delivStaffRole = currentOperator.role;
      const delivStaffId = currentOperator.id;

      busy(btnZeroDeliver, true);
      try {
        const statusNote = hasReceipt
          ? `ডেলিভারি সম্পন্ন (রিসিট সহ) · প্রদানকারী: ${delivStaffName}`
          : `ডেলিভারি সম্পন্ন (রিসিট ছাড়া, গ্রহীতা: ${receivedBy}) · প্রদানকারী: ${delivStaffName}`;
        await updateOrderStatus(freshOrder.id, "delivered", statusNote, {
          completeActiveTasks,
          hasReceipt,
          receivedBy,
          deliveredByStaffName: delivStaffName,
          deliveredByRole: delivStaffRole,
          deliveredByUserId: delivStaffId
        });
        zeroApi.close();
        toast(`অর্ডার #${toBn(freshOrder.orderNo || "")} ডেলিভারি সম্পন্ন হয়েছে ✅`, "ok");
        await ctx.refresh();
        if (typeof onComplete === "function") onComplete();
      } catch (err) {
        toast(err?.message || "ডেলিভারি করা যায়নি", "err");
      } finally {
        busy(btnZeroDeliver, false);
      }
    });

    return;
  }

  // ২. যদি বকেয়া টাকা থাকে (টাকা ও ডিসকাউন্টের পূর্ণাঙ্গ অপশনসহ বটম শিট / মডাল)
  const body = `
    <div style="font-size:13.5px">
      <!-- অর্ডার ও বিল সারাংশ কার্ড -->
      <div class="card" style="margin-bottom:12px;background:var(--card-subtle);border:1px solid var(--border)">
        <div style="display:flex;justify-content:space-between;align-items:flex-start;margin-bottom:8px">
          <div>
            <div style="font-size:16px;font-weight:800;color:var(--primary, #D92338)">
              অর্ডার #${toBn(freshOrder.orderNo || "")}
            </div>
            <div style="font-weight:700;color:var(--text-main);margin-top:2px">
              👤 ${esc(freshOrder.customerName)} ${freshOrder.customerPhone ? `<span class="tiny muted">· 📞 ${formatPhone(freshOrder.customerPhone)}</span>` : ""}
            </div>
            <div class="tiny muted" style="margin-top:2px">
              👗 ${esc(freshOrder.items || "পোশাক")} · ${toBn(freshOrder.quantity || 1)} পিস
            </div>
          </div>
          <div style="text-align:right">
            <span class="badge" style="background:var(--danger-bg);color:var(--danger);border:1px solid var(--danger-border);font-size:12px;font-weight:800;padding:4px 8px">
              বকেয়া: ${money(due, cur)}
            </span>
          </div>
        </div>

        <div style="display:grid;grid-template-columns:1fr 1fr 1.2fr;gap:6px;padding:8px 10px;background:var(--card);border-radius:8px;border:1px solid var(--border);font-size:12.5px;text-align:center">
          <div>
            <div class="tiny muted">মোট বিল</div>
            <strong style="color:var(--text-main)">${money(freshOrder.total, cur)}</strong>
          </div>
          <div>
            <div class="tiny muted">জমা হয়েছে</div>
            <strong style="color:var(--ok)">${money(freshOrder.advance, cur)}</strong>
          </div>
          <div style="background:var(--danger-bg);border-radius:6px;padding:2px 4px">
            <div class="tiny" style="color:var(--danger);font-weight:700">বাকি বকেয়া</div>
            <strong style="color:var(--danger);font-size:14px">${money(due, cur)}</strong>
          </div>
        </div>
      </div>

      <!-- বকেয়া নোটিশ -->
      <div style="background:var(--warn-bg);border:1px solid rgba(245,158,11,0.35);color:var(--warn);padding:10px 12px;border-radius:8px;margin-bottom:12px;display:flex;align-items:center;gap:8px">
        <span style="font-size:20px">⚠️</span>
        <div style="font-size:12.5px;line-height:1.4">
          এই অর্ডারে এখনো <strong>${money(due, cur)}</strong> বকেয়া আছে। কাস্টমার থেকে টাকা জমা ও প্রয়োজনমতো ডিসকাউন্ট/ছাড় দিয়ে ডেলিভারি করুন, অথবা বকেয়া রেখেই ডেলিভারি সম্পন্ন করুন।
        </div>
      </div>

      <!-- টাকা জমা ও ডিসকাউন্ট নেওয়ার ফর্ম -->
      <form id="deliveryPayForm" novalidate autocomplete="off">
        <!-- ডেলিভারি প্রদানকারী কর্মী -->
        <div class="card" style="margin-bottom:12px;background:var(--card-subtle);border:1px solid var(--border);padding:8px 12px;display:flex;align-items:center;justify-content:space-between">
          <span style="font-size:12.5px;font-weight:700;color:var(--primary)">👤 ডেলিভারি ও গ্রহণকারী:</span>
          <span style="font-size:13px;font-weight:800;color:var(--text-main)">${esc(currentOperator.name)} (${getRoleNameBn(currentOperator.role)})</span>
        </div>

        <!-- রিসিট যাচাই সেকশন -->
        <div class="card" style="margin-bottom:12px;background:var(--card-subtle);border:1px solid var(--border);padding:10px 12px">
          <div style="font-weight:700;color:var(--text-main);margin-bottom:6px;font-size:13px">
            🧾 গ্রাহক কি অর্ডার রিসিট এনেছেন?
          </div>
          <div style="display:flex;gap:16px;align-items:center;margin-bottom:4px">
            <label style="display:inline-flex;align-items:center;gap:5px;cursor:pointer;font-weight:700;font-size:13px;color:#059669">
              <input type="radio" name="delivHasReceipt" value="yes" checked /> হ্যাঁ, রিসিট এনেছেন
            </label>
            <label style="display:inline-flex;align-items:center;gap:5px;cursor:pointer;font-weight:700;font-size:13px;color:#b45309">
              <input type="radio" name="delivHasReceipt" value="no" /> না, রিসিট ছাড়া ডেলিভারি
            </label>
          </div>
          <div id="delivReceiverWrap" style="display:none;margin-top:8px">
            <label class="field-label req" for="delivReceiverName" style="font-size:12px;font-weight:700;color:#991b1b">
              কে রিসিট ছাড়া ডেলিভারি নিচ্ছেন? (নাম লিখুন)
            </label>
            <input class="input" id="delivReceiverName" placeholder="গ্রহীতার নাম (যেমন: ভাই, বোন, বন্ধু ইত্যাদি)" style="font-size:13px;padding:6px 10px" />
            <div class="error-text" id="delivReceiverErr" style="display:none;color:#dc2626;font-size:11px;margin-top:2px">গ্রহীতার নাম লেখা আবশ্যক।</div>
          </div>
        </div>

        <div style="display:grid;grid-template-columns:1.2fr 1fr;gap:10px;margin-bottom:6px">
          <!-- ১. জমা নিচ্ছেন -->
          <div class="field" id="f-delivAmount" style="margin-bottom:0">
            <label class="field-label req" for="delivAmount" style="font-weight:700">
              💵 কত জমা নিচ্ছেন? (${cur})
            </label>
            <input class="input" id="delivAmount" name="amount" inputmode="decimal"
              value="${toBn(due)}" placeholder="০" required
              style="font-size:17px;font-weight:800;color:#0f766e;padding:8px 10px" />
            <div class="error-text">টাকার পরিমাণ লিখুন।</div>
          </div>

          <!-- ২. ডিসকাউন্ট / ছাড় -->
          <div class="field" id="f-delivDiscount" style="margin-bottom:0">
            <label class="field-label" for="delivDiscount" style="font-weight:700;color:#b45309">
              🏷️ ডিসকাউন্ট / ছাড় (${cur})
            </label>
            <input class="input" id="delivDiscount" name="discount" inputmode="decimal"
              value="০" placeholder="০"
              style="font-size:17px;font-weight:800;color:#b45309;padding:8px 10px" />
          </div>
        </div>

        <!-- লাইভ হিসাব ও দ্রুত বাটন -->
        <div id="delivCalcPreview" style="display:flex;align-items:center;justify-content:space-between;background:var(--card-subtle);border:1px solid var(--border);padding:6px 10px;border-radius:6px;margin-bottom:8px;font-size:12px">
          <div>
            মোট বাকি: <b>${money(due, cur)}</b>
            <span id="previewDiscWrap" style="display:none;color:#b45309"> − ছাড়: <b id="previewDiscVal">৳০</b></span>
            = প্রদেয়: <strong id="previewNetPay" style="color:#0f766e">${money(due, cur)}</strong>
          </div>
          <div id="previewDueRemainingTag" style="font-weight:700;font-size:12px;color:#059669">
            পরিশোধিত হবে ✓
          </div>
        </div>

        <!-- দ্রুত বোতামসমূহ -->
        <div style="display:flex;gap:6px;flex-wrap:wrap;margin-bottom:10px">
          <button type="button" class="btn btn-sm btn-soft" id="btnDueFull" style="font-size:11.5px;padding:3px 8px">
            ✓ পুরো বকেয়া (${money(due, cur)})
          </button>
          ${due >= 50 ? `
            <button type="button" class="btn btn-sm btn-soft" id="btnApplyDisc50" style="font-size:11.5px;padding:3px 8px;color:#b45309">
              🏷️ ৫০৳ ছাড়
            </button>
          ` : ""}
          ${due >= 100 ? `
            <button type="button" class="btn btn-sm btn-soft" id="btnApplyDisc100" style="font-size:11.5px;padding:3px 8px;color:#b45309">
              🏷️ ১০০৳ ছাড়
            </button>
          ` : ""}
          <button type="button" class="btn btn-sm btn-ghost" id="btnDueZero" style="font-size:11.5px;padding:3px 8px;color:#64748b">
            ✕ ০ টাকা জমা
          </button>
        </div>

        <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-bottom:8px">
          <div class="field" style="margin-bottom:0">
            <label class="field-label" for="delivMethod">পরিশোধের মাধ্যম</label>
            <select class="select" id="delivMethod" name="method">
              ${PAYMENT_METHODS.map((m) => `<option value="${esc(m)}" ${m === "ক্যাশ" ? "selected" : ""}>${esc(m)}</option>`).join("")}
            </select>
          </div>
          <div class="field" style="margin-bottom:0">
            <label class="field-label" for="delivDate">জমার তারিখ</label>
            <input class="input" id="delivDate" name="date" type="date" value="${todayISO()}" />
          </div>
        </div>

        <div class="field" style="margin-bottom:8px">
          <label class="field-label" for="delivNote">নোট / বিবরণ</label>
          <input class="input" id="delivNote" name="note" value="ডেলিভারির সময় বকেয়া আদায়" placeholder="নোট লিখুন" />
        </div>

        ${hasActiveTasks ? `
          <div style="background:var(--primary-50);border:1px solid var(--primary-border);padding:8px 10px;border-radius:8px;margin-top:8px">
            <label style="display:inline-flex;align-items:center;gap:6px;cursor:pointer;font-size:12.5px;font-weight:600;color:var(--primary)">
              <input type="checkbox" id="delivCompleteTasks" checked />
              কারিগরদের চলমান কাজগুলো (${esc(taskNames)}) সম্পন্ন মার্ক করুন
            </label>
          </div>
        ` : ""}
      </form>
    </div>
  `;

  const foot = `
    <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;width:100%;flex-wrap:wrap">
      <button class="btn btn-ghost" type="button" data-sheet-close>
        ✕ বাতিল
      </button>
      <div style="display:inline-flex;align-items:center;gap:6px">
        <button class="btn btn-warning-soft" type="button" id="btnDeliverWithDue" title="কোনো টাকা জমা না নিয়েই ডেলিভারি মার্ক করুন" style="color:#b45309;background:#fef3c7;border:1px solid #fde68a">
          📦 বকেয়া রেখেই ডেলিভারি
        </button>
        <button class="btn btn-primary" type="button" id="btnCollectAndDeliver" style="background:#059669;font-weight:700">
          💰 টাকা জমা নিন ও ডেলিভারি করুন
        </button>
      </div>
    </div>
  `;

  const api = sheet({
    title: "📦 অর্ডার ডেলিভারি ও বকেয়া আদায়",
    body,
    foot
  });

  const form = api.body.querySelector("#deliveryPayForm");
  const amountInput = form.querySelector("#delivAmount");
  const discountInput = form.querySelector("#delivDiscount");
  const methodSelect = form.querySelector("#delivMethod");
  const dateInput = form.querySelector("#delivDate");
  const noteInput = form.querySelector("#delivNote");
  const completeTasksCb = form.querySelector("#delivCompleteTasks");

  // লাইভ হিসাব সমন্বয় ফাংশন
  const updateCalculation = (autoAdjustAmount = false) => {
    const disc = num(discountInput.value);
    const netPayable = Math.max(0, due - disc);

    if (autoAdjustAmount) {
      amountInput.value = toBn(netPayable);
    }

    const amount = num(amountInput.value);

    // ডিসকাউন্ট টেক্সট লাইভ টগল
    const discWrap = form.querySelector("#previewDiscWrap");
    const discVal = form.querySelector("#previewDiscVal");
    if (discWrap && discVal) {
      if (disc > 0) {
        discWrap.style.display = "inline";
        discVal.textContent = money(disc, cur);
      } else {
        discWrap.style.display = "none";
      }
    }

    const netPayEl = form.querySelector("#previewNetPay");
    if (netPayEl) {
      netPayEl.textContent = money(netPayable, cur);
    }

    const remTag = form.querySelector("#previewDueRemainingTag");
    if (remTag) {
      const rem = Math.max(0, netPayable - amount);
      if (rem > 0) {
        remTag.style.color = "#b45309";
        remTag.textContent = `বাকি থাকবে: ${money(rem, cur)}`;
      } else {
        remTag.style.color = "#059669";
        remTag.textContent = "পরিশোধিত হবে ✓";
      }
    }
  };

  // ইংরেজি সংখ্যা লিখলে স্বয়ংক্রিয় বাংলায় রূপান্তর ও লাইভ রিক্যালকুলেশন
  amountInput.addEventListener("input", () => {
    const val = amountInput.value;
    const bnVal = toBn(val);
    if (val !== bnVal) amountInput.value = bnVal;
    updateCalculation(false);
  });

  discountInput.addEventListener("input", () => {
    const val = discountInput.value;
    const bnVal = toBn(val);
    if (val !== bnVal) discountInput.value = bnVal;
    updateCalculation(true);
  });

  // দ্রুত বোতাম ইভেন্ট
  form.querySelector("#btnDueFull")?.addEventListener("click", () => {
    discountInput.value = "০";
    amountInput.value = toBn(due);
    updateCalculation(false);
    amountInput.focus();
  });

  form.querySelector("#btnApplyDisc50")?.addEventListener("click", () => {
    discountInput.value = toBn(50);
    updateCalculation(true);
    amountInput.focus();
  });

  form.querySelector("#btnApplyDisc100")?.addEventListener("click", () => {
    discountInput.value = toBn(100);
    updateCalculation(true);
    amountInput.focus();
  });

  form.querySelector("#btnDueZero")?.addEventListener("click", () => {
    amountInput.value = "০";
    updateCalculation(false);
    amountInput.focus();
  });

  // রিসিট যাচাই টগল ইভেন্ট
  const receiverWrap = form.querySelector("#delivReceiverWrap");
  const receiverInput = form.querySelector("#delivReceiverName");
  const receiverErr = form.querySelector("#delivReceiverErr");
  form.querySelectorAll('input[name="delivHasReceipt"]').forEach((r) => {
    r.addEventListener("change", () => {
      if (r.value === "no" && r.checked) {
        receiverWrap.style.display = "block";
        receiverInput.focus();
      } else if (r.value === "yes" && r.checked) {
        receiverWrap.style.display = "none";
        if (receiverErr) receiverErr.style.display = "none";
      }
    });
  });

  const getReceiptInfo = () => {
    const hasReceipt = form.querySelector('input[name="delivHasReceipt"]:checked')?.value === "yes";
    let receivedBy = "";
    if (hasReceipt) {
      receivedBy = freshOrder.customerName || "গ্রাহক নিজে";
      if (receiverErr) receiverErr.style.display = "none";
      return { ok: true, hasReceipt, receivedBy };
    }
    receivedBy = receiverInput?.value.trim() || "";
    if (!receivedBy) {
      if (receiverErr) receiverErr.style.display = "block";
      receiverInput?.focus();
      toast("রিসিট ছাড়া ডেলিভারি নিতে হলে গ্রহীতার নাম লেখা আবশ্যক।", "err", 3000);
      return { ok: false };
    }
    return { ok: true, hasReceipt, receivedBy };
  };

  // অ্যাকশন ১: টাকা জমা ও ডিসকাউন্ট নিয়ে ডেলিভারি
  const btnCollectAndDeliver = api.foot.querySelector("#btnCollectAndDeliver");
  btnCollectAndDeliver?.addEventListener("click", async () => {
    form.querySelector("#f-delivAmount").classList.remove("has-error");
    const amount = num(amountInput.value);
    const discount = num(discountInput.value);

    if (amount <= 0 && discount <= 0) {
      form.querySelector("#f-delivAmount").classList.add("has-error");
      toast("টাকার পরিমাণ বা ডিসকাউন্ট লিখুন অথবা 'বকেয়া রেখেই ডেলিভারি' বাটনে চাপুন।", "err", 3000);
      amountInput.focus();
      return;
    }

    const receiptInfo = getReceiptInfo();
    if (!receiptInfo.ok) return;
    const { hasReceipt, receivedBy } = receiptInfo;

    const method = methodSelect.value || "ক্যাশ";
    const date = dateInput.value || todayISO();
    let note = noteInput.value.trim();
    if (!note) {
      note = discount > 0
        ? `অর্ডার #${freshOrder.orderNo} ডেলিভারির সময় বাকি পরিশোধ (ছাড়: ${money(discount, cur)})`
        : `অর্ডার #${freshOrder.orderNo} ডেলিভারির সময় বাকি পরিশোধ`;
    }
    const completeActiveTasks = completeTasksCb ? completeTasksCb.checked : true;
    const delivStaffName = currentOperator.name;
    const delivStaffRole = currentOperator.role;
    const delivStaffId = currentOperator.id;

    busy(btnCollectAndDeliver, true);
    try {
      // ১. বকেয়া টাকা ও ডিসকাউন্ট ক্যাশবুকে ও অর্ডারে সংরক্ষণ
      await payOrderDue(freshOrder.id, amount, {
        method,
        date,
        note,
        discount,
        collectorName: delivStaffName,
        collectorRole: delivStaffRole
      });

      // ২. অর্ডার স্ট্যাটাস 'delivered' করা
      const receiptTag = hasReceipt ? "[রিসিট: হ্যাঁ]" : `[রিসিট: না, গ্রহীতা: ${receivedBy}]`;
      const statusNote = discount > 0
        ? `ডেলিভারি সম্পন্ন (জমা: ${money(amount, cur)}, ছাড়: ${money(discount, cur)}) ${receiptTag} · প্রদানকারী: ${delivStaffName}`
        : `ডেলিভারি সম্পন্ন (জমা: ${money(amount, cur)}) ${receiptTag} · প্রদানকারী: ${delivStaffName}`;
      await updateOrderStatus(freshOrder.id, "delivered", statusNote, {
        completeActiveTasks,
        hasReceipt,
        receivedBy,
        deliveredByStaffName: delivStaffName,
        deliveredByRole: delivStaffRole,
        deliveredByUserId: delivStaffId
      });

      api.close();
      busy(btnCollectAndDeliver, false);
      const discMsg = discount > 0 ? ` ও ${money(discount, cur)} ছাড়` : "";
      const payMsg = amount > 0 ? ` এবং ${money(amount, cur)} জমা` : "";
      toast(`অর্ডার #${toBn(freshOrder.orderNo)} ডেলিভারি সম্পন্ন${payMsg}${discMsg} হয়েছে ✅`, "ok", 3500);
      await ctx.refresh();
      if (typeof onComplete === "function") onComplete();

      // ৩. গ্রাহকের জন্য মানি রিসিপ্ট প্রিন্ট করার প্রস্তাব
      const wantReceipt = await dialog({
        emoji: "🧾",
        title: "মানি রিসিপ্ট প্রিন্ট করবেন?",
        message: `অর্ডার #${toBn(freshOrder.orderNo)}-এর ডেলিভারি সম্পন্ন হয়েছে। কাস্টমারের জন্য রসিদ প্রিন্ট করতে চান?`,
        okText: "🖨️ হ্যাঁ, রিসিপ্ট প্রিন্ট করুন",
        cancelText: "পরে করব"
      });

      if (wantReceipt) {
        const latestOrder = (await getOrder(freshOrder.id)) || freshOrder;
        printOrderReceipt(latestOrder);
      }
    } catch (err) {
      toast(err?.message || "ডেলিভারি ও জমা সম্পন্ন করা যায়নি।", "err");
    } finally {
      busy(btnCollectAndDeliver, false);
    }
  });

  // অ্যাকশন ২: বকেয়া রেখেই ডেলিভারি সম্পন্ন করা
  const btnDeliverWithDue = api.foot.querySelector("#btnDeliverWithDue");
  btnDeliverWithDue?.addEventListener("click", async () => {
    const receiptInfo = getReceiptInfo();
    if (!receiptInfo.ok) return;
    const { hasReceipt, receivedBy } = receiptInfo;

    const discount = num(discountInput.value);
    const netDue = Math.max(0, due - discount);

    const ok = await dialog({
      emoji: "⚠️",
      title: "বকেয়া রেখেই ডেলিভারি করবেন?",
      message: `অর্ডারটিতে এখনো ${money(netDue, cur)} বকেয়া থাকবে${discount > 0 ? ` (${money(discount, cur)} ছাড় দেওয়ার পর)` : ""}। কোনো টাকা জমা না নিয়েই কি ডেলিভারি সম্পন্ন করতে চান?`,
      okText: "হ্যাঁ, বকেয়া রেখে ডেলিভারি",
      cancelText: "না, ফিরে যান"
    });

    if (!ok) return;

    const completeActiveTasks = completeTasksCb ? completeTasksCb.checked : true;
    const delivStaffName = currentOperator.name;
    const delivStaffRole = currentOperator.role;
    const delivStaffId = currentOperator.id;

    busy(btnDeliverWithDue, true);
    try {
      if (discount > 0) {
        await updateOrderDiscount(freshOrder.id, (num(freshOrder.discount) || 0) + discount);
      }
      const receiptTag = hasReceipt ? "[রিসিট: হ্যাঁ]" : `[রিসিট: না, গ্রহীতা: ${receivedBy}]`;
      await updateOrderStatus(freshOrder.id, "delivered", `বকেয়া রেখেই ডেলিভারি সম্পন্ন (বকেয়া: ${money(netDue, cur)}) ${receiptTag} · প্রদানকারী: ${delivStaffName}`, {
        completeActiveTasks,
        hasReceipt,
        receivedBy,
        deliveredByStaffName: delivStaffName,
        deliveredByRole: delivStaffRole,
        deliveredByUserId: delivStaffId
      });
      api.close();
      toast(`অর্ডার #${toBn(freshOrder.orderNo)} বকেয়াসহ ডেলিভারি মার্ক করা হয়েছে ⚠️`, "info", 3500);
      await ctx.refresh();
      if (typeof onComplete === "function") onComplete();
    } catch (err) {
      toast(err?.message || "ডেলিভারি সম্পন্ন করা যায়নি।", "err");
    } finally {
      busy(btnDeliverWithDue, false);
    }
  });
}
