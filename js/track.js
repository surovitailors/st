/* =============================================================
   কাস্টমার ট্র্যাকিং পেজ — মোবাইল নম্বর দিয়ে অর্ডারের অবস্থা
   ============================================================= */

import { loadSettings, mode } from "./store.js";
import { localDb } from "./db-local.js";
import { firebaseDb, initFirebase } from "./db-firebase.js";
import { ORDER_STATUSES } from "./config.js";
import {
  toBn, esc, money, formatDate, formatTime, normalizePhone,
  isValidPhone, formatPhone, daysLeftLabel, num
} from "./utils.js";
import { toast } from "./ui.js";

const form = document.getElementById("trackForm");
const phoneInput = document.getElementById("phone");
const resultBox = document.getElementById("trackResult");
const shopNameEl = document.getElementById("shopName");
const phoneField = document.getElementById("phoneField");

let appSettings = null;

async function init() {
  appSettings = await loadSettings();
  if (shopNameEl && appSettings.shopName) {
    shopNameEl.textContent = appSettings.shopName;
  }
  const trackLogoEl = document.querySelector("#trackHead .logo");
  if (trackLogoEl && appSettings.shopLogo) {
    trackLogoEl.style.background = "#ffffff";
    trackLogoEl.style.padding = "3px";
    trackLogoEl.innerHTML = `<img src="${esc(appSettings.shopLogo)}" alt="${esc(appSettings.shopName || "লোগো")}" style="width:100%;height:100%;object-fit:cover;border-radius:13px;display:block" />`;
  }
  if (appSettings.themeColor && /^#[0-9a-fA-F]{6}$/.test(appSettings.themeColor)) {
    document.documentElement.style.setProperty("--primary", appSettings.themeColor);
    const trackHeadEl = document.getElementById("trackHead");
    if (trackHeadEl) {
      trackHeadEl.style.background = `linear-gradient(135deg, ${appSettings.themeColor}, color-mix(in srgb, ${appSettings.themeColor} 72%, #000))`;
    }
  }
  document.title = `অর্ডার ট্র্যাকিং — ${appSettings.shopName || "টেইলার্স শপ"}`;

  // URL এ ?phone=... থাকলে সরাসরি সার্চ করা
  const params = new URLSearchParams(window.location.search);
  const qPhone = params.get("phone");
  if (qPhone) {
    phoneInput.value = formatPhone(qPhone);
    runTrack(qPhone);
  }

  form?.addEventListener("submit", (e) => {
    e.preventDefault();
    const raw = phoneInput.value.trim();
    runTrack(raw);
  });
}

async function runTrack(rawPhone) {
  const phone = normalizePhone(rawPhone);
  phoneField?.classList.remove("has-error");

  if (!isValidPhone(phone)) {
    phoneField?.classList.add("has-error");
    phoneInput.focus();
    return;
  }

  resultBox.innerHTML = `
    <div class="card" style="text-align:center;padding:32px 16px">
      <div class="spinner" style="margin:0 auto 12px"></div>
      <p class="muted">অর্ডার খোঁজা হচ্ছে…</p>
    </div>`;

  try {
    const orders = await fetchCustomerOrders(phone);
    renderResults(orders, phone);
  } catch (err) {
    console.error("Tracking error:", err);
    resultBox.innerHTML = `
      <div class="card banner danger" style="margin-top:14px">
        <span>⚠️</span>
        <div>তথ্য আনতে সমস্যা হয়েছে: ${esc(err?.message || "কিছু ভুল হয়েছে")}</div>
      </div>`;
  }
}

async function fetchCustomerOrders(phone) {
  const target = normalizePhone(phone);
  const results = [];

  if (mode === "firebase") {
    try {
      await initFirebase();
      const list = await firebaseDb.list("publicTracking");
      for (const item of list) {
        if (normalizePhone(item.customerPhone) === target) {
          results.push(item);
        }
      }
    } catch (e) {
      console.warn("Firestore publicTracking fetch error:", e);
    }
  }

  // লোকাল স্টোরেজ চেক (লোকাল মোড বা অফলাইন ক্যাশে)
  for (let i = 0; i < localStorage.length; i++) {
    const key = localStorage.key(i);
    if (key && key.startsWith("tailor.tracking.")) {
      try {
        const item = JSON.parse(localStorage.getItem(key) || "{}");
        if (normalizePhone(item.customerPhone) === target) {
          if (!results.some((r) => r.orderNo === item.orderNo && r.items === item.items)) {
            results.push({ id: key.replace("tailor.tracking.", ""), ...item });
          }
        }
      } catch {}
    }
  }

  // এছাড়াও localDb এর সরাসরি orders চেক
  try {
    const localOrders = await localDb.list("orders");
    for (const ord of localOrders) {
      if (normalizePhone(ord.customerPhone) === target) {
        if (!results.some((r) => r.orderNo === ord.orderNo)) {
          results.push(ord);
        }
      }
    }
  } catch {}

  // তারিখের ভিত্তিতে সাজানো (নতুন আগে)
  results.sort((a, b) => new Date(b.orderDate || b.createdAt || 0) - new Date(a.orderDate || a.createdAt || 0));
  return results;
}

function renderResults(orders, phone) {
  if (!orders || orders.length === 0) {
    resultBox.innerHTML = `
      <div class="card" style="text-align:center;padding:36px 16px;margin-top:14px">
        <div style="font-size:38px;margin-bottom:8px">📭</div>
        <h3 style="margin-bottom:6px">কোনো অর্ডার পাওয়া যায়নি</h3>
        <p class="muted tiny" style="max-width:320px;margin:0 auto">
          <strong>${esc(formatPhone(phone))}</strong> নম্বরে এই মুহূর্তে কোনো অর্ডার নেই।
          দয়া করে দোকানে যোগাযোগ করুন।
        </p>
        ${appSettings.shopPhone ? `
          <div style="margin-top:16px">
            <a class="btn btn-soft btn-sm" href="tel:${esc(appSettings.shopPhone)}">📞 দোকানে কল করুন</a>
          </div>` : ""}
      </div>`;
    return;
  }

  const stepsList = ORDER_STATUSES.filter((s) => s.id !== "cancelled");
  const cur = appSettings.currency || "৳";

  const cardsHtml = orders.map((o) => {
    const currentStepIndex = stepsList.findIndex((s) => s.id === o.status);
    const isCancelled = o.status === "cancelled";
    const statusObj = ORDER_STATUSES.find((s) => s.id === o.status) || ORDER_STATUSES[0];

    const { text: deliveryText, tone: deliveryTone } = o.deliveryDate
      ? daysLeftLabel(o.deliveryDate)
      : { text: "", tone: "" };

    const showAmount = appSettings.trackShowAmount !== false && o.total != null;
    const due = Math.max(0, num(o.total) - num(o.advance));

    return `
      <div class="card" style="margin-top:14px">
        <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:10px;margin-bottom:10px">
          <div>
            <div style="font-size:17px;font-weight:700;color:var(--primary, #D92338)">
              অর্ডার #${toBn(o.orderNo || "")}
            </div>
            <div style="font-size:14px;font-weight:600;margin-top:2px">
              ${esc(o.items || "পোশাক")} ${num(o.quantity) > 1 ? `(${toBn(o.quantity)} পিস)` : ""}
            </div>
            <div class="tiny muted" style="margin-top:2px">
              কাস্টমার: ${esc(o.customerName || "—")}
            </div>
          </div>
          <span class="pill ${isCancelled ? "pill-danger" : o.status === "ready" ? "pill-ok" : o.status === "delivered" ? "pill-teal" : "pill-warn"}">
            ${statusObj.icon} ${esc(statusObj.label)}
          </span>
        </div>

        ${o.deliveryDate ? `
          <div style="display:flex;justify-content:space-between;align-items:center;padding:8px 10px;background:#f8fafc;border-radius:10px;margin-bottom:12px">
            <span class="tiny muted">সম্ভাব্য ডেলিভারি:</span>
            <strong style="font-size:13px">${formatDate(o.deliveryDate)} (${esc(deliveryText)})</strong>
          </div>` : ""}

        <!-- স্টেপ প্রগ্রেস বার -->
        ${!isCancelled ? `
          <div class="steps" style="margin:14px 0 10px">
            ${stepsList.map((s, idx) => {
              const isDone = currentStepIndex > idx || o.status === "delivered";
              const isCurrent = currentStepIndex === idx && o.status !== "delivered";
              return `
                <div class="step ${isDone ? "done" : ""} ${isCurrent ? "current" : ""}">
                  <div class="bar"></div>
                  <span class="ico">${s.icon}</span>
                  <span class="lbl">${esc(s.label)}</span>
                </div>`;
            }).join("")}
          </div>` : `
          <div class="banner danger" style="margin:10px 0">
            <span>✖️</span>
            <div>এই অর্ডারটি বাতিল করা হয়েছে।</div>
          </div>`}

        <!-- টাকার হিসাব (অনুমোদন থাকলে) -->
        ${showAmount ? `
          <div class="kv" style="margin-top:10px">
            <span>মোট টাকা</span>
            <strong>${money(o.total, cur)}</strong>
          </div>
          <div class="kv">
            <span>অগ্রিম পরিশোধ</span>
            <strong class="amount pos">${money(o.advance || 0, cur)}</strong>
          </div>
          <div class="kv total">
            <span>বাকি টাকা</span>
            <strong class="${due > 0 ? "amount neg" : "amount pos"}">${money(due, cur)}</strong>
          </div>` : ""}

        <!-- যোগাযোগ বাটন -->
        ${appSettings.shopPhone ? `
          <div style="margin-top:14px;display:flex;gap:8px">
            <a class="btn btn-soft btn-block" href="tel:${esc(appSettings.shopPhone)}">
              📞 দোকানে কল করুন
            </a>
          </div>` : ""}
      </div>`;
  }).join("");

  resultBox.innerHTML = `
    <div style="margin-top:18px">
      <div style="font-size:14px;font-weight:600;margin-bottom:6px">
        পাওয়া গেছে: ${toBn(orders.length)} টি অর্ডার
      </div>
      ${cardsHtml}
    </div>`;
}

init().catch((e) => console.error(e));
