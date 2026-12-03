/* =============================================================
   জমা / খরচ ফর্ম (তৈরি ও সম্পাদনা)
   ============================================================= */

import { esc, num, toBn, toInputDate, money } from "../utils.js";
import { CASH_CATEGORIES, PAYMENT_METHODS } from "../config.js";
import { savePayment } from "../store.js";
import { sheet, toast, busy } from "../ui.js";

/**
 * @param {object} ctx
 * @param {"in"|"out"} defaultType
 * @param {object|null} order অর্ডারের সাথে জুড়ে দিতে চাইলে
 * @param {object|null} editPayment বিদ্যমান লেনদেন এডিট করার জন্য
 */
export function openPaymentForm(ctx, defaultType = "in", order = null, editPayment = null) {
  const isEdit = Boolean(editPayment?.id);
  const type = editPayment ? editPayment.type : defaultType;
  const categories = CASH_CATEGORIES[type] || [];

  const initAmount = editPayment
    ? esc(toBn(editPayment.amount))
    : order
      ? esc(toBn(Math.max(0, num(order.total) - num(order.advance))))
      : "";

  const initCategory = editPayment
    ? editPayment.category
    : order
      ? "বাকি পরিশোধ"
      : categories[0] || "";

  const initMethod = editPayment?.method || "ক্যাশ";
  const initDate = toInputDate(editPayment?.date || new Date());
  const initPerson = editPayment?.customerName || order?.customerName || "";
  const initOrderNo = editPayment?.orderNo || order?.orderNo || "";
  const initNote = editPayment?.note || "";

  const body = `
    <form id="payForm" novalidate autocomplete="off">
      <div class="tabs" style="margin-bottom:12px">
        <button type="button" data-type="in" class="${type === "in" ? "active" : ""}">⬇ জমা (Income)</button>
        <button type="button" data-type="out" class="${type === "out" ? "active" : ""}">⬆ খরচ (Expense)</button>
      </div>

      <input type="hidden" name="type" id="payType" value="${type}" />

      <div class="field" id="f-amount">
        <label class="field-label req" for="amount">টাকার পরিমাণ</label>
        <input class="input" id="amount" name="amount" inputmode="decimal"
          value="${initAmount}" placeholder="০" required style="font-size:16px;font-weight:700" />
        <div class="error-text">টাকার পরিমাণ লিখুন।</div>
      </div>

      <div class="field" id="f-category">
        <label class="field-label req" for="category">খাত / বিবরণ</label>
        <input class="input" id="category" name="category" list="catList"
          value="${esc(initCategory)}" placeholder="খাত লিখুন বা বেছে নিন" required />
        <datalist id="catList">
          ${categories.map((c) => `<option value="${esc(c)}"></option>`).join("")}
        </datalist>
        <div class="error-text">খাত লিখুন।</div>
      </div>

      <div class="field-row">
        <div class="field">
          <label class="field-label" for="method">পরিশোধের মাধ্যম</label>
          <select class="select" id="method" name="method">
            ${PAYMENT_METHODS.map((m) => `<option value="${esc(m)}" ${initMethod === m ? "selected" : ""}>${esc(m)}</option>`).join("")}
          </select>
        </div>
        <div class="field">
          <label class="field-label" for="date">তারিখ</label>
          <input class="input" id="date" name="date" type="date" value="${initDate}" />
        </div>
      </div>

      <div class="field-row">
        <div class="field">
          <label class="field-label" for="customerName">গ্রাহক / সংশ্লিষ্ট ব্যক্তি</label>
          <input class="input" id="customerName" name="customerName" value="${esc(initPerson)}" placeholder="যেমন: রহিম / বাড়িওয়ালা" />
        </div>
        <div class="field">
          <label class="field-label" for="orderNo">অর্ডার নং (ঐচ্ছিক)</label>
          <input class="input" id="orderNo" name="orderNo" type="text" inputmode="numeric" value="${initOrderNo ? toBn(initOrderNo) : ""}" placeholder="যেমন: ১০৮৬০" />
        </div>
      </div>

      <div class="field">
        <label class="field-label" for="note">নোট / অতিরিক্ত তথ্য</label>
        <input class="input" id="note" name="note" value="${esc(initNote)}" placeholder="যেমন: দোকান ভাড়া, ফেব্রিক কেনা" />
      </div>
    </form>`;

  const api = sheet({
    title: isEdit
      ? (type === "in" ? "জমা লেনদেন সম্পাদনা" : "খরচ লেনদেন সম্পাদনা")
      : (type === "in" ? "নতুন জমা যোগ করুন" : "নতুন খরচ যোগ করুন"),
    body,
    foot: `
      <div style="display:flex;align-items:center;justify-content:flex-end;gap:10px;width:100%">
        <button class="btn btn-ghost" type="button" data-sheet-close>✕ বাতিল</button>
        <button class="btn btn-primary" type="submit" form="payForm">
          ${isEdit ? "💾 পরিবর্তন সংরক্ষণ করুন" : "➕ সংরক্ষণ করুন"}
        </button>
      </div>
    `
  });

  const form = api.body.querySelector("#payForm");
  let currentType = type;

  api.body.querySelectorAll("[data-type]").forEach((btn) =>
    btn.addEventListener("click", () => {
      currentType = btn.dataset.type;
      api.body.querySelectorAll("[data-type]").forEach((b) => b.classList.toggle("active", b === btn));
      form.querySelector("#payType").value = currentType;
      const list = CASH_CATEGORIES[currentType] || [];
      form.querySelector("#catList").innerHTML = list.map((c) => `<option value="${esc(c)}"></option>`).join("");
      if (!isEdit || form.querySelector("#category").value === "") {
        form.querySelector("#category").value = list[0] || "";
      }
    })
  );

  let isSubmittingPay = false;
  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    if (isSubmittingPay) return;
    form.querySelectorAll(".field").forEach((f) => f.classList.remove("has-error"));

    const amount = num(form.querySelector("#amount").value);
    const category = form.querySelector("#category").value.trim();
    const customerName = form.querySelector("#customerName").value.trim();
    const orderNo = num(form.querySelector("#orderNo").value);

    if (amount <= 0) {
      form.querySelector("#f-amount").classList.add("has-error");
      toast("টাকার পরিমাণ লিখুন", "err");
      return;
    }
    if (!category) {
      form.querySelector("#f-category").classList.add("has-error");
      toast("খাত লিখুন", "err");
      return;
    }

    const btn = api.foot.querySelector('button[type="submit"]');
    isSubmittingPay = true;
    busy(btn, true);

    try {
      const payload = {
        type: currentType,
        amount,
        category,
        method: form.querySelector("#method").value,
        date: form.querySelector("#date").value || new Date().toISOString(),
        note: form.querySelector("#note").value.trim(),
        orderId: editPayment?.orderId || order?.id || "",
        orderNo: orderNo || order?.orderNo || 0,
        customerName: customerName || order?.customerName || ""
      };

      if (isEdit) {
        payload.id = editPayment.id;
        payload.createdAt = editPayment.createdAt;
      }

      await savePayment(payload);
      api.close();
      toast(isEdit ? "লেনদেন আপডেট হয়েছে ✅" : (currentType === "in" ? "জমা যোগ হয়েছে ✅" : "খরচ যোগ হয়েছে ✅"));
      await ctx.refresh();
    } catch (err) {
      toast(err?.message || "সংরক্ষণ করা যায়নি", "err");
    } finally {
      isSubmittingPay = false;
      busy(btn, false);
    }
  });

  return api;
}
