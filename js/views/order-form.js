/* =============================================================
   অর্ডার ফর্ম — নতুন অর্ডার ও এডিট (বটম শিট)
   ইউজারের সুনির্দিষ্ট অপশন ও পরিমাপ অনুযায়ী ৬টি পোশাকের সমন্বয়:
   ১. কামিজ (পাইপিন, কর্ড পাইপিন, চেন, হাতা স্টাইল, সামনের ও পিছনের গলা)
   ২. শার্ট (বক্স/ফলস্ প্লেট, হাফ/ফুল হাতা, টি-শার্ট/চাইনিজ কলার)
   ৩. প্যান্ট (সাইড/ক্রস পকেট, ব্যাক পকেট ১/২টি, ফোল্ডিং/নরমাল)
   ৪. পায়জামা (কাবলী/প্লাজো/প্যান্ট/চুরি/চুজ/পাকিস্তানি, রাবার/ফিতা)
   ৫. ব্লাউজ (হুক/বোতাম/টিপ, ফিতা, পাইপিন, ডবল/সিঙ্গেল, বোম্বে কাটিং, ফলস কাপড়)
   ৬. বোরখা (কামিজের অনুরূপ)
   ৭. পাঞ্জাবি
   ============================================================= */

import { esc, num, toBn, toInputDate, addDays, normalizePhone, isValidPhone, formatPhone, formatDate, money, asDate } from "../utils.js";
import { ORDER_STATUSES, getRoleNameBn, getUserPermissions, canUser } from "../config.js";
import { saveOrder, saveCustomer, findCustomerByPhone, getNextOrderNo, listOrders, listCustomers, allocateUniqueOrderNo, getActiveUsers, getCurrentUser } from "../store.js";
import { sheet, toast, clearErrors, busy, dialog } from "../ui.js";
import { printOrderReceipt, printCombinedFamilyReceipt } from "./print-receipt.js";
import { getTailorOptions } from "../tailor-options.js";
import { triggerOrderCreatedSms } from "../sms.js";

/**
 * @param {object} ctx অ্যাপ কনটেক্সট
 * @param {object|null} order এডিট করার অর্ডার (নতুন হলে null)
 * @param {{phone?:string}} preset আগে থেকে দেওয়া তথ্য
 */
export function openOrderForm(ctx, order = null, preset = {}) {
  const isCustomerMode = Boolean(preset?.customerProfileOnly);
  const custProfile = preset?.customer || null;
  const isEdit = isCustomerMode ? Boolean(custProfile?.id) : Boolean(order?.id);
  const settings = ctx.state.settings;
  const tailorOpts = getTailorOptions(settings);
  const FABRIC_OPTIONS = tailorOpts.fabric;
  const activeUsers = getActiveUsers();
  const currentOperator = getCurrentUser();
  const perms = getUserPermissions(currentOperator);

  if (!isCustomerMode) {
    if (isEdit && !perms.canEditOrders) {
      toast("আপনার আইডিতে অর্ডার সম্পাদনার অনুমতি নেই 🔒", "err", 4000);
      return;
    }
    if (!isEdit && !perms.canCreateOrders) {
      toast("আপনার আইডিতে নতুন অর্ডার তৈরির অনুমতি নেই 🔒", "err", 4000);
      return;
    }
  }

  const o = isCustomerMode
    ? {
      orderNo: "",
      customerName: custProfile?.name || "",
      customerPhone: custProfile?.phone || preset.phone || "",
      items: custProfile?.itemsSummary || "",
      quantity: 1,
      fabric: FABRIC_OPTIONS[0],
      styleNote: custProfile?.note || "",
      total: "",
      advance: "",
      discount: 0,
      status: "pending",
      orderDate: toInputDate(new Date()),
      deliveryDate: toInputDate(addDays(settings.defaultDeliveryDays || 7)),
      measurements: custProfile?.measurements || {},
      deliverTo: custProfile?.address || "",
      itemsList: Array.isArray(custProfile?.savedDresses) ? custProfile.savedDresses : []
    }
    : (order || {
      orderNo: "",
      customerName: "",
      customerPhone: preset.phone || "",
      items: "",
      quantity: 1,
      fabric: FABRIC_OPTIONS[0],
      styleNote: "",
      total: "",
      advance: "",
      discount: 0,
      status: "pending",
      orderDate: toInputDate(new Date()),
      deliveryDate: toInputDate(addDays(settings.defaultDeliveryDays || 7)),
      measurements: {},
      deliverTo: "",
      itemsList: []
    });

  if (o.fabric === "কাপড় ছাড়া শুধু সেলাই") {
    o.fabric = "শুধু সেলাই";
  }

  // পূর্বের অর্ডার থেকে কি কি ড্রেস সিলেক্ট ছিল তা নির্ধারণ
  const itemsText = String(o.items || "").toLowerCase();
  const hasItemsList = Array.isArray(o.itemsList) && o.itemsList.length > 0;

  let initKamiz = false;
  let initBorkha = false;
  let initShirt = false;
  let initPant = false;
  let initPajama = false;
  let initBlouse = false;
  let initPanjabi = false;
  let initMaxi = false;
  let initKoti = false;
  let initFrock = false;
  let initGown = false;
  let initLehenga = false;
  let initOther = false;

  if (hasItemsList) {
    o.itemsList.forEach((it) => {
      const n = String(it.name || "").toLowerCase();
      if (n.includes("কামিজ") || n.includes("কুর্তি") || n.includes("থ্রি-পিস") || n.includes("থ্রি পিস") || n.includes("টু-পিস") || n.includes("টু পিস") || n.includes("৩ পিস") || n.includes("২ পিস") || it.type === "kamiz") initKamiz = true;
      if (n.includes("বোরখা") || n.includes("বোরকা") || it.type === "borkha") initBorkha = true;
      if (n.includes("শার্ট") || it.type === "shirt") initShirt = true;
      if (n.includes("প্যান্ট") || n.includes("ট্রাউজার") || it.type === "pant") initPant = true;
      if (n.includes("পায়জামা") || n.includes("পাজামা") || n.includes("সালোয়ার") || n.includes("প্লাজো") || it.type === "pajama" || n.includes("থ্রি-পিস") || n.includes("থ্রি পিস") || n.includes("টু-পিস") || n.includes("টু পিস") || n.includes("৩ পিস") || n.includes("২ পিস")) initPajama = true;
      if (n.includes("ব্লাউজ") || it.type === "blouse") initBlouse = true;
      if (n.includes("পাঞ্জাবি") || it.type === "panjabi") initPanjabi = true;
      if (n.includes("ম্যাক্সি") || n.includes("নাইটি") || it.type === "maxi") initMaxi = true;
      if (n.includes("কোটি") || n.includes("ওয়াস্কোট") || it.type === "koti") initKoti = true;
      if (n.includes("ফ্রক") || it.type === "frock") initFrock = true;
      if (n.includes("গাউন") || it.type === "gown") initGown = true;
      if (n.includes("লেহেঙ্গা") || it.type === "lehenga") initLehenga = true;
      if (n.includes("অন্যান্য") || it.type === "other") initOther = true;
    });
  } else {
    initKamiz = itemsText.includes("কামিজ") || itemsText.includes("কুর্তি") || itemsText.includes("থ্রি-পিস") || itemsText.includes("থ্রি পিস") || itemsText.includes("টু-পিস") || itemsText.includes("টু পিস") || itemsText.includes("৩ পিস") || itemsText.includes("২ পিস");
    initBorkha = itemsText.includes("বোরখা") || itemsText.includes("বোরকা");
    initShirt = itemsText.includes("শার্ট");
    initPant = itemsText.includes("প্যান্ট") || itemsText.includes("ট্রাউজার");
    initPajama = itemsText.includes("পায়জামা") || itemsText.includes("পাজামা") || itemsText.includes("সালোয়ার") || itemsText.includes("থ্রি-পিস") || itemsText.includes("থ্রি পিস") || itemsText.includes("টু-পিস") || itemsText.includes("টু পিস") || itemsText.includes("৩ পিস") || itemsText.includes("২ পিস");
    initBlouse = itemsText.includes("ব্লাউজ");
    initPanjabi = itemsText.includes("পাঞ্জাবি");
    initMaxi = itemsText.includes("ম্যাক্সি") || itemsText.includes("নাইটি");
    initKoti = itemsText.includes("কোটি") || itemsText.includes("ওয়াস্কোট");
    initFrock = itemsText.includes("ফ্রক");
    initGown = itemsText.includes("গাউন");
    initLehenga = itemsText.includes("লেহেঙ্গা");
    initOther = itemsText.includes("অন্যান্য");
  }

  // কিবোর্ড শর্টকাট প্রিসেট (১ = ১পিস কামিজ, ২ = ২পিস কামিজ+পায়জামা ওড়না ছাড়া, ৩ = ৩পিস কামিজ+পায়জামা ওড়না সহ)
  if (!isEdit && preset?.piecePreset) {
    initKamiz = true;
    initPajama = preset.piecePreset === 2 || preset.piecePreset === 3;
    initBorkha = false;
    initShirt = false;
    initPant = false;
    initBlouse = false;
    initPanjabi = false;
    initMaxi = false;
    initKoti = false;
    initFrock = false;
    initGown = false;
    initLehenga = false;
    initOther = false;
  }

  // বিভিন্ন পোশাকের আইটেম ডেটা আলাদা করা
  const findItem = (typeKeywords, dressType = "") => o.itemsList?.find((it) => {
    if (dressType && it.type === dressType) return true;
    const n = String(it.name || "").toLowerCase();
    return typeKeywords.some((k) => n.includes(k));
  });

  const kamizIt = findItem(["কামিজ", "কুর্তি", "বোরখা", "বোরকা", "থ্রি-পিস", "থ্রি পিস", "টু-পিস", "টু পিস", "৩ পিস", "২ পিস"], "kamiz");
  const shirtIt = findItem(["শার্ট"]);
  const pantIt = findItem(["প্যান্ট", "ট্রাউজার"]);
  const pajamaIt = findItem(["পায়জামা", "পাজামা", "সালোয়ার", "প্লাজো"]);
  const blouseIt = findItem(["ব্লাউজ"]);
  const panjabiIt = findItem(["পাঞ্জাবি"]);
  const maxiIt = findItem(["ম্যাক্সি", "নাইটি"]);
  const kotiIt = findItem(["কোটি", "ওয়াস্কোট"]);
  const frockIt = findItem(["ফ্রক", "গাউন"], "frock_gown") || findItem(["ফ্রক"]);
  const gownIt = findItem(["গাউন"], "gown") || frockIt;
  const lehengaIt = findItem(["লেহেঙ্গা"]);
  const otherIt = findItem(["অন্যান্য"]) || o.itemsList?.find((it) => it.type === "other");

  // মাপসমূহ
  const km = kamizIt?.measurements || (initKamiz || initBorkha ? o.measurements || {} : {});
  const sm = shirtIt?.measurements || (initShirt ? o.measurements || {} : {});
  const pnm = pantIt?.measurements || (initPant ? o.measurements || {} : {});
  const pm = pajamaIt?.measurements || (initPajama ? o.measurements || {} : {});
  const bm = blouseIt?.measurements || (initBlouse ? o.measurements || {} : {});
  const pjm = panjabiIt?.measurements || (initPanjabi ? o.measurements || {} : {});
  const mxm = maxiIt?.measurements || {};
  const ktm = kotiIt?.measurements || {};
  const frm = frockIt?.measurements || {};
  const gwm = gownIt?.measurements || {};
  const lhm = lehengaIt?.measurements || {};
  const otm = otherIt?.measurements || (initOther ? o.measurements || {} : {});

  // অপশনসমূহ
  const ko = { ...(kamizIt?.options || {}) };
  if (!isEdit && preset?.piecePreset) {
    if (preset.piecePreset === 1 || preset.piecePreset === 2) {
      ko.orna = "ওড়না নেই";
    } else if (preset.piecePreset === 3) {
      ko.orna = "ওড়না আছে";
    }
  } else if (!ko.orna) {
    const kamizPieceText = String(kamizIt?.pieceType || kamizIt?.name || o.pieceType || o.items || "").normalize("NFC");
    if (/ওড়না নেই|ওড়না নেই|ওড়না ছাড়া|ওড়না ছাড়া|টু[\s-]*পিস|২\s*পিস|২পিস/.test(kamizPieceText)) {
      ko.orna = "ওড়না নেই";
    } else if (initKamiz && !initPajama) {
      ko.orna = "ওড়না নেই";
    }
  }
  const so = shirtIt?.options || {};
  const pno = pantIt?.options || {};
  const po = pajamaIt?.options || {};
  const bo = blouseIt?.options || {};
  const pjo = panjabiIt?.options || {};
  const mxo = maxiIt?.options || {};
  const kto = kotiIt?.options || {};
  const fro = frockIt?.options || {};
  const gwo = gownIt?.options || {};
  const lho = lehengaIt?.options || {};
  const oto = otherIt?.options || {};

  const body = `
    <form id="orderForm" class="order-form-grid" novalidate autocomplete="off">
      <button type="submit" style="display:none" aria-hidden="true"></button>
      <!-- =========================================================
           বাম কলাম (ডেস্কটপ): কাস্টমার ও পোশাক নির্বাচন
           ========================================================= -->
      <div class="order-section-customer">
        <!-- ফ্যামিলি ব্যাচ নোটিশ ও অ্যারো নেভিগেশন ব্যানার -->
        <div id="familyBatchBanner" style="display:none;margin-bottom:10px;padding:8px 12px;background:var(--ok-bg);border:1.5px solid var(--ok);border-radius:8px;font-size:13px;color:var(--text-main)">
          <div style="display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:8px">
            <div>
              <strong style="font-size:13.5px;color:var(--ok)">👨‍👩‍👧‍👦 ফ্যামিলি ব্যাচ:</strong>
              <span id="familyBatchText" style="margin-left:4px;font-weight:700">১টি ড্রেস সংরক্ষিত</span>
            </div>
            <div style="display:flex;align-items:center;gap:6px">
              <button type="button" class="btn btn-sm btn-outline" id="btnPrevFamilyMember" title="আগের সদস্যের ড্রেস ও মাপ এডিট করুন" style="padding:2px 8px;font-size:11.5px;font-weight:700;background:var(--card);border:1px solid var(--ok);color:var(--ok);border-radius:6px;cursor:pointer">
                ◀ আগের সদস্য
              </button>
              <span id="familyMemberNavIndicator" style="font-size:11.5px;font-weight:800;color:var(--ok);padding:0 2px"></span>
              <button type="button" class="btn btn-sm btn-outline" id="btnNextFamilyMember" title="পরের সদস্য / নতুন এন্ট্রিতে যান" style="padding:2px 8px;font-size:11.5px;font-weight:700;background:var(--card);border:1px solid var(--ok);color:var(--ok);border-radius:6px;cursor:pointer">
                পরের সদস্য ▶
              </button>
              <button type="button" class="btn btn-sm" id="btnQuickFinishFamilyReceipt" style="background:var(--primary);color:#fff;font-weight:700;padding:3px 10px;font-size:11.5px;border:none;border-radius:6px;cursor:pointer">
                🖨️ যৌথ রসিদ
              </button>
            </div>
          </div>
          <!-- সদস্য তালিকা চিপস (যেকোনো সদস্যে ক্লিক করে দ্রুত এডিট করার সুবিধা) -->
          <div id="familyMemberChipsList" style="display:flex;gap:6px;flex-wrap:wrap;margin-top:8px;padding-top:6px;border-top:1px dashed var(--border)">
          </div>
        </div>

        <!-- ১. কাস্টমারের তথ্য ও অর্ডার নম্বর -->
        <div class="card order-card-compact">
          <div class="card-head">
            <span class="card-title">👤 ${isCustomerMode ? (isEdit ? `কাস্টমার প্রোফাইল এডিট — ${esc(custProfile?.name || "")}` : "নতুন কাস্টমারের তথ্য ও মাপ") : (isEdit ? `অর্ডার #${toBn(o.orderNo || "")} এডিট` : "কাস্টমারের তথ্য ও অর্ডার নম্বর")}</span>
            <button type="button" class="btn btn-outline btn-sm" id="btnTopClearOrder" title="ফর্মের সমস্ত ইনপুট রিসেট/ক্লিয়ার করুন" style="padding:4px 10px;font-size:12px">
              🧹 ক্লিয়ার
            </button>
          </div>

          <!-- ফ্যামিলি / গ্রুপ অর্ডার টগল সুইচ (বাই ডিফল্ট একক অর্ডার থাকবে) -->
          <div style="display:${isCustomerMode ? "none" : "flex"};justify-content:space-between;align-items:center;margin-bottom:10px;padding:6px 12px;background:var(--card-subtle);border:1.5px solid var(--border);border-radius:8px">
            <div style="display:flex;align-items:center;gap:6px">
              <span style="font-size:16px">👨‍👩‍👧‍👦</span>
              <span style="font-size:12.5px;font-weight:700;color:var(--text-main)">ফ্যামিলি / গ্রুপ অর্ডার:</span>
              <span id="familyToggleStatusText" style="font-size:11.5px;font-weight:600;color:var(--text-muted)">${o.familyGroupId ? '<b style="color:var(--primary)">(ফ্যামিলি মোড সক্রিয়)</b>' : '(একক অর্ডার)'}</span>
            </div>
            <label class="switch-toggle" style="position:relative;display:inline-block;width:38px;height:22px;margin:0;cursor:pointer">
              <input type="checkbox" id="toggleFamilyMode" ${o.familyGroupId ? "checked" : ""} style="opacity:0;width:0;height:0" />
              <span class="toggle-slider-knob" style="position:absolute;top:0;left:0;right:0;bottom:0;background:${o.familyGroupId ? "var(--primary)" : "var(--border-strong)"};border-radius:22px;transition:0.25s">
                <span class="toggle-circle" style="position:absolute;content:'';height:16px;width:16px;left:${o.familyGroupId ? "19px" : "3px"};bottom:3px;background-color:#ffffff;border-radius:50%;transition:0.25s;box-shadow:0 1px 3px rgba(0,0,0,0.25)"></span>
              </span>
            </label>
          </div>

          <div style="display:grid;grid-template-columns:${isCustomerMode ? "1fr" : "120px 1fr"};gap:8px;margin-bottom:8px">
            <div class="field" id="f-orderNo" style="margin-bottom:0;${isCustomerMode ? "display:none;" : ""}">
              <label class="field-label req" for="orderNo">অর্ডার নং</label>
              <input class="input" id="orderNo" name="orderNo" type="text" inputmode="numeric"
                value="${o.orderNo ? esc(toBn(o.orderNo)) : ""}" placeholder="১০০০" />
              <small class="tiny muted" style="display:block;margin-top:2px;font-size:10.5px;color:var(--text-muted)" title="বিদ্যমান কোনো অর্ডার নং লিখে Enter চাপলে তা এডিট করা যাবে">💡 Enter: এডিট</small>
              <div class="error-text">অর্ডার নম্বর লিখুন।</div>
            </div>

            <div class="field" id="f-phone" style="margin-bottom:0">
              <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:2px">
                <label class="field-label req" for="customerPhone" style="margin-bottom:0">মোবাইল নম্বর</label>
                <button type="button" id="btnViewPastMeas" class="btn btn-ghost" style="display:none;padding:1px 7px;height:22px;font-size:11px;font-weight:700;color:var(--primary);border:1px solid var(--primary-border);background:var(--primary-50);border-radius:6px;cursor:pointer" title="এই কাস্টমারের পূর্বের ড্রেসের মাপসমূহ দেখুন">
                  📋 পূর্বের মাপ
                </button>
              </div>
              <input class="input" id="customerPhone" name="customerPhone" type="tel" inputmode="numeric"
                value="${o.customerPhone ? esc(toBn(normalizePhone(o.customerPhone).slice(0, 11))) : ""}" placeholder="০১৭১২৩৪৫৬৭৮" maxlength="11" minlength="11" />
              <div class="error-text">১১ ডিজিটের সঠিক মোবাইল নম্বর লিখুন।</div>
            </div>
          </div>

          <div style="display:grid;grid-template-columns:1.2fr 1fr;gap:8px">
            <div class="field" id="f-name" style="margin-bottom:0">
              <label class="field-label req" for="customerName">কাস্টমারের নাম</label>
              <input class="input" id="customerName" name="customerName" value="${esc(o.customerName)}" placeholder="যেমন: নাসিমা আক্তার" />
              <div class="error-text">নাম লিখুন।</div>
            </div>

            <div class="field" style="margin-bottom:0">
              <label class="field-label" for="deliverTo">ডেলিভারি ঠিকানা / নোট</label>
              <input class="input" id="deliverTo" name="deliverTo" value="${esc(o.deliverTo || "")}" placeholder="দোকান থেকে নেবে / ঠিকানা" />
            </div>
          </div>

          <!-- ফ্যামিলি মেম্বার নির্বাচন ট্যাগ (টগল অন করলে দৃশ্যমান) -->
          <div id="familyMemberBox" style="${o.familyGroupId ? "" : "display:none;"}margin-top:8px;padding:6px 10px;background:var(--card-subtle);border:1px solid var(--border);border-radius:8px">
            <div style="display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:4px">
              <label class="field-label" for="familyMember" style="margin-bottom:0;font-weight:700;color:var(--primary);font-size:12px">👨‍👩‍👧‍👦 কার জন্য / সদস্য:</label>
              <div class="family-member-chips" id="familyMemberChips" style="display:flex;gap:4px;flex-wrap:wrap">
                <button type="button" class="btn btn-xs chip-fam ${o.familyMember === "স্ত্রী" || o.familyMember === "নিজের" || !o.familyMember ? "active-fam" : ""}" data-fam="স্ত্রী" style="padding:2px 8px;font-size:11px;border-radius:4px;cursor:pointer;background:${o.familyMember === "স্ত্রী" || o.familyMember === "নিজের" || !o.familyMember ? "var(--primary)" : "var(--card)"};color:${o.familyMember === "স্ত্রী" || o.familyMember === "নিজের" || !o.familyMember ? "#fff" : "var(--text-main)"};border:1px solid ${o.familyMember === "স্ত্রী" || o.familyMember === "নিজের" || !o.familyMember ? "var(--primary)" : "var(--border)"}">স্ত্রী</button>
                <button type="button" class="btn btn-xs chip-fam ${o.familyMember === "স্বামী" ? "active-fam" : ""}" data-fam="স্বামী" style="padding:2px 8px;font-size:11px;border-radius:4px;cursor:pointer;background:${o.familyMember === "স্বামী" ? "var(--primary)" : "var(--card)"};color:${o.familyMember === "স্বামী" ? "#fff" : "var(--text-main)"};border:1px solid ${o.familyMember === "স্বামী" ? "var(--primary)" : "var(--border)"}">স্বামী</button>
                <button type="button" class="btn btn-xs chip-fam ${o.familyMember === "মেয়ে" ? "active-fam" : ""}" data-fam="মেয়ে" style="padding:2px 8px;font-size:11px;border-radius:4px;cursor:pointer;background:${o.familyMember === "মেয়ে" ? "var(--primary)" : "var(--card)"};color:${o.familyMember === "মেয়ে" ? "#fff" : "var(--text-main)"};border:1px solid ${o.familyMember === "মেয়ে" ? "var(--primary)" : "var(--border)"}">মেয়ে</button>
                <button type="button" class="btn btn-xs chip-fam ${o.familyMember === "ছেলে" || o.familyMember === "ছোট সন্তান" ? "active-fam" : ""}" data-fam="ছেলে" style="padding:2px 8px;font-size:11px;border-radius:4px;cursor:pointer;background:${o.familyMember === "ছেলে" || o.familyMember === "ছোট সন্তান" ? "var(--primary)" : "var(--card)"};color:${o.familyMember === "ছেলে" || o.familyMember === "ছোট সন্তান" ? "#fff" : "var(--text-main)"};border:1px solid ${o.familyMember === "ছেলে" || o.familyMember === "ছোট সন্তান" ? "var(--primary)" : "var(--border)"}">ছেলে / ছোট সন্তান</button>
                <button type="button" class="btn btn-xs chip-fam" data-fam="অন্যান্য" style="padding:2px 8px;font-size:11px;border-radius:4px;cursor:pointer;background:var(--card);color:var(--text-main);border:1px solid var(--border)">অন্যান্য</button>
              </div>
            </div>
            <input class="input" id="familyMember" name="familyMember" value="${esc(o.familyGroupId ? (o.familyMember === "নিজের" || o.familyMember === "নিজের/মা" ? "স্ত্রী" : (o.familyMember || "")) : "")}" placeholder="যেমন: স্ত্রী, স্বামী, বড় মেয়ে, ছোট সন্তান..." style="height:28px;font-size:12px;padding:2px 8px;margin-top:4px" />
            <input type="hidden" id="familyGroupId" name="familyGroupId" value="${esc(o.familyGroupId || "")}" />
          </div>

          <div class="hint" id="phoneHint" style="margin-top:6px;font-size:11.5px;color:var(--text-muted)">আগের কাস্টমার হলে নাম ও সংরক্ষিত মাপ নিজে থেকেই বসে যাবে।</div>
        </div>

        <!-- ২. পোশাক নির্বাচন (একাধিক নির্বাচন করা যাবে) -->
        <div class="card order-card-compact" style="margin-top:12px">
          <div class="card-head">
            <span class="card-title">👗 পোশাক নির্বাচন</span>
            <span class="tiny muted" style="font-weight:600;font-size:11px;color:var(--primary)" title="শর্টকাট চাপলে সরাসরি নতুন অর্ডারে এগুলো সিলেক্ট হবে">
              ⌨️ <kbd style="background:var(--card-subtle);border:1px solid var(--border);color:var(--text-main);padding:1px 4px;border-radius:3px">Ctrl+1</kbd> ১পিস · <kbd style="background:var(--card-subtle);border:1px solid var(--border);color:var(--text-main);padding:1px 4px;border-radius:3px">Ctrl+2</kbd> ২পিস · <kbd style="background:var(--card-subtle);border:1px solid var(--border);color:var(--text-main);padding:1px 4px;border-radius:3px">Ctrl+3</kbd> ৩পিস
            </span>
          </div>

          <!-- কম্বো প্রিসেট বাটন (থ্রি-পিস / টু-পিস / সিঙ্গেল কামিজ) -->
          <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;margin:4px 0 8px;background:var(--card-subtle);border:1px solid var(--border);padding:6px 10px;border-radius:8px">
            <span style="font-size:12px;font-weight:700;color:var(--text-main)">⚡ দ্রুত কম্বো প্রিসেট:</span>
            <button type="button" class="btn btn-sm" id="btnPreset3Piece" style="background:var(--primary);color:#fff;font-weight:700;padding:3px 9px;font-size:11.5px;border-radius:6px;border:none;cursor:pointer" title="কামিজ, পায়জামা ও ওড়না সহ পূর্ণ ৩ পিস সেট">
              🌸 ৩ পিস (কামিজ, পায়জামা, ওড়না)
            </button>
            <button type="button" class="btn btn-sm" id="btnPreset2Piece" style="background:#0284c7;color:#fff;font-weight:700;padding:3px 9px;font-size:11.5px;border-radius:6px;border:none;cursor:pointer" title="কামিজ ও পায়জামা সহ ২ পিস সেট (ওড়না ছাড়া)">
              👖 ২ পিস (কামিজ + পায়জামা)
            </button>
            <button type="button" class="btn btn-sm" id="btnPreset1Piece" style="background:#64748b;color:#fff;font-weight:700;padding:3px 9px;font-size:11.5px;border-radius:6px;border:none;cursor:pointer" title="শুধুমাত্র সিঙ্গেল কামিজ">
              👗 ১ পিস (সিঙ্গেল কামিজ)
            </button>
          </div>

          <div class="chips" id="dressChips" style="display:flex;gap:6px;flex-wrap:wrap;padding:2px 0 6px">
            <button type="button" class="chip ${initKamiz ? "active" : ""}" data-dress="kamiz">👗 কামিজ</button>
            <button type="button" class="chip ${initPajama ? "active" : ""}" data-dress="pajama">👖 পায়জামা</button>
            <button type="button" class="chip ${initBlouse ? "active" : ""}" data-dress="blouse">🧥 ব্লাউজ</button>
            <button type="button" class="chip ${initFrock || initGown ? "active" : ""}" data-dress="frock">👗 ফ্রক/গাউন</button>
            <button type="button" class="chip ${initShirt ? "active" : ""}" data-dress="shirt">👔 শার্ট</button>
            <button type="button" class="chip ${initPant ? "active" : ""}" data-dress="pant">👖 প্যান্ট</button>
            <button type="button" class="chip ${initBorkha ? "active" : ""}" data-dress="borkha">🧕 বোরখা</button>
            <button type="button" class="chip ${initPanjabi ? "active" : ""}" data-dress="panjabi">✨ পাঞ্জাবি</button>
            <button type="button" class="chip ${initOther ? "active" : ""}" data-dress="other">✂️ অন্যান্য</button>
          </div>

          <!-- অতিরিক্ত পোশাক ড্রপডাউন ও সক্রিয় চিপস -->
          <div style="display:flex;align-items:center;gap:6px;margin:6px 0 4px">
            <select class="select" id="extraDressSelect">
              <option value="">➕ ড্রপডাউন থেকে আরও পোশাক যোগ করুন...</option>
              <option value="maxi">👗 ম্যাক্সি / নাইটি</option>
              <option value="koti">🧥 কোটি / ওয়াস্কোট</option>
              <option value="lehenga">👘 লেহেঙ্গা</option>
            </select>
          </div>

          <div class="chips" id="extraDressChips" style="display:flex;gap:6px;flex-wrap:wrap;padding:0 0 4px">
            <button type="button" class="chip ${initMaxi ? "active" : ""}" data-dress="maxi" style="${initMaxi ? "" : "display:none;"}">👗 ম্যাক্সি ✕</button>
            <button type="button" class="chip ${initKoti ? "active" : ""}" data-dress="koti" style="${initKoti ? "" : "display:none;"}">🧥 কোটি ✕</button>
            <button type="button" class="chip ${initLehenga ? "active" : ""}" data-dress="lehenga" style="${initLehenga ? "" : "display:none;"}">👘 লেহেঙ্গা ✕</button>
          </div>

          <div style="display:grid;grid-template-columns:1.3fr 1fr;gap:8px;margin-top:6px">
            <div class="field" style="margin-bottom:0">
              <label class="field-label req" for="items">পোশাকের নাম</label>
              <input class="input" id="items" name="items" value="${esc(o.items || "")}" placeholder="যেমন: কামিজ + পায়জামা" />
            </div>
            <div class="field" style="margin-bottom:0">
              <label class="field-label" for="fabric">কাপড়</label>
              <select class="select" id="fabric" name="fabric">
                ${FABRIC_OPTIONS.map((f) => `<option value="${esc(f)}" ${(o.fabric || FABRIC_OPTIONS[0]) === f ? "selected" : ""}>${esc(f)}</option>`).join("")}
              </select>
            </div>
          </div>

          <!-- আইটেমভিত্তিক বিলিং তালিকা (ফটো অনুসারে) -->
          <div id="orderBillingTableWrap" style="background:var(--card);border:1px solid var(--border);border-radius:8px;overflow-x:auto;overflow-y:hidden;margin-top:12px;box-shadow:0 1px 3px rgba(0,0,0,0.04);${isCustomerMode ? "display:none;" : ""}">
            <table class="billing-table" style="width:100%;border-collapse:collapse;font-size:13.5px">
              <thead>
                <tr style="background:var(--card-subtle);border-bottom:1.5px solid var(--border);color:var(--text-main)">
                  <th style="padding:8px 4px;width:32px;text-align:center;font-weight:700">#</th>
                  <th style="padding:8px 8px;text-align:left;font-weight:700">Item</th>
                  <th style="padding:8px 6px;width:95px;text-align:center;font-weight:700">Price</th>
                  <th style="padding:8px 4px;width:65px;text-align:center;font-weight:700">Qty</th>
                  <th style="padding:8px 10px;width:105px;text-align:right;font-weight:700">Total</th>
                </tr>
              </thead>
              <tbody id="billingTableBody">
                <!-- ডাইনামিক রো রেন্ডার হবে -->
              </tbody>
            </table>
            <!-- গ্র্যান্ড টোটাল ব্যানার -->
            <div id="billingGrandTotalBanner" style="background:var(--warn-bg);border-top:1.5px solid rgba(245,158,11,0.4);padding:9px 12px;display:flex;justify-content:space-between;align-items:center;border-radius:0 0 8px 8px">
              <span style="font-weight:800;font-size:15.5px;color:var(--warn);letter-spacing:0.3px">Grand Total</span>
              <strong id="billingGrandTotalText" style="font-size:18px;font-weight:900;color:var(--warn)">০ Tk</strong>
            </div>
          </div>

          <!-- পেমেন্ট ও বাকি হিসাব -->
          <div style="display:${isCustomerMode ? "none" : "grid"};grid-template-columns:repeat(auto-fit, minmax(110px, 1fr));gap:8px;align-items:flex-end;margin-top:10px">
            <div class="field" id="f-total" style="margin-bottom:0">
              <label class="field-label req" for="total">মোট টাকা</label>
              <input class="input" id="total" name="total" inputmode="decimal" value="${o.total ? esc(toBn(o.total)) : ""}" placeholder="০" />
              <div class="error-text">মোট টাকা লিখুন।</div>
            </div>
            <div class="field" style="margin-bottom:0">
              <label class="field-label" for="advance">অগ্রিম (জমা)</label>
              <input class="input" id="advance" name="advance" inputmode="decimal" value="${o.advance ? esc(toBn(o.advance)) : ""}" placeholder="০" />
            </div>
            <div class="field" style="margin-bottom:0">
              <label class="field-label" for="discount">ছাড়</label>
              <input class="input" id="discount" name="discount" inputmode="decimal" value="${o.discount ? esc(toBn(o.discount)) : ""}" placeholder="০" />
            </div>
          </div>
          <!-- ব্যাকওয়ার্ড কম্প্যাটিবিলিটির জন্য হিডেন ইনপুট -->
          <input type="hidden" id="orderRate" name="rate" value="${o.rate ? esc(toBn(o.rate)) : ""}" />
          <input type="hidden" id="orderQty" name="quantity" value="${o.quantity ? esc(toBn(o.quantity)) : "১"}" />

          <div style="display:${isCustomerMode ? "none" : "flex"};justify-content:space-between;align-items:center;margin-top:10px;padding:8px 12px;background:var(--warn-bg);border:1px solid rgba(245,158,11,0.35);border-radius:8px;font-size:13px">
            <span style="font-weight:600;color:var(--warn)">বাকি থাকবে:</span>
            <strong id="duePreview" style="font-size:16px;font-weight:800;color:var(--warn)">—</strong>
          </div>
        </div>

        <!-- ৩. তারিখ ও কাজের অবস্থা -->
        <div class="card order-card-compact" style="margin-top:12px;${isCustomerMode ? "display:none;" : ""}">
          <div class="card-head">
            <span class="card-title">📅 ডেলিভারি ও কাজের অবস্থা</span>
          </div>
          <div class="field-row-3" style="gap:8px">
            <div class="field" style="margin-bottom:0">
              <label class="field-label" for="orderDate">অর্ডারের তারিখ</label>
              <input class="input" id="orderDate" name="orderDate" type="date" value="${esc(toInputDate(o.orderDate || o.createdAt || new Date()))}" />
            </div>
            <div class="field" style="margin-bottom:0">
              <label class="field-label req" for="deliveryDate">ডেলিভারির তারিখ</label>
              <input class="input" id="deliveryDate" name="deliveryDate" type="date" value="${esc(o.deliveryDate ? toInputDate(o.deliveryDate) : "")}" />
            </div>
            <div class="field" style="margin-bottom:0">
              <label class="field-label" for="status">কাজের অবস্থা</label>
              <select class="select" id="status" name="status">
                ${ORDER_STATUSES.filter((s) => isEdit || s.id !== "delivered")
      .map((s) => `<option value="${s.id}" ${o.status === s.id ? "selected" : ""}>${s.icon} ${esc(s.label)}</option>`)
      .join("")}
              </select>
            </div>
          </div>
        </div>
      </div>

      <!-- =========================================================
           ডান কলাম (ডেস্কটপ): নির্বাচিত পোশাকের মাপ ও কাটিং অপশন
           ========================================================= -->
      <div class="order-section-measurements">

        <!-- কোনো পোশাক নির্বাচিত না থাকলে সহায়ক প্লেসহোল্ডার -->
        <div id="noDressSelectedPlaceholder" style="display:${(!initKamiz && !initBorkha && !initShirt && !initPant && !initPajama && !initBlouse && !initPanjabi && !initMaxi && !initKoti && !initFrock && !initGown && !initLehenga && !initOther) ? "block" : "none"};background:var(--card-subtle);border:2px dashed var(--border);border-radius:12px;padding:48px 24px;text-align:center;color:var(--text-muted);margin:12px 0">
          <div style="font-size:44px;margin-bottom:12px">👗</div>
          <div style="font-weight:700;font-size:16px;color:var(--text-main);margin-bottom:6px">কোনো পোশাক নির্বাচন করা নেই</div>
          <div style="font-size:13px;color:var(--text-muted);max-width:380px;margin:0 auto">বাম পাশের <b>"পোশাক নির্বাচন"</b> থেকে আপনার পছন্দের পোশাক (যেমন কামিজ, পায়জামা, ফ্রক/গাউন, ব্লাউজ, শার্ট ইত্যাদি) ক্লিক করুন। মাপের ঘরগুলো এখানে চলে আসবে।</div>
        </div>

      <!-- =========================================================
           ১ & ৬. কামিজ / বোরখা কার্ড
           ========================================================= -->
      <div class="card meas-card meas-card-kamiz" id="cardKamiz" style="${initKamiz || initBorkha ? "" : "display:none;"}">
        <div class="card-head" style="margin-bottom:2px;display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:6px">
          <span class="card-title" id="kamizCardTitle" style="color:#0f766e;font-size:13.5px;font-weight:700">👗 কামিজ ও কম্বোর মাপ</span>
          <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap">
            <div style="display:inline-flex;align-items:center;gap:3px">
              <label for="k_quantity" style="font-size:11.5px;font-weight:700;color:#0f766e">সেট/পিস:</label>
              <input type="text" inputmode="numeric" id="k_quantity" class="input card-item-qty" value="${toBn(kamizIt?.quantity || (initKamiz && initPajama && (!pajamaIt || pajamaIt.isComboPart || num(pajamaIt.rate) <= 0) ? 1 : o.quantity) || 1)}" style="width:52px;height:26px;text-align:center;font-weight:700;padding:1px 4px;font-size:12.5px" title="কাস্টমারের থ্রি-পিস বা কামিজের মোট সেট/সংখ্যা" />
            </div>
            <div style="display:inline-flex;align-items:center;gap:3px">
              <label for="k_rate" style="font-size:11.5px;font-weight:700;color:#0f766e">দর (৳):</label>
              <input type="text" inputmode="numeric" id="k_rate" class="input card-item-rate" value="${(kamizIt?.rate || o.rate) ? toBn(kamizIt?.rate || o.rate) : ''}" placeholder="০" style="width:68px;height:26px;text-align:center;font-weight:700;padding:1px 4px;font-size:12.5px" title="প্রতি পিস বা প্রতি সেটের দাম" />
            </div>
            <span id="kamizPieceBadgeTop" style="background:#0f766e;color:#fff;font-size:11px;font-weight:700;padding:2px 7px;border-radius:8px;display:inline-block">৩ পিস</span>
          </div>
        </div>
        <div id="comboDetailNote" style="font-size:11.5px;color:#0f766e;font-weight:700;background:#f0fdf4;border:1px dashed #86efac;padding:3px 8px;border-radius:6px;margin-bottom:6px"></div>

        <!-- মাপের গ্রিড (৬ কলামে সাজানো) -->
        <div class="meas-grid">
          <div class="field" style="margin-bottom:0">
            <label class="field-label" for="m-k_length">লম্বা</label>
            <input class="input" id="m-k_length" data-key="length" inputmode="decimal" value="${esc(toBn(km.length || ""))}" />
          </div>
          <div class="field" style="margin-bottom:0">
            <label class="field-label" for="m-k_chest">বডি</label>
            <input class="input" id="m-k_chest" data-key="chest" inputmode="decimal" value="${esc(toBn(km.chest || ""))}" />
          </div>
          <div class="field" style="margin-bottom:0">
            <label class="field-label" for="m-k_waist">কোমর</label>
            <input class="input" id="m-k_waist" data-key="waist" inputmode="decimal" value="${esc(toBn(km.waist || ""))}" />
          </div>
          <div class="field" style="margin-bottom:0">
            <label class="field-label" for="m-k_shoulder">পুট/কাঁধ</label>
            <input class="input" id="m-k_shoulder" data-key="shoulder" inputmode="decimal" value="${esc(toBn(km.shoulder || ""))}" />
          </div>
          <div class="field" style="margin-bottom:0">
            <label class="field-label" for="m-k_sleeve">হাতা</label>
            <input class="input" id="m-k_sleeve" data-key="sleeve" inputmode="decimal" value="${esc(toBn(km.sleeve || ""))}" />
          </div>
          <div class="field" style="margin-bottom:0">
            <label class="field-label" for="m-k_armhole">মহড়া</label>
            <input class="input" id="m-k_armhole" data-key="armhole" inputmode="decimal" value="${esc(toBn(km.armhole || ""))}" />
          </div>
          <div class="field" style="margin-bottom:0">
            <label class="field-label" for="m-k_bottom">মুখ (হাতা)</label>
            <input class="input" id="m-k_bottom" data-key="bottom" inputmode="decimal" value="${esc(toBn(km.bottom || ""))}" />
          </div>
          <div class="field" style="margin-bottom:0">
            <label class="field-label" for="m-k_frontNeck">সা: গলা</label>
            <input class="input" id="m-k_frontNeck" data-key="frontNeck" value="${esc(toBn(km.frontNeck || (km.neck && String(km.neck).includes("-") ? km.neck.split("-")[0].trim() : km.neck) || ""))}" />
          </div>
          <div class="field" style="margin-bottom:0">
            <label class="field-label" for="m-k_backNeck">পি: গলা</label>
            <input class="input" id="m-k_backNeck" data-key="backNeck" value="${esc(toBn(km.backNeck || (km.neck && String(km.neck).includes("-") ? km.neck.split("-")[1].trim() : "") || ""))}" />
          </div>
          <div class="field" style="margin-bottom:0">
            <label class="field-label" for="m-k_hip">হিপ</label>
            <input class="input" id="m-k_hip" data-key="hip" inputmode="decimal" value="${esc(toBn(km.hip || ""))}" />
          </div>
          <div class="field" style="margin-bottom:0">
            <label class="field-label" for="m-k_gher">ঘের</label>
            <input class="input" id="m-k_gher" data-key="gher" inputmode="decimal" value="${esc(toBn(km.gher || ""))}" />
          </div>
          <div class="field" style="margin-bottom:0">
            <label class="field-label" for="m-k_slit">ফাড়া</label>
            <input class="input" id="m-k_slit" data-key="slit" inputmode="decimal" value="${esc(toBn(km.slit || ""))}" />
          </div>
        </div>

        <!-- কামিজের অপশনসমূহ (গ্রুপভিত্তিক হালকা বর্ডার সহ) -->
        <div class="order-spec-options-box">
          <!-- ওড়না ও ফলস্ অপশন গ্রুপ -->
          <div class="opt-group" style="display:flex;align-items:center;gap:10px;flex-wrap:wrap">
            <span class="opt-group-label" style="color:#0f766e">🧣 ওড়না:</span>
            <label style="display:inline-flex;align-items:center;gap:3px;font-size:12.5px;cursor:pointer">
              <input type="radio" name="k_orna" value="ওড়না আছে" ${ko.orna !== "ওড়না নেই" ? "checked" : ""} /> ওড়না আছে
            </label>
            <label style="display:inline-flex;align-items:center;gap:3px;font-size:12.5px;cursor:pointer">
              <input type="radio" name="k_orna" value="ওড়না নেই" ${ko.orna === "ওড়না নেই" ? "checked" : ""} /> ওড়না নেই
            </label>
            <label id="k_ornaPikoWrap" style="display:inline-flex;align-items:center;gap:3px;font-size:12.5px;cursor:pointer;font-weight:600;color:#0f766e;margin-left:4px;${ko.orna === "ওড়না নেই" ? "opacity:0.4;pointer-events:none;" : ""}">
              <input type="checkbox" id="k_ornaPiping" ${ko.ornaPiping && ko.orna !== "ওড়না নেই" ? "checked" : ""} /> ওড়নায় পিকো
            </label>

            <!-- ফলস্ অপশন (সিঙ্গেল / ডবল) -->
            <div style="display:inline-flex;align-items:center;gap:5px;margin-left:6px;padding-left:8px;border-left:1.5px solid #cbd5e1">
              <span class="opt-group-label" style="color:#0f766e">ফলস্:</span>
              <label style="display:inline-flex;align-items:center;gap:3px;font-size:12.5px;cursor:pointer">
                <input type="radio" name="k_false" value="সিঙ্গেল" ${(ko.falseType !== "ডবল" && !ko.isDouble) ? "checked" : ""} /> সিঙ্গেল
              </label>
              <label style="display:inline-flex;align-items:center;gap:3px;font-size:12.5px;cursor:pointer;font-weight:700;color:#0f766e">
                <input type="radio" name="k_false" value="ডবল" ${(ko.falseType === "ডবল" || ko.isDouble) ? "checked" : ""} /> ডবল
              </label>
            </div>

            <span id="kamizPieceBadge" class="piece-indicator-badge" style="margin-left:auto;padding:3px 10px;border-radius:12px;font-size:12px;font-weight:700;background:#0d9488;color:#fff;display:inline-block">৩ পিস</span>
          </div>

          <!-- পাইপিন অপশন গ্রুপ -->
          <div class="opt-group">
            <span class="opt-group-label" style="color:#0f766e">✂️ পাইপিন:</span>
            ${tailorOpts.kamizPiping.map((p) => `
              <label style="display:inline-flex;align-items:center;gap:3px;font-size:12.5px;cursor:pointer">
                <input type="checkbox" name="k_piping" value="${esc(p)}" ${(ko.piping || []).includes(p) ? "checked" : ""} /> ${esc(p)}
              </label>
            `).join("")}
            <label style="display:inline-flex;align-items:center;gap:3px;font-size:12.5px;cursor:pointer;font-weight:700;color:#0f766e;margin-left:4px">
              <input type="checkbox" id="k_cordPiping" ${ko.cordPiping ? "checked" : ""} /> কর্ড পাইপিন
            </label>
          </div>

          <!-- চেন, হাতা ও নোট গ্রুপ -->
          <div class="opt-group" style="display:grid;grid-template-columns:auto 130px 1fr;gap:8px;align-items:center;margin-bottom:0">
            <div style="display:inline-flex;align-items:center;gap:6px">
              <span class="opt-group-label">চেন:</span>
              <label style="display:inline-flex;align-items:center;gap:3px;font-size:12.5px"><input type="radio" name="k_zipper" value="" ${!ko.zipper ? "checked" : ""} /> নেই</label>
              <label style="display:inline-flex;align-items:center;gap:3px;font-size:12.5px"><input type="radio" name="k_zipper" value="পিছনে" ${ko.zipper === "পিছনে" ? "checked" : ""} /> পিছনে</label>
              <label style="display:inline-flex;align-items:center;gap:3px;font-size:12.5px"><input type="radio" name="k_zipper" value="সামনে" ${ko.zipper === "সামনে" ? "checked" : ""} /> সামনে</label>
            </div>
            <div>
              <select class="select" id="k_sleeveStyle" style="padding:3px 6px;font-size:12.5px;height:30px">
                ${tailorOpts.kamizSleeve.map((s) => `
                  <option value="${esc(s)}" ${(ko.sleeveStyle === s || (!ko.sleeveStyle && s === tailorOpts.kamizSleeve[0])) ? "selected" : ""}>${esc(s)}</option>
                `).join("")}
              </select>
            </div>
            <div>
              <input class="input" id="k_styleNote" value="${esc(kamizIt?.styleNote || "")}" placeholder="নোট: গলায় পাইপিন, পকেট..." style="height:30px;padding:3px 6px;font-size:12.5px" />
            </div>
          </div>
        </div>
      </div>

      <!-- =========================================================
           ২. শার্ট কার্ড
           ========================================================= -->
      <div class="card meas-card meas-card-shirt" id="cardShirt" style="margin-top:6px;${initShirt ? "" : "display:none;"}">
        <div class="card-head" style="margin-bottom:4px;display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:6px">
          <div style="display:flex;align-items:center;gap:6px">
            <span class="card-title" style="color:#d97706;font-size:13.5px;font-weight:700">👔 শার্টের মাপ ও অপশন</span>
            <span class="tiny muted">২৯-৪৩-৩৭-২০-২৪-১৬</span>
          </div>
          <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap">
            <div style="display:inline-flex;align-items:center;gap:3px">
              <label for="s_qty" style="font-size:11.5px;font-weight:700;color:#d97706">পিস:</label>
              <input type="text" inputmode="numeric" id="s_qty" class="input card-item-qty" value="${toBn(shirtIt?.quantity || 1)}" style="width:48px;height:26px;text-align:center;font-weight:700;padding:1px 4px;font-size:12.5px" title="শার্টের সংখ্যা / পিস" />
            </div>
            <div style="display:inline-flex;align-items:center;gap:3px">
              <label for="s_rate" style="font-size:11.5px;font-weight:700;color:#d97706">দর (৳):</label>
              <input type="text" inputmode="numeric" id="s_rate" class="input card-item-rate" value="${shirtIt?.rate ? toBn(shirtIt.rate) : ''}" placeholder="০" style="width:68px;height:26px;text-align:center;font-weight:700;padding:1px 4px;font-size:12.5px" title="প্রতি পিস শার্টের দর" />
            </div>
          </div>
        </div>

        <div class="meas-grid">
          <div class="field" style="margin-bottom:0">
            <label class="field-label" for="m-s_length">লম্বা</label>
            <input class="input" id="m-s_length" data-key="length" inputmode="decimal" value="${esc(toBn(sm.length || ""))}" />
          </div>
          <div class="field" style="margin-bottom:0">
            <label class="field-label" for="m-s_chest">বডি</label>
            <input class="input" id="m-s_chest" data-key="chest" inputmode="decimal" value="${esc(toBn(sm.chest || ""))}" />
          </div>
          <div class="field" style="margin-bottom:0">
            <label class="field-label" for="m-s_waist">কোমর</label>
            <input class="input" id="m-s_waist" data-key="waist" inputmode="decimal" value="${esc(toBn(sm.waist || ""))}" />
          </div>
          <div class="field" style="margin-bottom:0">
            <label class="field-label" for="m-s_shoulder">পুট</label>
            <input class="input" id="m-s_shoulder" data-key="shoulder" inputmode="decimal" value="${esc(toBn(sm.shoulder || ""))}" />
          </div>
          <div class="field" style="margin-bottom:0">
            <label class="field-label" for="m-s_sleeve">হাতা</label>
            <input class="input" id="m-s_sleeve" data-key="sleeve" inputmode="decimal" value="${esc(toBn(sm.sleeve || ""))}" />
          </div>
          <div class="field" style="margin-bottom:0">
            <label class="field-label" for="m-s_collar">কলার</label>
            <input class="input" id="m-s_collar" data-key="collar" inputmode="decimal" value="${esc(toBn(sm.collar || sm.neck || ""))}" />
          </div>
        </div>

        <div class="order-spec-options-box">
          <div class="opt-group" style="display:grid;grid-template-columns:120px 105px 120px 1fr;gap:8px;align-items:center;margin-bottom:0">
            <div style="display:flex;align-items:center;gap:4px">
              <span class="opt-group-label">প্লেট:</span>
              <select class="select" id="s_plate" style="padding:3px 6px;font-size:12.5px;height:30px">
                ${tailorOpts.shirtPlate.map((p) => `
                  <option value="${esc(p)}" ${(so.plate === p || (!so.plate && p === tailorOpts.shirtPlate[0])) ? "selected" : ""}>${esc(p)}</option>
                `).join("")}
              </select>
            </div>
            <div style="display:flex;align-items:center;gap:4px">
              <span class="opt-group-label">হাতা:</span>
              <select class="select" id="s_sleeveType" style="padding:3px 6px;font-size:12.5px;height:30px">
                ${tailorOpts.shirtSleeve.map((s) => `
                  <option value="${esc(s)}" ${(so.sleeveType === s || (!so.sleeveType && s === tailorOpts.shirtSleeve[0])) ? "selected" : ""}>${esc(s)}</option>
                `).join("")}
              </select>
            </div>
            <div style="display:flex;align-items:center;gap:4px">
              <span class="opt-group-label">ধরন:</span>
              <select class="select" id="s_type" style="padding:3px 6px;font-size:12.5px;height:30px">
                ${tailorOpts.shirtType.map((t) => `
                  <option value="${esc(t)}" ${(so.type === t || (!so.type && t === tailorOpts.shirtType[0])) ? "selected" : ""}>${esc(t)}</option>
                `).join("")}
              </select>
            </div>
            <div>
              <input class="input" id="s_styleNote" value="${esc(shirtIt?.styleNote || "")}" placeholder="নোট: পকেট ১টি, কাফ..." style="height:30px;padding:3px 6px;font-size:12.5px" />
            </div>
          </div>
        </div>
      </div>

      <!-- =========================================================
           ৩. প্যান্ট কার্ড
           ========================================================= -->
      <div class="card meas-card meas-card-pant" id="cardPant" style="margin-top:6px;${initPant ? "" : "display:none;"}">
        <div class="card-head" style="margin-bottom:4px;display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:6px">
          <div style="display:flex;align-items:center;gap:6px">
            <span class="card-title" style="color:#059669;font-size:13.5px;font-weight:700">👖 প্যান্টের মাপ ও অপশন</span>
            <span class="tiny muted">লম্বা-কোমর-হিপ-হাই-মুখ</span>
          </div>
          <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap">
            <div style="display:inline-flex;align-items:center;gap:3px">
              <label for="pn_qty" style="font-size:11.5px;font-weight:700;color:#059669">পিস:</label>
              <input type="text" inputmode="numeric" id="pn_qty" class="input card-item-qty" value="${toBn(pantIt?.quantity || 1)}" style="width:48px;height:26px;text-align:center;font-weight:700;padding:1px 4px;font-size:12.5px" title="প্যান্টের সংখ্যা / পিস" />
            </div>
            <div style="display:inline-flex;align-items:center;gap:3px">
              <label for="pn_rate" style="font-size:11.5px;font-weight:700;color:#059669">দর (৳):</label>
              <input type="text" inputmode="numeric" id="pn_rate" class="input card-item-rate" value="${pantIt?.rate ? toBn(pantIt.rate) : ''}" placeholder="০" style="width:68px;height:26px;text-align:center;font-weight:700;padding:1px 4px;font-size:12.5px" title="প্রতি পিস প্যান্টের দর" />
            </div>
          </div>
        </div>

        <div class="meas-grid">
          <div class="field" style="margin-bottom:0">
            <label class="field-label" for="m-pn_length">লম্বা</label>
            <input class="input" id="m-pn_length" data-key="length" inputmode="decimal" value="${esc(toBn(pnm.length || ""))}" />
          </div>
          <div class="field" style="margin-bottom:0">
            <label class="field-label" for="m-pn_waist">কোমর</label>
            <input class="input" id="m-pn_waist" data-key="waist" inputmode="decimal" value="${esc(toBn(pnm.waist || ""))}" />
          </div>
          <div class="field" style="margin-bottom:0">
            <label class="field-label" for="m-pn_hip">হিপ</label>
            <input class="input" id="m-pn_hip" data-key="hip" inputmode="decimal" value="${esc(toBn(pnm.hip || ""))}" />
          </div>
          <div class="field" style="margin-bottom:0">
            <label class="field-label" for="m-pn_high">হাই</label>
            <input class="input" id="m-pn_high" data-key="high" inputmode="decimal" value="${esc(toBn(pnm.high || ""))}" />
          </div>
          <div class="field" style="margin-bottom:0">
            <label class="field-label" for="m-pn_bottom">মুখ</label>
            <input class="input" id="m-pn_bottom" data-key="bottom" inputmode="decimal" value="${esc(toBn(pnm.bottom || ""))}" />
          </div>
        </div>

        <div class="order-spec-options-box">
          <div class="opt-group" style="display:grid;grid-template-columns:115px 105px 115px 1fr;gap:8px;align-items:center;margin-bottom:0">
            <div style="display:flex;align-items:center;gap:4px">
              <span class="opt-group-label">পকেট:</span>
              <select class="select" id="pn_pocket" style="padding:3px 6px;font-size:12.5px;height:30px">
                ${tailorOpts.pantPocket.map((p) => `
                  <option value="${esc(p)}" ${(pno.pocket === p || (!pno.pocket && p === tailorOpts.pantPocket[0])) ? "selected" : ""}>${esc(p)}</option>
                `).join("")}
              </select>
            </div>
            <div style="display:flex;align-items:center;gap:4px">
              <span class="opt-group-label">ব্যাক:</span>
              <select class="select" id="pn_backPocket" style="padding:3px 6px;font-size:12.5px;height:30px">
                ${tailorOpts.pantBackPocket.map((b) => `
                  <option value="${esc(b)}" ${(pno.backPocket === b || (!pno.backPocket && b === tailorOpts.pantBackPocket[0])) ? "selected" : ""}>${esc(b)}</option>
                `).join("")}
              </select>
            </div>
            <div style="display:flex;align-items:center;gap:4px">
              <span class="opt-group-label">বটম:</span>
              <select class="select" id="pn_folding" style="padding:3px 6px;font-size:12.5px;height:30px">
                ${tailorOpts.pantFolding.map((f) => `
                  <option value="${esc(f)}" ${(pno.folding === f || (!pno.folding && f === tailorOpts.pantFolding[0])) ? "selected" : ""}>${esc(f)}</option>
                `).join("")}
              </select>
            </div>
            <div>
              <input class="input" id="pn_styleNote" value="${esc(pantIt?.styleNote || "")}" placeholder="নোট: ন্যারো ফিটিং..." style="height:30px;padding:3px 6px;font-size:12.5px" />
            </div>
          </div>
        </div>
      </div>

      <!-- =========================================================
           ৪. পায়জামা কার্ড
           ========================================================= -->
      <div class="card meas-card meas-card-pajama" id="cardPajama" style="margin-top:6px;${initPajama ? "" : "display:none;"}">
        <div class="card-head" style="margin-bottom:4px;display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:6px">
          <div style="display:flex;align-items:center;gap:6px">
            <span class="card-title" style="color:#2563eb;font-size:13.5px;font-weight:700">👖 পায়জামার মাপ ও অপশন</span>
            <span id="pajamaComboBadge" style="font-size:11.5px;font-weight:700;color:#0f766e;padding:1px 6px;border-radius:4px;background:#f0fdf4;border:1px solid #bbf7d0;display:none">৩ পিস কম্বোর পায়জামা</span>
          </div>
          <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap">
            <div style="display:inline-flex;align-items:center;gap:3px">
              <label for="p_qty" style="font-size:11.5px;font-weight:700;color:#2563eb">পিস:</label>
              <input type="text" inputmode="numeric" id="p_qty" class="input card-item-qty" value="${toBn(pajamaIt?.quantity || 1)}" style="width:48px;height:26px;text-align:center;font-weight:700;padding:1px 4px;font-size:12.5px" title="পায়জামার সংখ্যা / পিস" />
            </div>
            <div style="display:inline-flex;align-items:center;gap:3px">
              <label for="p_rate" style="font-size:11.5px;font-weight:700;color:#2563eb">আলাদা দর (৳):</label>
              <input type="text" inputmode="numeric" id="p_rate" class="input card-item-rate" value="${(pajamaIt && !pajamaIt.isComboPart && num(pajamaIt.rate) > 0) ? toBn(pajamaIt.rate) : ''}" placeholder="কম্বো" style="width:74px;height:26px;text-align:center;font-weight:700;padding:1px 4px;font-size:12.5px" title="কম্বোর বাইরে পায়জামার আলাদা দর নিতে চাইলে এখানে লিখুন; ফাঁকা রাখলে কম্বোর ভেতরেই থাকবে" />
            </div>
          </div>
        </div>

        <div class="meas-grid">
          <div class="field" style="margin-bottom:0">
            <label class="field-label req" for="m-p_length">লম্বা:</label>
            <input class="input" id="m-p_length" data-key="length" inputmode="decimal" value="${esc(toBn(pm.length || ""))}" />
          </div>
          <div class="field" style="margin-bottom:0">
            <label class="field-label" for="m-p_hip">হিপ:</label>
            <input class="input" id="m-p_hip" data-key="hip" inputmode="decimal" value="${esc(toBn(pm.hip || ""))}" />
          </div>
          <div class="field" style="margin-bottom:0">
            <label class="field-label" for="m-p_high">হাই:</label>
            <input class="input" id="m-p_high" data-key="high" inputmode="decimal" value="${esc(toBn(pm.high || pm.waist || ""))}" />
          </div>
          <div class="field" style="margin-bottom:0">
            <label class="field-label" for="m-p_thigh">থাই:</label>
            <input class="input" id="m-p_thigh" data-key="thigh" inputmode="decimal" value="${esc(toBn(pm.thigh || ""))}" />
          </div>
          <div class="field" style="margin-bottom:0">
            <label class="field-label" for="m-p_bottom">মুখ:</label>
            <input class="input" id="m-p_bottom" data-key="bottom" inputmode="decimal" value="${esc(toBn(pm.bottom || ""))}" />
          </div>
          <div class="field" style="margin-bottom:0">
            <label class="field-label" for="p_note">নোট:</label>
            <input class="input" id="p_note" value="${esc((pajamaIt?.styleNote && !["রাবার", "ফিতা", "রাবার ও ফিতা", "ফিতা ও রাবার", "রাবার / ফিতা", "ফিতা / রাবার"].includes(pajamaIt.styleNote.trim())) ? pajamaIt.styleNote : "")}" placeholder="পায়জামার বিশেষ নোট..." style="font-size:12px;font-weight:600" />
          </div>
        </div>

        <div class="order-spec-options-box">
          <div class="opt-group" style="display:flex;gap:18px;align-items:center;flex-wrap:wrap;margin-bottom:0">
            <div style="display:flex;align-items:center;gap:6px">
              <span class="opt-group-label">কাটিং / ধরন:</span>
              <select class="select" id="p_cutStyle" style="padding:3px 8px;font-size:12.5px;height:30px">
                ${tailorOpts.pajamaCut.map((c) => `
                  <option value="${esc(c)}" ${(po.cutStyle === c || (!po.cutStyle && c === tailorOpts.pajamaCut[0])) ? "selected" : ""}>${esc(c)}</option>
                `).join("")}
              </select>
            </div>
            <div style="display:flex;gap:14px;align-items:center">
              <span class="opt-group-label">কোমর:</span>
              <label style="display:inline-flex;align-items:center;gap:4px;cursor:pointer;font-weight:700;font-size:12.5px">
                <input type="checkbox" id="p_fita" ${po.fita === true ? "checked" : ""} /> ফিতা
              </label>
              <label style="display:inline-flex;align-items:center;gap:4px;cursor:pointer;font-weight:700;font-size:12.5px">
                <input type="checkbox" id="p_rabar" ${po.rabar === true ? "checked" : ""} /> রাবার
              </label>
            </div>
          </div>
        </div>
      </div>

      <!-- =========================================================
           ৫. ব্লাউজ কার্ড
           ========================================================= -->
      <div class="card meas-card meas-card-blouse" id="cardBlouse" style="margin-top:6px;${initBlouse ? "" : "display:none;"}">
        <div class="card-head" style="margin-bottom:4px;display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:6px">
          <div style="display:flex;align-items:center;gap:6px">
            <span class="card-title" style="color:#e11d48;font-size:13.5px;font-weight:700">🧥 ব্লাউজের মাপ ও অপশন</span>
            <span class="tiny muted">১৬-৪২-৩৬-১২-১১.৫-১০</span>
          </div>
          <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap">
            <div style="display:inline-flex;align-items:center;gap:3px">
              <label for="b_qty" style="font-size:11.5px;font-weight:700;color:#e11d48">পিস:</label>
              <input type="text" inputmode="numeric" id="b_qty" class="input card-item-qty" value="${toBn(blouseIt?.quantity || 1)}" style="width:48px;height:26px;text-align:center;font-weight:700;padding:1px 4px;font-size:12.5px" title="ব্লাউজের সংখ্যা / পিস" />
            </div>
            <div style="display:inline-flex;align-items:center;gap:3px">
              <label for="b_rate" style="font-size:11.5px;font-weight:700;color:#e11d48">দর (৳):</label>
              <input type="text" inputmode="numeric" id="b_rate" class="input card-item-rate" value="${blouseIt?.rate ? toBn(blouseIt.rate) : ''}" placeholder="০" style="width:68px;height:26px;text-align:center;font-weight:700;padding:1px 4px;font-size:12.5px" title="প্রতি পিস ব্লাউজের দর" />
            </div>
          </div>
        </div>

        <div class="meas-grid">
          <div class="field" style="margin-bottom:0">
            <label class="field-label" for="m-b_length">লম্বা</label>
            <input class="input" id="m-b_length" data-key="length" inputmode="decimal" value="${esc(toBn(bm.length || ""))}" />
          </div>
          <div class="field" style="margin-bottom:0">
            <label class="field-label" for="m-b_chest">বডি</label>
            <input class="input" id="m-b_chest" data-key="chest" inputmode="decimal" value="${esc(toBn(bm.chest || ""))}" />
          </div>
          <div class="field" style="margin-bottom:0">
            <label class="field-label" for="m-b_waist">কোমর</label>
            <input class="input" id="m-b_waist" data-key="waist" inputmode="decimal" value="${esc(toBn(bm.waist || ""))}" />
          </div>
          <div class="field" style="margin-bottom:0">
            <label class="field-label" for="m-b_shoulder">পুট</label>
            <input class="input" id="m-b_shoulder" data-key="shoulder" inputmode="decimal" value="${esc(toBn(bm.shoulder || ""))}" />
          </div>
          <div class="field" style="margin-bottom:0">
            <label class="field-label" for="m-b_sleeve">হাতা</label>
            <input class="input" id="m-b_sleeve" data-key="sleeve" inputmode="decimal" value="${esc(toBn(bm.sleeve || ""))}" />
          </div>
          <div class="field" style="margin-bottom:0">
            <label class="field-label" for="m-b_armhole">মহড়া</label>
            <input class="input" id="m-b_armhole" data-key="armhole" inputmode="decimal" value="${esc(toBn(bm.armhole || ""))}" />
          </div>
          <div class="field" style="margin-bottom:0">
            <label class="field-label" for="m-b_bottom">মুখ</label>
            <input class="input" id="m-b_bottom" data-key="bottom" inputmode="decimal" value="${esc(toBn(bm.bottom || ""))}" />
          </div>
          <div class="field" style="margin-bottom:0">
            <label class="field-label" for="m-b_frontNeck">সা: গলা</label>
            <input class="input" id="m-b_frontNeck" data-key="frontNeck" inputmode="decimal" value="${esc(toBn(bm.frontNeck || ""))}" />
          </div>
          <div class="field" style="margin-bottom:0">
            <label class="field-label" for="m-b_backNeck">পি: গলা</label>
            <input class="input" id="m-b_backNeck" data-key="backNeck" inputmode="decimal" value="${esc(toBn(bm.backNeck || ""))}" />
          </div>
        </div>

        <div class="order-spec-options-box">
          <div class="opt-group">
            <div style="display:inline-flex;align-items:center;gap:4px">
              <span class="opt-group-label">আটকাতে:</span>
              ${tailorOpts.blouseFasten.map((h) => `
                <label style="display:inline-flex;align-items:center;gap:3px;font-size:12.5px;cursor:pointer">
                  <input type="radio" name="b_fasten" value="${esc(h)}" ${(bo.fasten || tailorOpts.blouseFasten[0]) === h ? "checked" : ""} /> ${esc(h)}
                </label>
              `).join("")}
            </div>
            <div style="display:inline-flex;align-items:center;gap:4px">
              <span class="opt-group-label">কাটিং:</span>
              ${tailorOpts.blouseCutting.map((c) => `
                <label style="display:inline-flex;align-items:center;gap:3px;font-size:12.5px;cursor:pointer">
                  <input type="radio" name="b_cutting" value="${esc(c)}" ${(bo.cutting || tailorOpts.blouseCutting[0]) === c ? "checked" : ""} /> ${esc(c)}
                </label>
              `).join("")}
            </div>
            <div style="display:inline-flex;align-items:center;gap:4px">
              <span class="opt-group-label">লেয়ার:</span>
              ${tailorOpts.blouseLayer.map((l) => `
                <label style="display:inline-flex;align-items:center;gap:3px;font-size:12.5px;cursor:pointer">
                  <input type="radio" name="b_layer" value="${esc(l)}" ${(bo.layer || tailorOpts.blouseLayer[0]) === l ? "checked" : ""} /> ${esc(l)}
                </label>
              `).join("")}
            </div>
            <div style="display:inline-flex;align-items:center;gap:4px">
              <span class="opt-group-label">ফলস:</span>
              <label style="display:inline-flex;align-items:center;gap:3px;font-size:12.5px;cursor:pointer"><input type="radio" name="b_falseFabric" value="কেনা লাগছে" ${bo.falseFabric === "কেনা লাগছে" ? "checked" : ""} /> লাগছে</label>
              <label style="display:inline-flex;align-items:center;gap:3px;font-size:12.5px;cursor:pointer"><input type="radio" name="b_falseFabric" value="লাগেনি" ${bo.falseFabric !== "কেনা লাগছে" ? "checked" : ""} /> লাগেনি</label>
            </div>
          </div>

          <div class="opt-group" style="display:grid;grid-template-columns:auto auto 1fr;gap:8px;align-items:center;margin-bottom:0">
            <div style="display:inline-flex;align-items:center;gap:6px">
              <span class="opt-group-label">ফিতা:</span>
              <label style="display:inline-flex;align-items:center;gap:3px;font-size:12.5px;cursor:pointer">
                <input type="checkbox" id="b_stringWaist" ${(bo.strings || []).includes("কোমর ফিতা") ? "checked" : ""} /> কোমর
              </label>
              <label style="display:inline-flex;align-items:center;gap:3px;font-size:12.5px;cursor:pointer">
                <input type="checkbox" id="b_stringNeck" ${(bo.strings || []).includes("গলার পিছনে ফিতা") ? "checked" : ""} /> গলা
              </label>
            </div>
            <div style="display:inline-flex;align-items:center;gap:6px">
              <span class="opt-group-label">পাইপিন:</span>
              ${tailorOpts.blousePiping.map((p) => `
                <label style="display:inline-flex;align-items:center;gap:3px;font-size:12.5px;cursor:pointer">
                  <input type="checkbox" name="b_piping" value="${esc(p)}" ${(bo.piping || []).includes(p) ? "checked" : ""} /> ${esc(p)}
                </label>
              `).join("")}
            </div>
            <div>
              <input class="input" id="b_styleNote" value="${esc(blouseIt?.styleNote || "")}" placeholder="নোট: ব্যাক ডিজাইন..." style="height:30px;padding:3px 6px;font-size:12.5px" />
            </div>
          </div>
        </div>
      </div>

      <!-- =========================================================
           ৭. পাঞ্জাবি কার্ড (অতিরিক্ত অপশন ও হালকা বর্ডার যুক্ত)
           ========================================================= -->
      <div class="card meas-card meas-card-panjabi" id="cardPanjabi" style="margin-top:6px;${initPanjabi ? "" : "display:none;"}">
        <div class="card-head" style="margin-bottom:4px;display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:6px">
          <div style="display:flex;align-items:center;gap:6px">
            <span class="card-title" style="color:#7c3aed;font-size:13.5px;font-weight:700">✨ পাঞ্জাবির মাপ ও অপশন</span>
            <span class="tiny muted">লম্বা-বডি-কোমর-পুট-হাতা-কলার-মুখ-ঘের</span>
          </div>
          <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap">
            <div style="display:inline-flex;align-items:center;gap:3px">
              <label for="pj_qty" style="font-size:11.5px;font-weight:700;color:#7c3aed">পিস:</label>
              <input type="text" inputmode="numeric" id="pj_qty" class="input card-item-qty" value="${toBn(panjabiIt?.quantity || 1)}" style="width:48px;height:26px;text-align:center;font-weight:700;padding:1px 4px;font-size:12.5px" title="পাঞ্জাবির সংখ্যা / পিস" />
            </div>
            <div style="display:inline-flex;align-items:center;gap:3px">
              <label for="pj_rate" style="font-size:11.5px;font-weight:700;color:#7c3aed">দর (৳):</label>
              <input type="text" inputmode="numeric" id="pj_rate" class="input card-item-rate" value="${panjabiIt?.rate ? toBn(panjabiIt.rate) : ''}" placeholder="০" style="width:68px;height:26px;text-align:center;font-weight:700;padding:1px 4px;font-size:12.5px" title="প্রতি পিস পাঞ্জাবির দর" />
            </div>
          </div>
        </div>

        <div class="meas-grid">
          <div class="field" style="margin-bottom:0">
            <label class="field-label" for="m-pj_length">লম্বা</label>
            <input class="input" id="m-pj_length" data-key="length" inputmode="decimal" value="${esc(toBn(pjm.length || ""))}" />
          </div>
          <div class="field" style="margin-bottom:0">
            <label class="field-label" for="m-pj_chest">বডি</label>
            <input class="input" id="m-pj_chest" data-key="chest" inputmode="decimal" value="${esc(toBn(pjm.chest || ""))}" />
          </div>
          <div class="field" style="margin-bottom:0">
            <label class="field-label" for="m-pj_waist">কোমর</label>
            <input class="input" id="m-pj_waist" data-key="waist" inputmode="decimal" value="${esc(toBn(pjm.waist || ""))}" />
          </div>
          <div class="field" style="margin-bottom:0">
            <label class="field-label" for="m-pj_shoulder">পুট</label>
            <input class="input" id="m-pj_shoulder" data-key="shoulder" inputmode="decimal" value="${esc(toBn(pjm.shoulder || ""))}" />
          </div>
          <div class="field" style="margin-bottom:0">
            <label class="field-label" for="m-pj_sleeve">হাতা</label>
            <input class="input" id="m-pj_sleeve" data-key="sleeve" inputmode="decimal" value="${esc(toBn(pjm.sleeve || ""))}" />
          </div>
          <div class="field" style="margin-bottom:0">
            <label class="field-label" for="m-pj_collar">কলার</label>
            <input class="input" id="m-pj_collar" data-key="collar" inputmode="decimal" value="${esc(toBn(pjm.collar || pjm.neck || ""))}" />
          </div>
          <div class="field" style="margin-bottom:0">
            <label class="field-label" for="m-pj_bottom">মুখ</label>
            <input class="input" id="m-pj_bottom" data-key="bottom" inputmode="decimal" value="${esc(toBn(pjm.bottom || ""))}" />
          </div>
          <div class="field" style="margin-bottom:0">
            <label class="field-label" for="m-pj_gher">ঘের</label>
            <input class="input" id="m-pj_gher" data-key="gher" inputmode="decimal" value="${esc(toBn(pjm.gher || ""))}" />
          </div>
        </div>

        <div class="order-spec-options-box">
          <!-- কলার ও প্লেট গ্রুপ -->
          <div class="opt-group">
            <div style="display:flex;align-items:center;gap:6px">
              <span class="opt-group-label" style="color:#7c3aed">🏷️ কলার:</span>
              <select class="select" id="pj_collarStyle" style="padding:3px 6px;font-size:12.5px;height:30px">
                ${tailorOpts.panjabiCollar.map((c) => `
                  <option value="${esc(c)}" ${(pjo.collarStyle === c || (!pjo.collarStyle && c === tailorOpts.panjabiCollar[0])) ? "selected" : ""}>${esc(c)}</option>
                `).join("")}
              </select>
            </div>
            <div style="display:flex;align-items:center;gap:6px">
              <span class="opt-group-label" style="color:#7c3aed">🔘 প্লেট:</span>
              <select class="select" id="pj_plate" style="padding:3px 6px;font-size:12.5px;height:30px">
                ${tailorOpts.panjabiPlate.map((p) => `
                  <option value="${esc(p)}" ${(pjo.plate === p || (!pjo.plate && p === tailorOpts.panjabiPlate[0])) ? "selected" : ""}>${esc(p)}</option>
                `).join("")}
              </select>
            </div>
          </div>

          <!-- পকেট ও হাতা গ্রুপ -->
          <div class="opt-group">
            <div style="display:flex;align-items:center;gap:6px">
              <span class="opt-group-label" style="color:#7c3aed">👛 পকেট:</span>
              <select class="select" id="pj_pocket" style="padding:3px 6px;font-size:12.5px;height:30px">
                ${tailorOpts.panjabiPocket.map((p) => `
                  <option value="${esc(p)}" ${(pjo.pocket === p || (!pjo.pocket && p === tailorOpts.panjabiPocket[0])) ? "selected" : ""}>${esc(p)}</option>
                `).join("")}
              </select>
            </div>
            <div style="display:flex;align-items:center;gap:6px">
              <span class="opt-group-label" style="color:#7c3aed">হাতা কাফ:</span>
              <select class="select" id="pj_sleeveType" style="padding:3px 6px;font-size:12.5px;height:30px">
                ${tailorOpts.panjabiSleeve.map((s) => `
                  <option value="${esc(s)}" ${(pjo.sleeveType === s || (!pjo.sleeveType && s === tailorOpts.panjabiSleeve[0])) ? "selected" : ""}>${esc(s)}</option>
                `).join("")}
              </select>
            </div>
          </div>

          <!-- ফাড়া, পাইপিন ও কাজ গ্রুপ -->
          <div class="opt-group" style="margin-bottom:0">
            <div style="display:inline-flex;align-items:center;gap:4px">
              <span class="opt-group-label" style="color:#7c3aed">ফাড়া:</span>
              <label style="display:inline-flex;align-items:center;gap:3px;font-size:12.5px;cursor:pointer">
                <input type="radio" name="pj_slit" value="সোজা ফাড়া" ${pjo.slit !== "গোল ফাড়া" ? "checked" : ""} /> সোজা
              </label>
              <label style="display:inline-flex;align-items:center;gap:3px;font-size:12.5px;cursor:pointer">
                <input type="radio" name="pj_slit" value="গোল ফাড়া" ${pjo.slit === "গোল ফাড়া" ? "checked" : ""} /> গোল
              </label>
            </div>
            <div style="display:inline-flex;align-items:center;gap:4px">
              <span class="opt-group-label" style="color:#7c3aed">পাইপিন:</span>
              ${tailorOpts.panjabiPiping.map((p) => `
                <label style="display:inline-flex;align-items:center;gap:3px;font-size:12.5px;cursor:pointer">
                  <input type="checkbox" name="pj_piping" value="${esc(p)}" ${(pjo.piping || []).includes(p) ? "checked" : ""} /> ${esc(p)}
                </label>
              `).join("")}
            </div>
            <div style="display:inline-flex;align-items:center;gap:4px">
              <label style="display:inline-flex;align-items:center;gap:3px;font-size:12.5px;cursor:pointer;font-weight:600;color:#7c3aed">
                <input type="checkbox" id="pj_embroidery" ${pjo.embroidery ? "checked" : ""} /> এমব্রয়ডারি / কাজ
              </label>
            </div>
            <div style="flex:1;min-width:130px">
              <input class="input" id="pj_styleNote" value="${esc(panjabiIt?.styleNote || "")}" placeholder="পাঞ্জাবির বিশেষ নোট..." style="height:30px;padding:3px 6px;font-size:12.5px" />
            </div>
          </div>
        </div>
      </div>

      <!-- =========================================================
           ৮. ম্যাক্সি / নাইটি কার্ড
           ========================================================= -->
      <div class="card meas-card meas-card-maxi" id="cardMaxi" style="margin-top:6px;${initMaxi ? "" : "display:none;"}">
        <div class="card-head" style="margin-bottom:4px;display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:6px">
          <span class="card-title" style="color:#0284c7;font-size:13.5px;font-weight:700">👗 ম্যাক্সি / নাইটির মাপ ও অপশন</span>
          <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap">
            <div style="display:inline-flex;align-items:center;gap:3px">
              <label for="mx_qty" style="font-size:11.5px;font-weight:700;color:#0284c7">পিস:</label>
              <input type="text" inputmode="numeric" id="mx_qty" class="input card-item-qty" value="${toBn(maxiIt?.quantity || 1)}" style="width:48px;height:26px;text-align:center;font-weight:700;padding:1px 4px;font-size:12.5px" title="ম্যাক্সির সংখ্যা / পিস" />
            </div>
            <div style="display:inline-flex;align-items:center;gap:3px">
              <label for="mx_rate" style="font-size:11.5px;font-weight:700;color:#0284c7">দর (৳):</label>
              <input type="text" inputmode="numeric" id="mx_rate" class="input card-item-rate" value="${maxiIt?.rate ? toBn(maxiIt.rate) : ''}" placeholder="০" style="width:68px;height:26px;text-align:center;font-weight:700;padding:1px 4px;font-size:12.5px" title="প্রতি পিস ম্যাক্সির দর" />
            </div>
          </div>
        </div>

        <div class="meas-grid">
          <div class="field" style="margin-bottom:0">
            <label class="field-label" for="m-mx_length">লম্বা</label>
            <input class="input" id="m-mx_length" data-key="length" inputmode="decimal" value="${esc(toBn(mxm.length || ""))}" />
          </div>
          <div class="field" style="margin-bottom:0">
            <label class="field-label" for="m-mx_chest">বডি</label>
            <input class="input" id="m-mx_chest" data-key="chest" inputmode="decimal" value="${esc(toBn(mxm.chest || ""))}" />
          </div>
          <div class="field" style="margin-bottom:0">
            <label class="field-label" for="m-mx_waist">কোমর</label>
            <input class="input" id="m-mx_waist" data-key="waist" inputmode="decimal" value="${esc(toBn(mxm.waist || ""))}" />
          </div>
          <div class="field" style="margin-bottom:0">
            <label class="field-label" for="m-mx_shoulder">পুট</label>
            <input class="input" id="m-mx_shoulder" data-key="shoulder" inputmode="decimal" value="${esc(toBn(mxm.shoulder || ""))}" />
          </div>
          <div class="field" style="margin-bottom:0">
            <label class="field-label" for="m-mx_sleeve">হাতা</label>
            <input class="input" id="m-mx_sleeve" data-key="sleeve" inputmode="decimal" value="${esc(toBn(mxm.sleeve || ""))}" />
          </div>
          <div class="field" style="margin-bottom:0">
            <label class="field-label" for="m-mx_armhole">মহড়া</label>
            <input class="input" id="m-mx_armhole" data-key="armhole" inputmode="decimal" value="${esc(toBn(mxm.armhole || ""))}" />
          </div>
          <div class="field" style="margin-bottom:0">
            <label class="field-label" for="m-mx_bottom">মুখ</label>
            <input class="input" id="m-mx_bottom" data-key="bottom" inputmode="decimal" value="${esc(toBn(mxm.bottom || ""))}" />
          </div>
          <div class="field" style="margin-bottom:0">
            <label class="field-label" for="m-mx_gher">ঘের</label>
            <input class="input" id="m-mx_gher" data-key="gher" inputmode="decimal" value="${esc(toBn(mxm.gher || ""))}" />
          </div>
          <div class="field" style="margin-bottom:0">
            <label class="field-label" for="m-mx_neck">গলা</label>
            <input class="input" id="m-mx_neck" data-key="neck" inputmode="decimal" value="${esc(toBn(mxm.neck || ""))}" />
          </div>
        </div>

        <div class="order-spec-options-box">
          <div class="opt-group">
            <div style="display:flex;align-items:center;gap:6px">
              <span class="opt-group-label" style="color:#0284c7">গলা:</span>
              <select class="select" id="mx_neckStyle" style="padding:3px 6px;font-size:12.5px;height:30px">
                ${tailorOpts.maxiNeck.map((n) => `
                  <option value="${esc(n)}" ${(mxo.neckStyle === n || (!mxo.neckStyle && n === tailorOpts.maxiNeck[0])) ? "selected" : ""}>${esc(n)}</option>
                `).join("")}
              </select>
            </div>
            <div style="display:flex;align-items:center;gap:6px">
              <span class="opt-group-label" style="color:#0284c7">কুঁচি:</span>
              <select class="select" id="mx_pleat" style="padding:3px 6px;font-size:12.5px;height:30px">
                ${tailorOpts.maxiPleat.map((p) => `
                  <option value="${esc(p)}" ${(mxo.pleat === p || (!mxo.pleat && p === tailorOpts.maxiPleat[0])) ? "selected" : ""}>${esc(p)}</option>
                `).join("")}
              </select>
            </div>
            <div style="display:flex;align-items:center;gap:4px">
              <span class="opt-group-label" style="color:#0284c7">চেন/বোতাম:</span>
              <select class="select" id="mx_fasten" style="padding:3px 6px;font-size:12.5px;height:30px">
                <option value="সামনে চেন" ${mxo.fasten === "সামনে চেন" ? "selected" : ""}>সামনে চেন</option>
                <option value="সামনে বোতাম" ${mxo.fasten === "সামনে বোতাম" ? "selected" : ""}>সামনে বোতাম</option>
                <option value="নেই" ${!mxo.fasten || mxo.fasten === "নেই" ? "selected" : ""}>নেই</option>
              </select>
            </div>
          </div>

          <div class="opt-group" style="margin-bottom:0">
            <div style="display:flex;align-items:center;gap:6px">
              <span class="opt-group-label" style="color:#0284c7">পকেট:</span>
              <select class="select" id="mx_pocket" style="padding:3px 6px;font-size:12.5px;height:30px">
                <option value="১ সাইড পকেট" ${mxo.pocket === "১ সাইড পকেট" ? "selected" : ""}>১ সাইড পকেট</option>
                <option value="নেই" ${!mxo.pocket || mxo.pocket === "নেই" ? "selected" : ""}>পকেট নেই</option>
              </select>
            </div>
            <div style="display:flex;align-items:center;gap:4px">
              <label style="display:inline-flex;align-items:center;gap:3px;font-size:12.5px;cursor:pointer;font-weight:600">
                <input type="checkbox" id="mx_piping" ${mxo.piping ? "checked" : ""} /> পাইপিন
              </label>
            </div>
            <div style="flex:1;min-width:140px">
              <input class="input" id="mx_styleNote" value="${esc(maxiIt?.styleNote || "")}" placeholder="ম্যাক্সির বিশেষ নোট..." style="height:30px;padding:3px 6px;font-size:12.5px" />
            </div>
          </div>
        </div>
      </div>

      <!-- =========================================================
           ৯. কোটি / ওয়াস্কোট কার্ড
           ========================================================= -->
      <div class="card meas-card meas-card-koti" id="cardKoti" style="margin-top:6px;${initKoti ? "" : "display:none;"}">
        <div class="card-head" style="margin-bottom:4px;display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:6px">
          <span class="card-title" style="color:#92400e;font-size:13.5px;font-weight:700">🧥 কোটি / ওয়াস্কোটের মাপ ও অপশন</span>
          <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap">
            <div style="display:inline-flex;align-items:center;gap:3px">
              <label for="kt_qty" style="font-size:11.5px;font-weight:700;color:#92400e">পিস:</label>
              <input type="text" inputmode="numeric" id="kt_qty" class="input card-item-qty" value="${toBn(kotiIt?.quantity || 1)}" style="width:48px;height:26px;text-align:center;font-weight:700;padding:1px 4px;font-size:12.5px" title="কোটির সংখ্যা / পিস" />
            </div>
            <div style="display:inline-flex;align-items:center;gap:3px">
              <label for="kt_rate" style="font-size:11.5px;font-weight:700;color:#92400e">দর (৳):</label>
              <input type="text" inputmode="numeric" id="kt_rate" class="input card-item-rate" value="${kotiIt?.rate ? toBn(kotiIt.rate) : ''}" placeholder="০" style="width:68px;height:26px;text-align:center;font-weight:700;padding:1px 4px;font-size:12.5px" title="প্রতি পিস কোটির দর" />
            </div>
          </div>
        </div>

        <div class="meas-grid">
          <div class="field" style="margin-bottom:0">
            <label class="field-label" for="m-kt_length">লম্বা</label>
            <input class="input" id="m-kt_length" data-key="length" inputmode="decimal" value="${esc(toBn(ktm.length || ""))}" />
          </div>
          <div class="field" style="margin-bottom:0">
            <label class="field-label" for="m-kt_chest">বডি</label>
            <input class="input" id="m-kt_chest" data-key="chest" inputmode="decimal" value="${esc(toBn(ktm.chest || ""))}" />
          </div>
          <div class="field" style="margin-bottom:0">
            <label class="field-label" for="m-kt_waist">কোমর</label>
            <input class="input" id="m-kt_waist" data-key="waist" inputmode="decimal" value="${esc(toBn(ktm.waist || ""))}" />
          </div>
          <div class="field" style="margin-bottom:0">
            <label class="field-label" for="m-kt_shoulder">পুট</label>
            <input class="input" id="m-kt_shoulder" data-key="shoulder" inputmode="decimal" value="${esc(toBn(ktm.shoulder || ""))}" />
          </div>
          <div class="field" style="margin-bottom:0">
            <label class="field-label" for="m-kt_armhole">মোহরা</label>
            <input class="input" id="m-kt_armhole" data-key="armhole" inputmode="decimal" value="${esc(toBn(ktm.armhole || ""))}" />
          </div>
          <div class="field" style="margin-bottom:0">
            <label class="field-label" for="m-kt_neck">গলা</label>
            <input class="input" id="m-kt_neck" data-key="neck" inputmode="decimal" value="${esc(toBn(ktm.neck || ""))}" />
          </div>
        </div>

        <div class="order-spec-options-box">
          <div class="opt-group">
            <div style="display:flex;align-items:center;gap:6px">
              <span class="opt-group-label" style="color:#92400e">কলার:</span>
              <select class="select" id="kt_collar" style="padding:3px 6px;font-size:12.5px;height:30px">
                ${tailorOpts.kotiCollar.map((c) => `
                  <option value="${esc(c)}" ${(kto.collar === c || (!kto.collar && c === tailorOpts.kotiCollar[0])) ? "selected" : ""}>${esc(c)}</option>
                `).join("")}
              </select>
            </div>
            <div style="display:flex;align-items:center;gap:6px">
              <span class="opt-group-label" style="color:#92400e">বোতাম:</span>
              <select class="select" id="kt_button" style="padding:3px 6px;font-size:12.5px;height:30px">
                <option value="শো বোতাম" ${kto.button === "শো বোতাম" || !kto.button ? "selected" : ""}>শো বোতাম</option>
                <option value="সাধারণ বোতাম" ${kto.button === "সাধারণ বোতাম" ? "selected" : ""}>সাধারণ বোতাম</option>
              </select>
            </div>
            <div style="display:flex;align-items:center;gap:6px">
              <span class="opt-group-label" style="color:#92400e">পকেট:</span>
              <select class="select" id="kt_pocket" style="padding:3px 6px;font-size:12.5px;height:30px">
                <option value="২ পকেট" ${kto.pocket === "২ পকেট" || !kto.pocket ? "selected" : ""}>২ পকেট</option>
                <option value="১ বুক পকেট" ${kto.pocket === "১ বুক পকেট" ? "selected" : ""}>১ বুক পকেট</option>
                <option value="নেই" ${kto.pocket === "নেই" ? "selected" : ""}>নেই</option>
              </select>
            </div>
          </div>

          <div class="opt-group" style="margin-bottom:0">
            <div style="display:flex;align-items:center;gap:6px">
              <span class="opt-group-label" style="color:#92400e">কাটিং:</span>
              <select class="select" id="kt_cut" style="padding:3px 6px;font-size:12.5px;height:30px">
                <option value="কাট কোটি" ${kto.cut === "কাট কোটি" || !kto.cut ? "selected" : ""}>কাট কোটি</option>
                <option value="নরমাল" ${kto.cut === "নরমাল" ? "selected" : ""}>নরমাল</option>
              </select>
            </div>
            <div style="flex:1;min-width:140px">
              <input class="input" id="kt_styleNote" value="${esc(kotiIt?.styleNote || "")}" placeholder="কোটির বিশেষ নোট..." style="height:30px;padding:3px 6px;font-size:12.5px" />
            </div>
          </div>
        </div>
      </div>

      <!-- =========================================================
           ১০. ফ্রক / গাউন কার্ড
           ========================================================= -->
      <div class="card meas-card meas-card-frock" id="cardFrock" style="margin-top:6px;${(initFrock || initGown) ? "" : "display:none;"}">
        <div class="card-head" style="margin-bottom:4px;display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:6px">
          <span class="card-title" style="color:#db2777;font-size:13.5px;font-weight:700">👗 ফ্রক / গাউনের মাপ ও অপশন</span>
          <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap">
            <div style="display:inline-flex;align-items:center;gap:3px">
              <label for="fr_qty" style="font-size:11.5px;font-weight:700;color:#db2777">পিস:</label>
              <input type="text" inputmode="numeric" id="fr_qty" class="input card-item-qty" value="${toBn(frockIt?.quantity || gownIt?.quantity || 1)}" style="width:48px;height:26px;text-align:center;font-weight:700;padding:1px 4px;font-size:12.5px" title="ফ্রক/গাউনের সংখ্যা / পিস" />
            </div>
            <div style="display:inline-flex;align-items:center;gap:3px">
              <label for="fr_rate" style="font-size:11.5px;font-weight:700;color:#db2777">দর (৳):</label>
              <input type="text" inputmode="numeric" id="fr_rate" class="input card-item-rate" value="${(frockIt?.rate || gownIt?.rate) ? toBn(frockIt?.rate || gownIt?.rate) : ''}" placeholder="০" style="width:68px;height:26px;text-align:center;font-weight:700;padding:1px 4px;font-size:12.5px" title="প্রতি পিস ফ্রক/গাউনের দর" />
            </div>
          </div>
        </div>

        <div class="meas-grid">
          <div class="field" style="margin-bottom:0">
            <label class="field-label" for="m-fr_length">লম্বা</label>
            <input class="input" id="m-fr_length" data-key="length" inputmode="decimal" value="${esc(toBn(frm.length || gwm.length || ""))}" />
          </div>
          <div class="field" style="margin-bottom:0">
            <label class="field-label" for="m-fr_chest">বডি</label>
            <input class="input" id="m-fr_chest" data-key="chest" inputmode="decimal" value="${esc(toBn(frm.chest || gwm.chest || ""))}" />
          </div>
          <div class="field" style="margin-bottom:0">
            <label class="field-label" for="m-fr_waist">কোমর</label>
            <input class="input" id="m-fr_waist" data-key="waist" inputmode="decimal" value="${esc(toBn(frm.waist || gwm.waist || ""))}" />
          </div>
          <div class="field" style="margin-bottom:0">
            <label class="field-label" for="m-fr_shoulder">পুট</label>
            <input class="input" id="m-fr_shoulder" data-key="shoulder" inputmode="decimal" value="${esc(toBn(frm.shoulder || gwm.shoulder || ""))}" />
          </div>
          <div class="field" style="margin-bottom:0">
            <label class="field-label" for="m-fr_sleeve">হাতা</label>
            <input class="input" id="m-fr_sleeve" data-key="sleeve" inputmode="decimal" value="${esc(toBn(frm.sleeve || gwm.sleeve || ""))}" />
          </div>
          <div class="field" style="margin-bottom:0">
            <label class="field-label" for="m-fr_armhole">মহড়া</label>
            <input class="input" id="m-fr_armhole" data-key="armhole" inputmode="decimal" value="${esc(toBn(frm.armhole || gwm.armhole || ""))}" />
          </div>
          <div class="field" style="margin-bottom:0">
            <label class="field-label" for="m-fr_bottom">মুখ</label>
            <input class="input" id="m-fr_bottom" data-key="bottom" inputmode="decimal" value="${esc(toBn(frm.bottom || gwm.bottom || ""))}" />
          </div>
          <div class="field" style="margin-bottom:0">
            <label class="field-label" for="m-fr_halfBody">হাফ বডি</label>
            <input class="input" id="m-fr_halfBody" data-key="halfBody" inputmode="decimal" value="${esc(toBn(frm.halfBody || gwm.halfBody || ""))}" />
          </div>
          <div class="field" style="margin-bottom:0">
            <label class="field-label" for="m-fr_gher">ঘের</label>
            <input class="input" id="m-fr_gher" data-key="gher" inputmode="decimal" value="${esc(toBn(frm.gher || gwm.gher || ""))}" />
          </div>
        </div>

        <div class="order-spec-options-box">
          <div class="opt-group" style="display:flex;align-items:center;gap:10px;flex-wrap:wrap">
            <div style="display:flex;align-items:center;gap:6px">
              <span class="opt-group-label" style="color:#db2777">হাতার ধরন:</span>
              <select class="select" id="fr_sleeveStyle" style="padding:3px 6px;font-size:12.5px;height:30px">
                ${tailorOpts.kamizSleeve.map((s) => `
                  <option value="${esc(s)}" ${(fro.sleeveStyle === s || (!fro.sleeveStyle && s === tailorOpts.kamizSleeve[0])) ? "selected" : ""}>${esc(s)}</option>
                `).join("")}
              </select>
            </div>
            <div style="display:flex;align-items:center;gap:6px">
              <span class="opt-group-label" style="color:#db2777">কুঁচি/কাটিং:</span>
              <select class="select" id="fr_pleat" style="padding:3px 6px;font-size:12.5px;height:30px">
                ${tailorOpts.frockPleat.map((p) => `
                  <option value="${esc(p)}" ${(fro.pleat === p || (!fro.pleat && p === tailorOpts.frockPleat[0])) ? "selected" : ""}>${esc(p)}</option>
                `).join("")}
              </select>
            </div>
            <div style="display:flex;align-items:center;gap:6px">
              <span class="opt-group-label" style="color:#db2777">চেন/বোতাম:</span>
              <select class="select" id="fr_fasten" style="padding:3px 6px;font-size:12.5px;height:30px">
                <option value="পিছনে চেন" ${fro.fasten === "পিছনে চেন" || !fro.fasten ? "selected" : ""}>পিছনে চেন</option>
                <option value="সাইডে চেন" ${fro.fasten === "সাইডে চেন" ? "selected" : ""}>সাইডে চেন</option>
                <option value="পিছনে বোতাম" ${fro.fasten === "পিছনে বোতাম" ? "selected" : ""}>পিছনে বোতাম</option>
                <option value="নেই" ${fro.fasten === "নেই" ? "selected" : ""}>নেই</option>
              </select>
            </div>
          </div>

          <div class="opt-group" style="margin-bottom:0;display:flex;align-items:center;gap:12px;flex-wrap:wrap">
            <div style="display:flex;align-items:center;gap:8px">
              <label style="display:inline-flex;align-items:center;gap:3px;font-size:12.5px;cursor:pointer;font-weight:600">
                <input type="checkbox" id="fr_belt" ${fro.belt !== "বেল্ট নেই" && fro.belt ? "checked" : ""} /> পিছনে বেল্ট
              </label>
              <label style="display:inline-flex;align-items:center;gap:3px;font-size:12.5px;cursor:pointer;font-weight:600">
                <input type="checkbox" id="fr_inner" ${fro.inner ? "checked" : ""} /> ইনার/ফলস
              </label>
              <label style="display:inline-flex;align-items:center;gap:3px;font-size:12.5px;cursor:pointer;font-weight:600">
                <input type="checkbox" id="fr_lace" ${fro.lace ? "checked" : ""} /> পাইপিন / লেস
              </label>
            </div>
            <div style="flex:1;min-width:140px">
              <input class="input" id="fr_styleNote" value="${esc(frockIt?.styleNote || gownIt?.styleNote || "")}" placeholder="ফ্রক/গাউনের বিশেষ ডিজাইন নোট..." style="height:30px;padding:3px 6px;font-size:12.5px" />
            </div>
          </div>
        </div>
      </div>

      <!-- =========================================================
           ১২. লেহেঙ্গা কার্ড
           ========================================================= -->
      <div class="card meas-card meas-card-lehenga" id="cardLehenga" style="margin-top:6px;${initLehenga ? "" : "display:none;"}">
        <div class="card-head" style="margin-bottom:4px;display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:6px">
          <span class="card-title" style="color:#ea580c;font-size:13.5px;font-weight:700">👘 লেহেঙ্গার মাপ ও অপশন</span>
          <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap">
            <div style="display:inline-flex;align-items:center;gap:3px">
              <label for="lh_qty" style="font-size:11.5px;font-weight:700;color:#ea580c">পিস:</label>
              <input type="text" inputmode="numeric" id="lh_qty" class="input card-item-qty" value="${toBn(lehengaIt?.quantity || 1)}" style="width:48px;height:26px;text-align:center;font-weight:700;padding:1px 4px;font-size:12.5px" title="লেহেঙ্গার সংখ্যা / পিস" />
            </div>
            <div style="display:inline-flex;align-items:center;gap:3px">
              <label for="lh_rate" style="font-size:11.5px;font-weight:700;color:#ea580c">দর (৳):</label>
              <input type="text" inputmode="numeric" id="lh_rate" class="input card-item-rate" value="${lehengaIt?.rate ? toBn(lehengaIt.rate) : ''}" placeholder="০" style="width:68px;height:26px;text-align:center;font-weight:700;padding:1px 4px;font-size:12.5px" title="প্রতি পিস লেহেঙ্গার দর" />
            </div>
          </div>
        </div>

        <div class="meas-grid">
          <div class="field" style="margin-bottom:0">
            <label class="field-label" for="m-lh_blength">ব্লা: লম্বা</label>
            <input class="input" id="m-lh_blength" data-key="bLength" inputmode="decimal" value="${esc(toBn(lhm.bLength || ""))}" />
          </div>
          <div class="field" style="margin-bottom:0">
            <label class="field-label" for="m-lh_bchest">বডি</label>
            <input class="input" id="m-lh_bchest" data-key="chest" inputmode="decimal" value="${esc(toBn(lhm.chest || ""))}" />
          </div>
          <div class="field" style="margin-bottom:0">
            <label class="field-label" for="m-lh_bwaist">ব্লা: কোমর</label>
            <input class="input" id="m-lh_bwaist" data-key="bWaist" inputmode="decimal" value="${esc(toBn(lhm.bWaist || ""))}" />
          </div>
          <div class="field" style="margin-bottom:0">
            <label class="field-label" for="m-lh_shoulder">পুট</label>
            <input class="input" id="m-lh_shoulder" data-key="shoulder" inputmode="decimal" value="${esc(toBn(lhm.shoulder || ""))}" />
          </div>
          <div class="field" style="margin-bottom:0">
            <label class="field-label" for="m-lh_armhole">মহড়া</label>
            <input class="input" id="m-lh_armhole" data-key="armhole" inputmode="decimal" value="${esc(toBn(lhm.armhole || ""))}" />
          </div>
          <div class="field" style="margin-bottom:0">
            <label class="field-label" for="m-lh_sklength">স্কার্ট লম্বা</label>
            <input class="input" id="m-lh_sklength" data-key="skLength" inputmode="decimal" value="${esc(toBn(lhm.skLength || ""))}" />
          </div>
          <div class="field" style="margin-bottom:0">
            <label class="field-label" for="m-lh_skwaist">স্কার্ট কোমর</label>
            <input class="input" id="m-lh_skwaist" data-key="skWaist" inputmode="decimal" value="${esc(toBn(lhm.skWaist || ""))}" />
          </div>
          <div class="field" style="margin-bottom:0">
            <label class="field-label" for="m-lh_skgher">স্কার্ট ঘের</label>
            <input class="input" id="m-lh_skgher" data-key="skGher" inputmode="decimal" value="${esc(toBn(lhm.skGher || ""))}" />
          </div>
        </div>

        <div class="order-spec-options-box">
          <div class="opt-group">
            <div style="display:flex;align-items:center;gap:6px">
              <span class="opt-group-label" style="color:#ea580c">কুঁচি:</span>
              <select class="select" id="lh_cut" style="padding:3px 6px;font-size:12.5px;height:30px">
                ${tailorOpts.lehengaCut.map((c) => `
                  <option value="${esc(c)}" ${(lho.cut === c || (!lho.cut && c === tailorOpts.lehengaCut[0])) ? "selected" : ""}>${esc(c)}</option>
                `).join("")}
              </select>
            </div>
            <div style="display:flex;align-items:center;gap:6px">
              <span class="opt-group-label" style="color:#ea580c">কোমর:</span>
              <select class="select" id="lh_fasten" style="padding:3px 6px;font-size:12.5px;height:30px">
                <option value="লটকন ও ফিতা" ${lho.fasten === "লটকন ও ফিতা" || !lho.fasten ? "selected" : ""}>লটকন ও ফিতা</option>
                <option value="চেন ও হুক" ${lho.fasten === "চেন ও হুক" ? "selected" : ""}>চেন ও হুক</option>
              </select>
            </div>
            <div style="display:flex;align-items:center;gap:4px">
              <label style="display:inline-flex;align-items:center;gap:3px;font-size:12.5px;cursor:pointer;font-weight:600">
                <input type="checkbox" id="lh_cancan" ${lho.cancan ? "checked" : ""} /> ক্যান-ক্যান লাগানো
              </label>
            </div>
          </div>

          <div class="opt-group" style="margin-bottom:0">
            <div style="flex:1;min-width:140px">
              <input class="input" id="lh_styleNote" value="${esc(lehengaIt?.styleNote || "")}" placeholder="লেহেঙ্গার বিশেষ কাজ/নোট..." style="height:30px;padding:3px 6px;font-size:12.5px" />
            </div>
          </div>
        </div>
      </div>

      <!-- ১৩. অন্যান্য পোশাকের মাপ ও অপশন -->
      <div class="card meas-card meas-card-other" id="cardOther" style="margin-top:6px;${initOther ? "" : "display:none;"}">
        <div class="card-head" style="background:#f8fafc;padding:8px 12px;border-bottom:1px solid #e2e8f0;display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:6px">
          <div style="display:flex;align-items:center;gap:6px">
            <span class="card-title" style="font-weight:700;color:var(--primary);display:flex;align-items:center;gap:6px">
              ✂️ অন্যান্য পোশাক / কাস্টম প্রোডাক্টের মাপ ও নোট
            </span>
            <span class="badge" style="background:#e0f2fe;color:#0369a1;font-size:11px">কাস্টম প্রোডাক্ট</span>
          </div>
          <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap">
            <div style="display:inline-flex;align-items:center;gap:3px">
              <label for="ot_qty" style="font-size:11.5px;font-weight:700;color:var(--primary)">পিস:</label>
              <input type="text" inputmode="numeric" id="ot_qty" class="input card-item-qty" value="${toBn(otherIt?.quantity || 1)}" style="width:48px;height:26px;text-align:center;font-weight:700;padding:1px 4px;font-size:12.5px" title="অন্যান্য পোশাকের সংখ্যা / পিস" />
            </div>
            <div style="display:inline-flex;align-items:center;gap:3px">
              <label for="ot_rate" style="font-size:11.5px;font-weight:700;color:var(--primary)">দর (৳):</label>
              <input type="text" inputmode="numeric" id="ot_rate" class="input card-item-rate" value="${otherIt?.rate ? toBn(otherIt.rate) : ''}" placeholder="০" style="width:68px;height:26px;text-align:center;font-weight:700;padding:1px 4px;font-size:12.5px" title="প্রতি পিস অন্যান্য পোশাকের দর" />
            </div>
          </div>
        </div>

        <div style="padding:10px 12px">
          <div style="display:grid;grid-template-columns:1.2fr 1fr;gap:8px;margin-bottom:8px">
            <div class="field" style="margin-bottom:0">
              <label class="field-label req" for="ot_customName">পোশাকের নির্দিষ্ট নাম</label>
              <input class="input" id="ot_customName" name="ot_customName" value="${esc(otherIt?.name || "অন্যান্য")}" placeholder="যেমন: স্কার্ট / পর্দা / কুশন / অল্টারেশন" />
            </div>
            <div class="field" style="margin-bottom:0">
              <label class="field-label" for="ot_category">ক্যাটাগরি / ধরন</label>
              <select class="select" id="ot_category" name="ot_category">
                <option value="অন্যান্য সেলাই" ${oto.category === "অন্যান্য সেলাই" || !oto.category ? "selected" : ""}>অন্যান্য নতুন সেলাই</option>
                <option value="শুধু সেলাই" ${oto.category === "শুধু সেলাই" ? "selected" : ""}>শুধু সেলাই</option>
                <option value="অল্টারেশন / মেরামত" ${oto.category === "অল্টারেশন / মেরামত" ? "selected" : ""}>অল্টারেশন / মেরামত</option>
                <option value="পর্দা / হোম ডেকর" ${oto.category === "পর্দা / হোম ডেকর" ? "selected" : ""}>পর্দা / হোম ডেকর</option>
                <option value="বাচ্চাদের পোশাক" ${oto.category === "বাচ্চাদের পোশাক" ? "selected" : ""}>বাচ্চাদের পোশাক</option>
              </select>
            </div>
          </div>

          <div class="grid-meas-4">
            <div class="field meas-field">
              <label class="field-label" for="m-ot_length">লম্বা</label>
              <input class="input" id="m-ot_length" name="m-ot_length" type="text" inputmode="decimal" data-key="length" value="${toBn(otm.length ?? "")}" />
            </div>
            <div class="field meas-field">
              <label class="field-label" for="m-ot_chest">বডি / চেস্ট</label>
              <input class="input" id="m-ot_chest" name="m-ot_chest" type="text" inputmode="decimal" data-key="chest" value="${toBn(otm.chest ?? "")}" />
            </div>
            <div class="field meas-field">
              <label class="field-label" for="m-ot_waist">কোমর (Waist)</label>
              <input class="input" id="m-ot_waist" name="m-ot_waist" type="text" inputmode="decimal" data-key="waist" value="${toBn(otm.waist ?? "")}" />
            </div>
            <div class="field meas-field">
              <label class="field-label" for="m-ot_hip">হিপ (Hip)</label>
              <input class="input" id="m-ot_hip" name="m-ot_hip" type="text" inputmode="decimal" data-key="hip" value="${toBn(otm.hip ?? "")}" />
            </div>
            <div class="field meas-field">
              <label class="field-label" for="m-ot_shoulder">পুট / কাঁধ</label>
              <input class="input" id="m-ot_shoulder" name="m-ot_shoulder" type="text" inputmode="decimal" data-key="shoulder" value="${toBn(otm.shoulder ?? "")}" />
            </div>
            <div class="field meas-field">
              <label class="field-label" for="m-ot_sleeve">হাতা লম্বা</label>
              <input class="input" id="m-ot_sleeve" name="m-ot_sleeve" type="text" inputmode="decimal" data-key="sleeve" value="${toBn(otm.sleeve ?? "")}" />
            </div>
            <div class="field meas-field">
              <label class="field-label" for="m-ot_bottom">মুহুরী / মুখ</label>
              <input class="input" id="m-ot_bottom" name="m-ot_bottom" type="text" inputmode="decimal" data-key="bottom" value="${toBn(otm.bottom ?? "")}" />
            </div>
            <div class="field meas-field">
              <label class="field-label" for="m-ot_gher">ঘের / এক্সট্রা</label>
              <input class="input" id="m-ot_gher" name="m-ot_gher" type="text" inputmode="decimal" data-key="gher" value="${toBn(otm.gher ?? "")}" />
            </div>
          </div>

          <div class="field" style="margin-top:8px;margin-bottom:0">
            <label class="field-label" for="ot_styleNote">পোশাকের অতিরিক্ত বিবরণ বা কারিগরের বিশেষ নির্দেশনা</label>
            <input class="input" id="ot_styleNote" name="ot_styleNote" value="${esc(otherIt?.styleNote || "")}" placeholder="যেমন: বিশেষ কাট, কুচি, জিপার বা কোনো বিশেষ পরিমাপ..." />
          </div>
        </div>
      </div>
      </div>
    </form>`;

  const foot = `
    <div class="order-form-footer">
      <div style="display:${isCustomerMode ? "none" : "flex"};align-items:center;gap:12px;flex-wrap:wrap">
        <div class="foot-summary-tag" id="footSummaryTag"></div>
        ${!isEdit && !isCustomerMode ? `
          <label style="display:inline-flex;align-items:center;gap:6px;font-size:12px;font-weight:600;color:#b91c1c;cursor:pointer;user-select:none">
            <input type="checkbox" id="chkOrderSendSms" style="width:15px;height:15px;accent-color:#D92338" ${settings?.smsEnabled !== false && settings?.autoSmsOrderCreate !== false ? "checked" : ""} />
            <span>📱 অর্ডার হলেই SMS</span>
          </label>
        ` : ""}
      </div>
      <div class="foot-buttons">
        <button class="btn btn-outline" type="button" id="btnClearOrderForm" title="ফর্মের সমস্ত ইনপুট রিসেট/ক্লিয়ার করুন">
          🧹 ক্লিয়ার
        </button>
        <button class="btn btn-ghost" type="button" data-sheet-close>✕ বাতিল</button>
        ${!isEdit && !isCustomerMode ? `
        <button class="btn" type="button" id="btnSaveAndNextFamily" style="display:${o.familyGroupId ? "inline-flex" : "none"};background:#D92338;color:#fff;font-weight:700;padding:6px 14px" title="বর্তমান ড্রেসটি সেভ করে পরবর্তী পরিবারের সদস্যের ড্রেস এন্ট্রি করুন">
          👨‍👩‍👧‍👦 সংরক্ষণ ও পরবর্তী সদস্য
        </button>
        ` : ""}
        <button class="btn btn-primary" id="btnSubmitOrder" type="submit" form="orderForm">
          ${isCustomerMode ? (isEdit ? "💾 প্রোফাইল আপডেট করুন" : "💾 কাস্টমার প্রোফাইল সংরক্ষণ করুন") : (isEdit ? "💾 পরিবর্তন সংরক্ষণ করুন" : "➕ অর্ডার সংরক্ষণ করুন")}
        </button>
      </div>
    </div>
  `;

  return sheet({
    title: isCustomerMode ? (isEdit ? `কাস্টমার এডিট — ${esc(custProfile?.name || "")}` : "নতুন কাস্টমার প্রোফাইল (মাপসহ)") : (isEdit ? `অর্ডার #${toBn(o.orderNo || "")} এডিট` : "নতুন অর্ডার তৈরি করুন"),
    body,
    foot,
    wide: true,
    staticBackdrop: true,
    onMount: (api) => setupForm(api, ctx, order, preset)
  });
}

function setupForm(api, ctx, order, preset = {}) {
  const isCustomerMode = Boolean(preset?.customerProfileOnly);
  const custProfile = preset?.customer || null;
  const form = api.body.querySelector("#orderForm");
  const cur = ctx.state.settings.currency || "৳";
  const phoneInput = form.querySelector("#customerPhone");
  const nameInput = form.querySelector("#customerName");
  const orderNoInput = form.querySelector("#orderNo");
  const itemsInput = form.querySelector("#items");
  const chipsWrap = form.querySelector("#dressChips");
  const extraChipsWrap = form.querySelector("#extraDressChips");
  const extraDressSelect = form.querySelector("#extraDressSelect");

  const cardKamiz = form.querySelector("#cardKamiz");
  const cardShirt = form.querySelector("#cardShirt");
  const cardPant = form.querySelector("#cardPant");
  const cardPajama = form.querySelector("#cardPajama");
  const cardBlouse = form.querySelector("#cardBlouse");
  const cardPanjabi = form.querySelector("#cardPanjabi");
  const cardMaxi = form.querySelector("#cardMaxi");
  const cardKoti = form.querySelector("#cardKoti");
  const cardFrock = form.querySelector("#cardFrock");
  const cardLehenga = form.querySelector("#cardLehenga");
  const cardOther = form.querySelector("#cardOther");
  const kamizTitle = form.querySelector("#kamizCardTitle");

  // বিলিং ও টাকার হিসাব ফিল্ডসমূহ
  const rateEl = form.querySelector("#orderRate");
  const qtyEl = form.querySelector("#orderQty");
  const kQtyEl = form.querySelector("#k_quantity");
  const totalEl = form.querySelector("#total");
  const advEl = form.querySelector("#advance");
  const discEl = form.querySelector("#discount");
  const dueEl = form.querySelector("#duePreview");
  const billingTableBody = form.querySelector("#billingTableBody");
  const billingGrandTotalText = form.querySelector("#billingGrandTotalText");
  const footSummaryEl = api.el?.querySelector("#footSummaryTag");

  // ফ্যামিলি মেম্বার ও ব্যাচ এলিমেন্ট
  const familyMemberInput = form.querySelector("#familyMember");
  const familyGroupIdInput = form.querySelector("#familyGroupId");
  const familyBatchBanner = form.querySelector("#familyBatchBanner");
  const familyBatchText = form.querySelector("#familyBatchText");
  const btnPrevFamilyMember = form.querySelector("#btnPrevFamilyMember");
  const btnNextFamilyMember = form.querySelector("#btnNextFamilyMember");
  const familyMemberNavIndicator = form.querySelector("#familyMemberNavIndicator");
  const familyMemberChipsList = form.querySelector("#familyMemberChipsList");
  const btnQuickFinishFamilyReceipt = form.querySelector("#btnQuickFinishFamilyReceipt");
  const btnSaveAndNextFamily = api.foot?.querySelector("#btnSaveAndNextFamily");
  const familyMemberChips = form.querySelectorAll("#familyMemberChips .chip-fam");
  const toggleFamilyMode = form.querySelector("#toggleFamilyMode");
  const familyMemberBox = form.querySelector("#familyMemberBox");
  const familyToggleStatusText = form.querySelector("#familyToggleStatusText");
  const toggleSliderKnob = form.querySelector(".toggle-slider-knob");
  const toggleCircle = form.querySelector(".toggle-circle");

  // ফ্যামিলি ব্যাচ ট্র্যাকিং তালিকা ও বর্তমান সক্রিয় সদস্য ইনডেক্স (-1 = নতুন সদস্য, >= 0 = বিদ্যমান সদস্য)
  const familyBatchOrders = [];
  let activeMemberIndex = -1;

  // ফ্যামিলি মোড টগল পরিবর্তন হ্যান্ডলার
  const updateFamilyModeUI = (isFamily) => {
    if (familyToggleStatusText) {
      familyToggleStatusText.innerHTML = isFamily
        ? '<b style="color:#0f766e">(ফ্যামিলি মোড সক্রিয়)</b>'
        : '(একক অর্ডার)';
    }
    if (toggleSliderKnob) {
      toggleSliderKnob.style.background = isFamily ? "#0f766e" : "#cbd5e1";
    }
    if (toggleCircle) {
      toggleCircle.style.left = isFamily ? "19px" : "3px";
    }
    if (familyMemberBox) {
      familyMemberBox.style.display = isFamily ? "block" : "none";
    }
    if (btnSaveAndNextFamily) {
      btnSaveAndNextFamily.style.display = isFamily ? "inline-flex" : "none";
    }
    if (familyBatchBanner) {
      familyBatchBanner.style.display = (isFamily && familyBatchOrders.length > 0) ? "block" : "none";
    }
  };

  toggleFamilyMode?.addEventListener("change", () => {
    const isFam = toggleFamilyMode.checked;
    if (isFam && !familyGroupIdInput.value) {
      familyGroupIdInput.value = "fam_" + Date.now() + "_" + Math.random().toString(36).slice(2, 7);
    } else if (!isFam && familyBatchOrders.length === 0) {
      familyGroupIdInput.value = "";
    }
    updateFamilyModeUI(isFam);
  });

  familyMemberChips.forEach((btn) => {
    btn.addEventListener("click", () => {
      const fam = btn.dataset.fam;
      if (fam === "অন্যান্য") {
        if (familyMemberInput) {
          familyMemberInput.value = "";
          familyMemberInput.focus();
        }
      } else {
        if (familyMemberInput) familyMemberInput.value = fam;
      }
      familyMemberChips.forEach((b) => {
        const isMatch = b === btn;
        b.style.background = isMatch ? "#0f766e" : "#f1f5f9";
        b.style.color = isMatch ? "#fff" : "#334155";
        b.style.borderColor = isMatch ? "#0f766e" : "#cbd5e1";
      });
    });
  });

  btnQuickFinishFamilyReceipt?.addEventListener("click", () => {
    if (familyBatchOrders.length > 0) {
      printCombinedFamilyReceipt(familyBatchOrders, ctx.state?.settings);
    }
  });

  let updateFamilyBatchUI = null;
  let populateOrderIntoForm = null;
  let prepareNewMemberEntry = null;

  // ইংরেজি ডিজিট (0-9) টাইপ করলে তা স্বয়ংক্রিয়ভাবে বাংলা ডিজিটে (০-৯) রূপান্তর
  const convertDigitsToBn = (el) => {
    if (!el || typeof el.value !== "string") return;
    const oldVal = el.value;
    const newVal = toBn(oldVal);
    if (oldVal !== newVal) {
      const start = el.selectionStart;
      const end = el.selectionEnd;
      el.value = newVal;
      if (start !== null && end !== null) {
        el.setSelectionRange(start, end);
      }
    }
  };

  // টাকার হিসাব লাইভ প্রিভিউ
  const preview = () => {
    const total = num(totalEl?.value);
    const adv = num(advEl?.value);
    const disc = num(discEl?.value);
    const due = Math.max(0, total - disc - adv);
    if (dueEl) {
      dueEl.textContent = money(due, cur);
      dueEl.className = due > 0 ? "" : "amount pos";
    }
    if (footSummaryEl) {
      footSummaryEl.innerHTML = total > 0
        ? `বিল: <b>${money(total, cur)}</b> &nbsp;|&nbsp; জমা: <b>${money(adv, cur)}</b> &nbsp;|&nbsp; বাকি: <b style="color:${due > 0 ? '#b45309' : '#059669'}">${money(due, cur)}</b>`
        : "";
    }
  };

  // সক্রিয় পোশাক তালিকা (কম্বো ও আলাদা পায়জামা রেট নিয়ম অনুযায়ী)
  const isPajamaSeparateFromCombo = () => {
    const pRateEl = form.querySelector("#p_rate");
    return num(pRateEl?.value) > 0;
  };

  const getActiveBillingItems = () => {
    const mainActive = chipsWrap ? Array.from(chipsWrap.querySelectorAll(".chip.active")).map((c) => c.dataset.dress) : [];
    const extraActive = extraChipsWrap ? Array.from(extraChipsWrap.querySelectorAll(".chip.active")).map((c) => c.dataset.dress) : [];
    const activeChips = [...mainActive, ...extraActive];

    const hasKamizChip = activeChips.includes("kamiz");
    const hasPajamaChip = activeChips.includes("pajama");
    const ornaVal = form.querySelector("input[name='k_orna']:checked")?.value || "ওড়না আছে";
    const hasOrna = ornaVal !== "ওড়না নেই";
    const pSeparateRate = isPajamaSeparateFromCombo();
    const isPajamaMergedInCombo = hasKamizChip && hasPajamaChip && !pSeparateRate;

    const items = [];
    if (hasKamizChip) {
      const isDouble = form.querySelector("input[name='k_false']:checked")?.value === "ডবল";
      let kamizName = "কামিজ";
      if (hasPajamaChip) {
        if (pSeparateRate) {
          kamizName = isDouble
            ? (hasOrna ? "ডবল কামিজ ও ওড়না" : "ডবল কামিজ (ওড়না ছাড়া)")
            : (hasOrna ? "কামিজ ও ওড়না (থ্রি-পিস)" : "কামিজ (টু-পিস — ওড়না ছাড়া)");
        } else {
          kamizName = isDouble
            ? (hasOrna ? "ডবল ৩পিস কম্বো" : "ডবল ২পিস কম্বো (ওড়না ছাড়া)")
            : (hasOrna ? "থ্রি-পিস কম্বো (কামিজ+পায়জামা+ওড়না)" : "টু-পিস কম্বো (কামিজ+পায়জামা, ওড়না ছাড়া)");
        }
      } else if (isDouble) {
        kamizName = "ডবল ১পিস (কামিজ)";
      }
      items.push({ key: "kamiz", name: kamizName, card: cardKamiz, qtyId: "#k_quantity", rateId: "#k_rate", isKamiz: true });
    } else if (activeChips.includes("borkha")) {
      items.push({ key: "borkha", name: "বোরখা", card: cardKamiz, qtyId: "#k_quantity", rateId: "#k_rate", isBorkha: true });
    }
    if (hasPajamaChip && !isPajamaMergedInCombo) {
      items.push({ key: "pajama", name: "পায়জামা", card: cardPajama, qtyId: "#p_qty", rateId: "#p_rate", isPajama: true });
    }
    if (activeChips.includes("blouse")) {
      items.push({ key: "blouse", name: "ব্লাউজ", card: cardBlouse, qtyId: "#b_qty", rateId: "#b_rate" });
    }
    if (activeChips.includes("frock") || activeChips.includes("gown")) {
      items.push({ key: "frock", name: "ফ্রক/গাউন", card: cardFrock, qtyId: "#fr_qty", rateId: "#fr_rate" });
    }
    if (activeChips.includes("shirt")) {
      items.push({ key: "shirt", name: "শার্ট", card: cardShirt, qtyId: "#s_qty", rateId: "#s_rate" });
    }
    if (activeChips.includes("pant")) {
      items.push({ key: "pant", name: "প্যান্ট", card: cardPant, qtyId: "#pn_qty", rateId: "#pn_rate" });
    }
    if (activeChips.includes("panjabi")) {
      items.push({ key: "panjabi", name: "পাঞ্জাবি", card: cardPanjabi, qtyId: "#pj_qty", rateId: "#pj_rate" });
    }
    if (activeChips.includes("maxi")) {
      items.push({ key: "maxi", name: "ম্যাক্সি", card: cardMaxi, qtyId: "#mx_qty", rateId: "#mx_rate" });
    }
    if (activeChips.includes("koti")) {
      items.push({ key: "koti", name: "কোটি", card: cardKoti, qtyId: "#kt_qty", rateId: "#kt_rate" });
    }
    if (activeChips.includes("lehenga")) {
      items.push({ key: "lehenga", name: "লেহেঙ্গা", card: cardLehenga, qtyId: "#lh_qty", rateId: "#lh_rate" });
    }
    if (activeChips.includes("other")) {
      const customName = form.querySelector("#ot_customName")?.value.trim() || "অন্যান্য";
      items.push({ key: "other", name: customName, card: cardOther, qtyId: "#ot_qty", rateId: "#ot_rate" });
    }
    return items;
  };

  // কার্ড ও বিলিং টেবিলের মোট টাকা হিসাব
  const calcAllCardsTotal = (triggerEl = null) => {
    const activeItems = getActiveBillingItems();
    let grandTotal = 0;
    let totalQtySum = 0;
    let singleItemRate = 0;

    activeItems.forEach((item) => {
      const qInput = form.querySelector(item.qtyId);
      const rInput = form.querySelector(item.rateId);
      let q = num(qInput?.value);
      if (q <= 0 && qInput?.value?.trim() !== "") q = 1;
      const r = num(rInput?.value) || 0;
      const rowTot = (q > 0 ? q : 1) * r;

      grandTotal += rowTot;
      if (r > 0) singleItemRate = r;
      totalQtySum += (q > 0 ? q : 1);

      // Sync into billing table row if rendered
      const rowRateInp = billingTableBody?.querySelector(`.bill-table-rate[data-key="${item.key}"]`);
      const rowQtyInp = billingTableBody?.querySelector(`.bill-table-qty[data-key="${item.key}"]`);
      const rowTotalSpan = billingTableBody?.querySelector(`.bill-row-total[data-key="${item.key}"]`);

      if (rowRateInp && triggerEl !== rowRateInp) {
        const curR = rInput?.value?.trim() || "";
        if (rowRateInp.value !== curR) rowRateInp.value = curR;
      }
      if (rowQtyInp && triggerEl !== rowQtyInp) {
        const curQ = qInput?.value?.trim() || "১";
        if (rowQtyInp.value !== curQ) rowQtyInp.value = curQ;
      }
      if (rowTotalSpan) {
        rowTotalSpan.textContent = rowTot > 0 ? `${toBn(rowTot)} Tk` : "—";
      }
    });

    const hasManualTotalOnly = grandTotal === 0 && num(totalEl?.value) > 0;
    if (!hasManualTotalOnly) {
      if (billingGrandTotalText) {
        billingGrandTotalText.textContent = `${toBn(grandTotal)} Tk`;
      }
      if (totalEl && triggerEl !== totalEl) {
        totalEl.value = grandTotal > 0 ? toBn(grandTotal) : "";
      }
    } else if (billingGrandTotalText) {
      billingGrandTotalText.textContent = `${toBn(num(totalEl.value))} Tk`;
    }
    if (qtyEl && triggerEl !== qtyEl) {
      qtyEl.value = toBn(totalQtySum || 1);
    }
    if (rateEl) {
      if (activeItems.length === 1 && singleItemRate > 0) {
        rateEl.value = toBn(singleItemRate);
      } else if (activeItems.length > 1) {
        rateEl.value = "";
      }
    }
    preview();
  };

  // বিলিং টেবিল রেন্ডার
  const renderBillingTable = () => {
    if (!billingTableBody) return;
    const activeItems = getActiveBillingItems();
    if (!activeItems.length) {
      billingTableBody.innerHTML = `<tr><td colspan="5" style="text-align:center;padding:12px;color:#94a3b8;font-size:13px">কোনো পোশাক নির্বাচন করা নেই</td></tr>`;
      calcAllCardsTotal();
      return;
    }

    let html = "";
    activeItems.forEach((item, idx) => {
      const qInput = form.querySelector(item.qtyId);
      const rInput = form.querySelector(item.rateId);
      const qVal = qInput?.value?.trim() || "১";
      const rVal = rInput?.value?.trim() || "";
      const q = num(qVal) || 1;
      const r = num(rVal) || 0;
      const rowTot = q * r;

      html += `
        <tr style="border-bottom:1px solid var(--border);background:${idx % 2 === 0 ? "var(--card)" : "var(--card-subtle)"}">
          <td style="padding:8px 6px;text-align:center;font-weight:700;color:var(--text-muted)">${toBn(idx + 1)}</td>
          <td style="padding:8px 10px;text-align:left;font-weight:600;color:var(--text-main)">${esc(item.name)}</td>
          <td style="padding:8px 6px;text-align:center">
            <input type="text" inputmode="decimal" class="input bill-table-rate" data-key="${item.key}" data-rate-id="${item.rateId}" value="${rVal}" placeholder="০" style="width:100%;max-width:95px;height:29px;text-align:center;font-weight:700;padding:2px 4px;font-size:13px;border-radius:4px" />
          </td>
          <td style="padding:8px 6px;text-align:center">
            <input type="text" inputmode="numeric" class="input bill-table-qty" data-key="${item.key}" data-qty-id="${item.qtyId}" value="${qVal}" style="width:100%;max-width:65px;height:29px;text-align:center;font-weight:700;padding:2px 4px;font-size:13px;border-radius:4px" />
          </td>
          <td style="padding:8px 12px;text-align:right">
            <span class="bill-row-total" data-key="${item.key}" style="font-weight:700;font-size:14px;color:var(--text-main)">${rowTot > 0 ? toBn(rowTot) + " Tk" : "—"}</span>
          </td>
        </tr>
      `;
    });
    billingTableBody.innerHTML = html;

    billingTableBody.querySelectorAll(".bill-table-rate").forEach((inp) => {
      inp.addEventListener("focus", () => inp.select?.());
      inp.addEventListener("input", () => {
        convertDigitsToBn(inp);
        const targetRateInput = form.querySelector(inp.dataset.rateId);
        if (targetRateInput) {
          targetRateInput.value = inp.value;
        }
        if (inp.dataset.key === "pajama") {
          const nowSep = isPajamaSeparateFromCombo();
          if (nowSep !== prevPajamaSeparateMode) {
            prevPajamaSeparateMode = nowSep;
            updateVisibility();
            return;
          }
        }
        calcAllCardsTotal(inp);
      });
    });

    billingTableBody.querySelectorAll(".bill-table-qty").forEach((inp) => {
      inp.addEventListener("focus", () => inp.select?.());
      inp.addEventListener("blur", () => {
        if (!inp.value.trim() || num(inp.value) <= 0) {
          inp.value = "১";
          const targetQtyInput = form.querySelector(inp.dataset.qtyId);
          if (targetQtyInput) targetQtyInput.value = "১";
          calcAllCardsTotal(inp);
        }
      });
      inp.addEventListener("input", () => {
        convertDigitsToBn(inp);
        const targetQtyInput = form.querySelector(inp.dataset.qtyId);
        if (targetQtyInput) {
          targetQtyInput.value = inp.value;
        }
        calcAllCardsTotal(inp);
      });
    });

    calcAllCardsTotal();
  };

  // ড্রেস চিপস হ্যান্ডলিং ও কার্ড দৃশ্যমানতা
  const updateVisibility = () => {
    const mainActive = chipsWrap ? Array.from(chipsWrap.querySelectorAll(".chip.active")).map((c) => c.dataset.dress) : [];
    const extraActive = extraChipsWrap ? Array.from(extraChipsWrap.querySelectorAll(".chip.active")).map((c) => c.dataset.dress) : [];
    const activeChips = [...mainActive, ...extraActive];

    const hasKamiz = activeChips.includes("kamiz");
    const hasBorkha = activeChips.includes("borkha");
    const hasShirt = activeChips.includes("shirt");
    const hasPant = activeChips.includes("pant");
    const hasPajama = activeChips.includes("pajama");
    const hasBlouse = activeChips.includes("blouse");
    const hasPanjabi = activeChips.includes("panjabi");
    const hasMaxi = activeChips.includes("maxi");
    const hasKoti = activeChips.includes("koti");
    const hasFrock = activeChips.includes("frock");
    const hasGown = activeChips.includes("gown");
    const hasLehenga = activeChips.includes("lehenga");
    const hasOther = activeChips.includes("other");

    const noDressPlaceholder = form.querySelector("#noDressSelectedPlaceholder");
    if (noDressPlaceholder) {
      noDressPlaceholder.style.display = activeChips.length === 0 ? "block" : "none";
    }

    // ১. কামিজ / বোরখা কার্ড
    if (cardKamiz) {
      if (hasKamiz || hasBorkha) {
        cardKamiz.style.display = "";
        if (kamizTitle) {
          if (hasBorkha && !hasKamiz) kamizTitle.textContent = "🧕 বোরখার মাপ ও অপশন (কামিজের অনুরূপ)";
          else kamizTitle.textContent = "👗 কামিজের মাপ ও অপশন (নমুনা ১)";
        }
      } else {
        cardKamiz.style.display = "none";
      }
    }

    // ২. শার্ট
    if (cardShirt) cardShirt.style.display = hasShirt ? "" : "none";

    // ৩. প্যান্ট
    if (cardPant) cardPant.style.display = hasPant ? "" : "none";

    // ৪. পায়জামা
    if (cardPajama) cardPajama.style.display = hasPajama ? "" : "none";

    // ৫. ব্লাউজ
    if (cardBlouse) cardBlouse.style.display = hasBlouse ? "" : "none";

    // ৬. পাঞ্জাবি
    if (cardPanjabi) cardPanjabi.style.display = hasPanjabi ? "" : "none";

    // ৭-১২. অতিরিক্ত ও অন্যান্য পোশাকসমূহ
    if (cardMaxi) cardMaxi.style.display = hasMaxi ? "" : "none";
    if (cardKoti) cardKoti.style.display = hasKoti ? "" : "none";
    if (cardFrock) cardFrock.style.display = (hasFrock || hasGown) ? "" : "none";
    if (cardLehenga) cardLehenga.style.display = hasLehenga ? "" : "none";
    if (cardOther) cardOther.style.display = hasOther ? "" : "none";

    // কামিজ পিস সংখ্যা গণনা (৩ পিস / ২ পিস / ১ পিস) ও ওড়নায় পিকো টগল
    const ornaVal = form.querySelector("input[name='k_orna']:checked")?.value || "ওড়না আছে";
    const hasOrna = ornaVal !== "ওড়না নেই";
    const isDouble = form.querySelector("input[name='k_false']:checked")?.value === "ডবল";
    const pikoWrap = form.querySelector("#k_ornaPikoWrap");
    const pikoInput = form.querySelector("#k_ornaPiping");
    const kamizPieceBadge = form.querySelector("#kamizPieceBadge");
    const kamizPieceBadgeTop = form.querySelector("#kamizPieceBadgeTop");

    if (pikoWrap && pikoInput) {
      if (!hasOrna) {
        pikoWrap.style.opacity = "0.4";
        pikoWrap.style.pointerEvents = "none";
        pikoInput.checked = false;
      } else {
        pikoWrap.style.opacity = "1";
        pikoWrap.style.pointerEvents = "auto";
      }
    }

    let kamizPieceText = "";
    let kamizPieceSummary = "";
    if (hasKamiz) {
      if (hasPajama && hasOrna) {
        kamizPieceText = isDouble ? "ডবল ৩পিস (কামিজ পায়জামা ওরনা)" : "৩ পিস (থ্রি-পিস: কামিজ, পায়জামা, ওড়না)";
        kamizPieceSummary = isDouble ? "ডবল ৩পিস" : "৩ পিস";
      } else if (hasPajama && !hasOrna) {
        kamizPieceText = isDouble ? "ডবল ২পিস (কামিজ পায়জামা)" : "২ পিস (টু-পিস: কামিজ, পায়জামা)";
        kamizPieceSummary = isDouble ? "ডবল ২পিস" : "২ পিস";
      } else {
        kamizPieceText = isDouble ? "ডবল ১পিস (কামিজ)" : "১ পিস (সিঙ্গেল কামিজ)";
        kamizPieceSummary = isDouble ? "ডবল ১পিস" : "১ পিস";
      }
    }

    if (kamizPieceBadge) {
      kamizPieceBadge.textContent = kamizPieceText;
      kamizPieceBadge.style.display = hasKamiz ? "inline-block" : "none";
    }
    if (kamizPieceBadgeTop) {
      kamizPieceBadgeTop.textContent = kamizPieceSummary ? (isDouble ? kamizPieceSummary : `${kamizPieceSummary} কম্বো`) : "কামিজ";
      kamizPieceBadgeTop.style.display = hasKamiz ? "inline-block" : "none";
    }

    // ড্রেসের নামসমূহ সমন্বয় (আলাদা রেট না থাকলে পায়জামা কম্বোর ভেতরেই থাকবে)
    const pSeparateRate = isPajamaSeparateFromCombo();
    const labels = [];
    if (hasKamiz) {
      if (hasPajama && hasOrna) {
        if (pSeparateRate) {
          labels.push(isDouble ? "ডবল কামিজ ও ওড়না" : "কামিজ ও ওড়না (থ্রি-পিস)");
        } else {
          labels.push(isDouble ? "ডবল ৩পিস (কামিজ পায়জামা ওরনা)" : "থ্রি-পিস (কামিজ, পায়জামা, ওড়না)");
        }
      } else if (hasPajama && !hasOrna) {
        if (pSeparateRate) {
          labels.push(isDouble ? "ডবল কামিজ (ওড়না ছাড়া)" : "কামিজ (টু-পিস — ওড়না ছাড়া)");
        } else {
          labels.push(isDouble ? "ডবল ২পিস (কামিজ পায়জামা — ওড়না ছাড়া)" : "টু-পিস (কামিজ, পায়জামা — ওড়না ছাড়া)");
        }
      } else {
        labels.push(isDouble ? "ডবল ১পিস (কামিজ)" : "সিঙ্গেল কামিজ (১ পিস)");
      }
    }
    if (hasBorkha) labels.push("বোরখা");
    if (hasShirt) labels.push("শার্ট");
    if (hasPant) labels.push("প্যান্ট");
    if (hasPajama && (!hasKamiz || pSeparateRate)) labels.push("পায়জামা");
    if (hasBlouse) labels.push("ব্লাউজ");
    if (hasPanjabi) labels.push("পাঞ্জাবি");
    if (hasMaxi) labels.push("ম্যাক্সি");
    if (hasKoti) labels.push("কোটি");
    if (hasFrock || hasGown) labels.push("ফ্রক/গাউন");
    if (hasLehenga) labels.push("লেহেঙ্গা");
    if (hasOther) {
      const customOtherName = form.querySelector("#ot_customName")?.value.trim() || "অন্যান্য";
      labels.push(customOtherName);
    }

    if (itemsInput) {
      itemsInput.value = labels.length ? labels.join(" + ") : "";
    }

    // কম্বো সেটের সংখ্যা সংক্রান্ত লাইভ ব্যাখ্যামূলক টেক্সট
    const comboNoteEl = form.querySelector("#comboDetailNote");
    const pajamaComboBadge = form.querySelector("#pajamaComboBadge");
    const currentQty = Math.max(1, num(form.querySelector("#k_quantity")?.value) || num(form.querySelector("#orderQty")?.value) || 1);

    if (pajamaComboBadge) {
      if (hasKamiz && hasPajama) {
        pajamaComboBadge.style.display = "inline-block";
        if (pSeparateRate) {
          pajamaComboBadge.textContent = "কম্বো থেকে আলাদা রেট যুক্ত";
          pajamaComboBadge.style.background = "#eff6ff";
          pajamaComboBadge.style.color = "#1d4ed8";
          pajamaComboBadge.style.borderColor = "#bfdbfe";
        } else {
          pajamaComboBadge.textContent = hasOrna
            ? "৩ পিস কম্বোর মধ্যে যুক্ত (আলাদা রেট দিলে বের হবে)"
            : "২ পিস কম্বোর মধ্যে যুক্ত (ওড়না ছাড়া · আলাদা রেট দিলে বের হবে)";
          pajamaComboBadge.style.background = "#f0fdf4";
          pajamaComboBadge.style.color = "#0f766e";
          pajamaComboBadge.style.borderColor = "#bbf7d0";
        }
      } else {
        pajamaComboBadge.style.display = "none";
      }
    }

    if (comboNoteEl) {
      if (hasKamiz && hasPajama && hasOrna) {
        if (pSeparateRate) {
          comboNoteEl.innerHTML = `✨ <b>পায়জামার আলাদা দর দেওয়া হয়েছে:</b> ${toBn(currentQty)}টি কামিজ+ওড়না এবং পায়জামা আলাদা বিলিংয়ে হিসাব হবে`;
        } else {
          comboNoteEl.innerHTML = isDouble
            ? `✨ <b>${toBn(currentQty)} সেট ডবল ৩পিস:</b> ${toBn(currentQty)}টি কামিজ (ডবল ফলস্) + ${toBn(currentQty)}টি পায়জামা + ${toBn(currentQty)}টি ওড়না`
            : `✨ <b>${toBn(currentQty)} সেট থ্রি-পিস কম্বো:</b> কামিজ + পায়জামা + ওড়না (একই কম্বো রেট)`;
        }
        comboNoteEl.style.display = "block";
      } else if (hasKamiz && hasPajama && !hasOrna) {
        if (pSeparateRate) {
          comboNoteEl.innerHTML = `✨ <b>টু-পিস থেকে পায়জামা আলাদা:</b> কামিজ (ওড়না বাদ) ও পায়জামা আলাদা রেটে হিসাব হবে`;
        } else {
          comboNoteEl.innerHTML = isDouble
            ? `✨ <b>${toBn(currentQty)} সেট ডবল ২পিস:</b> কামিজ (ডবল ফলস্) + পায়জামা (ওড়না বাদ)`
            : `✨ <b>${toBn(currentQty)} সেট টু-পিস কম্বো:</b> কামিজ + পায়জামা (শুধু ওড়না বাদ, একক কম্বো রেট)`;
        }
        comboNoteEl.style.display = "block";
      } else if (hasKamiz) {
        comboNoteEl.innerHTML = isDouble
          ? `✨ <b>${toBn(currentQty)}টি ডবল ১পিস (কামিজ)</b>`
          : `✨ <b>${toBn(currentQty)}টি সিঙ্গেল কামিজ</b>`;
        comboNoteEl.style.display = "block";
      } else {
        comboNoteEl.style.display = "none";
      }
    }

    const pRateEl = form.querySelector("#p_rate");
    const pRateLabel = form.querySelector("label[for='p_rate']");
    if (pRateEl) {
      pRateEl.placeholder = (hasKamiz && hasPajama) ? "কম্বো" : "০";
    }
    if (pRateLabel) {
      pRateLabel.textContent = (hasKamiz && hasPajama) ? "আলাদা দর (৳):" : "দর (৳):";
    }

    renderBillingTable();
  };

  // ফ্যামিলি ব্যাচ স্ট্যাটাস ও অ্যারো নেভিগেশন নিয়ন্ত্রণ
  updateFamilyBatchUI = () => {
    if (!toggleFamilyMode?.checked || familyBatchOrders.length === 0) {
      if (familyBatchBanner) familyBatchBanner.style.display = "none";
      const submitBtn = api.foot?.querySelector("#btnSubmitOrder");
      if (submitBtn) submitBtn.innerHTML = "অর্ডার সংরক্ষণ করুন";
      if (btnSaveAndNextFamily) btnSaveAndNextFamily.innerHTML = "👨‍👩‍👧‍👦 সংরক্ষণ ও পরবর্তী সদস্য";
      return;
    }

    if (familyBatchBanner) familyBatchBanner.style.display = "block";
    if (familyBatchText) {
      familyBatchText.textContent = `${toBn(familyBatchOrders.length)}টি ড্রেস সংরক্ষিত`;
    }

    // নেভিগেশন ইনডিকেটর ও অ্যারো বাটন সক্রিয়তা
    if (familyMemberNavIndicator) {
      if (activeMemberIndex === -1) {
        familyMemberNavIndicator.innerHTML = `<span style="background:#d1fae5;color:#047857;padding:2px 7px;border-radius:4px">➕ নতুন সদস্য</span>`;
      } else {
        const curOrder = familyBatchOrders[activeMemberIndex];
        familyMemberNavIndicator.innerHTML = `<span style="background:#e0f2fe;color:#0284c7;padding:2px 7px;border-radius:4px">${toBn(activeMemberIndex + 1)}/${toBn(familyBatchOrders.length)}: ${esc(curOrder?.familyMember || "সদস্য")} ✏️</span>`;
      }
    }

    if (btnPrevFamilyMember) {
      if (activeMemberIndex === -1) {
        btnPrevFamilyMember.disabled = familyBatchOrders.length === 0;
        btnPrevFamilyMember.style.opacity = familyBatchOrders.length === 0 ? "0.4" : "1";
        btnPrevFamilyMember.title = "আগের সদস্যের ড্রেস এডিট করুন";
      } else {
        btnPrevFamilyMember.disabled = activeMemberIndex <= 0;
        btnPrevFamilyMember.style.opacity = activeMemberIndex <= 0 ? "0.4" : "1";
        btnPrevFamilyMember.title = activeMemberIndex > 0 ? "আগের সদস্যের ড্রেস এডিট করুন" : "প্রথম সদস্যে আছেন";
      }
    }

    if (btnNextFamilyMember) {
      if (activeMemberIndex === -1) {
        btnNextFamilyMember.disabled = true;
        btnNextFamilyMember.style.opacity = "0.4";
        btnNextFamilyMember.title = "ইতিমধ্যে নতুন সদস্য এন্ট্রিতে আছেন";
      } else {
        btnNextFamilyMember.disabled = false;
        btnNextFamilyMember.style.opacity = "1";
        btnNextFamilyMember.title = activeMemberIndex < familyBatchOrders.length - 1 ? "পরের সদস্যের ড্রেস এডিট করুন" : "নতুন সদস্য এন্ট্রিতে যান ➕";
      }
    }

    // সদস্য তালিকা চিপস রেন্ডার
    if (familyMemberChipsList) {
      let chipsHtml = "";
      familyBatchOrders.forEach((item, idx) => {
        const isSelected = activeMemberIndex === idx;
        chipsHtml += `
          <button type="button" class="btn btn-xs btn-batch-nav-chip" data-idx="${idx}" style="padding:2px 8px;font-size:11.5px;font-weight:700;border-radius:12px;cursor:pointer;background:${isSelected ? "#0f766e" : "#ffffff"};color:${isSelected ? "#ffffff" : "#0f766e"};border:1px solid #0f766e">
            ${toBn(idx + 1)}. #${toBn(item.orderNo)} ${esc(item.familyMember || "পোশাক")} ${isSelected ? "✏️" : ""}
          </button>
        `;
      });
      chipsHtml += `
        <button type="button" class="btn btn-xs btn-batch-nav-chip" data-idx="-1" style="padding:2px 8px;font-size:11.5px;font-weight:700;border-radius:12px;cursor:pointer;background:${activeMemberIndex === -1 ? "#0284c7" : "#f1f5f9"};color:${activeMemberIndex === -1 ? "#ffffff" : "#475569"};border:1px solid ${activeMemberIndex === -1 ? "#0284c7" : "#cbd5e1"}">
          ➕ নতুন সদস্য
        </button>
      `;
      familyMemberChipsList.innerHTML = chipsHtml;

      familyMemberChipsList.querySelectorAll(".btn-batch-nav-chip").forEach((btn) => {
        btn.addEventListener("click", () => {
          const idx = parseInt(btn.dataset.idx, 10);
          if (idx === -1) {
            prepareNewMemberEntry();
          } else if (familyBatchOrders[idx]) {
            populateOrderIntoForm(familyBatchOrders[idx], idx);
          }
        });
      });
    }

    // ফুটার বাটনের লেবেল আপডেট
    const submitBtn = api.foot?.querySelector("#btnSubmitOrder");
    if (activeMemberIndex >= 0) {
      const curOrder = familyBatchOrders[activeMemberIndex];
      if (submitBtn) {
        submitBtn.innerHTML = `💾 #${toBn(curOrder.orderNo)} (${esc(curOrder.familyMember || "সদস্য")}) আপডেট ও সম্পন্ন`;
      }
      if (btnSaveAndNextFamily) {
        btnSaveAndNextFamily.innerHTML = `💾 #${toBn(curOrder.orderNo)} আপডেট ও পরের সদস্য ▶`;
      }
    } else {
      if (submitBtn) {
        submitBtn.innerHTML = `✅ সম্পন্ন ও যৌথ রসিদ (${toBn(familyBatchOrders.length + 1)}টি)`;
      }
      if (btnSaveAndNextFamily) {
        btnSaveAndNextFamily.innerHTML = `👨‍👩‍👧‍👦 সংরক্ষণ ও পরবর্তী সদস্য`;
      }
    }
  };

  // পূর্ববর্তী সদস্যের ডেটা ফর্মে লোড
  populateOrderIntoForm = (targetOrder, batchIdx) => {
    if (!targetOrder) return;
    activeMemberIndex = batchIdx;

    if (orderNoInput) orderNoInput.value = toBn(targetOrder.orderNo);
    if (familyMemberInput) familyMemberInput.value = targetOrder.familyMember || "";

    familyMemberChips.forEach((b) => {
      const isMatch = b.dataset.fam === targetOrder.familyMember;
      b.style.background = isMatch ? "#0f766e" : "#f1f5f9";
      b.style.color = isMatch ? "#fff" : "#334155";
      b.style.borderColor = isMatch ? "#0f766e" : "#cbd5e1";
    });

    if (nameInput && targetOrder.customerName) nameInput.value = targetOrder.customerName;
    if (phoneInput && targetOrder.customerPhone) phoneInput.value = toBn(normalizePhone(targetOrder.customerPhone));
    const deliverToEl = form.querySelector("#deliverTo");
    if (deliverToEl) deliverToEl.value = targetOrder.deliverTo || "";
    const fabricEl = form.querySelector("#fabric");
    if (fabricEl && targetOrder.fabric) fabricEl.value = targetOrder.fabric;

    // পোশাক চিপস রিসেট
    chipsWrap?.querySelectorAll(".chip").forEach((c) => c.classList.remove("active"));
    if (extraChipsWrap) {
      extraChipsWrap.querySelectorAll(".chip").forEach((c) => {
        c.classList.remove("active");
        c.style.display = "none";
      });
    }

    const activeDressKeys = new Set();
    if (Array.isArray(targetOrder.itemsList) && targetOrder.itemsList.length > 0) {
      targetOrder.itemsList.forEach((it) => {
        const t = it.type;
        const n = String(it.name || "").toLowerCase();
        if (t === "kamiz" || n.includes("কামিজ") || n.includes("কুর্তি") || n.includes("থ্রি-পিস") || n.includes("টু-পিস") || n.includes("৩ পিস") || n.includes("২ পিস")) activeDressKeys.add("kamiz");
        if (t === "borkha" || n.includes("বোরখা") || n.includes("বোরকা")) activeDressKeys.add("borkha");
        if (t === "shirt" || n.includes("শার্ট")) activeDressKeys.add("shirt");
        if (t === "pant" || n.includes("প্যান্ট") || n.includes("ট্রাউজার")) activeDressKeys.add("pant");
        if (t === "pajama" || n.includes("পায়জামা") || n.includes("পাজামা") || n.includes("সালোয়ার") || n.includes("প্লাজো") || n.includes("থ্রি-পিস") || n.includes("টু-পিস") || n.includes("৩ পিস") || n.includes("২ পিস")) activeDressKeys.add("pajama");
        if (t === "blouse" || n.includes("ব্লাউজ")) activeDressKeys.add("blouse");
        if (t === "panjabi" || n.includes("পাঞ্জাবি")) activeDressKeys.add("panjabi");
        if (t === "maxi" || n.includes("ম্যাক্সি")) activeDressKeys.add("maxi");
        if (t === "koti" || n.includes("কোটি")) activeDressKeys.add("koti");
        if (t === "frock" || t === "gown" || t === "frock_gown" || n.includes("ফ্রক") || n.includes("গাউন")) activeDressKeys.add("frock");
        if (t === "lehenga" || n.includes("লেহেঙ্গা")) activeDressKeys.add("lehenga");
        if (t === "other" || n.includes("অন্যান্য")) activeDressKeys.add("other");
      });
    } else {
      const text = String(targetOrder.items || "").toLowerCase();
      if (text.includes("কামিজ") || text.includes("থ্রি-পিস") || text.includes("টু-পিস") || text.includes("৩ পিস") || text.includes("২ পিস")) activeDressKeys.add("kamiz");
      if (text.includes("বোরখা") || text.includes("বোরকা")) activeDressKeys.add("borkha");
      if (text.includes("শার্ট")) activeDressKeys.add("shirt");
      if (text.includes("প্যান্ট") || text.includes("ট্রাউজার")) activeDressKeys.add("pant");
      if (text.includes("পায়জামা") || text.includes("পাজামা") || text.includes("সালোয়ার") || text.includes("থ্রি-পিস") || text.includes("টু-পিস") || text.includes("৩ পিস") || text.includes("২ পিস")) activeDressKeys.add("pajama");
      if (text.includes("ব্লাউজ")) activeDressKeys.add("blouse");
      if (text.includes("পাঞ্জাবি")) activeDressKeys.add("panjabi");
      if (text.includes("ম্যাক্সি")) activeDressKeys.add("maxi");
      if (text.includes("কোটি")) activeDressKeys.add("koti");
      if (text.includes("ফ্রক") || text.includes("গাউন")) activeDressKeys.add("frock");
      if (text.includes("লেহেঙ্গা")) activeDressKeys.add("lehenga");
      if (text.includes("অন্যান্য")) activeDressKeys.add("other");
    }

    activeDressKeys.forEach((key) => {
      const chip = chipsWrap?.querySelector(`.chip[data-dress='${key}']`);
      if (chip) chip.classList.add("active");
      const extraChip = extraChipsWrap?.querySelector(`.chip[data-dress='${key}']`);
      if (extraChip) {
        extraChip.classList.add("active");
        extraChip.style.display = "";
      }
    });
    if (itemsInput) itemsInput.value = targetOrder.items || "";

    // পরিমাপ ফিল্ড পরিষ্কার
    form.querySelectorAll(".meas-grid input").forEach((inp) => { inp.value = ""; });
    const setVal = (id, v) => { const el = form.querySelector(id); if (el) el.value = v != null && v !== "" ? toBn(v) : ""; };
    const setCheck = (id, b) => { const el = form.querySelector(id); if (el) el.checked = Boolean(b); };

    // কামিজ / বোরখা
    const kamizIt = targetOrder.itemsList?.find((it) => it.type === "kamiz" || it.type === "borkha");
    const km = kamizIt?.measurements || (activeDressKeys.has("kamiz") || activeDressKeys.has("borkha") ? targetOrder.measurements : {}) || {};
    setVal("#m-k_length", km.length);
    setVal("#m-k_chest", km.chest);
    setVal("#m-k_waist", km.waist);
    setVal("#m-k_shoulder", km.shoulder);
    setVal("#m-k_sleeve", km.sleeve);
    setVal("#m-k_armhole", km.armhole);
    setVal("#m-k_bottom", km.bottom);
    setVal("#m-k_frontNeck", km.frontNeck);
    setVal("#m-k_backNeck", km.backNeck);
    setVal("#m-k_hip", km.hip);
    setVal("#m-k_gher", km.gher);
    setVal("#m-k_slit", km.slit);
    setVal("#k_quantity", kamizIt?.quantity || targetOrder.quantity || 1);
    setVal("#k_rate", kamizIt?.rate || targetOrder.rate || "");
    const ko = kamizIt?.options || {};
    if (ko.orna) {
      const r = form.querySelector(`input[name='k_orna'][value='${ko.orna}']`);
      if (r) r.checked = true;
    }
    if (ko.falseType) {
      const r = form.querySelector(`input[name='k_false'][value='${ko.falseType}']`);
      if (r) r.checked = true;
    }
    setCheck("#k_ornaPiping", ko.ornaPiping);
    setCheck("#k_cordPiping", ko.cordPiping);

    // পায়জামা
    const pajamaIt = targetOrder.itemsList?.find((it) => it.type === "pajama");
    const pm = pajamaIt?.measurements || (activeDressKeys.has("pajama") && !activeDressKeys.has("kamiz") ? targetOrder.measurements : {}) || {};
    setVal("#m-p_length", pm.length);
    setVal("#m-p_bottom", pm.bottom);
    setVal("#m-p_run", pm.run);
    setVal("#m-p_gheri", pm.gheri);
    setVal("#m-p_high", pm.high);
    setVal("#m-p_waist", pm.waist);
    setVal("#m-p_hip", pm.hip);
    setVal("#m-p_thigh", pm.thigh);
    setVal("#m-p_knee", pm.knee);
    setVal("#p_qty", pajamaIt?.quantity || 1);
    setVal("#p_rate", (pajamaIt && !pajamaIt.isComboPart && num(pajamaIt.rate) > 0) ? pajamaIt.rate : "");
    prevPajamaSeparateMode = isPajamaSeparateFromCombo();
    const po = pajamaIt?.options || {};
    setCheck("#p_fita", po.fita === true);
    setCheck("#p_rabar", po.rabar === true);
    setCheck("#p_pocket", po.pocket === true);
    if (po.type) {
      const pSel = form.querySelector("#p_type");
      if (pSel) pSel.value = po.type;
    }

    // শার্ট
    const shirtIt = targetOrder.itemsList?.find((it) => it.type === "shirt");
    const sm = shirtIt?.measurements || (activeDressKeys.has("shirt") ? targetOrder.measurements : {}) || {};
    setVal("#m-s_length", sm.length); setVal("#m-s_chest", sm.chest); setVal("#m-s_waist", sm.waist);
    setVal("#m-s_shoulder", sm.shoulder); setVal("#m-s_sleeve", sm.sleeve); setVal("#m-s_collar", sm.collar);
    setVal("#m-s_cuff", sm.cuff); setVal("#m-s_bottom", sm.bottom);
    setVal("#s_qty", shirtIt?.quantity || 1); setVal("#s_rate", shirtIt?.rate || "");

    // প্যান্ট
    const pantIt = targetOrder.itemsList?.find((it) => it.type === "pant");
    const pnm = pantIt?.measurements || (activeDressKeys.has("pant") ? targetOrder.measurements : {}) || {};
    setVal("#m-pn_length", pnm.length); setVal("#m-pn_waist", pnm.waist); setVal("#m-pn_hip", pnm.hip);
    setVal("#m-pn_thigh", pnm.thigh); setVal("#m-pn_bottom", pnm.bottom); setVal("#m-pn_high", pnm.high); setVal("#m-pn_knee", pnm.knee);
    setVal("#pn_qty", pantIt?.quantity || 1); setVal("#pn_rate", pantIt?.rate || "");

    // ব্লাউজ
    const blouseIt = targetOrder.itemsList?.find((it) => it.type === "blouse");
    const bm = blouseIt?.measurements || (activeDressKeys.has("blouse") ? targetOrder.measurements : {}) || {};
    setVal("#m-b_length", bm.length); setVal("#m-b_body", bm.body); setVal("#m-b_waist", bm.waist);
    setVal("#m-b_shoulder", bm.shoulder); setVal("#m-b_sleeve", bm.sleeve); setVal("#m-b_armhole", bm.armhole);
    setVal("#m-b_bottom", bm.bottom); setVal("#m-b_frontNeck", bm.frontNeck); setVal("#m-b_backNeck", bm.backNeck);
    setVal("#b_qty", blouseIt?.quantity || 1); setVal("#b_rate", blouseIt?.rate || "");

    // ফ্রক / গাউন
    const frockIt = targetOrder.itemsList?.find((it) => it.type === "frock" || it.type === "gown" || it.type === "frock_gown");
    const frm = frockIt?.measurements || (activeDressKeys.has("frock") ? targetOrder.measurements : {}) || {};
    setVal("#m-fr_length", frm.length); setVal("#m-fr_body", frm.body); setVal("#m-fr_waist", frm.waist);
    setVal("#m-fr_shoulder", frm.shoulder); setVal("#m-fr_sleeve", frm.sleeve); setVal("#m-fr_armhole", frm.armhole);
    setVal("#m-fr_bottom", frm.bottom); setVal("#m-fr_halfBody", frm.halfBody); setVal("#m-fr_gher", frm.gher);
    setVal("#fr_qty", frockIt?.quantity || 1); setVal("#fr_rate", frockIt?.rate || "");

    // পাঞ্জাবি
    const panjabiIt = targetOrder.itemsList?.find((it) => it.type === "panjabi");
    const pjm = panjabiIt?.measurements || (activeDressKeys.has("panjabi") ? targetOrder.measurements : {}) || {};
    setVal("#m-pj_length", pjm.length); setVal("#m-pj_chest", pjm.chest); setVal("#m-pj_waist", pjm.waist);
    setVal("#m-pj_shoulder", pjm.shoulder); setVal("#m-pj_sleeve", pjm.sleeve); setVal("#m-pj_collar", pjm.collar);
    setVal("#m-pj_bottom", pjm.bottom); setVal("#m-pj_gher", pjm.gher);
    setVal("#pj_qty", panjabiIt?.quantity || 1); setVal("#pj_rate", panjabiIt?.rate || "");

    // টাকার হিসাব
    setVal("#total", targetOrder.total);
    setVal("#advance", targetOrder.advance);
    setVal("#discount", targetOrder.discount);

    updateVisibility();
    renderBillingTable();
    preview();
    updateFamilyBatchUI();

    toast(`সদস্য #${toBn(targetOrder.orderNo)} (${targetOrder.familyMember || "সদস্য"}) এডিটের জন্য প্রস্তুত ✏️`, "ok", 2000);
  };

  // নতুন সদস্যের ফ্রেশ এন্ট্রি ফর্ম প্রস্তুত
  prepareNewMemberEntry = () => {
    activeMemberIndex = -1;

    // পরবর্তী অর্ডার নম্বর তৈরি (ডাটাবেজের সর্বোচ্চ ও ফ্যামিলি ব্যাচের সর্বোচ্চ সমন্বয়)
    const isUserCodePrefixed = (numVal) => String(numVal).length >= 6;
    const plainFamilyNos = familyBatchOrders.map((o) => Number(o.orderNo)).filter((n) => n > 0 && !isUserCodePrefixed(n));
    const maxFamilyNo = plainFamilyNos.length > 0 ? Math.max(...plainFamilyNos) : 0;
    getNextOrderNo().then((nextNo) => {
      const candidateNo = Math.max(nextNo, maxFamilyNo + 1);
      if (orderNoInput) orderNoInput.value = toBn(candidateNo);
    }).catch(() => {
      if (orderNoInput && maxFamilyNo > 0) {
        orderNoInput.value = toBn(maxFamilyNo + 1);
      }
    });

    // পরবর্তী সদস্য ট্যাগ বাছাই
    const memberSequence = ["স্ত্রী", "স্বামী", "মেয়ে", "ছেলে"];
    const usedMembers = familyBatchOrders.map((o) => o.familyMember);
    const nextMember = memberSequence.find((m) => !usedMembers.includes(m)) || "অন্যান্য";

    if (familyMemberInput) familyMemberInput.value = nextMember !== "অন্যান্য" ? nextMember : "";
    familyMemberChips.forEach((b) => {
      const isMatch = b.dataset.fam === nextMember;
      b.style.background = isMatch ? "#0f766e" : "#f1f5f9";
      b.style.color = isMatch ? "#fff" : "#334155";
      b.style.borderColor = isMatch ? "#0f766e" : "#cbd5e1";
    });

    // মাপ ও ইনপুট পরিষ্কার
    form.querySelectorAll(".meas-grid input").forEach((inp) => { inp.value = ""; });
    form.querySelectorAll(".card-item-rate").forEach((inp) => { inp.value = ""; });
    form.querySelectorAll(".card-item-qty").forEach((inp) => { inp.value = "১"; });
    if (totalEl) totalEl.value = "";
    if (advEl) advEl.value = "";
    if (discEl) discEl.value = "";

    // পোশাক চিপস ডিফল্ট আনচেক (কোন ড্রেস সিলেক্ট থাকবে না)
    chipsWrap?.querySelectorAll(".chip").forEach((c) => c.classList.remove("active"));
    if (extraChipsWrap) {
      extraChipsWrap.querySelectorAll(".chip").forEach((c) => {
        c.classList.remove("active");
        c.style.display = "none";
      });
    }
    if (itemsInput) itemsInput.value = "";

    // পায়জামায় ফিতা ও রাবার উভয়ই আনচেক
    const pFita = form.querySelector("#p_fita");
    if (pFita) pFita.checked = false;
    const pRabar = form.querySelector("#p_rabar");
    if (pRabar) pRabar.checked = false;

    updateVisibility();
    renderBillingTable();
    preview();
    updateFamilyBatchUI();
  };

  // অ্যারো বাটন ক্লিক ইভেন্টস
  btnPrevFamilyMember?.addEventListener("click", () => {
    if (activeMemberIndex === -1) {
      if (familyBatchOrders.length > 0) {
        populateOrderIntoForm(familyBatchOrders[familyBatchOrders.length - 1], familyBatchOrders.length - 1);
      }
    } else if (activeMemberIndex > 0) {
      populateOrderIntoForm(familyBatchOrders[activeMemberIndex - 1], activeMemberIndex - 1);
    }
  });

  btnNextFamilyMember?.addEventListener("click", () => {
    if (activeMemberIndex >= 0) {
      if (activeMemberIndex < familyBatchOrders.length - 1) {
        populateOrderIntoForm(familyBatchOrders[activeMemberIndex + 1], activeMemberIndex + 1);
      } else {
        prepareNewMemberEntry();
      }
    }
  });

  // ফ্যামিলি সংরক্ষণ ও পরবর্তী সদস্যে যাওয়ার বাটন হ্যান্ডলার
  let isSavingFamily = false;
  if (btnSaveAndNextFamily) {
    btnSaveAndNextFamily.addEventListener("click", async (e) => {
      e.preventDefault();
      if (isSavingFamily) return;
      isSavingFamily = true;
      clearErrors(form);
      busy(btnSaveAndNextFamily, true);

      try {
        const payload = collect(form, order);

        // ফ্যামিলি গ্রুপ আইডি নিশ্চিতকরণ
        if (!payload.familyGroupId) {
          payload.familyGroupId = "fam_" + Date.now() + "_" + Math.random().toString(36).slice(2, 7);
          if (familyGroupIdInput) familyGroupIdInput.value = payload.familyGroupId;
        }

        // যদি অর্ডার নম্বর ফাঁকা থাকে, তবে স্বয়ংক্রিয়ভাবে পরবর্তী অর্ডার নম্বর নেওয়া
        if (!payload.orderNo || payload.orderNo <= 0) {
          try {
            payload.orderNo = await getNextOrderNo();
            if (orderNoInput) orderNoInput.value = toBn(payload.orderNo);
          } catch (err) {
            console.warn("অর্ডার নং স্বয়ংক্রিয়ভাবে পেতে সমস্যা:", err);
          }
        }

        const problem = validate(payload, form);
        if (problem) {
          toast(problem, "err", 3500);
          return;
        }

        busy(btnSaveAndNextFamily, true);

        if (activeMemberIndex >= 0) {
          // পূর্বের কোনো সদস্য এডিট করা হচ্ছে
          const existingItem = familyBatchOrders[activeMemberIndex];
          payload.id = existingItem.id;
          payload.createdAt = existingItem.createdAt;
          payload.history = existingItem.history || [];
          const updated = await saveOrder(payload);
          familyBatchOrders[activeMemberIndex] = updated;
          await ctx.refresh?.();
          toast(`ড্রেস #${toBn(updated.orderNo)} (${updated.familyMember || "পোশাক"}) আপডেট হয়েছে! ✅`, "ok", 3000);

          if (activeMemberIndex < familyBatchOrders.length - 1) {
            populateOrderIntoForm(familyBatchOrders[activeMemberIndex + 1], activeMemberIndex + 1);
          } else {
            prepareNewMemberEntry();
          }
        } else {
          // নতুন সদস্যের ড্রেস সংরক্ষণ
          const saved = await saveOrder(payload);
          familyBatchOrders.push(saved);
          if (api.foot?.querySelector("#chkOrderSendSms")?.checked) {
            triggerOrderCreatedSms(saved, ctx.state?.settings, { force: true }).catch(() => {});
          }
          await ctx.refresh?.();
          toast(`ড্রেস #${toBn(saved.orderNo)} (${saved.familyMember || "পোশাক"}) সংরক্ষিত! পরবর্তী সদস্যের ড্রেস লিখুন। 👨‍👩‍👧‍👦`, "ok", 3000);
          prepareNewMemberEntry();
        }
      } catch (err) {
        console.error("ফ্যামিলি ড্রেস সংরক্ষণে ত্রুটি:", err);
        toast(err?.message || "সংরক্ষণ করা যায়নি।", "err", 3500);
      } finally {
        isSavingFamily = false;
        busy(btnSaveAndNextFamily, false);
      }
    });
  }

  // কিবোর্ড শর্টকাট প্রিসেট প্রয়োগ ফাংশন (Ctrl+1, Ctrl+2, Ctrl+3)
  const applyPiecePresetToForm = (presetType, showFeedback = true) => {
    chipsWrap?.querySelectorAll(".chip").forEach((c) => c.classList.remove("active"));
    if (extraChipsWrap) {
      extraChipsWrap.querySelectorAll(".chip").forEach((c) => {
        c.classList.remove("active");
        c.style.display = "none";
      });
    }

    const kamizChip = chipsWrap?.querySelector(".chip[data-dress='kamiz']");
    const pajamaChip = chipsWrap?.querySelector(".chip[data-dress='pajama']");
    const ornaYes = form.querySelector("input[name='k_orna'][value='ওড়না আছে']");
    const ornaNo = form.querySelector("input[name='k_orna'][value='ওড়না নেই']");

    if (presetType === 1) {
      kamizChip?.classList.add("active");
      if (ornaNo) ornaNo.checked = true;
      if (showFeedback) toast("১ পিস (কামিজ) নির্বাচন করা হয়েছে", "ok", 1500);
    } else if (presetType === 2) {
      kamizChip?.classList.add("active");
      pajamaChip?.classList.add("active");
      if (ornaNo) ornaNo.checked = true;
      if (showFeedback) toast("২ পিস (কামিজ + পায়জামা, ওড়না ছাড়া) নির্বাচন করা হয়েছে", "ok", 1500);
    } else if (presetType === 3) {
      kamizChip?.classList.add("active");
      pajamaChip?.classList.add("active");
      if (ornaYes) ornaYes.checked = true;
      if (showFeedback) toast("৩ পিস (কামিজ + পায়জামা, ওড়না সহ) নির্বাচন করা হয়েছে", "ok", 1500);
    }

    updateVisibility();
  };

  const syncQtyAndCalcTotal = (sourceVal, sourceEl) => {
    const raw = String(sourceVal ?? "").trim();
    if (raw === "") {
      if (sourceEl !== kQtyEl && kQtyEl) kQtyEl.value = "";
      if (sourceEl !== qtyEl && qtyEl) qtyEl.value = "";
      calcAllCardsTotal(sourceEl);
      return;
    }

    const q = num(raw);
    const validQ = q > 0 ? q : 1;
    if (sourceEl !== kQtyEl && kQtyEl && num(kQtyEl.value) !== validQ) {
      kQtyEl.value = toBn(validQ);
    }
    if (sourceEl !== qtyEl && qtyEl && num(qtyEl.value) !== validQ) {
      qtyEl.value = toBn(validQ);
    }
    calcAllCardsTotal(sourceEl);
  };

  // অন্যান্য পোশাকের নাম পরিবর্তনের সাথে সাথে লেবেল আপডেট
  form.querySelector("#ot_customName")?.addEventListener("input", updateVisibility);

  // ওড়না রেডিও পরিবর্তনের সাথে সাথে পিস সংখ্যা ও পিকো অপশন আপডেট
  form.querySelectorAll("input[name='k_orna']").forEach((r) => {
    r.addEventListener("change", updateVisibility);
  });

  // ফলস্ রেডিও পরিবর্তনের সাথে সাথে সব জায়গায় পিস টাইটেল ও বিলিং আপডেট
  form.querySelectorAll("input[name='k_false']").forEach((r) => {
    r.addEventListener("change", () => {
      updateVisibility();
      calcAllCardsTotal();
      renderBillingTable();
      preview();
    });
  });

  form.addEventListener("apply-piece-preset", (e) => {
    const p = e.detail?.preset;
    if (p) applyPiecePresetToForm(p, true);
  });

  // ইংরেজি ডিজিট টাইপ করলে তা স্বয়ংক্রিয়ভাবে বাংলা ডিজিটে রূপান্তর
  form.addEventListener("input", (e) => {
    const target = e.target;
    if (
      target.matches(
        "input[inputmode='numeric'], input[inputmode='decimal'], input[data-key], #orderNo, #customerPhone, #total, #advance, #discount, #deliveryDays, #k_quantity, #orderQty, #orderRate, .bill-table-rate, .bill-table-qty"
      )
    ) {
      convertDigitsToBn(target);
    }
  });

  // ড্রেস চিপস ক্লিক
  chipsWrap?.addEventListener("click", (e) => {
    const chip = e.target.closest(".chip");
    if (!chip) return;
    e.preventDefault();

    chip.classList.toggle("active");

    // অন্তত ১টি সিলেক্ট থাকবে
    const totalActive = (chipsWrap.querySelectorAll(".chip.active").length) + (extraChipsWrap ? extraChipsWrap.querySelectorAll(".chip.active").length : 0);
    if (totalActive === 0) {
      chip.classList.add("active");
    }

    updateVisibility();
  });

  // অতিরিক্ত পোশাক ড্রপডাউন নির্বাচন
  extraDressSelect?.addEventListener("change", () => {
    const val = extraDressSelect.value;
    if (!val) return;
    let btn = chipsWrap?.querySelector(`.chip[data-dress="${val}"]`);
    if (btn) {
      btn.classList.add("active");
    } else {
      btn = extraChipsWrap?.querySelector(`.chip[data-dress="${val}"]`);
      if (btn) {
        btn.style.display = "";
        btn.classList.add("active");
      }
    }
    extraDressSelect.value = "";
    updateVisibility();
  });

  // ড্রপডাউন পোশাক চিপ রিমুভ / টগল
  extraChipsWrap?.addEventListener("click", (e) => {
    const chip = e.target.closest(".chip");
    if (!chip) return;
    e.preventDefault();
    chip.classList.remove("active");
    chip.style.display = "none";

    const totalActive = (chipsWrap.querySelectorAll(".chip.active").length) + (extraChipsWrap ? extraChipsWrap.querySelectorAll(".chip.active").length : 0);
    if (totalActive === 0) {
      chipsWrap.querySelector(".chip[data-dress='kamiz']")?.classList.add("active");
    }

    updateVisibility();
  });

  ["#total", "#advance", "#discount"].forEach((sel) =>
    form.querySelector(sel)?.addEventListener("input", preview)
  );

  // দ্রুত কম্বো প্রিসেট বাটন ইভেন্ট
  form.querySelector("#btnPreset3Piece")?.addEventListener("click", () => applyPiecePresetToForm(3));
  form.querySelector("#btnPreset2Piece")?.addEventListener("click", () => applyPiecePresetToForm(2));
  form.querySelector("#btnPreset1Piece")?.addEventListener("click", () => applyPiecePresetToForm(1));

  kQtyEl?.addEventListener("input", () => syncQtyAndCalcTotal(kQtyEl.value, kQtyEl));
  qtyEl?.addEventListener("input", () => syncQtyAndCalcTotal(qtyEl.value, qtyEl));

  form.querySelectorAll(".card-item-qty").forEach((inp) => {
    inp.addEventListener("focus", () => inp.select?.());
    inp.addEventListener("blur", () => {
      if (!inp.value.trim() || num(inp.value) <= 0) {
        inp.value = "১";
        calcAllCardsTotal(inp);
      }
    });
    if (inp.id !== "k_quantity") {
      inp.addEventListener("input", () => calcAllCardsTotal(inp));
    }
  });

  let prevPajamaSeparateMode = isPajamaSeparateFromCombo();
  form.querySelectorAll(".card-item-rate").forEach((inp) => {
    inp.addEventListener("focus", () => inp.select?.());
    inp.addEventListener("input", () => {
      if (inp.id === "p_rate") {
        const nowSep = isPajamaSeparateFromCombo();
        if (nowSep !== prevPajamaSeparateMode) {
          prevPajamaSeparateMode = nowSep;
          updateVisibility();
        }
      }
      calcAllCardsTotal(inp);
    });
  });

  rateEl?.addEventListener("input", () => {
    const r = num(rateEl.value);
    const activeItems = getActiveBillingItems();
    if (activeItems.length === 1) {
      const activeRateInput = form.querySelector(activeItems[0].rateId);
      if (activeRateInput) activeRateInput.value = r > 0 ? toBn(r) : "";
    }
    calcAllCardsTotal(rateEl);
  });

  totalEl?.addEventListener("input", () => {
    const tot = num(totalEl.value);
    if (billingGrandTotalText) {
      billingGrandTotalText.textContent = tot > 0 ? `${toBn(tot)} Tk` : "০ Tk";
    }
    preview();
  });

  // নতুন অর্ডার হলে স্বয়ংক্রিয় পরবর্তী অর্ডার নম্বর বসানো
  if (!order?.id && !orderNoInput.value) {
    getNextOrderNo().then((nextNo) => {
      if (!orderNoInput.value) orderNoInput.value = toBn(nextNo);
    }).catch(console.error);
  }

  // প্রারম্ভিক ভিজিবিলিটি কল
  if (!order?.id && preset?.piecePreset) {
    applyPiecePresetToForm(preset.piecePreset, true);
  } else {
    updateVisibility();
  }

  preview();

  // =========================================================
  // রিপিট কাস্টমার মাপ ও পূর্বের ড্রেস অটো-পপআপ লজিক
  // =========================================================
  const MEAS_LABELS = {
    length: "লম্বা",
    chest: "বডি",
    waist: "কোমর",
    shoulder: "পুট",
    sleeve: "হাতা",
    armhole: "মহড়া",
    bottom: "মুখ",
    frontNeck: "সা: গলা",
    backNeck: "পি: গলা",
    neck: "গলা",
    hip: "হিপ",
    gher: "ঘের",
    slit: "ফাড়া",
    high: "হাই",
    thigh: "রান",
    collar: "কলার",
    halfBody: "হাফ বডি",
    bLength: "ব্লাউজ লম্বা",
    bChest: "ব্লাউজ বডি",
    bWaist: "ব্লাউজ কোমর",
    skLength: "স্কার্ট লম্বা",
    skWaist: "স্কার্ট কোমর",
    skGher: "স্কার্ট ঘের"
  };

  const formatMeasSummary = (meas) => {
    if (!meas || typeof meas !== "object") return "";
    const parts = [];
    for (const [k, v] of Object.entries(meas)) {
      if (v != null && v !== "" && v !== 0 && v !== "0") {
        const lbl = MEAS_LABELS[k] || k;
        parts.push(`${lbl}: ${toBn(v)}`);
      }
    }
    return parts.join(", ");
  };

  const inferDressType = (text = "") => {
    const s = String(text).toLowerCase();
    if (s.includes("শার্ট") || s.includes("shirt")) return "shirt";
    if (s.includes("প্যান্ট") || s.includes("pant")) return "pant";
    if (s.includes("পায়জামা") || s.includes("পাজামা") || s.includes("pajama")) return "pajama";
    if (s.includes("ব্লাউজ") || s.includes("blouse")) return "blouse";
    if (s.includes("পাঞ্জাবি") || s.includes("panjabi")) return "panjabi";
    if (s.includes("ম্যাক্সি") || s.includes("maxi")) return "maxi";
    if (s.includes("কোটি") || s.includes("koti")) return "koti";
    if (s.includes("ফ্রক") || s.includes("গাউন") || s.includes("frock") || s.includes("gown")) return "frock";
    if (s.includes("লেহেঙ্গা") || s.includes("lehenga")) return "lehenga";
    if (s.includes("বোরখা") || s.includes("borkha")) return "borkha";
    return "kamiz";
  };

  const getDressIcon = (type = "") => {
    switch (type) {
      case "kamiz": return "👗";
      case "borkha": return "🧕";
      case "pajama": return "👖";
      case "shirt": return "👔";
      case "pant": return "👖";
      case "blouse": return "👚";
      case "panjabi": return "✨";
      case "maxi": return "👘";
      case "koti": return "🧥";
      case "frock":
      case "gown":
      case "frock_gown": return "👗";
      case "lehenga": return "💃";
      default: return "✂️";
    }
  };

  const getDressDisplayName = (type = "") => {
    switch (type) {
      case "kamiz": return "কামিজ";
      case "borkha": return "বোরখা";
      case "pajama": return "পায়জামা";
      case "shirt": return "শার্ট";
      case "pant": return "প্যান্ট";
      case "blouse": return "ব্লাউজ";
      case "panjabi": return "পাঞ্জাবি";
      case "maxi": return "ম্যাক্সি";
      case "koti": return "কোটি";
      case "frock": return "ফ্রক";
      case "gown": return "গাউন";
      case "frock_gown": return "ফ্রক/গাউন";
      case "lehenga": return "লেহেঙ্গা";
      default: return "অন্যান্য";
    }
  };

  const getNoteInputId = (type = "") => {
    switch (type) {
      case "kamiz": case "borkha": return "#k_styleNote";
      case "shirt": return "#s_styleNote";
      case "pant": return "#pn_styleNote";
      case "pajama": return "#p_styleNote";
      case "blouse": return "#b_styleNote";
      case "panjabi": return "#pj_styleNote";
      case "maxi": return "#mx_styleNote";
      case "koti": return "#kt_styleNote";
      case "frock": case "gown": case "frock_gown": return "#fr_styleNote";
      case "lehenga": return "#lh_styleNote";
      default: return "#ot_styleNote";
    }
  };

  const activateDressChip = (dressType) => {
    let key = dressType;
    if (key === "gown" || key === "frock_gown") key = "frock";
    let btn = chipsWrap?.querySelector(`.chip[data-dress="${key}"]`);
    if (btn) {
      btn.classList.add("active");
    } else {
      btn = extraChipsWrap?.querySelector(`.chip[data-dress="${key}"]`);
      if (btn) {
        btn.style.display = "";
        btn.classList.add("active");
      }
    }
  };

  const extractDressesFromOrder = (o, isLatestOrder = false) => {
    const dresses = [];
    const oNo = o.orderNo || "";
    const oDate = o.orderDate || o.createdAt || "";
    const itemsText = String(o.items || "").toLowerCase();
    const hasItemsList = Array.isArray(o.itemsList) && o.itemsList.length > 0;
    const rootMeas = o.measurements || {};

    if (hasItemsList) {
      o.itemsList.forEach((it, idx) => {
        const itMeas = (it.measurements && Object.keys(it.measurements).length > 0)
          ? it.measurements
          : rootMeas;
        const dType = it.type || inferDressType(it.name);
        dresses.push({
          id: `o_${o.id || oNo}_item_${idx}`,
          orderId: o.id,
          orderNo: oNo,
          orderDate: oDate,
          isLatestOrder,
          type: dType,
          name: it.name || getDressDisplayName(dType),
          measurements: itMeas,
          options: it.options || o.options || {},
          styleNote: it.styleNote || o.styleNote || ""
        });
      });
    } else {
      const isKamiz = itemsText.includes("কামিজ") || itemsText.includes("কুর্তি") || itemsText.includes("থ্রি-পিস") || itemsText.includes("টু-পিস") || itemsText.includes("৩ পিস") || itemsText.includes("২ পিস");
      const isPajama = itemsText.includes("পায়জামা") || itemsText.includes("পাজামা") || itemsText.includes("সালোয়ার") || itemsText.includes("প্লাজো");
      const isShirt = itemsText.includes("শার্ট");
      const isPant = itemsText.includes("প্যান্ট");
      const isBlouse = itemsText.includes("ব্লাউজ");
      const isPanjabi = itemsText.includes("পাঞ্জাবি");
      const isMaxi = itemsText.includes("ম্যাক্সি");
      const isKoti = itemsText.includes("কোটি");
      const isFrock = itemsText.includes("ফ্রক");
      const isGown = itemsText.includes("গাউন");
      const isLehenga = itemsText.includes("লেহেঙ্গা");
      const isBorkha = itemsText.includes("বোরখা") || itemsText.includes("বোরকা") || itemsText.includes("হিজাব") || itemsText.includes("আবায়া");

      if (isKamiz) {
        const normItemsText = itemsText.normalize("NFC");
        const isExplicitThreePiece = /থ্রি[\s-]*পিস|৩\s*পিস|৩পিস/.test(normItemsText);
        const isExplicitTwoPiece = !isExplicitThreePiece && /টু[\s-]*পিস|২\s*পিস|২পিস/.test(normItemsText);
        dresses.push({
          id: `o_${o.id || oNo}_kamiz`,
          orderId: o.id,
          orderNo: oNo,
          orderDate: oDate,
          isLatestOrder,
          type: "kamiz",
          name: isPajama ? (isExplicitTwoPiece ? "টু-পিস (কামিজ)" : "থ্রি-পিস (কামিজ)") : "কামিজ",
          measurements: rootMeas,
          options: o.options || {},
          styleNote: o.styleNote || ""
        });
      }
      if (isPajama) {
        dresses.push({
          id: `o_${o.id || oNo}_pajama`,
          orderId: o.id,
          orderNo: oNo,
          orderDate: oDate,
          isLatestOrder,
          type: "pajama",
          name: "পায়জামা",
          measurements: {
            length: rootMeas.pLength || rootMeas.length || 0,
            hip: rootMeas.pHip || rootMeas.hip || 0,
            high: rootMeas.pHigh || rootMeas.high || 0,
            thigh: rootMeas.pThigh || rootMeas.thigh || 0,
            bottom: rootMeas.pBottom || rootMeas.bottom || 0
          },
          options: o.options || {},
          styleNote: o.styleNote || ""
        });
      }
      if (isShirt) {
        dresses.push({
          id: `o_${o.id || oNo}_shirt`,
          orderId: o.id,
          orderNo: oNo,
          orderDate: oDate,
          isLatestOrder,
          type: "shirt",
          name: "শার্ট",
          measurements: rootMeas,
          options: o.options || {},
          styleNote: o.styleNote || ""
        });
      }
      if (isPant) {
        dresses.push({
          id: `o_${o.id || oNo}_pant`,
          orderId: o.id,
          orderNo: oNo,
          orderDate: oDate,
          isLatestOrder,
          type: "pant",
          name: "প্যান্ট",
          measurements: rootMeas,
          options: o.options || {},
          styleNote: o.styleNote || ""
        });
      }
      if (isBlouse) {
        dresses.push({
          id: `o_${o.id || oNo}_blouse`,
          orderId: o.id,
          orderNo: oNo,
          orderDate: oDate,
          isLatestOrder,
          type: "blouse",
          name: "ব্লাউজ",
          measurements: rootMeas,
          options: o.options || {},
          styleNote: o.styleNote || ""
        });
      }
      if (isPanjabi) {
        dresses.push({
          id: `o_${o.id || oNo}_panjabi`,
          orderId: o.id,
          orderNo: oNo,
          orderDate: oDate,
          isLatestOrder,
          type: "panjabi",
          name: "পাঞ্জাবি",
          measurements: rootMeas,
          options: o.options || {},
          styleNote: o.styleNote || ""
        });
      }
      if (isMaxi) {
        dresses.push({
          id: `o_${o.id || oNo}_maxi`,
          orderId: o.id,
          orderNo: oNo,
          orderDate: oDate,
          isLatestOrder,
          type: "maxi",
          name: "ম্যাক্সি",
          measurements: rootMeas,
          options: o.options || {},
          styleNote: o.styleNote || ""
        });
      }
      if (isKoti) {
        dresses.push({
          id: `o_${o.id || oNo}_koti`,
          orderId: o.id,
          orderNo: oNo,
          orderDate: oDate,
          isLatestOrder,
          type: "koti",
          name: "কোটি",
          measurements: rootMeas,
          options: o.options || {},
          styleNote: o.styleNote || ""
        });
      }
      if (isFrock || isGown) {
        dresses.push({
          id: `o_${o.id || oNo}_frock`,
          orderId: o.id,
          orderNo: oNo,
          orderDate: oDate,
          isLatestOrder,
          type: "frock",
          name: isGown ? "গাউন" : "ফ্রক",
          measurements: rootMeas,
          options: o.options || {},
          styleNote: o.styleNote || ""
        });
      }
      if (isLehenga) {
        dresses.push({
          id: `o_${o.id || oNo}_lehenga`,
          orderId: o.id,
          orderNo: oNo,
          orderDate: oDate,
          isLatestOrder,
          type: "lehenga",
          name: "লেহেঙ্গা",
          measurements: rootMeas,
          options: o.options || {},
          styleNote: o.styleNote || ""
        });
      }
      if (isBorkha) {
        dresses.push({
          id: `o_${o.id || oNo}_borkha`,
          orderId: o.id,
          orderNo: oNo,
          orderDate: oDate,
          isLatestOrder,
          type: "borkha",
          name: "বোরখা",
          measurements: rootMeas,
          options: o.options || {},
          styleNote: o.styleNote || ""
        });
      }

      if (dresses.length === 0) {
        dresses.push({
          id: `o_${o.id || oNo}_custom`,
          orderId: o.id,
          orderNo: oNo,
          orderDate: oDate,
          isLatestOrder,
          type: inferDressType(o.items || "কামিজ"),
          name: o.items || "পোশাক",
          measurements: rootMeas,
          options: o.options || {},
          styleNote: o.styleNote || ""
        });
      }
    }

    return dresses;
  };

  const extractPastDresses = (orders = [], customer = null) => {
    const dresses = [];
    const sortedOrders = [...orders].sort((a, b) => {
      const da = (asDate ? asDate(a.orderDate || a.createdAt)?.getTime() : new Date(a.orderDate || a.createdAt || 0).getTime()) || 0;
      const db = (asDate ? asDate(b.orderDate || b.createdAt)?.getTime() : new Date(b.orderDate || b.createdAt || 0).getTime()) || 0;
      return db - da;
    });

    sortedOrders.forEach((o, oIdx) => {
      const orderDresses = extractDressesFromOrder(o, oIdx === 0);
      dresses.push(...orderDresses);
    });

    // কাস্টমার প্রোফাইলে সংরক্ষিত ড্রেস ও মাপ থাকলে সেগুলোও অন্তর্ভুক্ত করা
    if (Array.isArray(customer?.savedDresses) && customer.savedDresses.length > 0) {
      customer.savedDresses.forEach((it, idx) => {
        const itMeas = it.measurements || {};
        const hasMeas = Object.values(itMeas).some((v) => v != null && v !== "" && v !== 0 && v !== "0");
        if (!hasMeas && !it.name) return;
        dresses.push({
          id: `cust_dress_${idx}`,
          orderId: "",
          orderNo: "প্রোফাইল",
          orderDate: customer.updatedAt || customer.createdAt || "",
          isLatestOrder: dresses.length === 0,
          type: it.type || inferDressType(it.name || "কামিজ"),
          name: it.name || "প্রোফাইল মাপ",
          measurements: itMeas,
          options: it.options || {},
          styleNote: it.styleNote || customer.note || ""
        });
      });
    } else if (customer?.measurements && typeof customer.measurements === "object") {
      const hasMeas = Object.values(customer.measurements).some((v) => v != null && v !== "" && v !== 0 && v !== "0");
      if (hasMeas) {
        dresses.push({
          id: `cust_profile`,
          orderId: "",
          orderNo: "",
          orderDate: customer.updatedAt || customer.createdAt || "",
          isLatestOrder: dresses.length === 0,
          type: inferDressType(customer.note || "কামিজ"),
          name: "সংরক্ষিত কাস্টমার প্রোফাইল মাপ",
          measurements: customer.measurements,
          options: {},
          styleNote: customer.note || ""
        });
      }
    }

    return dresses;
  };

  const fillMeasurementsForDress = (type, meas = {}, opts = {}) => {
    if (!meas || typeof meas !== "object") return;

    const setVal = (id, val) => {
      const el = form.querySelector(id);
      if (el && val != null && val !== "" && val !== 0) {
        el.value = toBn(val);
        el.dispatchEvent(new Event("input", { bubbles: true }));
      }
    };

    const setCheck = (id, checked) => {
      const el = form.querySelector(id);
      if (el) {
        el.checked = Boolean(checked);
        el.dispatchEvent(new Event("change", { bubbles: true }));
      }
    };

    const setRadio = (name, val) => {
      if (!val) return;
      const el = form.querySelector(`input[name='${name}'][value='${val}']`);
      if (el) {
        el.checked = true;
        el.dispatchEvent(new Event("change", { bubbles: true }));
      }
    };

    const setSelect = (id, val) => {
      const el = form.querySelector(id);
      if (el && val) {
        el.value = val;
        el.dispatchEvent(new Event("change", { bubbles: true }));
      }
    };

    switch (type) {
      case "kamiz":
      case "borkha":
        setVal("#m-k_length", meas.length);
        setVal("#m-k_chest", meas.chest);
        setVal("#m-k_waist", meas.waist);
        setVal("#m-k_shoulder", meas.shoulder);
        setVal("#m-k_sleeve", meas.sleeve);
        setVal("#m-k_armhole", meas.armhole);
        setVal("#m-k_bottom", meas.bottom);
        setVal("#m-k_frontNeck", meas.frontNeck || (meas.neck && String(meas.neck).includes("-") ? meas.neck.split("-")[0].replace("সামনে", "").trim() : meas.neck));
        setVal("#m-k_backNeck", meas.backNeck || (meas.neck && String(meas.neck).includes("-") ? meas.neck.split("-")[1].replace("পিছনে", "").trim() : ""));
        setVal("#m-k_hip", meas.hip);
        setVal("#m-k_gher", meas.gher);
        setVal("#m-k_slit", meas.slit);
        if (opts.orna) setRadio("k_orna", opts.orna);
        if (opts.ornaPiping != null) setCheck("#k_ornaPiping", opts.ornaPiping);
        if (opts.falseType) setRadio("k_false", opts.falseType);
        if (opts.zipper != null) setRadio("k_zipper", opts.zipper);
        if (opts.sleeveStyle) setSelect("#k_sleeveStyle", opts.sleeveStyle);
        if (opts.cordPiping != null) setCheck("#k_cordPiping", opts.cordPiping);
        break;

      case "pajama":
        setVal("#m-p_length", meas.length);
        setVal("#m-p_hip", meas.hip);
        setVal("#m-p_high", meas.high);
        setVal("#m-p_thigh", meas.thigh);
        setVal("#m-p_bottom", meas.bottom);
        if (opts.cutStyle) setSelect("#p_cutStyle", opts.cutStyle);
        if (opts.fita != null) setCheck("#p_fita", opts.fita);
        if (opts.rabar != null) setCheck("#p_rabar", opts.rabar);
        break;

      case "shirt":
        setVal("#m-s_length", meas.length);
        setVal("#m-s_chest", meas.chest);
        setVal("#m-s_waist", meas.waist);
        setVal("#m-s_shoulder", meas.shoulder);
        setVal("#m-s_sleeve", meas.sleeve);
        setVal("#m-s_collar", meas.collar || meas.neck);
        if (opts.plate) setSelect("#s_plate", opts.plate);
        if (opts.sleeveType) setSelect("#s_sleeveType", opts.sleeveType);
        if (opts.type) setSelect("#s_type", opts.type);
        break;

      case "pant":
        setVal("#m-pn_length", meas.length);
        setVal("#m-pn_waist", meas.waist);
        setVal("#m-pn_hip", meas.hip);
        setVal("#m-pn_high", meas.high);
        setVal("#m-pn_bottom", meas.bottom);
        if (opts.pocket) setSelect("#pn_pocket", opts.pocket);
        if (opts.backPocket) setSelect("#pn_backPocket", opts.backPocket);
        if (opts.folding) setSelect("#pn_folding", opts.folding);
        break;

      case "blouse":
        setVal("#m-b_length", meas.length);
        setVal("#m-b_chest", meas.chest);
        setVal("#m-b_waist", meas.waist);
        setVal("#m-b_shoulder", meas.shoulder);
        setVal("#m-b_sleeve", meas.sleeve);
        setVal("#m-b_armhole", meas.armhole);
        setVal("#m-b_bottom", meas.bottom);
        setVal("#m-b_frontNeck", meas.frontNeck || (meas.neck && String(meas.neck).includes("-") ? meas.neck.split("-")[0].replace("সামনে", "").trim() : meas.neck));
        setVal("#m-b_backNeck", meas.backNeck || (meas.neck && String(meas.neck).includes("-") ? meas.neck.split("-")[1].replace("পিছনে", "").trim() : ""));
        if (opts.fasten) setRadio("b_fasten", opts.fasten);
        if (opts.cutting) setRadio("b_cutting", opts.cutting);
        if (opts.layer) setRadio("b_layer", opts.layer);
        if (opts.falseFabric) setRadio("b_falseFabric", opts.falseFabric);
        break;

      case "panjabi":
        setVal("#m-pj_length", meas.length);
        setVal("#m-pj_chest", meas.chest);
        setVal("#m-pj_waist", meas.waist);
        setVal("#m-pj_shoulder", meas.shoulder);
        setVal("#m-pj_sleeve", meas.sleeve);
        setVal("#m-pj_collar", meas.collar || meas.neck);
        setVal("#m-pj_bottom", meas.bottom);
        setVal("#m-pj_gher", meas.gher);
        if (opts.collarStyle) setSelect("#pj_collarStyle", opts.collarStyle);
        if (opts.plate) setSelect("#pj_plate", opts.plate);
        if (opts.pocket) setSelect("#pj_pocket", opts.pocket);
        if (opts.sleeveType) setSelect("#pj_sleeveType", opts.sleeveType);
        if (opts.slit) setRadio("pj_slit", opts.slit);
        break;

      case "maxi":
        setVal("#m-mx_length", meas.length);
        setVal("#m-mx_chest", meas.chest);
        setVal("#m-mx_waist", meas.waist);
        setVal("#m-mx_shoulder", meas.shoulder);
        setVal("#m-mx_sleeve", meas.sleeve);
        setVal("#m-mx_armhole", meas.armhole);
        setVal("#m-mx_bottom", meas.bottom);
        setVal("#m-mx_gher", meas.gher);
        setVal("#m-mx_neck", meas.neck);
        break;

      case "koti":
        setVal("#m-kt_length", meas.length);
        setVal("#m-kt_chest", meas.chest);
        setVal("#m-kt_waist", meas.waist);
        setVal("#m-kt_shoulder", meas.shoulder);
        setVal("#m-kt_armhole", meas.armhole);
        setVal("#m-kt_neck", meas.neck);
        break;

      case "frock":
      case "gown":
      case "frock_gown":
        setVal("#m-fr_length", meas.length);
        setVal("#m-fr_chest", meas.chest);
        setVal("#m-fr_waist", meas.waist);
        setVal("#m-fr_shoulder", meas.shoulder);
        setVal("#m-fr_sleeve", meas.sleeve);
        setVal("#m-fr_armhole", meas.armhole);
        setVal("#m-fr_bottom", meas.bottom);
        setVal("#m-fr_halfBody", meas.halfBody);
        setVal("#m-fr_gher", meas.gher);
        break;

      case "lehenga":
        setVal("#m-lh_blength", meas.bLength);
        setVal("#m-lh_bchest", meas.chest);
        setVal("#m-lh_bwaist", meas.bWaist);
        setVal("#m-lh_shoulder", meas.shoulder);
        setVal("#m-lh_armhole", meas.armhole);
        setVal("#m-lh_sklength", meas.skLength);
        setVal("#m-lh_skwaist", meas.skWaist);
        setVal("#m-lh_skgher", meas.skGher);
        break;

      case "other":
        setVal("#m-ot_length", meas.length);
        setVal("#m-ot_chest", meas.chest);
        setVal("#m-ot_waist", meas.waist);
        break;
    }
  };

  const showRepeatCustomerModal = (customer, pastDresses, onApply) => {
    const existingModal = document.querySelector(".repeat-meas-overlay");
    if (existingModal) existingModal.remove();

    const custName = customer?.name || "কাস্টমার";
    const phone = customer?.phone || phoneInput?.value || "";

    const overlay = document.createElement("div");
    overlay.className = "overlay repeat-meas-overlay open";
    overlay.style.cssText = "position:fixed !important;top:0 !important;left:0 !important;right:0 !important;bottom:0 !important;z-index:99999 !important;display:flex !important;align-items:center !important;justify-content:center !important;padding:12px;background:rgba(15,23,42,0.72) !important;backdrop-filter:blur(4px);";

    const cardsHtml = pastDresses.map((d, idx) => {
      const icon = getDressIcon(d.type);
      const measSummary = formatMeasSummary(d.measurements);
      const dateStr = d.orderDate ? formatDate(d.orderDate) : "পূর্বের রেকর্ড";
      const orderTag = d.orderNo ? `অর্ডার #${toBn(d.orderNo)}` : "প্রোফাইল রেকর্ড";
      const isChecked = d.isLatestOrder;

      return `
        <label class="repeat-dress-card" data-idx="${idx}" style="display:flex;align-items:flex-start;gap:12px;padding:12px 14px;border:1.5px solid ${isChecked ? 'var(--primary)' : 'var(--border)'};border-radius:10px;cursor:pointer;background:${isChecked ? 'var(--primary-50)' : 'var(--card)'};transition:all 0.15s ease;user-select:none">
          <input type="checkbox" class="repeat-dress-check" value="${idx}" ${isChecked ? "checked" : ""} style="width:19px;height:19px;accent-color:var(--primary);margin-top:2px;cursor:pointer" />
          <div style="flex:1;min-width:0">
            <div style="display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:6px">
              <span style="font-weight:800;font-size:14.5px;color:var(--text-main)">
                ${icon} ${esc(d.name)}
              </span>
              <span style="font-size:11.5px;color:var(--text-muted);background:var(--card-subtle);padding:2px 8px;border-radius:6px;font-weight:700">
                📅 ${dateStr} · ${orderTag}
              </span>
            </div>
            <div style="margin-top:6px;font-size:12.5px;line-height:1.5;color:var(--text-main);background:var(--card-subtle);padding:6px 10px;border-radius:6px;border:1px dashed var(--border);word-break:break-word">
              <b>মাপ:</b> ${esc(measSummary || "কোনো পরিমাপ রেকর্ড করা নেই (প্রয়োজনে নতুন মাপ দিন)")}
            </div>
            ${d.styleNote ? `<div style="margin-top:4px;font-size:12px;color:var(--primary)">📝 <b>নোট:</b> ${esc(d.styleNote)}</div>` : ""}
          </div>
        </label>
      `;
    }).join("");

    overlay.innerHTML = `
      <div class="repeat-meas-dialog" style="background:var(--card);max-width:580px;width:100%;max-height:88vh;display:flex;flex-direction:column;border-radius:14px;box-shadow:0 25px 50px -12px rgba(0,0,0,0.45);overflow:hidden;border:1px solid var(--border);text-align:left">
        <!-- Header -->
        <div style="background:linear-gradient(135deg,var(--primary),var(--primary-hover));color:#fff;padding:14px 18px;display:flex;align-items:center;justify-content:space-between">
          <div>
            <div style="font-size:16px;font-weight:800;display:flex;align-items:center;gap:6px">
              <span>📋</span> পূর্বের অর্ডারের পোশাক ও মাপ
            </div>
            <div style="font-size:12.5px;opacity:0.95;margin-top:2px">
              রিপিট কাস্টমার: <b>${esc(custName)}</b> ${phone ? `· 📞 ${toBn(formatPhone(phone))}` : ""}
            </div>
          </div>
          <button type="button" class="btn-close-repeat-modal" style="background:rgba(255,255,255,0.25);border:none;color:#fff;width:30px;height:30px;border-radius:50%;display:flex;align-items:center;justify-content:center;cursor:pointer;font-size:18px;line-height:1;font-weight:700" title="বন্ধ করুন">✕</button>
        </div>

        <!-- Guidance Subheader -->
        <div style="background:var(--primary-50);border-bottom:1px solid var(--primary-border);padding:9px 18px;font-size:12.5px;color:var(--primary);font-weight:600">
          💡 যে যে ড্রেসের মাপ বর্তমান অর্ডারে বসাতে চান তা টিক দিয়ে <b>Enter</b> চাপুন বা <b>"মাপ বসান"</b> বাটনে ক্লিক করুন (বসানোর পরও এডিট করা যাবে):
        </div>

        <!-- List -->
        <div class="repeat-dresses-list" style="overflow-y:auto;padding:14px 18px;display:flex;flex-direction:column;gap:10px;max-height:55vh">
          ${cardsHtml}
        </div>

        <!-- Footer Actions -->
        <div style="padding:12px 18px;background:var(--card-subtle);border-top:1px solid var(--border);display:flex;justify-content:space-between;align-items:center;gap:8px">
          <button type="button" class="btn btn-ghost btn-cancel-repeat" style="font-size:13px;padding:6px 14px;color:var(--text-muted)">✕ বাদ দিন (Esc)</button>
          <button type="button" class="btn btn-primary btn-apply-repeat" style="font-weight:700;font-size:13.5px;padding:8px 20px;display:inline-flex;align-items:center;gap:6px">
            <span>✓ নির্বাচিত মাপ বসান (Enter)</span>
          </button>
        </div>
      </div>
    `;

    document.body.appendChild(overlay);

    const closeModal = () => {
      document.removeEventListener("keydown", handleKeyDown, true);
      overlay.remove();
      nameInput?.focus();
      nameInput?.select();
    };

    const applySelected = () => {
      const checkedBoxes = Array.from(overlay.querySelectorAll(".repeat-dress-check:checked"));
      if (!checkedBoxes.length) {
        toast("অনুগ্রহ করে অন্তত একটি ড্রেস সিলেক্ট করুন।", "warn", 2000);
        return;
      }
      const selected = checkedBoxes.map((cb) => pastDresses[Number(cb.value)]).filter(Boolean);
      closeModal();
      onApply(selected);
    };

    const handleKeyDown = (e) => {
      if (e.key === "Enter") {
        e.preventDefault();
        e.stopPropagation();
        applySelected();
      } else if (e.key === "Escape") {
        e.preventDefault();
        e.stopPropagation();
        closeModal();
      }
    };

    setTimeout(() => {
      document.addEventListener("keydown", handleKeyDown, true);
      overlay.querySelector(".btn-apply-repeat")?.focus();
    }, 50);

    // Card click border color sync
    overlay.querySelectorAll(".repeat-dress-card").forEach((card) => {
      const cb = card.querySelector(".repeat-dress-check");
      card.addEventListener("change", () => {
        card.style.borderColor = cb.checked ? "#0d9488" : "#cbd5e1";
        card.style.background = cb.checked ? "#f0fdfa" : "#fff";
      });
    });

    overlay.querySelector(".btn-apply-repeat")?.addEventListener("click", applySelected);
    overlay.querySelector(".btn-cancel-repeat")?.addEventListener("click", closeModal);
    overlay.querySelector(".btn-close-repeat-modal")?.addEventListener("click", closeModal);
    overlay.addEventListener("click", (e) => {
      if (e.target === overlay) closeModal();
    });
  };

  const applyDresses = (selectedDresses) => {
    if (!selectedDresses || !selectedDresses.length) return;

    // নির্বাচিত ড্রেস ছাড়া অন্য চিপস নিষ্ক্রিয় করা
    chipsWrap?.querySelectorAll(".chip").forEach((c) => c.classList.remove("active"));
    if (extraChipsWrap) {
      extraChipsWrap.querySelectorAll(".chip").forEach((c) => {
        c.classList.remove("active");
        c.style.display = "none";
      });
    }

    selectedDresses.forEach((d) => {
      activateDressChip(d.type);
      fillMeasurementsForDress(d.type, d.measurements, d.options);
      if (d.styleNote) {
        const noteId = getNoteInputId(d.type);
        const noteEl = form.querySelector(noteId);
        if (noteEl && !noteEl.value.trim()) noteEl.value = d.styleNote;
      }
    });

    updateVisibility();
    calcAllCardsTotal();
    renderBillingTable();
    preview();

    toast("✨ পূর্বের অর্ডারের মাপসমূহ সফলভাবে বসানো হয়েছে! (প্রয়োজনে এডিট করতে পারেন)", "ok", 2800);

    // প্রথম সক্রিয় মাপের ইনপুটে ফোকাস করা যাতে ইউজার সরাসরি রিভিউ বা এডিট করতে পারেন
    setTimeout(() => {
      const firstInput = form.querySelector(".meas-card:not([style*='display:none']):not([style*='display: none']) input[data-key]");
      firstInput?.focus();
    }, 100);
  };

  // পুরনো কাস্টমার অনুসন্ধান ও পপআপ হ্যান্ডলিং
  let phoneTimer = null;
  let modalShownForPhone = "";
  let cachedPastDresses = [];
  let cachedCustomer = null;
  const btnViewPastMeas = form.querySelector("#btnViewPastMeas");

  const handlePhoneLookup = async (isManual = false) => {
    const rawVal = phoneInput?.value || "";
    const phone = normalizePhone(rawVal);
    if (!phone) return;
    if (phone.length !== 11) {
      if (isManual) {
        form.querySelector("#f-phone")?.classList.add("has-error");
        toast("মোবাইল নম্বর অবশ্যই ১১ ডিজিটের হতে হবে।", "warn", 2500);
      }
      return;
    }
    if (!isManual && phone === modalShownForPhone) return;

    try {
      // ১. কাস্টমার ডেটা অনুসন্ধান (মেমোরি স্টেট ও ডেটাবেস উভয় থেকে)
      const allCustomers = [
        ...(ctx.state?.data?.customers || []),
        ...((await listCustomers()) || [])
      ];
      let foundCustomer = await findCustomerByPhone(phone);
      if (!foundCustomer) {
        foundCustomer = allCustomers.find((c) => {
          const cp = normalizePhone(c.phone);
          return cp && (cp === phone || cp.endsWith(phone.slice(-8)) || phone.endsWith(cp.slice(-8)));
        }) || null;
      }

      // ২. অর্ডার পুল (মেমোরি স্টেট এবং ডেটাবেস স্টোরেজ উভয় থেকে ইউনিক সেট)
      const rawAllOrders = [
        ...(ctx.state?.data?.orders || []),
        ...((await listOrders()) || [])
      ];
      const allOrders = [];
      const seenOrderKeys = new Set();
      for (const ord of rawAllOrders) {
        const k = String(ord.id || ord.orderNo || "");
        if (k && !seenOrderKeys.has(k)) {
          seenOrderKeys.add(k);
          allOrders.push(ord);
        }
      }

      // ৩. এই কাস্টমারের পূর্বের অর্ডারসমূহ ফিল্টার
      const customerOrders = allOrders.filter((o) => {
        const oPhone = normalizePhone(o.customerPhone);
        const matchPhone = phone && oPhone && (
          oPhone === phone ||
          oPhone.endsWith(phone.slice(-8)) ||
          phone.endsWith(oPhone.slice(-8)) ||
          (phone.length >= 7 && oPhone.includes(phone.slice(-7)))
        );
        const matchCustId = foundCustomer?.id && o.customerId && String(o.customerId) === String(foundCustomer.id);
        const targetName = (foundCustomer?.name || "").trim().toLowerCase();
        const orderName = (o.customerName || "").trim().toLowerCase();
        const matchName = targetName && orderName && targetName === orderName;
        return matchPhone || matchCustId || matchName;
      });

      const custName = foundCustomer?.name || customerOrders[0]?.customerName || "";
      if (nameInput && custName) {
        nameInput.value = custName;
      }
      const deliver = form.querySelector("#deliverTo");
      if (deliver && !deliver.value.trim() && foundCustomer?.address) {
        deliver.value = foundCustomer.address;
      }

      cachedCustomer = foundCustomer || { name: custName, phone };
      cachedPastDresses = extractPastDresses(customerOrders, foundCustomer);

      if (cachedPastDresses.length > 0) {
        if (btnViewPastMeas) btnViewPastMeas.style.display = "inline-flex";
        modalShownForPhone = phone;

        // নতুন অর্ডারের ক্ষেত্রে (বা ম্যানুয়াল ক্লিকে/এন্টারে) সাথে সাথে পপআপ প্রদর্শিত হবে
        // ইউজার পপআপ থেকে পূর্বের ড্রেস ও মাপ দেখে টিক দিয়ে 'মাপ বসান' বা এন্টার দিলে ফর্মে স্বয়ংক্রিয়ভাবে বসে যাবে
        if (!order?.id || isManual) {
          showRepeatCustomerModal(cachedCustomer, cachedPastDresses, applyDresses);
        }
      } else {
        if (btnViewPastMeas) btnViewPastMeas.style.display = "none";
        if (foundCustomer) {
          toast(`পুরনো কাস্টমার: ${foundCustomer.name} (পূর্বের কোনো ড্রেসের রেকর্ড পাওয়া যায়নি)`, "info", 2500);
        } else if (isManual) {
          toast("এই নম্বরে পূর্বের কোনো অর্ডারের রেকর্ড পাওয়া যায়নি।", "warn", 2500);
        }
      }
    } catch (err) {
      console.error("Repeat customer lookup error:", err);
    }
  };

  const enforcePhoneElevenDigits = () => {
    if (!phoneInput) return "";
    const raw = phoneInput.value || "";
    const digits = normalizePhone(raw).slice(0, 11);
    if (/[^0-9০-৯]/.test(raw) || normalizePhone(raw).length > 11) {
      phoneInput.value = toBn(digits);
    }
    if (digits.length === 11) {
      form.querySelector("#f-phone")?.classList.remove("has-error");
    }
    return digits;
  };

  const onPhoneInputTrigger = () => {
    clearTimeout(phoneTimer);
    const norm = enforcePhoneElevenDigits();
    if (norm.length === 11) {
      // ঠিক ১১ ডিজিট পূর্ণ হওয়া মাত্রই সাথে সাথে লুকআপ ও পপআপ
      handlePhoneLookup(false);
    } else {
      if (btnViewPastMeas) btnViewPastMeas.style.display = "none";
      cachedPastDresses = [];
      cachedCustomer = null;
      modalShownForPhone = "";
    }
  };

  phoneInput?.addEventListener("paste", (e) => {
    const text = e.clipboardData?.getData("text");
    if (!text) return;
    e.preventDefault();
    const digits = normalizePhone(text).slice(0, 11);
    phoneInput.value = toBn(digits);
    onPhoneInputTrigger();
  });
  phoneInput?.addEventListener("input", onPhoneInputTrigger);
  phoneInput?.addEventListener("change", () => {
    clearTimeout(phoneTimer);
    const norm = enforcePhoneElevenDigits();
    if (norm.length === 11) handlePhoneLookup(false);
  });
  phoneInput?.addEventListener("blur", () => {
    clearTimeout(phoneTimer);
    const norm = enforcePhoneElevenDigits();
    if (norm.length > 0 && norm.length !== 11) {
      form.querySelector("#f-phone")?.classList.add("has-error");
    } else if (norm.length === 11) {
      handlePhoneLookup(false);
    }
  });
  phoneInput?.addEventListener("keydown", async (e) => {
    if (e.key === "Enter") {
      e.preventDefault();
      e.stopPropagation();
      clearTimeout(phoneTimer);
      await handlePhoneLookup(true);

      const modalOverlay = document.querySelector(".repeat-meas-overlay");
      if (!modalOverlay) {
        nameInput?.focus();
        nameInput?.select();
      }
    }
  });

  btnViewPastMeas?.addEventListener("click", () => {
    if (cachedPastDresses.length > 0) {
      showRepeatCustomerModal(cachedCustomer, cachedPastDresses, applyDresses);
    } else {
      handlePhoneLookup(true);
    }
  });

  if (preset?.phone && isValidPhone(preset.phone)) {
    setTimeout(() => handlePhoneLookup(false), 150);
  }

  // কিবোর্ড নেভিগেশন ও শর্টকাট:
  // ১. Ctrl + 1/2/3 : ১পিস/২পিস/৩পিস দ্রুত সিলেক্ট
  // ২. Ctrl + Enter : সাথে সাথে অর্ডার সেভ
  // ৩. অর্ডার নং ঘরে Enter : বিদ্যমান অর্ডার অনুসন্ধান ও এডিট মোডে লোড
  // ৪. সাধারণ Enter : পরবর্তী দৃশ্যমান ইনপুট ঘরে যাওয়া
  form.addEventListener("keydown", (e) => {
    // কিবোর্ড শর্টকাট প্রিসেট: Ctrl+1, Ctrl+2, Ctrl+3
    if ((e.ctrlKey || e.metaKey) && !e.altKey && !e.shiftKey) {
      if (e.key === "1" || e.code === "Digit1" || e.code === "Numpad1" || e.key === "১") {
        e.preventDefault();
        applyPiecePresetToForm(1, true);
        return;
      }
      if (e.key === "2" || e.code === "Digit2" || e.code === "Numpad2" || e.key === "২") {
        e.preventDefault();
        applyPiecePresetToForm(2, true);
        return;
      }
      if (e.key === "3" || e.code === "Digit3" || e.code === "Numpad3" || e.key === "৩") {
        e.preventDefault();
        applyPiecePresetToForm(3, true);
        return;
      }
    }

    if (e.key === "Enter") {
      if (e.ctrlKey || e.metaKey) {
        e.preventDefault();
        doSubmit(e);
        return;
      }

      // অর্ডার নম্বর ফিল্ডে Enter চাপলে বিদ্যমান অর্ডার অনুসন্ধান ও লোড
      if (e.target.id === "orderNo") {
        const enteredNo = num(orderNoInput.value);
        if (enteredNo > 0) {
          // যদি ইতিমধ্যে একই অর্ডার এডিট মোডে লোড থাকে
          if (order?.id && Number(order.orderNo) === enteredNo) {
            form.querySelector("#customerPhone")?.focus();
            return;
          }
          e.preventDefault();
          e.stopPropagation();
          (async () => {
            const allOrders = ctx.state?.data?.orders?.length
              ? ctx.state.data.orders
              : await listOrders();
            const existing = allOrders.find((x) => Number(x.orderNo) === enteredNo);
            if (existing) {
              toast(`বিদ্যমান অর্ডার #${toBn(existing.orderNo)} (${existing.customerName}) লোড করা হয়েছে`, "ok", 3000);
              api.close();
              ctx.openOrderForm(existing);
            } else {
              toast(`অর্ডার নম্বর #${toBn(enteredNo)} পূর্বে পাওয়া যায়নি। নতুন হিসেবে সংরক্ষিত হবে।`, "info", 2000);
              form.querySelector("#customerPhone")?.focus();
            }
          })();
          return;
        }
      }

      // টেক্সটএরিয়া বা বাটনে স্বাভাবিক এন্টার বজায় রাখা
      if (e.target.tagName === "TEXTAREA" || e.target.tagName === "BUTTON") return;

      e.preventDefault();
      const focusables = Array.from(form.querySelectorAll("input:not([type='hidden']):not([disabled]), select:not([disabled]), textarea:not([disabled])"))
        .filter((el) => el.offsetParent !== null && !el.closest("[style*='display: none']") && !el.closest("[style*='display:none']"));

      const currIdx = focusables.indexOf(e.target);
      if (currIdx !== -1 && currIdx < focusables.length - 1) {
        const nextEl = focusables[currIdx + 1];
        nextEl.focus();
        if (typeof nextEl.select === "function" && nextEl.tagName === "INPUT" && nextEl.type !== "checkbox" && nextEl.type !== "radio") {
          nextEl.select();
        }
      } else {
        const submitBtn = api.foot?.querySelector("#btnSubmitOrder") || api.foot?.querySelector(".btn-primary");
        if (submitBtn) submitBtn.focus();
      }
    }
  });

  let isSubmitting = false;

  // অর্ডার সেভ করার মূল ফাংশন (নতুন তৈরি অথবা বিদ্যমান এডিট)
  const doSubmit = async (e) => {
    if (e && typeof e.preventDefault === "function") e.preventDefault();
    if (isSubmitting) return;
    isSubmitting = true;
    clearErrors(form);
    const btn = api.foot?.querySelector("#btnSubmitOrder") || api.foot?.querySelector(".btn-primary") || form.querySelector("button[type='submit']");
    busy(btn, true);
    api.setBusy?.(true);

    try {
      const payload = collect(form, isCustomerMode ? { id: custProfile?.id } : order);

      if (isCustomerMode) {
        if (!payload.customerPhone || !/^\d{11}$/.test(payload.customerPhone)) {
          form.querySelector("#f-phone")?.classList.add("has-error");
          const el = form.querySelector("#customerPhone");
          el?.focus();
          toast("মোবাইল নম্বর অবশ্যই ১১ ডিজিটের হতে হবে (যেমন ০১৭১২৩৪৫৬৭৮)।", "err", 3500);
          return;
        }
        if (!payload.customerName || !payload.customerName.trim()) {
          form.querySelector("#f-name")?.classList.add("has-error");
          const el = form.querySelector("#customerName");
          el?.focus();
          toast("কাস্টমারের নাম লিখুন।", "err", 3500);
          return;
        }
        await saveCustomer({
          id: custProfile?.id || undefined,
          name: payload.customerName,
          phone: payload.customerPhone,
          address: payload.deliverTo || custProfile?.address || "",
          note: payload.styleNote || custProfile?.note || "",
          measurements: payload.measurements || {},
          itemsSummary: payload.items || "",
          savedDresses: payload.itemsList || []
        });
        api.close();
        toast(custProfile?.id ? "কাস্টমার প্রোফাইল ও মাপ আপডেট হয়েছে ✅" : "নতুন কাস্টমার প্রোফাইল (ড্রেসের মাপসহ) সংরক্ষিত হয়েছে ✅");
        await ctx.refresh();
        return;
      }

      // যদি অর্ডার নম্বর ফাঁকা থাকে, তবে স্বয়ংক্রিয়ভাবে পরবর্তী অর্ডার নম্বর নেওয়া
      if (!payload.orderNo || payload.orderNo <= 0) {
        try {
          payload.orderNo = await getNextOrderNo();
          if (orderNoInput) orderNoInput.value = toBn(payload.orderNo);
        } catch (err) {
          console.warn("অর্ডার নং স্বয়ংক্রিয়ভাবে পেতে সমস্যা:", err);
        }
      }

      const problem = validate(payload, form);
      if (problem) {
        toast(problem, "err", 3500);
        return;
      }

      // নতুন অর্ডারের ক্ষেত্রে যদি অর্ডার নম্বর ইতিমধ্যে অন্য কোনো ইউজার বা ডিভাইস থেকে সংরক্ষণ করা হয়ে থাকে,
      // তবে সেই অর্ডার ওভাররাইট না করে স্বয়ংক্রিয়ভাবে পরবর্তী ইউনিক ক্রমিক নম্বর নির্ধারণ করা হবে
      let isUpdatingExisting = Boolean(order?.id);
      if (!isUpdatingExisting && payload.orderNo) {
        const allOrders = (ctx.state?.data?.orders && ctx.state.data.orders.length)
          ? ctx.state.data.orders
          : (await listOrders());
        const isConflict = allOrders.some((o) => Number(o.orderNo) === payload.orderNo);
        if (isConflict) {
          const prevNo = payload.orderNo;
          payload.orderNo = await allocateUniqueOrderNo();
          if (orderNoInput) orderNoInput.value = toBn(payload.orderNo);
          toast(`ক্রমিক #${toBn(prevNo)} ইতিমধ্যে ব্যবহৃত হওয়ায় নতুন ক্রমিক #${toBn(payload.orderNo)} নির্ধারণ করা হয়েছে।`, "info", 4500);
        }
      }

      // যদি ফ্যামিলি মোডে পূর্বের কোনো সংরক্ষিত সদস্য এডিট অবস্থায় সাবমিট করা হয়
      if (toggleFamilyMode?.checked && activeMemberIndex >= 0 && familyBatchOrders[activeMemberIndex]) {
        const existingItem = familyBatchOrders[activeMemberIndex];
        payload.id = existingItem.id;
        payload.createdAt = existingItem.createdAt;
        payload.history = existingItem.history || [];
        const saved = await saveOrder(payload);
        familyBatchOrders[activeMemberIndex] = saved;
        api.close();
        toast(`অর্ডার #${toBn(saved.orderNo)} (${saved.familyMember || "সদস্য"}) আপডেট হয়েছে ✅`);
        await ctx.refresh();

        const wantPrint = await dialog({
          emoji: "👨‍👩‍👧‍👦",
          title: "যৌথ ফ্যামিলি রসিদ প্রিন্ট করবেন?",
          message: `এই ফ্যামিলির মোট ${toBn(familyBatchOrders.length)}টি অর্ডার সফলভাবে সংরক্ষিত হয়েছে (#${familyBatchOrders.map((o) => toBn(o.orderNo)).join(", ")})। কাস্টমারকে দেওয়ার জন্য ১ পেজে যৌথ ফ্যামিলি ক্যাশ মেমো প্রিন্ট করবেন?`,
          okText: "হ্যাঁ, যৌথ রসিদ প্রিন্ট করুন",
          cancelText: "পরে করব"
        });
        if (wantPrint) printCombinedFamilyReceipt(familyBatchOrders, ctx.state?.settings);
        return;
      }

      const saved = await saveOrder(payload);
      api.close();
      toast(isUpdatingExisting ? `অর্ডার #${toBn(saved.orderNo)} আপডেট হয়েছে ✅` : "নতুন অর্ডার যোগ হয়েছে ✅");
      if (!isUpdatingExisting && api.foot?.querySelector("#chkOrderSendSms")?.checked) {
        triggerOrderCreatedSms(saved, ctx.state?.settings, { force: true }).catch(() => {});
      }
      await ctx.refresh();
      busy(btn, false);
      api.setBusy?.(false);

      // নতুন অর্ডার হলে প্রিন্ট করতে চান কি না জিজ্ঞেস করা
      if (familyBatchOrders.length > 0) {
        familyBatchOrders.push(saved);
        const wantPrint = await dialog({
          emoji: "👨‍👩‍👧‍👦",
          title: "যৌথ ফ্যামিলি রসিদ প্রিন্ট করবেন?",
          message: `এই ফ্যামিলির মোট ${toBn(familyBatchOrders.length)}টি অর্ডার সফলভাবে তৈরি হয়েছে (#${familyBatchOrders.map((o) => toBn(o.orderNo)).join(", ")})। কাস্টমারকে দেওয়ার জন্য ১ পেজে যৌথ ফ্যামিলি ক্যাশ মেমো প্রিন্ট করবেন?`,
          okText: "হ্যাঁ, যৌথ রসিদ প্রিন্ট করুন",
          cancelText: "পরে করব"
        });
        if (wantPrint) printCombinedFamilyReceipt(familyBatchOrders, ctx.state?.settings);
      } else if (!isUpdatingExisting && saved?.id) {
        const wantPrint = await dialog({
          emoji: "🖨️",
          title: "রিসিপ্ট প্রিন্ট করবেন?",
          message: `অর্ডার #${saved.orderNo || ""} সফলভাবে তৈরি হয়েছে। কাস্টমারকে দেওয়ার জন্য প্রিন্ট কপি বের করবেন?`,
          okText: "হ্যাঁ, প্রিন্ট করুন",
          cancelText: "পরে করব"
        });
        if (wantPrint) printOrderReceipt(saved);
      }
    } catch (error) {
      console.error("অর্ডার সংরক্ষণে সমস্যা:", error);
      toast(error?.message || "সংরক্ষণ করা যায়নি।", "err", 3600);
    } finally {
      isSubmitting = false;
      busy(btn, false);
      api.setBusy?.(false);
    }
  };

  form.addEventListener("submit", doSubmit);
  const footSubmitBtn = api.foot?.querySelector("#btnSubmitOrder") || api.foot?.querySelector(".btn-primary");
  if (footSubmitBtn && footSubmitBtn.form !== form) {
    footSubmitBtn.addEventListener("click", (e) => {
      e.preventDefault();
      if (typeof form.requestSubmit === "function") {
        form.requestSubmit();
      } else {
        doSubmit(e);
      }
    });
  }

  // ক্লিয়ার / রিসেট বাটন হ্যান্ডলার
  const handleClear = async () => {
    const ok = await dialog({
      emoji: "🧹",
      title: "ফর্ম ক্লিয়ার করবেন?",
      message: "আপনি কি অর্ডারের সমস্ত ইনপুট ও পরিমাপ মুছে ফেলে নতুন করে শুরু করতে চান?",
      okText: "হ্যাঁ, ক্লিয়ার করুন",
      cancelText: "থাক"
    });
    if (!ok) return;

    // ১. টেক্সট ও সাধারণ ফিল্ডসমূহ রিসেট
    phoneInput.value = "";
    nameInput.value = "";
    const deliverToEl = form.querySelector("#deliverTo");
    if (deliverToEl) deliverToEl.value = "";
    const notesEl = form.querySelector("#notes");
    if (notesEl) notesEl.value = "";
    const itemsEl = form.querySelector("#items");
    if (itemsEl) itemsEl.value = "";
    const totalEl = form.querySelector("#total");
    if (totalEl) totalEl.value = "";
    const advEl = form.querySelector("#advance");
    if (advEl) advEl.value = "";
    const discEl = form.querySelector("#discount");
    if (discEl) discEl.value = "";
    const rateInputEl = form.querySelector("#orderRate");
    if (rateInputEl) rateInputEl.value = "";
    const qtyInputEl = form.querySelector("#orderQty");
    if (qtyInputEl) qtyInputEl.value = "১";
    const kQtyInputEl = form.querySelector("#k_quantity");
    if (kQtyInputEl) kQtyInputEl.value = "১";
    const daysEl = form.querySelector("#deliveryDays");
    if (daysEl) daysEl.value = "";
    const otNameEl = form.querySelector("#ot_customName");
    if (otNameEl) otNameEl.value = "";
    const fabricEl = form.querySelector("#fabric");
    if (fabricEl) fabricEl.selectedIndex = 0;

    // ২. সমস্ত পরিমাপ ইনপুট ফিল্ড রিসেট
    form.querySelectorAll(".meas-grid input").forEach((inp) => {
      inp.value = "";
    });

    // ৩. সমস্ত ড্রপডাউন অপশন রিসেট
    form.querySelectorAll(".order-section-measurements select").forEach((sel) => {
      sel.selectedIndex = 0;
    });

    // ৪. চেকবাক্স ও রেডিও বাটনসমূহ রিসেট
    form.querySelectorAll(".order-section-measurements input[type='checkbox']").forEach((cb) => {
      cb.checked = false;
    });
    const defaultRadio = form.querySelector("input[name='k_orna'][value='ওড়না আছে']");
    if (defaultRadio) defaultRadio.checked = true;

    // ৫. পোশাক চিপস ডিফল্ট করা (কোন পোশাক অ্যাক্টিভ থাকবে না)
    chipsWrap?.querySelectorAll(".chip").forEach((c) => {
      c.classList.remove("active");
    });
    if (extraChipsWrap) {
      extraChipsWrap.querySelectorAll(".chip").forEach((c) => {
        c.classList.remove("active");
        c.style.display = "none";
      });
    }

    // পায়জামায় ফিতা ও রাবার আনচেক
    const pFita = form.querySelector("#p_fita");
    if (pFita) pFita.checked = false;
    const pRabar = form.querySelector("#p_rabar");
    if (pRabar) pRabar.checked = false;

    // ৬. নতুন অর্ডার হলে পরবর্তী অর্ডার নং পুনরুদ্ধার
    if (!order?.id) {
      try {
        const nextNo = await getNextOrderNo();
        orderNoInput.value = toBn(nextNo);
      } catch (err) { }
    }

    // ৭. ভ্যালিডেশন এরর ক্লিয়ার ও ভিউ রিক্যালকুলেশন
    form.querySelectorAll(".card-item-qty").forEach((inp) => { inp.value = "১"; });
    form.querySelectorAll(".card-item-rate").forEach((inp) => { inp.value = ""; });
    clearErrors(form);
    updateVisibility();
    preview();

    toast("ফর্মের সমস্ত তথ্য ক্লিয়ার করা হয়েছে 🧹", "ok", 2000);
    phoneInput?.focus();
  };

  api.foot?.querySelector("#btnClearOrderForm")?.addEventListener("click", handleClear);
  form.querySelector("#btnTopClearOrder")?.addEventListener("click", handleClear);
}

function collect(form, order) {
  const val = (sel) => form.querySelector(sel)?.value ?? "";

  const activeChips = [
    ...Array.from(form.querySelectorAll("#dressChips .chip.active")),
    ...Array.from(form.querySelectorAll("#extraDressChips .chip.active"))
  ].map((c) => c.dataset.dress);

  const kQty = Math.max(1, num(val("#k_quantity")) || num(val("#orderQty")) || 1);

  const hasKamiz = activeChips.includes("kamiz");
  const hasBorkha = activeChips.includes("borkha");
  const hasShirt = activeChips.includes("shirt");
  const hasPant = activeChips.includes("pant");
  const hasPajama = activeChips.includes("pajama");
  const hasBlouse = activeChips.includes("blouse");
  const hasPanjabi = activeChips.includes("panjabi");
  const hasMaxi = activeChips.includes("maxi");
  const hasKoti = activeChips.includes("koti");
  const hasFrock = activeChips.includes("frock");
  const hasGown = activeChips.includes("gown");
  const hasLehenga = activeChips.includes("lehenga");
  const hasOther = activeChips.includes("other");

  const itemsList = [];
  const primaryMeas = {};

  // ১. কামিজ / বোরখা
  let kamizPieceType = "";
  if (hasKamiz || hasBorkha) {
    const name = hasBorkha && !hasKamiz ? "বোরখা" : "কামিজ";
    const orna = form.querySelector("input[name='k_orna']:checked")?.value || "ওড়না আছে";
    const ornaPiping = orna !== "ওড়না নেই" && (form.querySelector("#k_ornaPiping")?.checked || false);
    const piping = Array.from(form.querySelectorAll("input[name='k_piping']:checked")).map((cb) => cb.value);
    const cordPiping = form.querySelector("#k_cordPiping")?.checked || false;
    const zipper = form.querySelector("input[name='k_zipper']:checked")?.value || "";
    const sleeveStyle = form.querySelector("#k_sleeveStyle")?.value || "সাধারণ";

    const isDouble = form.querySelector("input[name='k_false']:checked")?.value === "ডবল";
    const falseType = isDouble ? "ডবল" : "সিঙ্গেল";

    if (hasKamiz) {
      if (hasPajama && orna !== "ওড়না নেই") kamizPieceType = isDouble ? "ডবল ৩পিস" : "৩ পিস";
      else if (hasPajama && orna === "ওড়না নেই") kamizPieceType = isDouble ? "ডবল ২পিস" : "২ পিস";
      else kamizPieceType = isDouble ? "ডবল ১পিস" : "১ পিস";
    }

    const kMeas = {
      length: num(val("#m-k_length")),
      chest: num(val("#m-k_chest")),
      waist: num(val("#m-k_waist")),
      shoulder: num(val("#m-k_shoulder")),
      sleeve: num(val("#m-k_sleeve")),
      armhole: num(val("#m-k_armhole")),
      bottom: num(val("#m-k_bottom")),
      frontNeck: val("#m-k_frontNeck").trim(),
      backNeck: val("#m-k_backNeck").trim(),
      neck: val("#m-k_frontNeck").trim() && val("#m-k_backNeck").trim()
        ? `সামনে ${val("#m-k_frontNeck").trim()} - পিছনে ${val("#m-k_backNeck").trim()}`
        : val("#m-k_frontNeck").trim() || val("#m-k_backNeck").trim(),
      hip: num(val("#m-k_hip")),
      gher: num(val("#m-k_gher")),
      slit: num(val("#m-k_slit"))
    };
    Object.assign(primaryMeas, kMeas);

    const kQty = Math.max(1, num(val("#k_quantity")) || 1);
    const kRate = num(val("#k_rate")) || 0;
    const kTotal = kRate > 0 ? kRate * kQty : 0;

    const pRateVal = num(val("#p_rate")) || 0;
    const pajamaHasSeparateRate = Boolean(hasPajama && pRateVal > 0);
    const isCombo = Boolean(hasPajama && !pajamaHasSeparateRate);
    let comboTitle = name;
    if (isDouble) {
      if (hasPajama && orna !== "ওড়না নেই") {
        comboTitle = pajamaHasSeparateRate ? "ডবল কামিজ ও ওড়না" : "ডবল ৩পিস (কামিজ পায়জামা ওরনা)";
      } else if (hasPajama && orna === "ওড়না নেই") {
        comboTitle = pajamaHasSeparateRate ? "ডবল কামিজ (ওড়না ছাড়া)" : "ডবল ২পিস (কামিজ পায়জামা — ওড়না ছাড়া)";
      } else {
        comboTitle = "ডবল ১পিস (কামিজ)";
      }
    } else {
      comboTitle = (hasPajama && orna !== "ওড়না নেই")
        ? (pajamaHasSeparateRate ? "কামিজ ও ওড়না (থ্রি-পিস)" : "থ্রি-পিস (কামিজ, পায়জামা, ওড়না)")
        : ((hasPajama && orna === "ওড়না নেই") ? (pajamaHasSeparateRate ? "কামিজ (টু-পিস — ওড়না ছাড়া)" : "টু-পিস (কামিজ, পায়জামা — ওড়না ছাড়া)") : name);
    }

    itemsList.push({
      name: comboTitle,
      type: "kamiz",
      pieceType: kamizPieceType,
      isCombo,
      quantity: kQty,
      rate: kRate,
      total: kTotal,
      fabric: val("#fabric"),
      options: { orna, ornaPiping, piping, cordPiping, zipper, sleeveStyle, falseType, isDouble },
      styleNote: val("#k_styleNote").trim(),
      measurements: kMeas
    });
  }

  // ২. শার্ট
  if (hasShirt) {
    const sMeas = {
      length: num(val("#m-s_length")),
      chest: num(val("#m-s_chest")),
      waist: num(val("#m-s_waist")),
      shoulder: num(val("#m-s_shoulder")),
      sleeve: num(val("#m-s_sleeve")),
      collar: num(val("#m-s_collar")),
      neck: num(val("#m-s_collar"))
    };
    if (!itemsList.length) Object.assign(primaryMeas, sMeas);

    const sQty = Math.max(1, num(val("#s_qty")) || 1);
    const sRate = num(val("#s_rate")) || 0;
    const sTotal = sRate > 0 ? sRate * sQty : 0;

    itemsList.push({
      name: "শার্ট",
      type: "shirt",
      quantity: sQty,
      rate: sRate,
      total: sTotal,
      fabric: val("#fabric"),
      options: {
        plate: val("#s_plate"),
        sleeveType: val("#s_sleeveType"),
        type: val("#s_type")
      },
      styleNote: val("#s_styleNote").trim(),
      measurements: sMeas
    });
  }

  // ৩. প্যান্ট
  if (hasPant) {
    const pnMeas = {
      length: num(val("#m-pn_length")),
      waist: num(val("#m-pn_waist")),
      hip: num(val("#m-pn_hip")),
      high: num(val("#m-pn_high")),
      bottom: num(val("#m-pn_bottom"))
    };
    if (!itemsList.length) Object.assign(primaryMeas, pnMeas);

    const pnQty = Math.max(1, num(val("#pn_qty")) || 1);
    const pnRate = num(val("#pn_rate")) || 0;
    const pnTotal = pnRate > 0 ? pnRate * pnQty : 0;

    itemsList.push({
      name: "প্যান্ট",
      type: "pant",
      quantity: pnQty,
      rate: pnRate,
      total: pnTotal,
      fabric: val("#fabric"),
      options: {
        pocket: val("#pn_pocket"),
        backPocket: val("#pn_backPocket"),
        folding: val("#pn_folding")
      },
      styleNote: val("#pn_styleNote").trim(),
      measurements: pnMeas
    });
  }

  // ৪. পায়জামা
  if (hasPajama) {
    const fita = form.querySelector("#p_fita")?.checked;
    const rabar = form.querySelector("#p_rabar")?.checked;
    const cutStyle = val("#p_cutStyle");

    const pMeas = {
      length: num(val("#m-p_length")),
      hip: num(val("#m-p_hip")),
      high: num(val("#m-p_high")),
      thigh: num(val("#m-p_thigh")),
      bottom: num(val("#m-p_bottom"))
    };
    if (!itemsList.length) Object.assign(primaryMeas, pMeas);

    const rawPNote = val("#p_note").trim();
    const cleanPNote = ["রাবার", "ফিতা", "রাবার ও ফিতা", "ফিতা ও রাবার", "রাবার / ফিতা", "ফিতা / রাবার"].includes(rawPNote) ? "" : rawPNote;

    const pCustomQty = num(val("#p_qty"));
    const pRate = num(val("#p_rate")) || 0;
    const isMergedInCombo = Boolean(hasKamiz && pRate <= 0);
    const pQty = (pCustomQty > 0 && !isMergedInCombo) ? pCustomQty : (hasKamiz ? kQty : 1);
    const pTotal = pRate > 0 ? pRate * pQty : 0;

    itemsList.push({
      name: "পায়জামা",
      type: "pajama",
      isComboPart: isMergedInCombo,
      quantity: pQty,
      rate: pRate,
      total: pTotal,
      fabric: val("#fabric"),
      waistType: fita && rabar ? "rabar_fita" : rabar ? "rabar" : fita ? "fita" : "",
      options: { cutStyle, fita, rabar },
      styleNote: cleanPNote,
      measurements: pMeas
    });
  }

  // ৫. ব্লাউজ
  if (hasBlouse) {
    const fasten = form.querySelector("input[name='b_fasten']:checked")?.value || "হুক";
    const cutting = form.querySelector("input[name='b_cutting']:checked")?.value || "নরমাল কাটিং";
    const layer = form.querySelector("input[name='b_layer']:checked")?.value || "সিঙ্গেল ব্লাউজ";
    const falseFabric = form.querySelector("input[name='b_falseFabric']:checked")?.value || "লাগেনি";
    const strings = [];
    if (form.querySelector("#b_stringWaist")?.checked) strings.push("কোমর ফিতা");
    if (form.querySelector("#b_stringNeck")?.checked) strings.push("গলার পিছনে ফিতা");
    const piping = Array.from(form.querySelectorAll("input[name='b_piping']:checked")).map((cb) => cb.value);

    const bMeas = {
      length: num(val("#m-b_length")),
      chest: num(val("#m-b_chest")),
      waist: num(val("#m-b_waist")),
      shoulder: num(val("#m-b_shoulder")),
      sleeve: num(val("#m-b_sleeve")),
      armhole: num(val("#m-b_armhole")),
      bottom: num(val("#m-b_bottom")),
      frontNeck: val("#m-b_frontNeck").trim(),
      backNeck: val("#m-b_backNeck").trim(),
      neck: `সামনে ${val("#m-b_frontNeck").trim()} - পিছনে ${val("#m-b_backNeck").trim()}`
    };
    if (!itemsList.length) Object.assign(primaryMeas, bMeas);

    const bQty = Math.max(1, num(val("#b_qty")) || 1);
    const bRate = num(val("#b_rate")) || 0;
    const bTotal = bRate > 0 ? bRate * bQty : 0;

    itemsList.push({
      name: "ব্লাউজ",
      type: "blouse",
      quantity: bQty,
      rate: bRate,
      total: bTotal,
      fabric: val("#fabric"),
      options: { fasten, cutting, layer, falseFabric, strings, piping },
      styleNote: val("#b_styleNote").trim(),
      measurements: bMeas
    });
  }

  // ৭. পাঞ্জাবি
  if (hasPanjabi) {
    const collarStyle = val("#pj_collarStyle");
    const plate = val("#pj_plate");
    const pocket = val("#pj_pocket");
    const sleeveType = val("#pj_sleeveType");
    const slit = form.querySelector("input[name='pj_slit']:checked")?.value || "সোজা ফাড়া";
    const piping = Array.from(form.querySelectorAll("input[name='pj_piping']:checked")).map((cb) => cb.value);
    const embroidery = form.querySelector("#pj_embroidery")?.checked || false;

    const pjMeas = {
      length: num(val("#m-pj_length")),
      chest: num(val("#m-pj_chest")),
      waist: num(val("#m-pj_waist")),
      shoulder: num(val("#m-pj_shoulder")),
      sleeve: num(val("#m-pj_sleeve")),
      collar: num(val("#m-pj_collar")),
      neck: num(val("#m-pj_collar")),
      bottom: num(val("#m-pj_bottom")),
      gher: num(val("#m-pj_gher"))
    };
    if (!itemsList.length) Object.assign(primaryMeas, pjMeas);

    const pjQty = Math.max(1, num(val("#pj_qty")) || 1);
    const pjRate = num(val("#pj_rate")) || 0;
    const pjTotal = pjRate > 0 ? pjRate * pjQty : 0;

    itemsList.push({
      name: "পাঞ্জাবি",
      type: "panjabi",
      quantity: pjQty,
      rate: pjRate,
      total: pjTotal,
      fabric: val("#fabric"),
      options: { collarStyle, plate, pocket, sleeveType, slit, piping, embroidery },
      styleNote: val("#pj_styleNote").trim(),
      measurements: pjMeas
    });
  }

  // ৮. ম্যাক্সি / নাইটি
  if (hasMaxi) {
    const neckStyle = val("#mx_neckStyle");
    const pleat = val("#mx_pleat");
    const fasten = val("#mx_fasten");
    const pocket = val("#mx_pocket");
    const piping = form.querySelector("#mx_piping")?.checked || false;

    const mxMeas = {
      length: num(val("#m-mx_length")),
      chest: num(val("#m-mx_chest")),
      waist: num(val("#m-mx_waist")),
      shoulder: num(val("#m-mx_shoulder")),
      sleeve: num(val("#m-mx_sleeve")),
      armhole: num(val("#m-mx_armhole")),
      bottom: num(val("#m-mx_bottom")),
      gher: num(val("#m-mx_gher")),
      neck: num(val("#m-mx_neck"))
    };
    if (!itemsList.length) Object.assign(primaryMeas, mxMeas);

    const mxQty = Math.max(1, num(val("#mx_qty")) || 1);
    const mxRate = num(val("#mx_rate")) || 0;
    const mxTotal = mxRate > 0 ? mxRate * mxQty : 0;

    itemsList.push({
      name: "ম্যাক্সি",
      type: "maxi",
      quantity: mxQty,
      rate: mxRate,
      total: mxTotal,
      fabric: val("#fabric"),
      options: { neckStyle, pleat, fasten, pocket, piping },
      styleNote: val("#mx_styleNote").trim(),
      measurements: mxMeas
    });
  }

  // ৯. কোটি / ওয়াস্কোট
  if (hasKoti) {
    const collar = val("#kt_collar");
    const button = val("#kt_button");
    const pocket = val("#kt_pocket");
    const cut = val("#kt_cut");

    const ktMeas = {
      length: num(val("#m-kt_length")),
      chest: num(val("#m-kt_chest")),
      waist: num(val("#m-kt_waist")),
      shoulder: num(val("#m-kt_shoulder")),
      armhole: num(val("#m-kt_armhole")),
      neck: num(val("#m-kt_neck"))
    };
    if (!itemsList.length) Object.assign(primaryMeas, ktMeas);

    const ktQty = Math.max(1, num(val("#kt_qty")) || 1);
    const ktRate = num(val("#kt_rate")) || 0;
    const ktTotal = ktRate > 0 ? ktRate * ktQty : 0;

    itemsList.push({
      name: "কোটি",
      type: "koti",
      quantity: ktQty,
      rate: ktRate,
      total: ktTotal,
      fabric: val("#fabric"),
      options: { collar, button, pocket, cut },
      styleNote: val("#kt_styleNote").trim(),
      measurements: ktMeas
    });
  }

  // ১০. ফ্রক / গাউন
  if (hasFrock || hasGown) {
    const sleeveStyle = val("#fr_sleeveStyle") || "সাধারণ";
    const pleat = val("#fr_pleat") || "কুঁচি";
    const fasten = val("#fr_fasten") || "পিছনে চেন";
    const belt = form.querySelector("#fr_belt")?.checked ? "পিছনে বেল্ট" : "বেল্ট নেই";
    const inner = form.querySelector("#fr_inner")?.checked || false;
    const lace = form.querySelector("#fr_lace")?.checked || false;

    const frMeas = {
      length: num(val("#m-fr_length")),
      chest: num(val("#m-fr_chest")),
      waist: num(val("#m-fr_waist")),
      shoulder: num(val("#m-fr_shoulder")),
      sleeve: num(val("#m-fr_sleeve")),
      armhole: num(val("#m-fr_armhole")),
      bottom: num(val("#m-fr_bottom")),
      halfBody: num(val("#m-fr_halfBody")),
      gher: num(val("#m-fr_gher"))
    };
    if (!itemsList.length) Object.assign(primaryMeas, frMeas);

    const frQty = Math.max(1, num(val("#fr_qty")) || 1);
    const frRate = num(val("#fr_rate")) || 0;
    const frTotal = frRate > 0 ? frRate * frQty : 0;

    itemsList.push({
      name: "ফ্রক/গাউন",
      type: "frock_gown",
      quantity: frQty,
      rate: frRate,
      total: frTotal,
      fabric: val("#fabric"),
      options: { sleeveStyle, pleat, fasten, belt, inner, lace },
      styleNote: val("#fr_styleNote").trim(),
      measurements: frMeas
    });
  }

  // ১২. লেহেঙ্গা
  if (hasLehenga) {
    const cut = val("#lh_cut");
    const fasten = val("#lh_fasten");
    const cancan = form.querySelector("#lh_cancan")?.checked || false;

    const lhMeas = {
      bLength: num(val("#m-lh_blength")),
      chest: num(val("#m-lh_bchest")),
      bWaist: num(val("#m-lh_bwaist")),
      shoulder: num(val("#m-lh_shoulder")),
      armhole: num(val("#m-lh_armhole")),
      skLength: num(val("#m-lh_sklength")),
      skWaist: num(val("#m-lh_skwaist")),
      skGher: num(val("#m-lh_skgher"))
    };
    if (!itemsList.length) Object.assign(primaryMeas, lhMeas);

    const lhQty = Math.max(1, num(val("#lh_qty")) || 1);
    const lhRate = num(val("#lh_rate")) || 0;
    const lhTotal = lhRate > 0 ? lhRate * lhQty : 0;

    itemsList.push({
      name: "লেহেঙ্গা",
      type: "lehenga",
      quantity: lhQty,
      rate: lhRate,
      total: lhTotal,
      fabric: val("#fabric"),
      options: { cut, fasten, cancan },
      styleNote: val("#lh_styleNote").trim(),
      measurements: lhMeas
    });
  }

  // ১৩. অন্যান্য পোশাক / কাস্টম প্রোডাক্ট
  if (hasOther) {
    const customName = val("#ot_customName").trim() || "অন্যান্য";
    const category = val("#ot_category");

    const otMeas = {
      length: num(val("#m-ot_length")),
      chest: num(val("#m-ot_chest")),
      waist: num(val("#m-ot_waist")),
      hip: num(val("#m-ot_hip")),
      shoulder: num(val("#m-ot_shoulder")),
      sleeve: num(val("#m-ot_sleeve")),
      bottom: num(val("#m-ot_bottom")),
      gher: num(val("#m-ot_gher"))
    };
    if (!itemsList.length) Object.assign(primaryMeas, otMeas);

    const otQty = Math.max(1, num(val("#ot_qty")) || 1);
    const otRate = num(val("#ot_rate")) || 0;
    const otTotal = otRate > 0 ? otRate * otQty : 0;

    itemsList.push({
      name: customName,
      type: "other",
      quantity: otQty,
      rate: otRate,
      total: otTotal,
      fabric: val("#fabric"),
      options: { category },
      styleNote: val("#ot_styleNote").trim(),
      measurements: otMeas
    });
  }

  // কোনো কারণে itemsList খালি থাকলে কিন্তু টেক্সট ফিল্ডে কিছু থাকলে ফলব্যাক
  if (!itemsList.length && val("#items").trim()) {
    itemsList.push({
      name: val("#items").trim(),
      type: "other",
      quantity: 1,
      rate: 0,
      total: 0,
      fabric: val("#fabric"),
      options: {},
      styleNote: "",
      measurements: primaryMeas
    });
  }

  const displayItems = itemsList.filter((i) => !i.isComboPart);
  const itemsSummary = displayItems.map((i) => {
    const n = String(i.name || "");
    const pt = String(i.pieceType || "");
    const skipSuffix = !pt || n.includes(pt) ||
      ((pt === "৩ পিস" || pt === "৩পিস") && /থ্রি[\s-]*পিস/.test(n)) ||
      ((pt === "২ পিস" || pt === "২পিস") && /টু[\s-]*পিস/.test(n));
    return (i.quantity > 1 ? `${toBn(i.quantity)}টি ` : "") + n + (skipSuffix ? "" : ` (${pt})`);
  }).filter(Boolean).join(" + ") || val("#items").trim() || "পোশাক";

  const sumAllItemsTotal = itemsList.reduce((acc, it) => acc + (num(it.total) || 0), 0);
  const sumAllItemsQty = displayItems.reduce((acc, it) => acc + (num(it.quantity) || 1), 0);

  let totalAmount = num(val("#total"));
  const enteredQty = Math.max(1, sumAllItemsQty || num(val("#orderQty")) || 1);
  const enteredRate = num(val("#orderRate"));

  if (totalAmount <= 0) {
    if (sumAllItemsTotal > 0) totalAmount = sumAllItemsTotal;
    else if (enteredRate > 0) totalAmount = enteredRate * enteredQty;
  }

  // If single billable item and user didn't enter item rate, assign total to that item
  if (itemsList.length === 1 && totalAmount > 0 && !itemsList[0].total) {
    itemsList[0].total = totalAmount;
    itemsList[0].rate = Math.round(totalAmount / (itemsList[0].quantity || 1));
  } else if (itemsList.length === 2 && hasKamiz && hasPajama && totalAmount > 0 && !itemsList[0].total) {
    itemsList[0].total = totalAmount;
    itemsList[0].rate = Math.round(totalAmount / (itemsList[0].quantity || 1));
  }

  const calcRate = enteredRate || (totalAmount && enteredQty > 1 ? Math.round(totalAmount / enteredQty) : (totalAmount || 0));
  const totalQty = enteredQty;
  const currentOperator = getCurrentUser();

  return {
    id: order?.id || "",
    orderNo: num(val("#orderNo")) || order?.orderNo || 0,
    customerId: order?.customerId || "",
    customerName: val("#customerName").trim(),
    customerPhone: normalizePhone(val("#customerPhone")),
    items: itemsSummary,
    pieceType: kamizPieceType || order?.pieceType || "",
    itemsList,
    quantity: totalQty,
    rate: calcRate,
    fabric: val("#fabric"),
    styleNote: itemsList.map((i) => i.styleNote).filter(Boolean).join(" | "),
    measurements: primaryMeas,
    total: totalAmount,
    advance: num(val("#advance")),
    discount: num(val("#discount")),
    status: val("#status") || "pending",
    orderDate: val("#orderDate") || new Date().toISOString(),
    deliveryDate: val("#deliveryDate") || null,
    deliverTo: val("#deliverTo").trim(),
    operatorId: currentOperator.userId || currentOperator.id || "101",
    operatorName: currentOperator.name || order?.createdByStaffName || "কাউন্টার",
    operatorRole: currentOperator.role || order?.createdBy?.role || "staff",
    createdByStaffName: currentOperator.name || order?.createdByStaffName || "কাউন্টার",
    familyMember: val("#familyGroupId").trim() ? ((val("#familyMember").trim() === "নিজের" || val("#familyMember").trim() === "নিজের/মা") ? "স্ত্রী" : (val("#familyMember").trim() || "স্ত্রী")) : "",
    familyGroupId: val("#familyGroupId").trim(),
    history: order?.history || []
  };
}

function validate(p, form) {
  if (p.orderNo && p.orderNo < 0) {
    form.querySelector("#f-orderNo")?.classList.add("has-error");
    const el = form.querySelector("#orderNo");
    el?.focus();
    el?.scrollIntoView({ behavior: "smooth", block: "center" });
    return "সঠিক অর্ডার নম্বর লিখুন।";
  }
  // মোবাইল নম্বর অবশ্যই ১১ ডিজিটের হতে হবে (কম বা বেশি নয়)
  if (!p.customerPhone || !/^\d{11}$/.test(p.customerPhone)) {
    form.querySelector("#f-phone")?.classList.add("has-error");
    const el = form.querySelector("#customerPhone");
    el?.focus();
    el?.scrollIntoView({ behavior: "smooth", block: "center" });
    return "মোবাইল নম্বর অবশ্যই ১১ ডিজিটের হতে হবে (যেমন ০১৭১২৩৪৫৬৭৮)।";
  }
  if (!p.customerName || !p.customerName.trim()) {
    form.querySelector("#f-name")?.classList.add("has-error");
    const el = form.querySelector("#customerName");
    el?.focus();
    el?.scrollIntoView({ behavior: "smooth", block: "center" });
    return "কাস্টমারের নাম লিখুন।";
  }
  if (!p.items) {
    return "অন্তত একটি পোশাক সিলেক্ট করুন।";
  }
  if (p.total <= 0) {
    form.querySelector("#f-total")?.classList.add("has-error");
    const el = form.querySelector("#total");
    el?.focus();
    el?.scrollIntoView({ behavior: "smooth", block: "center" });
    return "মোট টাকা লিখুন (০ এর বেশি)।";
  }
  if (p.advance > p.total) {
    const el = form.querySelector("#advance");
    el?.focus();
    el?.scrollIntoView({ behavior: "smooth", block: "center" });
    return "অগ্রিম টাকা মোট টাকার চেয়ে বেশি হতে পারে না।";
  }
  return "";
}
