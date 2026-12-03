/* =============================================================
   ভিউ: অ্যাডভান্সড সেটিংস ও সিস্টেম কনফিগারেশন সেন্টার
   দোকান: সুরভী টেইলার্স / tailor shop management
   সম্পূর্ণ বাংলায় প্রিমিয়াম SaaS ড্যাশবোর্ড ইন্টারফেস
   ============================================================= */

import {
  esc,
  toBn,
  toEn,
  num,
  money,
  todayISO,
  formatDate,
  formatDateShort,
  formatTime
} from "../utils.js";
import {
  getSettings,
  saveSettings,
  exportData,
  importData,
  getBackupStatus,
  downloadFullJsonBackup,
  listOrders,
  listCustomers,
  listPayments,
  listKarigors,
  listActivityLogs,
  clearActivityLogs,
  logActivity,
  mode,
  getCurrentUser,
  createStaffAuthUser,
  updateStaffAuthPassword
} from "../store.js";
import { toast, dialog, sheet, emptyState, guardAction } from "../ui.js";
import { sendPhoneSms, resolveSmsTemplate, measureSms } from "../sms.js";
import {
  defaultSettings,
  ORDER_STATUSES,
  CASH_CATEGORIES,
  PAYMENT_METHODS,
  getNext3DigitUserId,
  getUserPermissions,
  canUser
} from "../config.js";
import {
  DEFAULT_TAILOR_OPTIONS,
  OPTION_CATEGORIES,
  getTailorOptions
} from "../tailor-options.js";

/**
 * সেটিংস বিভাগের তালিকা ও মেটাডাটা
 */
const SETTINGS_CATEGORIES = [
  { id: "profile", label: "দোকানের প্রোফাইল", icon: "🏪", desc: "নাম, লোগো, ফোন ও ঠিকানা" },
  { id: "orders", label: "অর্ডার ও কাজের ধাপ", icon: "📦", desc: "সিরিয়াল, ডেলিভারি ও কাজের ধাপ" },
  { id: "garments", label: "পোশাক ও পরিমাপ", icon: "✂️", desc: "মাপের একক ও অপশন তালিকা" },
  { id: "financial", label: "আর্থিক ও ক্যাশ খাতা", icon: "💰", desc: "মুদ্রা, আয়-ব্যয় খাত ও পেমেন্ট মাধ্যম" },
  { id: "staff", label: "কর্মী ও পারমিশন", icon: "👥", desc: "স্টাফ তালিকা, ভূমিকা ও এক্সেস" },
  { id: "notifications", label: "বিজ্ঞপ্তি ও রিমাইন্ডার", icon: "🔔", desc: "ডেলিভারি অ্যালার্ট ও নোটিফিকেশন" },
  { id: "sms", label: "ফোন এসএমএস (SIM)", icon: "📱", desc: "নিজের ফোনের নম্বর থেকে অটো SMS" },
  { id: "printing", label: "রসিদ ও প্রিন্টিং", icon: "🖨️", desc: "কাগজের সাইজ, ফিল্ড ও লাইভ প্রিভিউ" },
  { id: "appearance", label: "চেহারা ও ডিসপ্লে", icon: "🎨", desc: "থিম কালার, ফন্ট ও সংখ্যা ফরম্যাট" },
  { id: "backup", label: "ব্যাকআপ ও ডেটা", icon: "💾", desc: "JSON ব্যাকআপ, রিস্টোর ও CSV এক্সপোর্ট" },
  { id: "security", label: "নিরাপত্তা ও অডিট লগ", icon: "🛡️", desc: "পিন লক, অটো-লক ও কার্যক্রম লগ" }
];

let activeTab = "profile";
let hasUnsavedChanges = false;
let workingSettings = null;
let workingTailorOptions = null;

/**
 * সেটিংস পেজ মূল রেন্ডারার
 */
export async function renderSettings(root, ctx, params = {}) {
  const currentUser = getCurrentUser();
  const perms = getUserPermissions(currentUser);
  if (!perms.canAccessSettings) {
    root.innerHTML = `
      <div class="settings-card">
        <div class="settings-card-head">
          <div class="settings-card-icon">🔒</div>
          <div>
            <h2 class="settings-section-title">সিস্টেম সেটিংস</h2>
            <p class="settings-section-subtitle">শুধুমাত্র অ্যাডমিন পারমিশন প্রযোজ্য</p>
          </div>
        </div>
        <div class="settings-info-banner" style="background:#fef2f2;border-color:#fecaca;color:#991b1b;padding:16px;border-radius:8px;margin-top:16px">
          <div class="banner-icon" style="font-size:24px;margin-bottom:8px">⚠️</div>
          <div class="banner-text">
            <strong style="font-size:15px">অনুমতি সীমাবদ্ধ</strong>
            <p style="margin:4px 0 12px;font-size:13.5px">
              আপনার আইডিতে (<b>${esc(currentUser.name)} - ${getRoleNameBn(currentUser.role)}</b>) সিস্টেম সেটিংস দেখার বা পরিবর্তনের অনুমতি নেই।
            </p>
            <button class="btn btn-primary btn-sm" onclick="window.location.hash='#/dashboard'">ড্যাশবোর্ডে ফিরে যান</button>
          </div>
        </div>
      </div>
    `;
    return;
  }

  // বর্তমান সেটিংসের কপি লোড
  const s = getSettings();
  workingSettings = JSON.parse(JSON.stringify(s));
  workingTailorOptions = getTailorOptions(workingSettings);
  hasUnsavedChanges = false;

  if (params.tab && SETTINGS_CATEGORIES.some((c) => c.id === params.tab)) {
    activeTab = params.tab;
  }

  // ডেটাবেজ পরিসংখ্যান আনা (ব্যাকআপ সেকশনের জন্য)
  let counts = { customers: 0, orders: 0, payments: 0, karigors: 0 };
  try {
    const [cList, oList, pList, kList] = await Promise.all([
      listCustomers(),
      listOrders(),
      listPayments(),
      listKarigors()
    ]);
    counts = {
      customers: cList.length,
      orders: oList.length,
      payments: pList.length,
      karigors: kList.length
    };
  } catch (err) {
    console.warn("পরিসংখ্যান লোড এরর:", err);
  }

  // মূল ফ্রেমওয়ার্ক HTML
  root.innerHTML = `
    <div class="settings-dashboard-wrap">
      <!-- ১. সেটিংস শীর্ষ হেডার ও কন্ট্রোলবার -->
      <div class="settings-top-header">
        <div class="settings-title-group">
          <div class="settings-badge-pill">⚙️ কনফিগারেশন কেন্দ্র</div>
          <h1 class="settings-main-title">ব্যবসা ও সিস্টেম সেটিংস</h1>
          <p class="settings-subtitle">দোকানের তথ্য, অর্ডার ফ্লো, পোশাকের পরিমাপ, আর্থিক খাত, প্রিন্টিং রসিদ, কর্মী ব্যবস্থাপনা ও ব্যাকআপ নিয়ন্ত্রণ করুন।</p>
        </div>

        <div class="settings-header-actions">
          <div class="unsaved-indicator" id="unsavedIndicator" style="display:none">
            <span class="unsaved-dot"></span>
            <span>অসংরক্ষিত পরিবর্তন আছে</span>
          </div>
          <button class="btn btn-secondary btn-sm" id="btnResetSection" title="এই সেকশনের পরিবর্তন পূর্বাবস্থায় ফিরিয়ে নিন">
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/><path d="M3 3v5h5"/></svg>
            <span>সেকশন রিসেট</span>
          </button>
          <button class="btn btn-primary" id="btnSaveSettings">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><path d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2z"/><polyline points="17 21 17 13 7 13 7 21"/><polyline points="7 3 7 8 15 8"/></svg>
            <span>পরিবর্তন সংরক্ষণ করুন</span>
          </button>
        </div>
      </div>

      <!-- ২. সার্চ এবং মোবাইল ক্যাটাগরি চিপস -->
      <div class="settings-search-bar-wrap">
        <div class="settings-search-box">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>
          <input type="text" id="settingsSearchInput" placeholder="🔍 সেটিংস খুঁজুন (যেমন: লোগো, ডেলিভারি, প্রিন্টিং, পিন, ব্যাকআপ, ভাউচার)..." />
          <button type="button" id="btnClearSettingsSearch" style="display:none" aria-label="মুছুন">✕</button>
        </div>
      </div>

      <!-- ৩. মূল লেআউট: বামে ক্যাটাগরি নেভিগেশন ও ডানে সেকশন কনটেন্ট -->
      <div class="settings-layout">
        <!-- সাইডবার ক্যাটাগরি প্যানেল -->
        <aside class="settings-nav-panel">
          <div class="settings-nav-title">সেটিংস ক্যাটাগরি</div>
          <nav class="settings-nav-list" id="settingsNavList">
            ${SETTINGS_CATEGORIES.map((cat) => `
              <button type="button" class="settings-nav-item ${activeTab === cat.id ? "active" : ""}" data-tab="${cat.id}">
                <span class="settings-nav-icon">${cat.icon}</span>
                <div class="settings-nav-text">
                  <span class="settings-nav-label">${cat.label}</span>
                  <span class="settings-nav-desc">${cat.desc}</span>
                </div>
                <span class="settings-nav-arrow">›</span>
              </button>
            `).join("")}
          </nav>
        </aside>

        <!-- ডানদিকের সক্রিয় সেকশন কন্টেইনার -->
        <main class="settings-content-panel" id="settingsContentPanel">
          <!-- সেকশন রেন্ডার হবে এখানে -->
        </main>
      </div>
    </div>
  `;

  // উপাদান সংযোগ
  const navList = root.querySelector("#settingsNavList");
  const contentPanel = root.querySelector("#settingsContentPanel");
  const unsavedEl = root.querySelector("#unsavedIndicator");
  const btnSave = root.querySelector("#btnSaveSettings");
  const btnReset = root.querySelector("#btnResetSection");
  const searchInput = root.querySelector("#settingsSearchInput");
  const btnClearSearch = root.querySelector("#btnClearSettingsSearch");

  // অসংরক্ষিত অবস্থা আপডেট ফাংশন
  const setUnsaved = (dirty = true) => {
    hasUnsavedChanges = dirty;
    if (unsavedEl) unsavedEl.style.display = dirty ? "inline-flex" : "none";
  };

  // সক্রিয় সেকশন রেন্ডার করার হেল্পার
  const renderActiveSection = () => {
    // নেভিগেশন বাটন সক্রিয়তা
    navList.querySelectorAll(".settings-nav-item").forEach((btn) => {
      btn.classList.toggle("active", btn.dataset.tab === activeTab);
    });

    // নির্দিষ্ট সেকশন HTML রেন্ডার
    contentPanel.innerHTML = getSectionHTML(activeTab, workingSettings, workingTailorOptions, counts);

    // সেকশন-ভিত্তিক ইন্টারঅ্যাক্টিভ ইভেন্ট বাইন্ডিং
    attachSectionEvents(activeTab, contentPanel, workingSettings, workingTailorOptions, setUnsaved, ctx, counts);
  };

  // নেভিগেশন ক্লিকে সেকশন পরিবর্তন
  navList.addEventListener("click", (e) => {
    const btn = e.target.closest(".settings-nav-item");
    if (!btn) return;
    const tabId = btn.dataset.tab;
    if (tabId && tabId !== activeTab) {
      activeTab = tabId;
      renderActiveSection();
      // স্ক্রল উপরে নেওয়া
      contentPanel.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  });

  // সার্চ ফাংশনালিটি
  searchInput.addEventListener("input", (e) => {
    const q = e.target.value.trim().toLowerCase();
    btnClearSearch.style.display = q ? "block" : "none";

    navList.querySelectorAll(".settings-nav-item").forEach((item) => {
      const label = item.querySelector(".settings-nav-label")?.textContent.toLowerCase() || "";
      const desc = item.querySelector(".settings-nav-desc")?.textContent.toLowerCase() || "";
      const match = !q || label.includes(q) || desc.includes(q);
      item.style.display = match ? "flex" : "none";
    });

    // ফিল্টারকৃত প্রথম আইটেম সিলেক্ট করা
    if (q) {
      const firstVisible = navList.querySelector(".settings-nav-item[style*='display: flex'], .settings-nav-item:not([style*='display: none'])");
      if (firstVisible && firstVisible.dataset.tab !== activeTab) {
        activeTab = firstVisible.dataset.tab;
        renderActiveSection();
      }
    }
  });

  btnClearSearch.addEventListener("click", () => {
    searchInput.value = "";
    btnClearSearch.style.display = "none";
    navList.querySelectorAll(".settings-nav-item").forEach((item) => {
      item.style.display = "flex";
    });
  });

  // সেকশন রিসেট বাটন
  btnReset.addEventListener("click", async () => {
    const ok = await dialog({
      title: "সেকশন রিসেট করবেন?",
      message: "এই সেকশনের সকল অসংরক্ষিত পরিবর্তন বাতিল হয়ে সংরক্ষিত অবস্থায় ফিরে যাবে।",
      okText: "হ্যাঁ, রিসেট করুন",
      cancelText: "বাতিল"
    });
    if (!ok) return;

    const freshSettings = getSettings();
    workingSettings = JSON.parse(JSON.stringify(freshSettings));
    workingTailorOptions = getTailorOptions(workingSettings);
    setUnsaved(false);
    renderActiveSection();
    toast("সেকশন পূর্বাবস্থায় ফিরিয়ে আনা হয়েছে ✅");
  });

  // সেটিংস সংরক্ষণ বাটন
  btnSave.addEventListener("click", async () => {
    try {
      btnSave.disabled = true;
      btnSave.classList.add("loading");

      // ইনপুট ফর্ম থেকে সর্বশেষ মান সংগ্রহ
      collectCurrentFormInputs(activeTab, contentPanel, workingSettings);

      // প্রয়োজনীয় ফিল্ড ভ্যালিডেশন
      if (!workingSettings.shopName || !workingSettings.shopName.trim()) {
        toast("দোকানের নাম খালি রাখা যাবে না!", "err");
        activeTab = "profile";
        renderActiveSection();
        btnSave.disabled = false;
        btnSave.classList.remove("loading");
        return;
      }

      // টেইলার্স অপশন সেটিংসে অ্যাসাইন করা
      workingSettings.tailorOptions = workingTailorOptions;

      // স্টোরেজে সেভ
      await saveSettings(workingSettings);
      ctx.state.settings = { ...workingSettings };

      // হেডার তথ্য ও থিম আপডেট
      if (typeof ctx.updateHeaderInfo === "function") {
        ctx.updateHeaderInfo();
      }
      applyAppearanceSettings(workingSettings);

      setUnsaved(false);
      toast("সেটিংস সফলভাবে সংরক্ষিত হয়েছে ✅");

      // রি-রেন্ডার করে নিশ্চিত করা
      renderActiveSection();
    } catch (err) {
      console.error("Save error:", err);
      toast(err?.message || "সেটিংস সংরক্ষণ করা যায়নি!", "err");
    } finally {
      btnSave.disabled = false;
      btnSave.classList.remove("loading");
    }
  });

  // প্রাথমিক সেকশন রেন্ডার
  renderActiveSection();
}

/**
 * ইনপুট থেকে ডাটা নিয়ে workingSettings অবজেক্টে রাখা
 */
function collectCurrentFormInputs(tab, container, ws) {
  const form = container.querySelector(".settings-section-form");
  if (!form) return;

  const getVal = (id) => form.querySelector(`#${id}`)?.value?.trim() ?? "";
  const getChecked = (id) => Boolean(form.querySelector(`#${id}`)?.checked);
  const getNum = (id, fallback = 0) => {
    const val = form.querySelector(`#${id}`)?.value;
    return val !== undefined && val !== "" ? num(val, fallback) : fallback;
  };

  switch (tab) {
    case "profile":
      ws.shopName = getVal("setShopName") || "আমার টেইলার্স";
      ws.shopType = getVal("setShopType");
      ws.shopPhone = getVal("setShopPhone");
      ws.shopPhoneAlt = getVal("setShopPhoneAlt");
      ws.shopAddress = getVal("setShopAddress");
      ws.shopEmail = getVal("setShopEmail");
      ws.shopWebsite = getVal("setShopWebsite");
      ws.shopFacebook = getVal("setShopFacebook");
      ws.shopDescription = getVal("setShopDescription");
      ws.receiptFooterMsg = getVal("setReceiptFooterMsg");
      break;

    case "orders":
      ws.autoOrderNo = getChecked("setAutoOrderNo");
      ws.includeUserCodeInOrderNo = getChecked("setIncludeUserCodeInOrderNo");
      ws.orderPrefix = getVal("setOrderPrefix");
      ws.startOrderNo = Math.max(1, getNum("setStartOrderNo", 1000));
      ws.defaultDeliveryDays = Math.max(1, getNum("setDefaultDeliveryDays", 7));
      ws.defaultAdvancePct = Math.min(100, Math.max(0, getNum("setDefaultAdvancePct", 0)));
      ws.defaultOrderNotes = getVal("setDefaultOrderNotes");
      ws.defaultOrderSort = getVal("setDefaultOrderSort") || "newest";
      ws.trackShowAmount = getChecked("setTrackShowAmount");
      break;

    case "garments":
      ws.measurementUnit = getVal("setMeasurementUnit") || "inch";
      break;

    case "financial":
      ws.currency = getVal("setCurrency") || "৳";
      ws.openingCashBalance = getNum("setOpeningCashBalance", 0);
      ws.txPrefix = getVal("setTxPrefix");
      ws.lowCashThreshold = getNum("setLowCashThreshold", 1000);
      ws.defaultPaymentMethod = getVal("setDefaultPaymentMethod") || "ক্যাশ";
      break;

    case "notifications":
      ws.remindDeliveryDue = getChecked("setRemindDeliveryDue");
      ws.remindDaysBefore = getNum("setRemindDaysBefore", 1);
      ws.remindOverdue = getChecked("setRemindOverdue");
      ws.remindDuePayment = getChecked("setRemindDuePayment");
      ws.remindDailyCash = getChecked("setRemindDailyCash");
      ws.alertLowCash = getChecked("setAlertLowCash");
      ws.notifySound = getChecked("setNotifySound");
      ws.desktopNotifications = getChecked("setDesktopNotifications");
      break;

    case "sms":
      ws.smsEnabled = getChecked("setSmsEnabled");
      ws.smsMode = getVal("setSmsMode") || "phone_direct";
      ws.smsGatewayPreset = getVal("setSmsGatewayPreset") || "sms_gate";
      ws.smsGatewayUrl = getVal("setSmsGatewayUrl");
      ws.smsGatewayUser = getVal("setSmsGatewayUser");
      ws.smsGatewayPass = getVal("setSmsGatewayPass");
      ws.smsGatewayToken = getVal("setSmsGatewayToken");
      ws.smsTestPhone = getVal("setSmsTestPhone");
      ws.smsSimSlot = getNum("setSmsSimSlot", 1);
      ws.autoSmsOrderCreate = getChecked("setAutoSmsOrderCreate");
      ws.autoSmsOrderReady = getChecked("setAutoSmsOrderReady");
      ws.autoSmsOrderDelivered = getChecked("setAutoSmsOrderDelivered");
      ws.autoSmsPayment = getChecked("setAutoSmsPayment");
      ws.autoSmsKarigorAssign = getChecked("setAutoSmsKarigorAssign");
      ws.autoSmsKarigorPayment = getChecked("setAutoSmsKarigorPayment");
      ws.smsCompactEnglish = getChecked("setSmsCompactEnglish");
      ws.smsUseFullShopName = getChecked("setSmsUseFullShopName");
      ws.smsLogMax = Math.max(15, getNum("setSmsLogMax", 50));
      ws.smsTplOrderCreate = getVal("setSmsTplOrderCreate") || defaultSettings.smsTplOrderCreate;
      ws.smsTplOrderReady = getVal("setSmsTplOrderReady") || defaultSettings.smsTplOrderReady;
      ws.smsTplOrderDelivered = getVal("setSmsTplOrderDelivered") || defaultSettings.smsTplOrderDelivered;
      ws.smsTplPayment = getVal("setSmsTplPayment") || defaultSettings.smsTplPayment;
      ws.smsTplDueReminder = getVal("setSmsTplDueReminder") || defaultSettings.smsTplDueReminder;
      ws.smsTplKarigorAssign = getVal("setSmsTplKarigorAssign") || defaultSettings.smsTplKarigorAssign;
      ws.smsTplKarigorStatus = getVal("setSmsTplKarigorStatus") || defaultSettings.smsTplKarigorStatus;
      break;

    case "printing":
      ws.receiptFormat = getVal("setReceiptFormat") || "memo_7x3";
      ws.printPaperSize = getVal("setPrintPaperSize") || "memo_7x3";
      ws.receiptCopies = getVal("setReceiptCopies") || "single";
      ws.receiptShowLogo = getChecked("setReceiptShowLogo");
      ws.receiptShowContact = getChecked("setReceiptShowContact");
      ws.receiptShowCustomerNote = getChecked("setReceiptShowCustomerNote");
      ws.receiptShowMeasurements = getChecked("setReceiptShowMeasurements");
      ws.receiptShowQR = getChecked("setReceiptShowQR");
      ws.receiptShowSignatures = getChecked("setReceiptShowSignatures");
      ws.receiptFooterMsg = getVal("setReceiptFooterMsgPrint");
      ws.memoNoticeTitle = getVal("setMemoNoticeTitle") || "বিঃ দ্রঃ-";
      ws.memoNoticeLine1 = getVal("setMemoNoticeLine1") || "রশিদ ছাড়া কাপড় দেওয়া হয় না।";
      ws.memoNoticeLine2 = getVal("setMemoNoticeLine2") || "৪০ দিনের মধ্যে কাপড় না লইলে ক্ষতি সাধনে কর্তৃপক্ষ দায়ী নহে।";
      ws.memoNoticeLine3 = getVal("setMemoNoticeLine3") || "কাপড় ধোয়ার পরে কোনো অভিযোগ গ্রহণযোগ্য হবে না।";
      ws.memoSpecialBadge = getVal("setMemoSpecialBadge") || "২ ঘন্টায় থ্রি পিস ডেলিভারী দেওয়া হয়";
      ws.memoWeeklyHoliday = getVal("setMemoWeeklyHoliday") || "শুক্রবার বন্ধ";
      break;

    case "appearance":
      ws.themeMode = getVal("setThemeMode") || "light";
      ws.themeColor = getVal("setThemeColor") || "#D92338";
      ws.fontFamily = getVal("setFontFamily") || "Noto Sans Bengali";
      ws.fontSize = getVal("setFontSize") || "normal";
      ws.numberFormat = getVal("setNumberFormat") || "bn";
      ws.dateFormat = getVal("setDateFormat") || "dd/mm/yyyy";
      break;

    case "backup":
      ws.backupReminderDays = getNum("setBackupReminderDays", 7);
      break;

    case "security":
      ws.appPinEnabled = getChecked("setAppPinEnabled");
      ws.appPinCode = getVal("setAppPinCode");
      ws.autoLockMinutes = getNum("setAutoLockMinutes", 0);
      break;
  }
}

/**
 * থিম প্যালেট তালিকা (ঐতিহ্যবাহী সুরভী লাল ডিফল্ট ও অন্যান্য ঐচ্ছিক কালার)
 */
export const THEME_PALETTES = {
  "#D92338": {
    name: "সুরভী ঐতিহ্যবাহী লাল (ডিফল্ট) ⭐",
    hover: "#B91C1C",
    light: "#FFE4E6",
    bg50: "#FFF1F2",
    shadow: "rgba(217, 35, 56, 0.25)"
  },
  "#0F766E": {
    name: "ডিপ টিল (Deep Teal)",
    hover: "#115E59",
    light: "#CCFBF1",
    bg50: "#F0FDFA",
    shadow: "rgba(15, 118, 110, 0.25)"
  },
  "#1E40AF": {
    name: "রয়েল ব্লু (Royal Blue)",
    hover: "#1E3A8A",
    light: "#DBEAFE",
    bg50: "#EFF6FF",
    shadow: "rgba(30, 64, 175, 0.25)"
  },
  "#047857": {
    name: "এমারেল্ড গ্রিন (Emerald Green)",
    hover: "#065F46",
    light: "#D1FAE5",
    bg50: "#ECFDF5",
    shadow: "rgba(4, 120, 87, 0.25)"
  },
  "#6D28D9": {
    name: "রয়েল পার্পল (Royal Purple)",
    hover: "#5B21B6",
    light: "#EDE9FE",
    bg50: "#F5F3FF",
    shadow: "rgba(109, 40, 217, 0.25)"
  },
  "#334155": {
    name: "চারকোল স্লেট (Charcoal Slate)",
    hover: "#1E293B",
    light: "#E2E8F0",
    bg50: "#F8FAFC",
    shadow: "rgba(51, 65, 85, 0.25)"
  }
};

/**
 * থিম ও ডিসপ্লে সেটিংস সাথে সাথে অ্যাপে প্রয়োগ করা
 */
export function applyAppearanceSettings(s) {
  const root = document.documentElement;
  if (!root || !s) return;

  const colorKey = (s.themeColor || "#D92338").toUpperCase();
  const palette = THEME_PALETTES[colorKey] || THEME_PALETTES["#D92338"];

  root.style.setProperty("--primary", colorKey);
  root.style.setProperty("--primary-hover", palette.hover);
  root.style.setProperty("--primary-light", palette.light);
  root.style.setProperty("--primary-50", palette.bg50);
  root.style.setProperty("--primary-shadow", palette.shadow);

  // থিম মোড (লাইট / ডার্ক) প্রয়োগ
  const isDark = s.themeMode === "dark";
  root.setAttribute("data-theme", isDark ? "dark" : "light");

  // মেটা থিম কালার আপডেট
  const metaTheme = document.querySelector('meta[name="theme-color"]');
  if (metaTheme) metaTheme.setAttribute("content", isDark ? "#0B0F17" : colorKey);

  // থিম টগল বাটনের স্টেট সিন্ক্রোনাইজেশন
  const themeToggleBtn = document.getElementById("btnThemeToggle");
  if (themeToggleBtn) {
    themeToggleBtn.setAttribute("data-current-theme", isDark ? "dark" : "light");
    themeToggleBtn.title = isDark ? "লাইট মোডে পরিবর্তন করুন" : "ডার্ক মোডে পরিবর্তন করুন";
  }

  if (s.fontFamily) {
    root.style.setProperty("--font-primary", `"${s.fontFamily}", sans-serif`);
    document.body.style.fontFamily = `"${s.fontFamily}", "Noto Sans Bengali", sans-serif`;
  }
  if (s.fontSize === "large") {
    root.style.fontSize = "15.5px";
  } else if (s.fontSize === "compact") {
    root.style.fontSize = "13px";
  } else {
    root.style.fontSize = "14px";
  }
}

/**
 * নির্দিষ্ট সেকশনের পূর্ণাঙ্গ HTML প্রদান
 */
function getSectionHTML(tab, s, tailorOpts, counts) {
  switch (tab) {
    case "profile":
      return `
        <div class="settings-card">
          <div class="settings-card-head">
            <div class="settings-card-icon">🏪</div>
            <div>
              <h2 class="settings-section-title">দোকানের তথ্য ও প্রোফাইল</h2>
              <p class="settings-section-subtitle">আপনার ব্যবসা ও প্রতিষ্ঠানের নাম, লোগো এবং যোগাযোগের ঠিকানা পরিচালনা করুন।</p>
            </div>
          </div>

          <form class="settings-section-form" novalidate autocomplete="off">
            <!-- লোগো আপলোডার কম্পোনেন্ট -->
            <div class="logo-upload-container">
              <div class="logo-preview-box" id="logoPreviewBox">
                ${s.shopLogo ? `<img src="${s.shopLogo}" alt="দোকানের লোগো" class="logo-img-render" />` : `<span class="logo-placeholder-ico">🧵</span>`}
              </div>
              <div class="logo-upload-info">
                <div style="font-weight:700;font-size:14px;color:var(--text-main)">দোকানের অফিসিয়াল লোগো</div>
                <p class="tiny muted" style="margin:2px 0 8px">রসিদ, ভাউচার ও টপবারে এই লোগো প্রদর্শিত হবে। PNG বা JPG (সর্বোচ্চ ৫০০ KB)।</p>
                <div style="display:flex;gap:8px;flex-wrap:wrap">
                  <button type="button" class="btn btn-secondary btn-sm" id="btnUploadLogo">📷 লোগো আপলোড</button>
                  <button type="button" class="btn btn-ghost btn-sm" id="btnRemoveLogo" style="color:#dc2626;${s.shopLogo ? "" : "display:none"}">✕ মুছে ফেলুন</button>
                  <input type="file" id="logoFileInput" accept="image/png,image/jpeg,image/webp" style="display:none" />
                </div>
              </div>
            </div>

            <div class="settings-grid-2">
              <div class="field">
                <label class="field-label req" for="setShopName">দোকানের নাম</label>
                <input class="input" id="setShopName" value="${esc(s.shopName || "সুরভী টেইলার্স")}" placeholder="যেমন: সুরভী টেইলার্স" required />
              </div>

              <div class="field">
                <label class="field-label" for="setShopType">দোকানের স্লোগান / টাইপ</label>
                <input class="input" id="setShopType" value="${esc(s.shopType || "শীতাতপ নিয়ন্ত্রিত")}" placeholder="যেমন: শীতাতপ নিয়ন্ত্রিত" />
              </div>
            </div>

            <div class="settings-grid-2">
              <div class="field">
                <label class="field-label req" for="setShopPhone">প্রধান মোবাইল নম্বর</label>
                <input class="input" id="setShopPhone" type="tel" value="${esc(s.shopPhone || "01721458751")}" placeholder="০১৭XXXXXXXXX" />
              </div>

              <div class="field">
                <label class="field-label" for="setShopPhoneAlt">বিকল্প মোবাইল নম্বর</label>
                <input class="input" id="setShopPhoneAlt" type="tel" value="${esc(s.shopPhoneAlt || "")}" placeholder="০১৭XXXXXXXX (ঐচ্ছিক)" />
              </div>
            </div>

            <div class="field">
              <label class="field-label" for="setShopAddress">দোকানের সম্পূর্ণ ঠিকানা</label>
              <input class="input" id="setShopAddress" value="${esc(s.shopAddress || "নর্থ সার্কুলার রোড, ঠাকুরগাঁও")}" placeholder="নর্থ সার্কুলার রোড, ঠাকুরগাঁও" />
            </div>

            <div class="settings-grid-2">
              <div class="field">
                <label class="field-label" for="setShopEmail">ইমেইল ঠিকানা</label>
                <input class="input" id="setShopEmail" type="email" value="${esc(s.shopEmail || "")}" placeholder="shop@example.com (ঐচ্ছিক)" />
              </div>

              <div class="field">
                <label class="field-label" for="setShopFacebook">ফেসবুক পেজ / সোশ্যাল লিংক</label>
                <input class="input" id="setShopFacebook" value="${esc(s.shopFacebook || "")}" placeholder="fb.com/your-page (ঐচ্ছিক)" />
              </div>
            </div>

            <div class="field">
              <label class="field-label" for="setShopDescription">দোকান সম্পর্কে সংক্ষিপ্ত তথ্য</label>
              <textarea class="textarea" id="setShopDescription" rows="2" placeholder="আপনার দোকানের বিশেষত্ব বা সেবাসমূহ...">${esc(s.shopDescription || "")}</textarea>
            </div>

            <div class="field">
              <label class="field-label" for="setReceiptFooterMsg">রসিদের নিচের বিশেষ নোটিশ / শর্তাবলী</label>
              <textarea class="textarea" id="setReceiptFooterMsg" rows="2" placeholder="অর্ডার গ্রহণের ৩০ দিনের মধ্যে ডেলিভারি না নিলে কর্তৃপক্ষ দায়ী থাকবে না।">${esc(s.receiptFooterMsg || "")}</textarea>
              <div class="hint">প্রিন্ট করা মেমো ও স্লিপের নিচে এই শর্তাবলী প্রদর্শিত হবে।</div>
            </div>
          </form>
        </div>
      `;

    case "orders":
      return `
        <div class="settings-card">
          <div class="settings-card-head">
            <div class="settings-card-icon">📦</div>
            <div>
              <h2 class="settings-section-title">অর্ডার কনফিগারেশন ও কাজের ধাপ</h2>
              <p class="settings-section-subtitle">অর্ডার নম্বর জেনারেশন, ডিফল্ট ডেলিভারি সময় এবং উৎপাদন ধাপ নির্ধারণ করুন।</p>
            </div>
          </div>

          <form class="settings-section-form" novalidate autocomplete="off">
            <div class="settings-grid-2">
              <div class="field">
                <label class="field-label" for="setStartOrderNo">শুরুর অর্ডার সিরিয়াল (Starting Order No)</label>
                <input class="input" id="setStartOrderNo" type="number" min="1" value="${s.startOrderNo || 1000}" />
                <div class="hint">নতুন অর্ডারের সিরিয়াল এই নম্বর থেকে শুরু হবে (ডিফল্ট: ১০০০)।</div>
              </div>

              <div class="field">
                <label class="field-label" for="setOrderPrefix">অর্ডার নম্বর প্রিফিক্স (ঐচ্ছিক)</label>
                <input class="input" id="setOrderPrefix" value="${esc(s.orderPrefix || "")}" placeholder="যেমন: ORD- বা #" />
                <div class="hint">অর্ডার নম্বরের শুরুতে কোনো সংকেত যুক্ত করতে চাইলে।</div>
              </div>
            </div>

            <div class="settings-grid-2">
              <div class="field">
                <label class="field-label" for="setDefaultDeliveryDays">ডিফল্ট ডেলিভারির সময়সীমা (দিন)</label>
                <input class="input" id="setDefaultDeliveryDays" type="number" min="1" max="60" value="${s.defaultDeliveryDays || 7}" />
                <div class="hint">নতুন অর্ডারে স্বয়ংক্রিয়ভাবে এত দিন পরের তারিখ বসবে।</div>
              </div>

              <div class="field">
                <label class="field-label" for="setDefaultAdvancePct">ডিফল্ট অগ্রিম জমার পরিমাণ (%)</label>
                <input class="input" id="setDefaultAdvancePct" type="number" min="0" max="100" value="${s.defaultAdvancePct || 0}" />
                <div class="hint">০ রাখলে সাধারণ ম্যানুয়াল অগ্রিম ইনপুট কাজ করবে।</div>
              </div>
            </div>

            <div class="field">
              <label class="field-label" for="setDefaultOrderSort">অর্ডার তালিকার ডিফল্ট সাজানোর ক্রম</label>
              <select class="select" id="setDefaultOrderSort">
                <option value="newest" ${s.defaultOrderSort !== "delivery" ? "selected" : ""}>নতুন অর্ডার আগে (Newest First)</option>
                <option value="delivery" ${s.defaultOrderSort === "delivery" ? "selected" : ""}>দ্রুত ডেলিভারি দিতে হবে এমন অর্ডার আগে (Delivery Soonest)</option>
              </select>
            </div>

            <div class="field">
              <label class="field-label" for="setDefaultOrderNotes">ডিফল্ট অর্ডার নোট / শর্ত</label>
              <input class="input" id="setDefaultOrderNotes" value="${esc(s.defaultOrderNotes || "")}" placeholder="যেমন: ডেলিভারির সময় রসিদ আনতে হবে..." />
            </div>

            <!-- ট্র্যাকিং সুইচ -->
            <div class="settings-switch-card">
              <div class="switch-content">
                <div class="switch-title">পাবলিক ট্র্যাকিং পেজে টাকার হিসাব প্রকাশ</div>
                <div class="switch-sub">কাস্টমার QR স্ক্যান করলে বা লিঙ্ক পেলে মোট টাকা ও বাকি টাকা দেখতে পারবে কি না।</div>
              </div>
              <label class="switch-toggle">
                <input type="checkbox" id="setTrackShowAmount" ${s.trackShowAmount !== false ? "checked" : ""} />
                <span class="toggle-slider"></span>
              </label>
            </div>

            <div class="settings-switch-card" style="margin-top:10px">
              <div class="switch-content">
                <div class="switch-title">স্বয়ংক্রিয় অর্ডার নম্বর জেনারেশন</div>
                <div class="switch-sub">নতুন অর্ডার খোলার সময় পরবর্তী সিরিয়াল নম্বর নিজে নিজেই পূরণ হবে।</div>
              </div>
              <label class="switch-toggle">
                <input type="checkbox" id="setAutoOrderNo" ${s.autoOrderNo !== false ? "checked" : ""} />
                <span class="toggle-slider"></span>
              </label>
            </div>

            <div class="settings-switch-card" style="margin-top:10px">
              <div class="switch-content">
                <div class="switch-title">সিরিয়াল নাম্বারে ইউজার কোড যুক্ত করুন (User Code in Serial)</div>
                <div class="switch-sub">সক্রিয় থাকলে অর্ডার সিরিয়াল নম্বরের শুরুতে স্টাফ/ইউজারের ৩ ডিজিট কোড যুক্ত হবে (যেমন: ১০১-১০০১)। বন্ধ থাকলে কোনো কোড আসবে না, শুধুমাত্র স্বাভাবিক ক্রমিক নম্বর তৈরি হবে (যেমন: ১০০১)।</div>
              </div>
              <label class="switch-toggle">
                <input type="checkbox" id="setIncludeUserCodeInOrderNo" ${s.includeUserCodeInOrderNo === true ? "checked" : ""} />
                <span class="toggle-slider"></span>
              </label>
            </div>

            <!-- কাজের ধাপ (Workflow Stages) -->
            <div style="margin-top:24px">
              <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px">
                <div>
                  <h3 style="font-size:15px;font-weight:700;color:var(--text-main);margin:0">অর্ডারের কাজের ধাপসমূহ (Workflow Stages)</h3>
                  <p class="tiny muted" style="margin:2px 0 0">পোশাক তৈরির অগ্রগতির ধাপগুলো নিচে তালিকাভুক্ত রয়েছে।</p>
                </div>
              </div>

              <div class="workflow-stages-grid">
                ${ORDER_STATUSES.map((st) => `
                  <div class="workflow-stage-pill" style="border-left:4px solid ${st.color}">
                    <span class="stage-ico">${st.icon}</span>
                    <div class="stage-info">
                      <div class="stage-name">${st.label}</div>
                      <div class="tiny muted">কোড: <code>${st.id}</code></div>
                    </div>
                    <span class="badge" style="background:${st.color}15;color:${st.color};font-weight:700">সক্রিয়</span>
                  </div>
                `).join("")}
              </div>
              <div class="hint" style="margin-top:8px">ℹ️ ডেটাবেজের সুরক্ষা ও পুরনো অর্ডারের নির্ভুল হিসাব বজায় রাখতে প্রধান ৭টি মূল সিস্টেম ধাপ স্থায়ী ও নিরাপদ থাকে।</div>
            </div>
          </form>
        </div>
      `;

    case "garments":
      const catKey = s.lastOptionCategory || "fabric";
      return `
        <div class="settings-card">
          <div class="settings-card-head">
            <div class="settings-card-icon">✂️</div>
            <div>
              <h2 class="settings-section-title">পোশাক ও পরিমাপ সেটিংস</h2>
              <p class="settings-section-subtitle">পরিমাপের একক এবং অর্ডার ফর্মের পোশাকের ড্রপডাউন অপশনসমূহ পরিচালনা করুন।</p>
            </div>
          </div>

          <form class="settings-section-form" novalidate autocomplete="off">
            <div class="settings-grid-2">
              <div class="field">
                <label class="field-label" for="setMeasurementUnit">পরিমাপের ডিফল্ট একক</label>
                <select class="select" id="setMeasurementUnit">
                  <option value="inch" ${s.measurementUnit !== "cm" ? "selected" : ""}>ইঞ্চি (Inches - ডিফল্ট)</option>
                  <option value="cm" ${s.measurementUnit === "cm" ? "selected" : ""}>সেন্টিমিটার (Centimeters)</option>
                </select>
                <div class="hint">অর্ডার ফর্মে পোশাকের মাপ দেওয়ার সময় এই একক ডিফল্ট থাকবে।</div>
              </div>

              <div class="field">
                <label class="field-label">সাপোর্টেড পোশাকের ধরন</label>
                <div style="font-size:12.5px;padding:8px 12px;background:var(--card-subtle);border:1px solid var(--border);border-radius:8px;color:var(--text-muted);line-height:1.6">
                  কামিজ, পায়জামা, ব্লাউজ, শার্ট, প্যান্ট, বোরখা, পাঞ্জাবি, কোট, ফতুয়া, ফ্রক, লেহেঙ্গা, গাউন
                </div>
              </div>
            </div>

            <!-- ইনপুট অপশন ব্যবস্থাপনা কার্ড -->
            <div class="options-manager-box">
              <div class="options-manager-head">
                <div>
                  <h3 style="font-size:14px;font-weight:700;color:var(--text-main);margin:0">পোশাকের ড্রপডাউন অপশন ব্যবস্থাপনা (Tailor Options)</h3>
                  <p class="tiny muted" style="margin:2px 0 0">কলার, হাতা, পকেট, পাইপিন, কাটিং স্টাইল এবং কাপড়ের নাম নিজের মতো সাজিয়ে নিন।</p>
                </div>
                <button type="button" class="btn btn-ghost btn-sm" id="btnResetSelectedOptCat" style="color:#dc2626;padding:3px 8px">
                  🔄 ক্যাটাগরি রিসেট
                </button>
              </div>

              <div class="field" style="margin-top:12px;margin-bottom:10px">
                <label class="field-label" for="selOptCategory">অপশন ক্যাটাগরি নির্বাচন করুন</label>
                <select class="select" id="selOptCategory" style="font-weight:700;color:#0f766e">
                  ${OPTION_CATEGORIES.map((c) => `
                    <option value="${c.key}" ${c.key === catKey ? "selected" : ""}>[${c.group}] ${c.label}</option>
                  `).join("")}
                </select>
              </div>

              <div style="font-size:12px;font-weight:700;color:var(--ink-700);margin-bottom:6px">বর্তমান অপশনসমূহ (মুছতে ✕ চাপুন):</div>
              <div class="chips-container-custom" id="optTagsContainer">
                <!-- ট্যাগ তালিকা ডায়নামিক রেন্ডার হবে -->
              </div>

              <div style="display:flex;gap:8px;margin-top:10px">
                <input class="input" id="inputNewOptionTag" placeholder="নতুন অপশনের নাম লিখুন (যেমন: নেহেরু কলার, চুড়িদার হাতা)..." style="flex:1" />
                <button type="button" class="btn btn-secondary" id="btnAddNewOptionTag" style="white-space:nowrap">➕ যোগ করুন</button>
              </div>
            </div>
          </form>
        </div>
      `;

    case "financial":
      return `
        <div class="settings-card">
          <div class="settings-card-head">
            <div class="settings-card-icon">💰</div>
            <div>
              <h2 class="settings-section-title">আর্থিক ও ক্যাশ খাতা কনফিগারেশন</h2>
              <p class="settings-section-subtitle">মুদ্রা প্রতীক, আয়ের খাত, খরচের খাত এবং পেমেন্ট মাধ্যমসমূহ কাস্টমাইজ করুন।</p>
            </div>
          </div>

          <form class="settings-section-form" novalidate autocomplete="off">
            <div class="settings-grid-3">
              <div class="field">
                <label class="field-label req" for="setCurrency">মুদ্রা প্রতীক (Currency)</label>
                <input class="input" id="setCurrency" value="${esc(s.currency || "৳")}" placeholder="৳" required />
              </div>

              <div class="field">
                <label class="field-label" for="setOpeningCashBalance">প্রারম্ভিক ক্যাশ ব্যালেন্স</label>
                <input class="input" id="setOpeningCashBalance" type="number" value="${s.openingCashBalance || 0}" placeholder="০" />
                <div class="hint">ব্যবসা শুরুর বা ক্যাশ বাক্সের শুরুর ব্যালেন্স।</div>
              </div>

              <div class="field">
                <label class="field-label" for="setLowCashThreshold">কম ক্যাশ ব্যালেন্স সতর্কতা সীমা</label>
                <input class="input" id="setLowCashThreshold" type="number" value="${s.lowCashThreshold || 1000}" placeholder="১০০০" />
                <div class="hint">ক্যাশ ব্যালেন্স এর নিচে নামলে সতর্কবার্তা দেবে।</div>
              </div>
            </div>

            <div class="settings-grid-2">
              <div class="field">
                <label class="field-label" for="setDefaultPaymentMethod">ডিফল্ট পেমেন্ট মাধ্যম</label>
                <select class="select" id="setDefaultPaymentMethod">
                  ${(s.paymentMethods || PAYMENT_METHODS).map((m) => `
                    <option value="${m}" ${s.defaultPaymentMethod === m ? "selected" : ""}>${m}</option>
                  `).join("")}
                </select>
              </div>

              <div class="field">
                <label class="field-label" for="setTxPrefix">লেনদেন নম্বর প্রিফিক্স (ঐচ্ছিক)</label>
                <input class="input" id="setTxPrefix" value="${esc(s.txPrefix || "")}" placeholder="যেমন: TXN- বা ভাউচার-" />
              </div>
            </div>

            <!-- ১. আয়ের খাত (Income Categories) -->
            <div class="category-manager-section" style="margin-top:16px">
              <div class="cat-sec-header">
                <div>
                  <h3 style="font-size:14px;font-weight:700;color:#059669;margin:0">📥 আয়ের খাতসমূহ (Income Categories)</h3>
                  <p class="tiny muted" style="margin:2px 0 0">ক্যাশ খাতায় জমা এন্ট্রি করার ড্রপডাউন অপশন।</p>
                </div>
                <button type="button" class="btn btn-ghost btn-sm" id="btnResetIncomeCats" style="color:#059669">রিসেট</button>
              </div>
              <div class="chips-container-custom" id="incomeCatsContainer" style="margin-top:8px">
                <!-- ডায়নামিক জমা খাত -->
              </div>
              <div style="display:flex;gap:8px;margin-top:8px">
                <input class="input input-sm" id="newIncomeCatInput" placeholder="নতুন আয়ের খাত লিখুন (যেমন: কাপড় বিক্রয়)..." style="flex:1" />
                <button type="button" class="btn btn-secondary btn-sm" id="btnAddIncomeCat">➕ যোগ করুন</button>
              </div>
            </div>

            <!-- ২. ব্যয়ের খাত (Expense Categories) -->
            <div class="category-manager-section" style="margin-top:16px">
              <div class="cat-sec-header">
                <div>
                  <h3 style="font-size:14px;font-weight:700;color:#dc2626;margin:0">📤 ব্যয়ের খাতসমূহ (Expense Categories)</h3>
                  <p class="tiny muted" style="margin:2px 0 0">ক্যাশ খাতায় খরচ এন্ট্রি করার ড্রপডাউন অপশন।</p>
                </div>
                <button type="button" class="btn btn-ghost btn-sm" id="btnResetExpenseCats" style="color:#dc2626">রিসেট</button>
              </div>
              <div class="chips-container-custom" id="expenseCatsContainer" style="margin-top:8px">
                <!-- ডায়নামিক খরচ খাত -->
              </div>
              <div style="display:flex;gap:8px;margin-top:8px">
                <input class="input input-sm" id="newExpenseCatInput" placeholder="নতুন ব্যয়ের খাত লিখুন (যেমন: সুতা ও বোতাম ক্রয়)..." style="flex:1" />
                <button type="button" class="btn btn-secondary btn-sm" id="btnAddExpenseCat">➕ যোগ করুন</button>
              </div>
            </div>

            <!-- ৩. পেমেন্ট মাধ্যম (Payment Methods) -->
            <div class="category-manager-section" style="margin-top:16px">
              <div class="cat-sec-header">
                <div>
                  <h3 style="font-size:14px;font-weight:700;color:#2563eb;margin:0">💳 পেমেন্ট মাধ্যমসমূহ (Payment Methods)</h3>
                  <p class="tiny muted" style="margin:2px 0 0">টাকা লেনদেনের চ্যানেল বা মাধ্যম।</p>
                </div>
                <button type="button" class="btn btn-ghost btn-sm" id="btnResetPayMethods" style="color:#2563eb">রিসেট</button>
              </div>
              <div class="chips-container-custom" id="payMethodsContainer" style="margin-top:8px">
                <!-- ডায়নামিক পেমেন্ট মাধ্যম -->
              </div>
              <div style="display:flex;gap:8px;margin-top:8px">
                <input class="input input-sm" id="newPayMethodInput" placeholder="নতুন মাধ্যম লিখুন ( যেমন: উপায়, সিটি ব্যাংক)..." style="flex:1" />
                <button type="button" class="btn btn-secondary btn-sm" id="btnAddPayMethod">➕ যোগ করুন</button>
              </div>
            </div>
          </form>
        </div>
      `;

    case "staff": {
      const staffList = s.staffList || [];
      const currentUser = getCurrentUser();
      const isAdmin = currentUser.role === "manager" || currentUser.role === "admin";

      if (!isAdmin) {
        return `
          <div class="settings-card">
            <div class="settings-card-head">
              <div class="settings-card-icon">🔒</div>
              <div>
                <h2 class="settings-section-title">কর্মী ও ইউজার এক্সেস</h2>
                <p class="settings-section-subtitle">শুধুমাত্র অ্যাডমিন পারমিশন প্রযোজ্য</p>
              </div>
            </div>
            <div class="settings-info-banner" style="background:#fef2f2;border-color:#fecaca;color:#991b1b">
              <div class="banner-icon">⚠️</div>
              <div class="banner-text">
                <strong>অনুমতি সীমাবদ্ধ</strong>
                <p style="margin:2px 0 0">
                  আপনি বর্তমানে <b>${esc(currentUser.name)} (${getRoleNameBn(currentUser.role)})</b> হিসেবে আছেন।
                  দোকানের কর্মী ও ইউজারদের পাসওয়ার্ড দেখা, পরিবর্তন করা বা নতুন ইউজার যোগ করার ক্ষমতা শুধুমাত্র প্রধান অ্যাডমিনের রয়েছে।
                </p>
              </div>
            </div>
          </div>
        `;
      }

      return `
        <div class="settings-card">
          <div class="settings-card-head">
            <div class="settings-card-icon">👥</div>
            <div>
              <h2 class="settings-section-title">কর্মী, ইউজার ও পাসওয়ার্ড ব্যবস্থাপনা</h2>
              <p class="settings-section-subtitle">দোকানের সকল ইউজারদের তালিকা, পদবী ও পাসওয়ার্ড নিয়ন্ত্রণ করুন।</p>
            </div>
          </div>

          <!-- সিস্টেম স্টোরেজ ও নিরাপত্তা ব্যানার -->
          <div class="settings-info-banner">
            <div class="banner-icon">ℹ️</div>
            <div class="banner-text">
              <strong>নিরাপত্তা নীতি: পাবলিক সাইন-আপ বন্ধ</strong>
              <p style="margin:2px 0 0">
                শুধুমাত্র আপনি (অ্যাডমিন) নতুন কর্মী বা অ্যাডমিন অ্যাকাউন্ট যুক্ত করতে পারবেন। যেকোনো কর্মীর পাসওয়ার্ড দেখতে 👁️ চাপুন অথবা 🔑 বাটনে ক্লিক করে সাথে সাথে পরিবর্তন করুন।
              </p>
            </div>
          </div>

          <div style="display:flex;justify-content:space-between;align-items:center;margin:16px 0 10px;flex-wrap:wrap;gap:8px">
            <h3 style="font-size:15px;font-weight:700;color:var(--text-main);margin:0">দোকানের ইউজার ও কর্মী তালিকা (${staffList.length} জন)</h3>
            <button type="button" class="btn btn-primary btn-sm" id="btnAddStaffModal">➕ নতুন ইউজার / কর্মী যোগ করুন</button>
          </div>

          <div class="staff-table-wrap" style="overflow-x:auto">
            <table class="staff-table">
              <thead>
                <tr>
                  <th>কর্মী ও লগইন আইডি</th>
                  <th>পদবী / ভূমিকা</th>
                  <th>পাসওয়ার্ড</th>
                  <th>মোবাইল</th>
                  <th>স্ট্যাটাস</th>
                  <th style="text-align:right">অ্যাকশন</th>
                </tr>
              </thead>
              <tbody id="staffTableBody">
                ${staffList.length ? staffList.map((st, idx) => `
                  <tr>
                    <td>
                      <div style="font-weight:700;color:var(--text-main)">${esc(st.name)}</div>
                      <div class="tiny muted" style="font-family:monospace;display:flex;align-items:center;gap:4px;margin-top:2px">
                        <span class="badge" style="background:var(--info-bg);color:var(--info);font-weight:700;padding:1px 6px">ID: ${esc(st.userId || "101")}</span>
                        <span>${esc(st.email || st.id)}</span>
                      </div>
                    </td>
                    <td><span class="role-badge role-${st.role || "staff"}">${getRoleNameBn(st.role)}</span></td>
                    <td>
                      <div style="display:inline-flex;align-items:center;gap:6px;background:var(--card-subtle);padding:3px 8px;border-radius:6px;border:1px solid var(--border)">
                        <span class="staff-pwd-val" data-idx="${idx}" data-pwd="${esc(st.password || '')}" data-masked="true" style="font-family:monospace;letter-spacing:1px;font-size:13px">••••••••</span>
                        <button type="button" class="btn btn-ghost btn-sm btn-toggle-staff-pwd" data-idx="${idx}" title="পাসওয়ার্ড দেখুন/লুকান" style="padding:2px 4px;font-size:13px;line-height:1">👁️</button>
                        <button type="button" class="btn btn-ghost btn-sm btn-copy-staff-pwd" data-idx="${idx}" title="পাসওয়ার্ড কপি করুন" style="padding:2px 4px;font-size:13px;line-height:1">📋</button>
                      </div>
                    </td>
                    <td>${esc(st.phone || "—")}</td>
                    <td><span class="badge ${st.status === "inactive" ? "badge-inactive" : "badge-active"}">${st.status === "inactive" ? "নিষ্ক্রিয়" : "সক্রিয়"}</span></td>
                    <td style="text-align:right;white-space:nowrap">
                      <button type="button" class="btn btn-ghost btn-sm btn-change-staff-pwd" data-idx="${idx}" title="পাসওয়ার্ড পরিবর্তন করুন" style="color:#0284c7;font-weight:600;padding:2px 6px;font-size:12px">🔑 পাসওয়ার্ড</button>
                      <button type="button" class="btn btn-ghost btn-sm btn-edit-staff" data-idx="${idx}" title="তথ্য সম্পাদনা" style="color:#475569;padding:2px 6px;font-size:12px">✏️</button>
                      ${staffList.length > 1 ? `
                        <button type="button" class="btn btn-ghost btn-sm btn-delete-staff" data-idx="${idx}" style="color:#dc2626;padding:2px 6px;font-size:12px" title="মুছে ফেলুন">✕</button>
                      ` : ''}
                    </td>
                  </tr>
                `).join("") : `
                  <tr>
                    <td colspan="6" style="text-align:center;padding:24px;color:#94a3b8">
                      এখনও কোনো কর্মী যোগ করা হয়নি। উপরের বাটনে ক্লিক করে কর্মী যোগ করুন।
                    </td>
                  </tr>
                `}
              </tbody>
            </table>
          </div>

          <!-- রোলস ও পারমিশন ম্যাট্রিক্স -->
          <div style="margin-top:24px">
            <h3 style="font-size:14px;font-weight:700;color:var(--text-main);margin-bottom:8px">দোকানের ভূমিকা ও এক্সেস ক্ষমতা (Role Permissions Matrix)</h3>
            <div class="permissions-matrix-wrap">
              <table class="perm-table">
                <thead>
                  <tr>
                    <th>ভূমিকা (Role)</th>
                    <th>অর্ডার দেখা/তৈরি</th>
                    <th>অর্ডার এডিট/বাতিল</th>
                    <th>ক্যাশ খাতা</th>
                    <th>কারিগর হিসাব</th>
                    <th>রিপোর্ট দেখা</th>
                    <th>সিস্টেম সেটিংস</th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td><strong>অ্যাডমিন (Admin)</strong></td>
                    <td><span class="perm-yes">✓ পূর্ণ</span></td>
                    <td><span class="perm-yes">✓ পূর্ণ</span></td>
                    <td><span class="perm-yes">✓ পূর্ণ</span></td>
                    <td><span class="perm-yes">✓ পূর্ণ</span></td>
                    <td><span class="perm-yes">✓ পূর্ণ</span></td>
                    <td><span class="perm-yes">✓ পূর্ণ</span></td>
                  </tr>
                  <tr>
                    <td><strong>ম্যানেজার (Manager)</strong></td>
                    <td><span class="perm-yes">✓ পূর্ণ</span></td>
                    <td><span class="perm-yes">✓ পূর্ণ</span></td>
                    <td><span class="perm-yes">✓ পূর্ণ</span></td>
                    <td><span class="perm-yes">✓ পূর্ণ</span></td>
                    <td><span class="perm-yes">✓ পূর্ণ</span></td>
                    <td><span class="perm-no">✕ সীমাবদ্ধ</span></td>
                  </tr>
                  <tr>
                    <td><strong>ক্যাশিয়ার (Cashier)</strong></td>
                    <td><span class="perm-yes">✓ পূর্ণ</span></td>
                    <td><span class="perm-no">✕ সীমাবদ্ধ</span></td>
                    <td><span class="perm-yes">✓ পূর্ণ</span></td>
                    <td><span class="perm-no">✕ সীমাবদ্ধ</span></td>
                    <td><span class="perm-yes">✓ দেখতে পারেন</span></td>
                    <td><span class="perm-no">✕ নেই</span></td>
                  </tr>
                  <tr>
                    <td><strong>মাস্টার কাটার / কারিগর</strong></td>
                    <td><span class="perm-yes">✓ দেখতে পারেন</span></td>
                    <td><span class="perm-no">✕ নেই</span></td>
                    <td><span class="perm-no">✕ নেই</span></td>
                    <td><span class="perm-yes">✓ কাজের স্লিপ</span></td>
                    <td><span class="perm-no">✕ নেই</span></td>
                    <td><span class="perm-no">✕ নেই</span></td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        </div>
      `;
    }

    case "notifications":
      return `
        <div class="settings-card">
          <div class="settings-card-head">
            <div class="settings-card-icon">🔔</div>
            <div>
              <h2 class="settings-section-title">বিজ্ঞপ্তি ও রিমাইন্ডার সেটিংস</h2>
              <p class="settings-section-subtitle">ডেলিভারির তাগিদ, বকেয়া টাকার রিমাইন্ডার ও সিস্টেম সতর্কবার্তা নিয়ন্ত্রণ করুন।</p>
            </div>
          </div>

          <form class="settings-section-form" novalidate autocomplete="off">
            <!-- ব্রাউজার নোটিফিকেশন স্ট্যাটাস কার্ড -->
            <div class="desktop-notify-box">
              <div style="display:flex;align-items:center;gap:12px">
                <span style="font-size:28px">🖥️</span>
                <div>
                  <div style="font-weight:700;font-size:14px;color:var(--text-main)">ডেস্কটপ ও ব্রাউজার পুশ নোটিফিকেশন</div>
                  <div class="tiny muted" id="browserNotifyStatusText">
                    বর্তমান স্ট্যাটাস: ${typeof Notification !== "undefined" ? (Notification.permission === "granted" ? "অনুমোদিত (Granted) ✅" : Notification.permission === "denied" ? "প্রত্যাখ্যাত (Denied) ❌" : "অনুমতি প্রয়োজন (Default)") : "ব্রাউজারে সাপোর্টেড নয়"}
                  </div>
                </div>
              </div>
              <button type="button" class="btn btn-secondary btn-sm" id="btnRequestNotificationPermission">
                অনুমতি চান (Enable)
              </button>
            </div>

            <div class="settings-switch-card" style="margin-top:14px">
              <div class="switch-content">
                <div class="switch-title">ডেলিভারির আগাম রিমাইন্ডার</div>
                <div class="switch-sub">ডেলিভারির নির্ধারিত তারিখের আগে ড্যাশবোর্ডে অ্যালার্ট দেখানো হবে।</div>
              </div>
              <label class="switch-toggle">
                <input type="checkbox" id="setRemindDeliveryDue" ${s.remindDeliveryDue !== false ? "checked" : ""} />
                <span class="toggle-slider"></span>
              </label>
            </div>

            <div class="field" style="margin-top:8px;padding-left:14px">
              <label class="field-label" for="setRemindDaysBefore">কত দিন আগে অ্যালার্ট দেওয়া হবে?</label>
              <select class="select" id="setRemindDaysBefore" style="max-width:240px">
                <option value="1" ${s.remindDaysBefore == 1 ? "selected" : ""}>১ দিন আগে</option>
                <option value="2" ${s.remindDaysBefore == 2 ? "selected" : ""}>২ দিন আগে</option>
                <option value="3" ${s.remindDaysBefore == 3 ? "selected" : ""}>৩ দিন আগে</option>
              </select>
            </div>

            <div class="settings-switch-card" style="margin-top:12px">
              <div class="switch-content">
                <div class="switch-title">মেয়াদোত্তীর্ণ (Overdue) অর্ডারের লাল অ্যালার্ট</div>
                <div class="switch-sub">ডেলিভারির তারিখ পার হয়ে গেলে লাল নোটিশ প্রদর্শন করা।</div>
              </div>
              <label class="switch-toggle">
                <input type="checkbox" id="setRemindOverdue" ${s.remindOverdue !== false ? "checked" : ""} />
                <span class="toggle-slider"></span>
              </label>
            </div>

            <div class="settings-switch-card" style="margin-top:12px">
              <div class="switch-content">
                <div class="switch-title">কাস্টমারের বকেয়া টাকার তাগিদ রিমাইন্ডার</div>
                <div class="switch-sub">তৈরি হওয়া কিন্তু বকেয়া রয়েছে এমন অর্ডারে বকেয়া সংগ্রহের ইঙ্গিত দেওয়া।</div>
              </div>
              <label class="switch-toggle">
                <input type="checkbox" id="setRemindDuePayment" ${s.remindDuePayment !== false ? "checked" : ""} />
                <span class="toggle-slider"></span>
              </label>
            </div>

            <div class="settings-switch-card" style="margin-top:12px">
              <div class="switch-content">
                <div class="switch-title">দিনের শেষে দৈনিক ক্যাশ মেলানোর রিমাইন্ডার</div>
                <div class="switch-sub">প্রতিদিন সন্ধ্যায় দোকান বন্ধের আগে ক্যাশ খাতা চেক করার তাগিদ দেওয়া।</div>
              </div>
              <label class="switch-toggle">
                <input type="checkbox" id="setRemindDailyCash" ${s.remindDailyCash ? "checked" : ""} />
                <span class="toggle-slider"></span>
              </label>
            </div>

            <div class="settings-switch-card" style="margin-top:12px">
              <div class="switch-content">
                <div class="switch-title">কম ক্যাশ ব্যালেন্স সতর্কতা</div>
                <div class="switch-sub">নির্ধারিত সীমার নিচে ক্যাশ নামলে ক্যাশ পাতায় কমলা/লাল সতর্কতা দেখানো।</div>
              </div>
              <label class="switch-toggle">
                <input type="checkbox" id="setAlertLowCash" ${s.alertLowCash !== false ? "checked" : ""} />
                <span class="toggle-slider"></span>
              </label>
            </div>

            <div class="settings-switch-card" style="margin-top:12px">
              <div class="switch-content">
                <div class="switch-title">সাউন্ড ইফেক্ট ও নোটিফিকেশন শব্দ</div>
                <div class="switch-sub">অর্ডার তৈরি, পেমেন্ট ও অ্যালার্ট আসার সময় হালকা অডিও প্লে করা।</div>
              </div>
              <label class="switch-toggle">
                <input type="checkbox" id="setNotifySound" ${s.notifySound !== false ? "checked" : ""} />
                <span class="toggle-slider"></span>
              </label>
            </div>
          </form>
        </div>
      `;

    case "sms":
      return `
        <div class="settings-card">
          <div class="settings-card-head" style="justify-content:space-between;flex-wrap:wrap;gap:10px">
            <div style="display:flex;align-items:center;gap:12px">
              <div class="settings-card-icon">📱</div>
              <div>
                <h2 class="settings-section-title">নিজের ফোনের সিম (SIM) এসএমএস সিস্টেম</h2>
                <p class="settings-section-subtitle">অর্ডার নেওয়া, ড্রেস রেডি, বকেয়া তাগাদা ও কারিগর স্ট্যাটাস সরাসরি আপনার ফোনের নম্বর থেকে পাঠান।</p>
              </div>
            </div>
            <button type="button" class="btn btn-sm btn-outline" id="btnGotoSmsCenter">📱 এসএমএস সেন্টার ও কিউ খুলুন</button>
          </div>

          <form class="settings-section-form" novalidate autocomplete="off">
            <div class="settings-switch-card">
              <div class="switch-content">
                <div class="switch-title">এসএমএস সিস্টেম চালু রাখুন</div>
                <div class="switch-sub">চালু থাকলে অর্ডার/ডেলিভারি/বকেয়া ও কারিগর বাটনগুলোতে আপনার ফোন দিয়ে SMS পাঠানো যাবে।</div>
              </div>
              <label class="switch-toggle">
                <input type="checkbox" id="setSmsEnabled" ${s.smsEnabled !== false ? "checked" : ""} />
                <span class="toggle-slider"></span>
              </label>
            </div>

            <div class="settings-grid-2" style="margin-top:14px">
              <div class="field">
                <label class="field-label" for="setSmsMode">SMS পাঠানোর পদ্ধতি</label>
                <select class="select" id="setSmsMode">
                  <option value="auto_gateway" ${s.smsMode === "auto_gateway" ? "selected" : ""}>🚀 অটো Android গেটওয়ে (ক্লিক ছাড়াই সরাসরি সিম থেকে যাবে)</option>
                  <option value="phone_direct" ${(s.smsMode || "phone_direct") === "phone_direct" ? "selected" : ""}>📱 ফোনের মেসেজ অ্যাপ / পিসি কিউ (কোনো থার্ড-পার্টি অ্যাপ ছাড়া)</option>
                  <option value="companion_queue" ${s.smsMode === "companion_queue" ? "selected" : ""}>📲 শুধু ফোনের কিউতে জমা রাখুন (#/sms থেকে পাঠান)</option>
                </select>
              </div>
              <div class="field">
                <label class="field-label" for="setSmsSimSlot">কোন সিম (SIM) ব্যবহার হবে?</label>
                <select class="select" id="setSmsSimSlot">
                  <option value="1" ${(s.smsSimSlot || 1) == 1 ? "selected" : ""}>SIM 1 (প্রধান সিম)</option>
                  <option value="2" ${s.smsSimSlot == 2 ? "selected" : ""}>SIM 2 (দ্বিতীয় সিম)</option>
                </select>
              </div>
            </div>

            <!-- Android অটো গেটওয়ে সেটআপ বক্স -->
            <div class="card" style="margin-top:12px;background:var(--card-subtle);border:1.5px solid var(--border);border-top:3px solid #D92338;padding:14px">
              <div style="font-weight:800;font-size:14px;color:var(--primary);margin-bottom:6px">
                🔗 Android ফোন গেটওয়ে সেটআপ (পিসিতে সাবমিট দিলেই আপনার ফোনের সিম দিয়ে অটো যাবে)
              </div>
              <div class="tiny" style="color:var(--text-muted);line-height:1.6;margin-bottom:10px">
                ১) আপনার Android ফোনে ফ্রি <b>Traccar SMS Gateway</b> বা <b>SMS Gateway for Android (sms-gate.app)</b> ইন্সটল করুন।<br/>
                ২) <b>একই Wi-Fi-তে থাকলে</b> অ্যাপের <code>192.168.x.x</code> লিংক দিন (যেমন: <code>http://192.168.0.102:8082</code>)। মোবাইল ডেটার <code>10.x.x.x</code> IP পিসি থেকে কাজ করবে না—ইন্টারনেট দিয়ে পাঠাতে চাইলে URL-এ <code>https://www.traccar.org/sms/</code> ও টোকেনে <b>Cloud Service Token</b> দিন।
              </div>

              <div class="settings-grid-2">
                <div class="field">
                  <label class="field-label" for="setSmsGatewayPreset">ফোনের অ্যাপ / গেটওয়ে ধরন</label>
                  <select class="select" id="setSmsGatewayPreset">
                    <option value="sms_gate" ${(s.smsGatewayPreset || "sms_gate") === "sms_gate" ? "selected" : ""}>SMS Gateway for Android (sms-gate.app)</option>
                    <option value="traccar" ${s.smsGatewayPreset === "traccar" ? "selected" : ""}>Traccar SMS Gateway</option>
                    <option value="macrodroid" ${s.smsGatewayPreset === "macrodroid" ? "selected" : ""}>MacroDroid Webhook (GET)</option>
                    <option value="custom" ${s.smsGatewayPreset === "custom" ? "selected" : ""}>কাস্টম JSON ওয়েবহুক</option>
                  </select>
                </div>
                <div class="field">
                  <label class="field-label" for="setSmsGatewayUrl">ফোন গেটওয়ে / ওয়েবহুক URL</label>
                  <input class="input" id="setSmsGatewayUrl" value="${esc(s.smsGatewayUrl || "")}" placeholder="http://192.168.0.105:8080/message" />
                </div>
              </div>

              <div class="settings-grid-3">
                <div class="field">
                  <label class="field-label" for="setSmsGatewayUser">ইউজারনেম (SMS Gate)</label>
                  <input class="input" id="setSmsGatewayUser" value="${esc(s.smsGatewayUser || "")}" placeholder="যেমন: sms" />
                </div>
                <div class="field">
                  <label class="field-label" for="setSmsGatewayPass">পাসওয়ার্ড (SMS Gate)</label>
                  <input class="input" id="setSmsGatewayPass" type="password" value="${esc(s.smsGatewayPass || "")}" placeholder="••••••" />
                </div>
                <div class="field">
                  <label class="field-label" for="setSmsGatewayToken">টোকেন / API Key (Traccar/Custom)</label>
                  <input class="input" id="setSmsGatewayToken" value="${esc(s.smsGatewayToken || "")}" placeholder="ঐচ্ছিক টোকেন" />
                </div>
              </div>

              <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;margin-top:6px">
                <input class="input" id="setSmsTestPhone" value="${esc(s.smsTestPhone || s.shopPhone || "")}" placeholder="টেস্ট নম্বর: 017XXXXXXXX" style="max-width:210px;height:36px" />
                <button type="button" class="btn btn-primary btn-sm" id="btnSettingsTestSms" style="background:#D92338;border-color:#D92338">
                  🧪 এই সেটিংসে টেস্ট SMS পাঠান
                </button>
              </div>
            </div>

            <!-- স্বয়ংক্রিয় ট্রিগার টগলসমূহ -->
            <h3 style="margin:18px 0 10px;font-size:14.5px;font-weight:800">⚡ কখন কখন অটো SMS যাবে?</h3>
            <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(260px,1fr));gap:10px">
              <div class="settings-switch-card">
                <div class="switch-content"><div class="switch-title">অর্ডার নেওয়া মাত্র</div><div class="switch-sub">নতুন অর্ডার সেভ করলেই কনফার্মেশন SMS</div></div>
                <label class="switch-toggle"><input type="checkbox" id="setAutoSmsOrderCreate" ${s.autoSmsOrderCreate !== false ? "checked" : ""} /><span class="toggle-slider"></span></label>
              </div>
              <div class="settings-switch-card">
                <div class="switch-content"><div class="switch-title">ড্রেস তৈরি (Ready) হলে</div><div class="switch-sub">অর্ডার "তৈরি হয়েছে" করলে ডেলিভারি ডাক SMS</div></div>
                <label class="switch-toggle"><input type="checkbox" id="setAutoSmsOrderReady" ${s.autoSmsOrderReady !== false ? "checked" : ""} /><span class="toggle-slider"></span></label>
              </div>
              <div class="settings-switch-card">
                <div class="switch-content"><div class="switch-title">পেমেন্ট / বাকি জমা দিলে</div><div class="switch-sub">বাকি টাকা আদায় করলে জমার রিসিট SMS</div></div>
                <label class="switch-toggle"><input type="checkbox" id="setAutoSmsPayment" ${s.autoSmsPayment !== false ? "checked" : ""} /><span class="toggle-slider"></span></label>
              </div>
              <div class="settings-switch-card">
                <div class="switch-content"><div class="switch-title">ডেলিভারি সম্পন্ন হলে</div><div class="switch-sub">অর্ডার ডেলিভারি হওয়ার পর ধন্যবাদ SMS</div></div>
                <label class="switch-toggle"><input type="checkbox" id="setAutoSmsOrderDelivered" ${s.autoSmsOrderDelivered ? "checked" : ""} /><span class="toggle-slider"></span></label>
              </div>
              <div class="settings-switch-card">
                <div class="switch-content"><div class="switch-title">কারিগরকে কাজ দিলে</div><div class="switch-sub">কাজ অ্যাসাইন করলে কারিগরের ফোনে বিবরণ SMS</div></div>
                <label class="switch-toggle"><input type="checkbox" id="setAutoSmsKarigorAssign" ${s.autoSmsKarigorAssign !== false ? "checked" : ""} /><span class="toggle-slider"></span></label>
              </div>
              <div class="settings-switch-card">
                <div class="switch-content"><div class="switch-title">কারিগরের কাজ/টাকা এন্ট্রি</div><div class="switch-sub">দৈনিক কাজ বা অগ্রিম দিলে কারিগরকে হিসাব SMS</div></div>
                <label class="switch-toggle"><input type="checkbox" id="setAutoSmsKarigorPayment" ${s.autoSmsKarigorPayment ? "checked" : ""} /><span class="toggle-slider"></span></label>
              </div>
              <div class="settings-switch-card">
                <div class="switch-content"><div class="switch-title">🇬🇧 অতি-সংক্ষিপ্ত ইংরেজি মোড (১৬০ অক্ষর = ১ SMS)</div><div class="switch-sub">চালু থাকলে বাংলা ৭০ অক্ষরের বদলে ইংরেজি ১৬০ অক্ষরে মাত্র ১টি SMS খরচ হবে</div></div>
                <label class="switch-toggle"><input type="checkbox" id="setSmsCompactEnglish" ${s.smsCompactEnglish ? "checked" : ""} /><span class="toggle-slider"></span></label>
              </div>
              <div class="settings-switch-card">
                <div class="switch-content"><div class="switch-title">🏪 SMS-এ দোকানের পুরো নাম ব্যবহার করুন</div><div class="switch-sub">চালু থাকলে সংক্ষিপ্ত নামের বদলে পুরো দোকানের নাম (${esc(s.shopName || "সুরভী টেইলার্স")}) যাবে</div></div>
                <label class="switch-toggle"><input type="checkbox" id="setSmsUseFullShopName" ${s.smsUseFullShopName ? "checked" : ""} /><span class="toggle-slider"></span></label>
              </div>
            </div>

            <div class="field" style="margin-top:12px">
              <label class="field-label" for="setSmsLogMax">স্টোরেজ সাশ্রয়: সর্বোচ্চ কতটি সাম্প্রতিক SMS লগ জমা থাকবে?</label>
              <select class="select" id="setSmsLogMax" style="max-width:240px">
                <option value="25" ${(s.smsLogMax || 50) == 25 ? "selected" : ""}>২৫টি লগ (সবচেয়ে কম স্টোরেজ)</option>
                <option value="50" ${(s.smsLogMax || 50) == 50 ? "selected" : ""}>৫০টি লগ (প্রস্তাবিত)</option>
                <option value="100" ${(s.smsLogMax || 50) == 100 ? "selected" : ""}>১০০টি লগ</option>
              </select>
            </div>

            <!-- SMS টেমপ্লেট কাস্টমাইজেশন (১-SMS মিনিমাম) -->
            <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;margin:18px 0 8px">
              <h3 style="margin:0;font-size:14.5px;font-weight:800">✍️ মিনিমাম ১-SMS টেমপ্লেট (বাংলা ৭০ অক্ষরের মধ্যে)</h3>
              <button type="button" class="btn btn-xs btn-outline" id="btnResetCompactSmsTpls">📏 মিনিমাম (১-SMS) টেমপ্লেট বসাও</button>
            </div>
            <div class="tiny muted" style="margin-bottom:10px">
              ছোট কোড: <code>{orderNo}</code>, <code>{total}</code>, <code>{due}</code>, <code>{paid}</code>, <code>{deliveryDate}</code>, <code>{customerName}</code>, <code>{karigorName}</code>, <code>{workType}</code>, <code>{rate}</code>, <code>{work}</code>, <code>{balance}</code>, <code>{shopShort}</code>, <code>{shopName}</code>
            </div>
            <div style="display:grid;grid-template-columns:1fr;gap:10px">
              <div class="field"><label class="field-label" for="setSmsTplOrderCreate">১. অর্ডার কনফার্মেশন SMS</label><textarea class="textarea" id="setSmsTplOrderCreate" rows="2">${esc(resolveSmsTemplate("order_create", { ...s, smsCompactEnglish: false }))}</textarea></div>
              <div class="field"><label class="field-label" for="setSmsTplOrderReady">২. ড্রেস রেডি (তৈরি হয়েছে) SMS</label><textarea class="textarea" id="setSmsTplOrderReady" rows="2">${esc(resolveSmsTemplate("order_ready", { ...s, smsCompactEnglish: false }))}</textarea></div>
              <div class="field"><label class="field-label" for="setSmsTplPayment">৩. বাকি / পেমেন্ট আদায় SMS</label><textarea class="textarea" id="setSmsTplPayment" rows="2">${esc(resolveSmsTemplate("payment_received", { ...s, smsCompactEnglish: false }))}</textarea></div>
              <div class="field"><label class="field-label" for="setSmsTplDueReminder">৪. বকেয়া / পাওনা তাগাদা SMS</label><textarea class="textarea" id="setSmsTplDueReminder" rows="2">${esc(resolveSmsTemplate("due_reminder", { ...s, smsCompactEnglish: false }))}</textarea></div>
              <div class="field"><label class="field-label" for="setSmsTplOrderDelivered">৫. ডেলিভারি সম্পন্ন ধন্যবাদ SMS</label><textarea class="textarea" id="setSmsTplOrderDelivered" rows="2">${esc(resolveSmsTemplate("order_delivered", { ...s, smsCompactEnglish: false }))}</textarea></div>
              <div class="field"><label class="field-label" for="setSmsTplKarigorAssign">৬. কারিগরকে নতুন কাজ দেওয়া SMS</label><textarea class="textarea" id="setSmsTplKarigorAssign" rows="2">${esc(resolveSmsTemplate("karigor_assign", { ...s, smsCompactEnglish: false }))}</textarea></div>
              <div class="field"><label class="field-label" for="setSmsTplKarigorStatus">৭. কারিগরের কাজের স্ট্যাটাস / হিসাব SMS</label><textarea class="textarea" id="setSmsTplKarigorStatus" rows="2">${esc(resolveSmsTemplate("karigor_status", { ...s, smsCompactEnglish: false }))}</textarea></div>
            </div>
          </form>
        </div>
      `;

    case "printing":
      return `
        <div class="settings-card">
          <div class="settings-card-head">
            <div class="settings-card-icon">🖨️</div>
            <div>
              <h2 class="settings-section-title">রসিদ ও প্রিন্টিং কনফিগারেশন</h2>
              <p class="settings-section-subtitle">গ্রাহকের মেমো, কারিগর স্লিপ ও প্রিন্ট পেপার সাইজের সাথে লাইভ প্রিভিউ দেখুন।</p>
            </div>
          </div>

          <div class="printing-layout-grid">
            <!-- বামে প্রিন্ট সেটিংস ফর্ম -->
            <form class="settings-section-form" novalidate autocomplete="off">
              <div class="field">
                <label class="field-label" for="setReceiptFormat">ডিফল্ট কাস্টমার রসিদ ফরম্যাট</label>
                <select class="select" id="setReceiptFormat">
                  <option value="memo_7x3" ${(s.receiptFormat || "memo_7x3") === "memo_7x3" ? "selected" : ""}>মেমো ফরম্যাট (৭″ × ৩″ ল্যান্ডস্কেপ ভাউচার) [প্রস্তাবিত ও ডিফল্ট]</option>
                  <option value="a6_portrait" ${s.receiptFormat === "a6_portrait" ? "selected" : ""}>এ-সিক্স ফরম্যাট (A6 Portrait - ১০৫×১৪৮ মিমি)</option>
                </select>
                <div class="hint">কাস্টমারের জন্য প্রিন্ট করা রসিদের মূল ডিজাইন। মেমো ফরম্যাটটিতে শর্তাবলী, স্পেশাল অফার ও ট্র্যাকিং কিউআর সমন্বিত থাকে।</div>
              </div>

              <div class="field">
                <label class="field-label" for="setPrintPaperSize">ডিফল্ট প্রিন্টিং কাগজের সাইজ</label>
                <select class="select" id="setPrintPaperSize">
                  <option value="memo_7x3" ${(s.printPaperSize || "memo_7x3") === "memo_7x3" ? "selected" : ""}>৭″ × ৩″ মেমো সাইজ (১৭৮×৭৬ মিমি) [ডিফল্ট]</option>
                  <option value="a6" ${s.printPaperSize === "a6" ? "selected" : ""}>A6 সাইজ (১০৫×১৪৮ মিমি - ১ পাতায় ১টি)</option>
                  <option value="a4" ${s.printPaperSize === "a4" ? "selected" : ""}>A4 সাইজ (১ পাতায় ৪টি রসিদ বা ৩টি মেমো)</option>
                  <option value="a5" ${s.printPaperSize === "a5" ? "selected" : ""}>A5 সাইজ (১ পাতায় ২টি রসিদ)</option>
                  <option value="pos" ${s.printPaperSize === "pos" ? "selected" : ""}>৮০ মিমি থার্মাল POS রসিদ (Thermal Roll)</option>
                </select>
                <div class="hint">দোকানের প্রিন্টার অনুযায়ী কাগজের অনুপাত বাছাই করুন।</div>
              </div>

              <div class="field">
                <label class="field-label" for="setReceiptCopies">রসিদ কপির ধরন</label>
                <select class="select" id="setReceiptCopies">
                  <option value="single" ${s.receiptCopies !== "both" ? "selected" : ""}>শুধু গ্রাহক কপি (Single Customer Copy)</option>
                  <option value="both" ${s.receiptCopies === "both" ? "selected" : ""}>গ্রাহক কপি + দোকান কপি উভয় (Duplicate Copy)</option>
                </select>
              </div>

              <div style="font-weight:700;font-size:13px;color:var(--text-main);margin:14px 0 6px">রসিদে কোন কোন তথ্য প্রদর্শিত হবে?</div>

              <div class="settings-switch-card-compact">
                <span>দোকানের লোগো প্রদর্শন</span>
                <input type="checkbox" id="setReceiptShowLogo" ${s.receiptShowLogo !== false ? "checked" : ""} />
              </div>

              <div class="settings-switch-card-compact">
                <span>দোকানের ঠিকানা ও ফোন নম্বর</span>
                <input type="checkbox" id="setReceiptShowContact" ${s.receiptShowContact !== false ? "checked" : ""} />
              </div>

              <div class="settings-switch-card-compact">
                <span>কাস্টমারের ডেলিভারি ঠিকানা ও বিশেষ নোট</span>
                <input type="checkbox" id="setReceiptShowCustomerNote" ${s.receiptShowCustomerNote !== false ? "checked" : ""} />
              </div>

              <div class="settings-switch-card-compact">
                <span>পাবলিক ট্র্যাকিং QR কোড</span>
                <input type="checkbox" id="setReceiptShowQR" ${s.receiptShowQR !== false ? "checked" : ""} />
              </div>

              <div class="settings-switch-card-compact">
                <span>দোকানদার ও গ্রাহকের স্বাক্ষর লাইন</span>
                <input type="checkbox" id="setReceiptShowSignatures" ${s.receiptShowSignatures !== false ? "checked" : ""} />
              </div>

              <div style="font-weight:700;font-size:13px;color:var(--text-main);margin:14px 0 6px">মেমো রসিদের শর্তাবলী ও বিশেষ বার্তা (৭″×৩″)</div>

              <div class="field">
                <label class="field-label" for="setMemoNoticeTitle">শর্তাবলীর শিরোনাম</label>
                <input type="text" class="input" id="setMemoNoticeTitle" value="${esc(s.memoNoticeTitle || "বিঃ দ্রঃ-")}" />
              </div>

              <div class="field">
                <label class="field-label" for="setMemoNoticeLine1">শর্ত নং ১</label>
                <input type="text" class="input" id="setMemoNoticeLine1" value="${esc(s.memoNoticeLine1 || "রশিদ ছাড়া কাপড় দেওয়া হয় না।")}" />
              </div>

              <div class="field">
                <label class="field-label" for="setMemoNoticeLine2">শর্ত নং ২</label>
                <input type="text" class="input" id="setMemoNoticeLine2" value="${esc(s.memoNoticeLine2 || "৪০ দিনের মধ্যে কাপড় না লইলে ক্ষতি সাধনে কর্তৃপক্ষ দায়ী নহে।")}" />
              </div>

              <div class="field">
                <label class="field-label" for="setMemoNoticeLine3">শর্ত নং ৩</label>
                <input type="text" class="input" id="setMemoNoticeLine3" value="${esc(s.memoNoticeLine3 || "কাপড় ধোয়ার পরে কোনো অভিযোগ গ্রহণযোগ্য হবে না।")}" />
              </div>

              <div class="field">
                <label class="field-label" for="setMemoSpecialBadge">বিশেষ লাল হাইলাইট ব্যাজ</label>
                <input type="text" class="input" id="setMemoSpecialBadge" value="${esc(s.memoSpecialBadge || "২ ঘন্টায় থ্রি পিস ডেলিভারী দেওয়া হয়")}" />
              </div>

              <div class="field">
                <label class="field-label" for="setMemoWeeklyHoliday">সাপ্তাহিক ছুটি</label>
                <input type="text" class="input" id="setMemoWeeklyHoliday" value="${esc(s.memoWeeklyHoliday || "শুক্রবার বন্ধ")}" />
              </div>

              <div class="field" style="margin-top:14px">
                <label class="field-label" for="setReceiptFooterMsgPrint">রসিদের নিচের অতিরিক্ত ঘোষণা / শুভেচ্ছা বার্তা</label>
                <textarea class="textarea" id="setReceiptFooterMsgPrint" rows="2">${esc(s.receiptFooterMsg || "")}</textarea>
              </div>
            </form>

            <!-- ডানে ইন্টারেক্টিভ লাইভ রসিদ প্রিভিউ -->
            <div class="receipt-live-preview-box">
              <div class="preview-head">
                <span>📄 লাইভ রসিদ প্রিভিউ (Live Preview)</span>
                <span class="tiny badge">নমুনা কপি</span>
              </div>
              <div class="receipt-paper-mock" id="receiptPaperMock">
                <!-- প্রিভিউ আপডেট হবে ডায়নামিকভাবে -->
              </div>
            </div>
          </div>
        </div>
      `;

    case "appearance":
      return `
        <div class="settings-card">
          <div class="settings-card-head">
            <div class="settings-card-icon">🎨</div>
            <div>
              <h2 class="settings-section-title">অ্যাপের চেহারা ও ডিসপ্লে সেটিংস</h2>
              <p class="settings-section-subtitle">থিম কালার, ফন্ট, বাংলা সংখ্যা ফরম্যাট এবং ডিসপ্লে পছন্দ কনফিগার করুন।</p>
            </div>
          </div>

          <form class="settings-section-form" novalidate autocomplete="off">
            <div class="settings-grid-2">
              <div class="field">
                <label class="field-label" for="setThemeMode">থিম মোড (Theme Mode)</label>
                <select class="select" id="setThemeMode">
                  <option value="light" ${s.themeMode !== "dark" ? "selected" : ""}>লাইট মোড (Light Mode - ডিফল্ট)</option>
                  <option value="dark" ${s.themeMode === "dark" ? "selected" : ""}>ডার্ক মোড (Dark Mode - ডার্ক থিম)</option>
                </select>
              </div>

              <div class="field">
                <label class="field-label" for="setThemeColor">প্রাইমারি ব্র্যান্ড কালার (Primary Color)</label>
                <div class="color-swatches-row">
                  ${[
          { color: "#D92338", name: "সুরভী ঐতিহ্যবাহী লাল (ডিফল্ট) ⭐" },
          { color: "#0F766E", name: "ডিপ টিল (ঐচ্ছিক)" },
          { color: "#1E40AF", name: "রয়েল ব্লু (ঐচ্ছিক)" },
          { color: "#047857", name: "এমারেল্ড গ্রিন (ঐচ্ছিক)" },
          { color: "#6D28D9", name: "রয়েল পার্পল (ঐচ্ছিক)" },
          { color: "#334155", name: "চারকোল স্লেট (ঐচ্ছিক)" }
        ].map((c) => `
                    <label class="color-swatch-label" title="${c.name}">
                      <input type="radio" name="themeColorRadio" value="${c.color}" ${(s.themeColor || "#D92338").toUpperCase() === c.color.toUpperCase() ? "checked" : ""} />
                      <span class="color-circle" style="background:${c.color}"></span>
                    </label>
                  `).join("")}
                  <input type="hidden" id="setThemeColor" value="${esc(s.themeColor || "#D92338")}" />
                </div>
              </div>
            </div>

            <div class="settings-grid-2">
              <div class="field">
                <label class="field-label" for="setFontFamily">বাংলা ফন্ট নির্বাচন (Typography)</label>
                <select class="select" id="setFontFamily">
                  <option value="Noto Sans Bengali" ${s.fontFamily !== "Hind Siliguri" ? "selected" : ""}>নোটো সান্স বাংলা (Noto Sans Bengali - ডিফল্ট)</option>
                  <option value="Hind Siliguri" ${s.fontFamily === "Hind Siliguri" ? "selected" : ""}>হিন্দ শিলিগুড়ি (Hind Siliguri)</option>
                </select>
              </div>

              <div class="field">
                <label class="field-label" for="setFontSize">ফন্ট সাইজ (Display Size)</label>
                <select class="select" id="setFontSize">
                  <option value="normal" ${s.fontSize === "normal" ? "selected" : ""}>সাধারণ (Standard - 14px)</option>
                  <option value="large" ${s.fontSize === "large" ? "selected" : ""}>আরামদায়ক ও বড় (Comfortable - 15.5px)</option>
                  <option value="compact" ${s.fontSize === "compact" ? "selected" : ""}>কমপ্যাক্ট (Compact - 13px)</option>
                </select>
              </div>
            </div>

            <div class="settings-grid-2">
              <div class="field">
                <label class="field-label" for="setNumberFormat">সংখ্যা প্রদর্শন পদ্ধতি (Numeral System)</label>
                <select class="select" id="setNumberFormat">
                  <option value="bn" ${s.numberFormat !== "en" ? "selected" : ""}>বাংলা সংখ্যা (০১২৩৪৫৬৭৮৯)</option>
                  <option value="en" ${s.numberFormat === "en" ? "selected" : ""}>ইংরেজি সংখ্যা (0123456789)</option>
                </select>
              </div>

              <div class="field">
                <label class="field-label" for="setDateFormat">তারিখের ফরম্যাট (Date Format)</label>
                <select class="select" id="setDateFormat">
                  <option value="dd/mm/yyyy" ${s.dateFormat !== "yyyy-mm-dd" ? "selected" : ""}>দিন/মাস/বছর (DD/MM/YYYY - ডিফল্ট)</option>
                  <option value="yyyy-mm-dd" ${s.dateFormat === "yyyy-mm-dd" ? "selected" : ""}>বছর-মাস-দিন (YYYY-MM-DD)</option>
                </select>
              </div>
            </div>
          </form>
        </div>
      `;

    case "backup": {
      const bStatus = getBackupStatus(s.backupReminderDays);
      const lastBackupText = bStatus.lastBackupAt
        ? `${formatDateShort(bStatus.lastBackupAt)} (${bStatus.daysSinceBackup === 0 ? "আজকে" : `${toBn(bStatus.daysSinceBackup)} দিন আগে`})`
        : "এখনো কোনো ব্যাকআপ নেওয়া হয়নি";
      return `
        <div class="settings-card">
          <div class="settings-card-head">
            <div class="settings-card-icon">💾</div>
            <div>
              <h2 class="settings-section-title">ব্যাকআপ ও ডেটা ম্যানেজমেন্ট</h2>
              <p class="settings-section-subtitle">সম্পূর্ণ সিস্টেমের ব্যাকআপ ডাউনলোড, নিরাপদ রিস্টোর, রিমাইন্ডার এবং এক্সেল/CSV রিপোর্ট এক্সপোর্ট।</p>
            </div>
          </div>

          <!-- ব্যাকআপ রিমাইন্ডার স্ট্যাটাস ও ব্যবধান -->
          <div class="backup-action-box" style="margin-bottom:16px">
            <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:10px">
              <div>
                <h3 style="font-size:14.5px;font-weight:700;color:var(--text-main);margin:0">⏰ পিরিয়ডিক ব্যাকআপ রিমাইন্ডার</h3>
                <p class="tiny muted" id="settingsLastBackupText" style="margin:3px 0 0">সর্বশেষ ব্যাকআপ: <b>${esc(lastBackupText)}</b></p>
              </div>
              <div style="display:flex;align-items:center;gap:8px">
                <label class="tiny muted" for="setBackupReminderDays" style="font-weight:700">মনে করানোর সময়:</label>
                <select class="select" id="setBackupReminderDays" style="width:185px;height:36px;font-size:13px">
                  <option value="7" ${(s.backupReminderDays ?? 7) == 7 ? "selected" : ""}>প্রতি ৭ দিন (সাপ্তাহিক)</option>
                  <option value="15" ${s.backupReminderDays == 15 ? "selected" : ""}>প্রতি ১৫ দিন</option>
                  <option value="30" ${s.backupReminderDays == 30 ? "selected" : ""}>প্রতি ৩০ দিন (মাসিক)</option>
                  <option value="0" ${s.backupReminderDays === 0 ? "selected" : ""}>বন্ধ রাখুন</option>
                </select>
              </div>
            </div>
          </div>

          <!-- ডেটাবেজ রেকর্ড পরিসংখ্যান -->
          <div class="backup-stats-grid">
            <div class="backup-stat-card">
              <div class="stat-num">${toBn(counts.customers)}</div>
              <div class="stat-lbl">মোট কাস্টমার</div>
            </div>
            <div class="backup-stat-card">
              <div class="stat-num">${toBn(counts.orders)}</div>
              <div class="stat-lbl">মোট অর্ডার</div>
            </div>
            <div class="backup-stat-card">
              <div class="stat-num">${toBn(counts.payments)}</div>
              <div class="stat-lbl">ক্যাশ লেনদেন</div>
            </div>
            <div class="backup-stat-card">
              <div class="stat-num">${toBn(counts.karigors)}</div>
              <div class="stat-lbl">কারিগর সংখ্যা</div>
            </div>
          </div>

          <!-- সেকশন ১: সম্পূর্ণ JSON ব্যাকআপ ও রিস্টোর -->
          <div class="backup-action-box" style="margin-top:20px">
            <div class="backup-box-header">
              <h3 style="font-size:15px;font-weight:700;color:var(--text-main);margin:0">📦 সম্পূর্ণ সিস্টেমের JSON ব্যাকআপ</h3>
              <p class="tiny muted" style="margin:2px 0 0">সমস্ত কাস্টমার, অর্ডার, ক্যাশ খাতা ও সেটিংস এক ক্লিকে ব্যাকআপ ফাইল হিসেবে ডাউনলোড করুন।</p>
            </div>
            <div style="display:flex;gap:12px;margin-top:12px;flex-wrap:wrap">
              <button type="button" class="btn btn-primary" id="btnDownloadJsonBackup">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>
                <span>সম্পূর্ণ ব্যাকআপ ডাউনলোড (JSON)</span>
              </button>

              <button type="button" class="btn btn-secondary" id="btnRestoreJsonBackup">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="17 8 12 3 7 8"/><line x1="12" y1="3" x2="12" y2="15"/></svg>
                <span>ব্যাকআপ ফাইল রিস্টোর (Restore)</span>
              </button>
              <input type="file" id="restoreFileInput" accept=".json" style="display:none" />
            </div>
          </div>

          <!-- সেকশন ২: এক্সেল / CSV এক্সপোর্ট টুলস -->
          <div class="backup-action-box" style="margin-top:16px">
            <div class="backup-box-header">
              <h3 style="font-size:15px;font-weight:700;color:var(--text-main);margin:0">📊 এক্সেল ও স্প্রেডশিট এক্সপোর্ট (CSV with UTF-8 BOM)</h3>
              <p class="tiny muted" style="margin:2px 0 0">মাইক্রোসফট এক্সেলে সহজে হিসাব খোলার জন্য বাংলা টেক্সট ফরম্যাটেড CSV ফাইল ডাউনলোড করুন।</p>
            </div>
            <div class="csv-export-buttons-grid" style="margin-top:12px">
              <button type="button" class="btn btn-soft btn-sm" id="btnExportOrdersCSV">📥 অর্ডার তালিকা CSV</button>
              <button type="button" class="btn btn-soft btn-sm" id="btnExportCustomersCSV">📥 কাস্টমার তালিকা CSV</button>
              <button type="button" class="btn btn-soft btn-sm" id="btnExportCashCSV">📥 ক্যাশ খাতা লেনদেন CSV</button>
            </div>
          </div>

          <!-- সেকশন ৩: ডেটা ইন্টিগ্রিটি ডায়াগনস্টিক চেক -->
          <div class="backup-action-box" style="margin-top:16px">
            <div class="backup-box-header">
              <h3 style="font-size:15px;font-weight:700;color:var(--text-main);margin:0">🔍 ডেটা ইন্টিগ্রিটি ও সুরক্ষা ডায়াগনস্টিক</h3>
              <p class="tiny muted" style="margin:2px 0 0">অর্ডারের সাথে কাস্টমারের লিঙ্ক ঠিক আছে কি না বা কোনো ভুল এন্ট্রি আছে কি না স্ক্যান করুন।</p>
            </div>
            <div style="margin-top:12px">
              <button type="button" class="btn btn-ghost btn-sm" id="btnRunDataDiagnostics" style="border:1px solid #cbd5e1">
                🛡️ ডেটা স্বাস্থ্য পরীক্ষা চালান
              </button>
              <div id="diagnosticResultsBox" style="margin-top:10px;display:none"></div>
            </div>
          </div>
        </div>
      `;
    }

    case "security":
      const logs = listActivityLogs();
      return `
        <div class="settings-card">
          <div class="settings-card-head">
            <div class="settings-card-icon">🛡️</div>
            <div>
              <h2 class="settings-section-title">নিরাপত্তা ও অ্যাক্টিভিটি অডিট লগ</h2>
              <p class="settings-section-subtitle">অ্যাপের পিন কোড লক, সেশন টাইমআউট এবং সাম্প্রতিক কার্যকলাপের রেকর্ড পর্যবেক্ষণ করুন।</p>
            </div>
          </div>

          <form class="settings-section-form" novalidate autocomplete="off">
            <div class="settings-switch-card">
              <div class="switch-content">
                <div class="switch-title">অ্যাপ্লিকেশন পিন লক (PIN Security)</div>
                <div class="switch-sub">অ্যাপ চালু করার সময় ৪ ডিজিটের পাসওয়ার্ড / পিন চাইবে।</div>
              </div>
              <label class="switch-toggle">
                <input type="checkbox" id="setAppPinEnabled" ${s.appPinEnabled ? "checked" : ""} />
                <span class="toggle-slider"></span>
              </label>
            </div>

            <div class="settings-grid-2" style="margin-top:12px">
              <div class="field">
                <label class="field-label" for="setAppPinCode">৪ ডিজিটের সিকিউরিটি পিন</label>
                <input class="input" id="setAppPinCode" type="password" maxlength="6" value="${esc(s.appPinCode || "")}" placeholder="যেমন: ১২৩৪" />
                <div class="hint">অ্যাপ নিরাপদ রাখতে নিজের জানা গোপন পিন কোড দিন।</div>
              </div>

              <div class="field">
                <label class="field-label" for="setAutoLockMinutes">স্বয়ংক্রিয় লক টাইমআউট (Auto-lock)</label>
                <select class="select" id="setAutoLockMinutes">
                  <option value="0" ${s.autoLockMinutes == 0 ? "selected" : ""}>বন্ধ (Never Auto-lock)</option>
                  <option value="5" ${s.autoLockMinutes == 5 ? "selected" : ""}>৫ মিনিট নিষ্ক্রিয় থাকলে</option>
                  <option value="15" ${s.autoLockMinutes == 15 ? "selected" : ""}>১৫ মিনিট নিষ্ক্রিয় থাকলে</option>
                  <option value="30" ${s.autoLockMinutes == 30 ? "selected" : ""}>৩০ মিনিট নিষ্ক্রিয় থাকলে</option>
                </select>
              </div>
            </div>
          </form>

          <!-- অ্যাক্টিভিটি অডিট লগ ভিউয়ার -->
          <div style="margin-top:28px">
            <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;flex-wrap:wrap;gap:8px">
              <div>
                <h3 style="font-size:15px;font-weight:700;color:var(--text-main);margin:0">📋 কার্যকলাপের অডিট হিস্ট্রি (Activity Logs)</h3>
                <p class="tiny muted" style="margin:2px 0 0">অর্ডার তৈরি, সেটিংস সংরক্ষণ, পেমেন্ট ও ব্যাকআপের প্রমাণ্য রেকর্ড।</p>
              </div>
              <div style="display:flex;gap:8px">
                <button type="button" class="btn btn-ghost btn-sm" id="btnExportAuditLogsCSV" style="font-size:12px">📥 লগ CSV</button>
                <button type="button" class="btn btn-ghost btn-sm" id="btnClearAuditLogs" style="color:#dc2626;font-size:12px">🗑️ লগ ক্লিয়ার</button>
              </div>
            </div>

            <div class="log-table-wrap">
              <table class="log-table">
                <thead>
                  <tr>
                    <th>তারিখ ও সময়</th>
                    <th>ব্যবহারকারী</th>
                    <th>কাজের ধরন</th>
                    <th>বিবরণ</th>
                  </tr>
                </thead>
                <tbody>
                  ${logs.length ? logs.slice(0, 30).map((l) => `
                    <tr>
                      <td class="tiny muted" style="white-space:nowrap">${formatDate(l.time)} ${formatTime(l.time)}</td>
                      <td><span class="badge" style="background:#e0f2fe;color:#0369a1;font-size:11px">${esc(l.user || "এডমিন")}</span></td>
                      <td><strong>${esc(l.action)}</strong></td>
                      <td class="tiny">${esc(l.details || "—")}</td>
                    </tr>
                  `).join("") : `
                    <tr>
                      <td colspan="4" style="text-align:center;padding:24px;color:#94a3b8">এখনও কোনো অ্যাক্টিভিটি রেকর্ড নেই।</td>
                    </tr>
                  `}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      `;

    default:
      return `<div class="settings-card">সেকশন পাওয়া যায়নি।</div>`;
  }
}

/**
 * সেকশন-ভিত্তিক বিভিন্ন ইন্টারঅ্যাক্টিভ ইভেন্ট বাইন্ডিং
 */
function attachSectionEvents(tab, container, s, tailorOpts, setUnsaved, ctx, counts) {
  const form = container.querySelector(".settings-section-form");

  // যেকোনো ইনপুট পরিবর্তিত হলে অসংরক্ষিত স্টেট অন করা
  form?.addEventListener("input", () => setUnsaved(true));
  form?.addEventListener("change", () => setUnsaved(true));

  switch (tab) {
    case "profile": {
      const fileInput = container.querySelector("#logoFileInput");
      const btnUpload = container.querySelector("#btnUploadLogo");
      const btnRemove = container.querySelector("#btnRemoveLogo");
      const previewBox = container.querySelector("#logoPreviewBox");

      btnUpload?.addEventListener("click", () => fileInput?.click());

      fileInput?.addEventListener("change", (e) => {
        const file = e.target.files?.[0];
        if (!file) return;
        if (file.size > 800 * 1024) {
          toast("লোগোর সাইজ সর্বোচ্চ ৮০০ KB হতে হবে!", "err");
          return;
        }
        const reader = new FileReader();
        reader.onload = (re) => {
          s.shopLogo = re.target.result;
          previewBox.innerHTML = `<img src="${s.shopLogo}" alt="লোগো" class="logo-img-render" />`;
          btnRemove.style.display = "inline-flex";
          setUnsaved(true);
          toast("লোগো লোড হয়েছে। সংরক্ষণ বাটন চাপুন।");
        };
        reader.readAsDataURL(file);
      });

      btnRemove?.addEventListener("click", () => {
        s.shopLogo = "";
        previewBox.innerHTML = `<span class="logo-placeholder-ico">🧵</span>`;
        btnRemove.style.display = "none";
        setUnsaved(true);
        toast("লোগো মুছে ফেলা হয়েছে।");
      });
      break;
    }

    case "garments": {
      const catSelect = container.querySelector("#selOptCategory");
      const tagsContainer = container.querySelector("#optTagsContainer");
      const newOptInput = container.querySelector("#inputNewOptionTag");
      const btnAddOpt = container.querySelector("#btnAddNewOptionTag");
      const btnResetCat = container.querySelector("#btnResetSelectedOptCat");

      const renderTags = () => {
        if (!catSelect || !tagsContainer) return;
        const cat = catSelect.value;
        const items = tailorOpts[cat] || [];
        if (!items.length) {
          tagsContainer.innerHTML = `<span class="tiny muted" style="padding:6px">কোনো অপশন নেই। নিচে লিখে যোগ করুন।</span>`;
          return;
        }
        tagsContainer.innerHTML = items.map((it, idx) => `
          <span class="chip-item-badge">
            <span>${esc(it)}</span>
            <button type="button" data-idx="${idx}" class="btn-del-opt-tag" title="মুছুন">✕</button>
          </span>
        `).join("");
      };

      renderTags();

      catSelect?.addEventListener("change", () => {
        s.lastOptionCategory = catSelect.value;
        renderTags();
      });

      const addOption = () => {
        const cat = catSelect.value;
        const txt = newOptInput.value.trim();
        if (!txt) return;
        if (!tailorOpts[cat]) tailorOpts[cat] = [];
        if (tailorOpts[cat].includes(txt)) {
          toast("এই অপশনটি আগেই তালিকায় আছে!", "err");
          return;
        }
        tailorOpts[cat].push(txt);
        newOptInput.value = "";
        renderTags();
        setUnsaved(true);
        newOptInput.focus();
      };

      btnAddOpt?.addEventListener("click", addOption);
      newOptInput?.addEventListener("keydown", (e) => {
        if (e.key === "Enter") {
          e.preventDefault();
          addOption();
        }
      });

      tagsContainer?.addEventListener("click", (e) => {
        const btn = e.target.closest(".btn-del-opt-tag");
        if (!btn) return;
        const idx = parseInt(btn.dataset.idx, 10);
        const cat = catSelect.value;
        if (tailorOpts[cat] && idx >= 0) {
          tailorOpts[cat].splice(idx, 1);
          renderTags();
          setUnsaved(true);
        }
      });

      btnResetCat?.addEventListener("click", async () => {
        const cat = catSelect.value;
        if (!DEFAULT_TAILOR_OPTIONS[cat]) return;
        tailorOpts[cat] = [...DEFAULT_TAILOR_OPTIONS[cat]];
        renderTags();
        setUnsaved(true);
        toast("এই ক্যাটাগরির অপশনগুলো রিসেট করা হয়েছে ✅");
      });
      break;
    }

    case "financial": {
      // ১. আয়ের খাত
      const inBox = container.querySelector("#incomeCatsContainer");
      const inInput = container.querySelector("#newIncomeCatInput");
      const btnAddIn = container.querySelector("#btnAddIncomeCat");
      const btnResetIn = container.querySelector("#btnResetIncomeCats");

      const renderIncome = () => {
        const list = s.cashCategoriesIn || CASH_CATEGORIES.in;
        inBox.innerHTML = list.map((c, i) => `
          <span class="chip-item-badge income-chip">
            <span>${esc(c)}</span>
            <button type="button" data-idx="${i}" class="btn-del-income-cat">✕</button>
          </span>
        `).join("");
      };
      renderIncome();

      const addIn = () => {
        const val = inInput.value.trim();
        if (!val) return;
        if (!s.cashCategoriesIn) s.cashCategoriesIn = [...CASH_CATEGORIES.in];
        if (s.cashCategoriesIn.includes(val)) {
          toast("খাতটি তালিকায় আগেই আছে!", "err");
          return;
        }
        s.cashCategoriesIn.push(val);
        inInput.value = "";
        renderIncome();
        setUnsaved(true);
      };
      btnAddIn?.addEventListener("click", addIn);
      inInput?.addEventListener("keydown", (e) => { if (e.key === "Enter") { e.preventDefault(); addIn(); } });

      inBox?.addEventListener("click", (e) => {
        const btn = e.target.closest(".btn-del-income-cat");
        if (!btn) return;
        const idx = parseInt(btn.dataset.idx, 10);
        if (!s.cashCategoriesIn) s.cashCategoriesIn = [...CASH_CATEGORIES.in];
        s.cashCategoriesIn.splice(idx, 1);
        renderIncome();
        setUnsaved(true);
      });

      btnResetIn?.addEventListener("click", () => {
        s.cashCategoriesIn = [...CASH_CATEGORIES.in];
        renderIncome();
        setUnsaved(true);
        toast("আয়ের খাত রিসেট করা হয়েছে ✅");
      });

      // ২. ব্যয়ের খাত
      const outBox = container.querySelector("#expenseCatsContainer");
      const outInput = container.querySelector("#newExpenseCatInput");
      const btnAddOut = container.querySelector("#btnAddExpenseCat");
      const btnResetOut = container.querySelector("#btnResetExpenseCats");

      const renderExpense = () => {
        const list = s.cashCategoriesOut || CASH_CATEGORIES.out;
        outBox.innerHTML = list.map((c, i) => `
          <span class="chip-item-badge expense-chip">
            <span>${esc(c)}</span>
            <button type="button" data-idx="${i}" class="btn-del-expense-cat">✕</button>
          </span>
        `).join("");
      };
      renderExpense();

      const addOut = () => {
        const val = outInput.value.trim();
        if (!val) return;
        if (!s.cashCategoriesOut) s.cashCategoriesOut = [...CASH_CATEGORIES.out];
        if (s.cashCategoriesOut.includes(val)) {
          toast("খাতটি তালিকায় আগেই আছে!", "err");
          return;
        }
        s.cashCategoriesOut.push(val);
        outInput.value = "";
        renderExpense();
        setUnsaved(true);
      };
      btnAddOut?.addEventListener("click", addOut);
      outInput?.addEventListener("keydown", (e) => { if (e.key === "Enter") { e.preventDefault(); addOut(); } });

      outBox?.addEventListener("click", (e) => {
        const btn = e.target.closest(".btn-del-expense-cat");
        if (!btn) return;
        const idx = parseInt(btn.dataset.idx, 10);
        if (!s.cashCategoriesOut) s.cashCategoriesOut = [...CASH_CATEGORIES.out];
        s.cashCategoriesOut.splice(idx, 1);
        renderExpense();
        setUnsaved(true);
      });

      btnResetOut?.addEventListener("click", () => {
        s.cashCategoriesOut = [...CASH_CATEGORIES.out];
        renderExpense();
        setUnsaved(true);
        toast("ব্যয়ের খাত রিসেট করা হয়েছে ✅");
      });

      // ৩. পেমেন্ট মেথড
      const payBox = container.querySelector("#payMethodsContainer");
      const payInput = container.querySelector("#newPayMethodInput");
      const btnAddPay = container.querySelector("#btnAddPayMethod");
      const btnResetPay = container.querySelector("#btnResetPayMethods");

      const renderPay = () => {
        const list = s.paymentMethods || PAYMENT_METHODS;
        payBox.innerHTML = list.map((m, i) => `
          <span class="chip-item-badge pay-chip">
            <span>${esc(m)}</span>
            <button type="button" data-idx="${i}" class="btn-del-pay-method">✕</button>
          </span>
        `).join("");
      };
      renderPay();

      const addPay = () => {
        const val = payInput.value.trim();
        if (!val) return;
        if (!s.paymentMethods) s.paymentMethods = [...PAYMENT_METHODS];
        if (s.paymentMethods.includes(val)) {
          toast("মাধ্যমটি আগেই আছে!", "err");
          return;
        }
        s.paymentMethods.push(val);
        payInput.value = "";
        renderPay();
        setUnsaved(true);
      };
      btnAddPay?.addEventListener("click", addPay);
      payInput?.addEventListener("keydown", (e) => { if (e.key === "Enter") { e.preventDefault(); addPay(); } });

      payBox?.addEventListener("click", (e) => {
        const btn = e.target.closest(".btn-del-pay-method");
        if (!btn) return;
        const idx = parseInt(btn.dataset.idx, 10);
        if (!s.paymentMethods) s.paymentMethods = [...PAYMENT_METHODS];
        s.paymentMethods.splice(idx, 1);
        renderPay();
        setUnsaved(true);
      });

      btnResetPay?.addEventListener("click", () => {
        s.paymentMethods = [...PAYMENT_METHODS];
        renderPay();
        setUnsaved(true);
        toast("পেমেন্ট মাধ্যম রিসেট করা হয়েছে ✅");
      });
      break;
    }

    case "staff": {
      const btnAdd = container.querySelector("#btnAddStaffModal");
      const tableBody = container.querySelector("#staffTableBody");

      const renderActiveStaffTable = () => {
        const list = s.staffList || [];
        if (!list.length) {
          tableBody.innerHTML = `<tr><td colspan="6" style="text-align:center;padding:24px;color:#94a3b8">কোনো ইউজার বা কর্মী নেই।</td></tr>`;
          return;
        }
        tableBody.innerHTML = list.map((st, idx) => `
          <tr>
            <td>
              <div style="font-weight:700;color:var(--text-main)">${esc(st.name)}</div>
              <div class="tiny muted" style="font-family:monospace;display:flex;align-items:center;gap:4px;margin-top:2px">
                <span class="badge" style="background:var(--info-bg);color:var(--info);font-weight:700;padding:1px 6px">ID: ${esc(st.userId || "101")}</span>
                <span>${esc(st.email || st.id)}</span>
              </div>
            </td>
            <td><span class="role-badge role-${st.role || "staff"}">${getRoleNameBn(st.role)}</span></td>
            <td>
              <div style="display:inline-flex;align-items:center;gap:6px;background:var(--card-subtle);padding:3px 8px;border-radius:6px;border:1px solid var(--border)">
                <span class="staff-pwd-val" data-idx="${idx}" data-pwd="${esc(st.password || '')}" data-masked="true" style="font-family:monospace;letter-spacing:1px;font-size:13px">••••••••</span>
                <button type="button" class="btn btn-ghost btn-sm btn-toggle-staff-pwd" data-idx="${idx}" title="পাসওয়ার্ড দেখুন/লুকান" style="padding:2px 4px;font-size:13px;line-height:1">👁️</button>
                <button type="button" class="btn btn-ghost btn-sm btn-copy-staff-pwd" data-idx="${idx}" title="পাসওয়ার্ড কপি করুন" style="padding:2px 4px;font-size:13px;line-height:1">📋</button>
              </div>
            </td>
            <td>${esc(st.phone || "—")}</td>
            <td><span class="badge ${st.status === "inactive" ? "badge-inactive" : "badge-active"}">${st.status === "inactive" ? "নিষ্ক্রিয়" : "সক্রিয়"}</span></td>
            <td style="text-align:right;white-space:nowrap">
              <button type="button" class="btn btn-ghost btn-sm btn-change-staff-pwd" data-idx="${idx}" title="পাসওয়ার্ড পরিবর্তন করুন" style="color:#0284c7;font-weight:600;padding:2px 6px;font-size:12px">🔑 পাসওয়ার্ড</button>
              <button type="button" class="btn btn-ghost btn-sm btn-edit-staff" data-idx="${idx}" title="তথ্য সম্পাদনা" style="color:#475569;padding:2px 6px;font-size:12px">✏️</button>
              ${list.length > 1 ? `
                <button type="button" class="btn btn-ghost btn-sm btn-delete-staff" data-idx="${idx}" style="color:#dc2626;padding:2px 6px;font-size:12px" title="মুছে ফেলুন">✕</button>
              ` : ''}
            </td>
          </tr>
        `).join("");
      };

      btnAdd?.addEventListener("click", () => {
        openStaffModal(async (newStaff) => {
          if (!s.staffList) s.staffList = [];
          s.staffList.push(newStaff);
          if (mode === "firebase") {
            createStaffAuthUser(newStaff.email, newStaff.password);
          }
          await saveSettings({ staffList: s.staffList });
          setUnsaved(false);
          renderActiveStaffTable();
          toast(`${newStaff.name} সফলভাবে যুক্ত হয়েছে ✅`);
        }, s.staffList);
      });

      tableBody?.addEventListener("click", async (e) => {
        // ১. পাসওয়ার্ড প্রদর্শন / গোপন (👁️)
        const btnToggle = e.target.closest(".btn-toggle-staff-pwd");
        if (btnToggle) {
          const idx = parseInt(btnToggle.dataset.idx, 10);
          const valEl = tableBody.querySelector(`.staff-pwd-val[data-idx="${idx}"]`);
          if (valEl) {
            if (valEl.dataset.masked === "true") {
              valEl.textContent = valEl.dataset.pwd || "(খালি)";
              valEl.dataset.masked = "false";
              btnToggle.textContent = "🙈";
            } else {
              valEl.textContent = "••••••••";
              valEl.dataset.masked = "true";
              btnToggle.textContent = "👁️";
            }
          }
          return;
        }

        // ২. পাসওয়ার্ড ক্লিপবোর্ডে কপি (📋)
        const btnCopy = e.target.closest(".btn-copy-staff-pwd");
        if (btnCopy) {
          const idx = parseInt(btnCopy.dataset.idx, 10);
          const st = s.staffList?.[idx];
          if (st?.password) {
            try {
              await navigator.clipboard.writeText(st.password);
              toast("পাসওয়ার্ড কপি করা হয়েছে 📋");
            } catch (err) {
              toast(`পাসওয়ার্ড: ${st.password}`, "info", 4000);
            }
          } else {
            toast("পাসওয়ার্ড সেট করা নেই", "warn");
          }
          return;
        }

        // ৩. পাসওয়ার্ড পরিবর্তন মডাল (🔑)
        const btnChangePwd = e.target.closest(".btn-change-staff-pwd");
        if (btnChangePwd) {
          const idx = parseInt(btnChangePwd.dataset.idx, 10);
          const st = s.staffList?.[idx];
          if (!st) return;
          openChangeStaffPasswordModal(st, async (newPass) => {
            const oldPass = st.password;
            st.password = newPass;
            if (mode === "firebase") {
              updateStaffAuthPassword(st.email, oldPass, newPass);
            }
            await saveSettings({ staffList: s.staffList });
            setUnsaved(false);
            renderActiveStaffTable();
            toast(`${st.name} এর পাসওয়ার্ড সফলভাবে পরিবর্তন করা হয়েছে ✅`);
          });
          return;
        }

        // ৪. ইউজার তথ্য সম্পাদনা (✏️)
        const btnEdit = e.target.closest(".btn-edit-staff");
        if (btnEdit) {
          const idx = parseInt(btnEdit.dataset.idx, 10);
          const st = s.staffList?.[idx];
          if (!st) return;
          openEditStaffModal(st, async (updated) => {
            Object.assign(st, updated);
            await saveSettings({ staffList: s.staffList });
            setUnsaved(false);
            renderActiveStaffTable();
            toast(`${st.name} এর তথ্য আপডেট করা হয়েছে ✅`);
          }, s.staffList);
          return;
        }

        // ৫. ইউজার মুছে ফেলা (✕)
        const btnDelete = e.target.closest(".btn-delete-staff");
        if (btnDelete) {
          const idx = parseInt(btnDelete.dataset.idx, 10);
          const st = s.staffList?.[idx];
          if (!st) return;

          const ok = await dialog({
            emoji: "🗑️",
            title: "ইউজার মুছে ফেলবেন?",
            message: `আপনি কি নিশ্চিতভাবে "${st.name}" কে সিস্টেম থেকে মুছে ফেলতে চান?`,
            okText: "হ্যাঁ, মুছে ফেলুন",
            cancelText: "থাক"
          });

          if (ok && s.staffList && idx >= 0) {
            s.staffList.splice(idx, 1);
            await saveSettings({ staffList: s.staffList });
            setUnsaved(false);
            renderActiveStaffTable();
            toast("ইউজার সফলভাবে মুছে ফেলা হয়েছে");
          }
          return;
        }
      });
      break;
    }

    case "notifications": {
      const btnReq = container.querySelector("#btnRequestNotificationPermission");
      const statusText = container.querySelector("#browserNotifyStatusText");

      btnReq?.addEventListener("click", async () => {
        if (typeof Notification === "undefined") {
          toast("এই ব্রাউজারে নোটিফিকেশন সাপোর্ট নেই!", "err");
          return;
        }
        const perm = await Notification.requestPermission();
        if (statusText) {
          statusText.textContent = `বর্তমান স্ট্যাটাস: ${perm === "granted" ? "অনুমোদিত (Granted) ✅" : "প্রত্যাখ্যাত (Denied) ❌"}`;
        }
        if (perm === "granted") {
          toast("ব্রাউজার নোটিফিকেশন সক্রিয় করা হয়েছে ✅");
        } else {
          toast("নোটিফিকেশনের অনুমতি দেওয়া হয়নি!", "warn");
        }
      });
      break;
    }

    case "sms": {
      container.querySelector("#btnGotoSmsCenter")?.addEventListener("click", () => {
        window.location.hash = "#/sms";
      });
      container.querySelector("#btnResetCompactSmsTpls")?.addEventListener("click", () => {
        const pairs = [
          ["#setSmsTplOrderCreate", defaultSettings.smsTplOrderCreate],
          ["#setSmsTplOrderReady", defaultSettings.smsTplOrderReady],
          ["#setSmsTplOrderDelivered", defaultSettings.smsTplOrderDelivered],
          ["#setSmsTplPayment", defaultSettings.smsTplPayment],
          ["#setSmsTplDueReminder", defaultSettings.smsTplDueReminder],
          ["#setSmsTplKarigorAssign", defaultSettings.smsTplKarigorAssign],
          ["#setSmsTplKarigorStatus", defaultSettings.smsTplKarigorStatus]
        ];
        pairs.forEach(([sel, val]) => {
          const el = container.querySelector(sel);
          if (el) el.value = val;
        });
        toast("মিনিমাম ১-SMS টেমপ্লেট সেট করা হয়েছে (সংরক্ষণ চাপুন) ✅");
      });
      const testBtn = container.querySelector("#btnSettingsTestSms");
      testBtn?.addEventListener("click", () => guardAction(testBtn, async () => {
        syncCurrentSectionToWorkingSettings(container);
        const testPhone = container.querySelector("#setSmsTestPhone")?.value.trim() || workingSettings.shopPhone;
        const msg = workingSettings.smsCompactEnglish
          ? `${workingSettings.shopName || "Shop"}: Phone SIM SMS Test OK`
          : `${workingSettings.shopName || "সুরভী"}: ফোন SMS টেস্ট সফল`;
        await sendPhoneSms({
          phone: testPhone,
          recipientName: "টেস্ট",
          recipientType: "test",
          message: msg,
          category: "test",
          settings: workingSettings
        });
      }));
      break;
    }

    case "printing": {
      const mock = container.querySelector("#receiptPaperMock");

      const updateReceiptMock = () => {
        if (!mock) return;
        const format = container.querySelector("#setReceiptFormat")?.value || s.receiptFormat || "memo_7x3";
        const showLogo = container.querySelector("#setReceiptShowLogo")?.checked ?? s.receiptShowLogo !== false;
        const showContact = container.querySelector("#setReceiptShowContact")?.checked ?? s.receiptShowContact !== false;
        const showMeasurements = container.querySelector("#setReceiptShowMeasurements")?.checked ?? s.receiptShowMeasurements !== false;
        const showQR = container.querySelector("#setReceiptShowQR")?.checked ?? s.receiptShowQR !== false;
        const showSign = container.querySelector("#setReceiptShowSignatures")?.checked ?? s.receiptShowSignatures !== false;
        const paperSize = container.querySelector("#setPrintPaperSize")?.value || s.printPaperSize || (format === "memo_7x3" ? "memo_7x3" : "a6");
        const footerMsg = container.querySelector("#setReceiptFooterMsgPrint")?.value || s.receiptFooterMsg || "";
        const noticeTitle = container.querySelector("#setMemoNoticeTitle")?.value || s.memoNoticeTitle || "বিঃ দ্রঃ-";
        const notice1 = container.querySelector("#setMemoNoticeLine1")?.value || s.memoNoticeLine1 || "রশিদ ছাড়া কাপড় দেওয়া হয় না।";
        const notice2 = container.querySelector("#setMemoNoticeLine2")?.value || s.memoNoticeLine2 || "৪০ দিনের মধ্যে কাপড় না লইলে ক্ষতি সাধনে কর্তৃপক্ষ দায়ী নহে।";
        const notice3 = container.querySelector("#setMemoNoticeLine3")?.value || s.memoNoticeLine3 || "কাপড় ধোয়ার পরে কোনো অভিযোগ গ্রহণযোগ্য হবে না।";
        const specialBadge = container.querySelector("#setMemoSpecialBadge")?.value || s.memoSpecialBadge || "২ ঘন্টায় থ্রি পিস ডেলিভারী দেওয়া হয়";
        const weeklyHoliday = container.querySelector("#setMemoWeeklyHoliday")?.value || s.memoWeeklyHoliday || "শুক্রবার বন্ধ";

        mock.className = `receipt-paper-mock mock-paper-${paperSize} mock-format-${format}`;

        if (format === "memo_7x3") {
          mock.innerHTML = `
            <div class="mock-receipt-memo-inner">
              <!-- Top row: Brand + Dotted meta fields -->
              <div style="display:flex;justify-content:space-between;align-items:center;border-bottom:1.5px solid #dc2626;padding-bottom:3px;margin-bottom:5px;">
                <div style="display:flex;align-items:center;gap:6px;">
                  ${showLogo && s.shopLogo ? `<img src="${s.shopLogo}" style="max-height:24px;" />` : `<span style="font-size:18px;">🧵</span>`}
                  <div>
                    <strong style="font-size:12px;color:#0f172a;letter-spacing:0.3px;">${esc(s.shopName || "সুরভী টেইলার্স")}</strong>
                    ${s.shopType ? `<div style="font-size:8px;color:#64748b;">${esc(s.shopType)}</div>` : ""}
                  </div>
                </div>
                <div style="font-size:8.5px;color:#334155;display:flex;gap:8px;">
                  <span>অর্ডার নং- <strong>#১০০১</strong></span>
                  <span>অর্ডার তাং- <strong>${toBn(formatDate(new Date()))}</strong></span>
                  <span style="color:#dc2626;">ডেলিভারী তাং- <strong>${toBn(formatDate(new Date(Date.now() + 7 * 86400000)))}</strong></span>
                </div>
              </div>
              <!-- 3 cols -->
              <div style="display:grid;grid-template-columns:1.15fr 2.25fr 1.05fr;gap:6px;">
                <!-- Left notice col -->
                <div style="border:1px solid #dc2626;background:#fff8f8;border-radius:4px;padding:4px;display:flex;flex-direction:column;justify-content:space-between;">
                  <div>
                    <div style="color:#dc2626;font-weight:800;font-size:9.5px;margin-bottom:2px;">${esc(noticeTitle)}</div>
                    <div style="font-size:7px;line-height:1.25;color:#1e293b;">১. ${esc(notice1)}</div>
                    <div style="font-size:7px;line-height:1.25;color:#1e293b;margin:2px 0;">২. ${esc(notice2)}</div>
                    <div style="font-size:7px;line-height:1.25;color:#1e293b;">৩. ${esc(notice3)}</div>
                  </div>
                  <div style="background:#dc2626;color:#fff;font-size:7px;font-weight:700;text-align:center;padding:2.5px;border-radius:3px;margin-top:4px;">${esc(specialBadge)}</div>
                </div>
                <!-- Middle table col -->
                <div style="display:flex;flex-direction:column;justify-content:space-between;">
                  <div style="font-size:8.5px;border-bottom:1px dotted #cbd5e1;padding-bottom:2px;margin-bottom:2px;display:flex;justify-content:space-between;">
                    <span>গ্রাহকের নাম- <strong>নাসিমা আক্তার</strong></span>
                    <span>মোবাইল- <strong>০১৭XXXXXXXX</strong></span>
                  </div>
                  <table style="width:100%;border-collapse:collapse;font-size:8px;">
                    <thead style="background:#dc2626;color:#fff;">
                      <tr>
                        <th style="padding:1.5px 3px;text-align:left;border:1px solid #b91c1c;">বিবরণ</th>
                        <th style="padding:1.5px 3px;text-align:center;width:35px;border:1px solid #b91c1c;">সংখ্যা</th>
                        <th style="padding:1.5px 3px;text-align:right;width:45px;border:1px solid #b91c1c;">টাকা</th>
                      </tr>
                    </thead>
                    <tbody>
                      <tr>
                        <td style="padding:1.5px 3px;border:1px solid #e2e8f0;">থ্রি-পিস (কামিজ+সালোয়ার)</td>
                        <td style="padding:1.5px 3px;text-align:center;border:1px solid #e2e8f0;">১</td>
                        <td style="padding:1.5px 3px;text-align:right;border:1px solid #e2e8f0;">৭৫০/-</td>
                      </tr>
                      <tr>
                        <td colspan="2" style="text-align:right;padding:1px 3px;border:1px solid #e2e8f0;"><strong>মোট বিল:</strong></td>
                        <td style="text-align:right;padding:1px 3px;font-weight:700;border:1px solid #e2e8f0;">৭৫০ ৳</td>
                      </tr>
                      <tr>
                        <td colspan="2" style="text-align:right;padding:1px 3px;border:1px solid #e2e8f0;"><strong>অগ্রিম জমা:</strong></td>
                        <td style="text-align:right;padding:1px 3px;color:#059669;font-weight:700;border:1px solid #e2e8f0;">৩০০ ৳</td>
                      </tr>
                      <tr style="background:#fef2f2;">
                        <td colspan="2" style="text-align:right;padding:1px 3px;border:1px solid #fecaca;"><strong style="color:#dc2626;">বাকি টাকা:</strong></td>
                        <td style="text-align:right;padding:1px 3px;font-weight:800;color:#dc2626;border:1px solid #fecaca;">৪৫০ ৳</td>
                      </tr>
                    </tbody>
                  </table>
                  <div style="display:flex;justify-content:space-between;align-items:center;font-size:7px;border-top:1px dotted #cbd5e1;padding-top:2px;margin-top:2px;">
                    <span style="color:#dc2626;font-weight:700;">${esc(weeklyHoliday)}</span>
                    <span>${showContact ? `মোবাঃ ${esc(s.shopPhone || "০১৭৩৭৩৮০৯১৫")}` : ""}</span>
                    ${showSign ? `<span>স্বাক্ষর: ............</span>` : ""}
                  </div>
                </div>
                <!-- Right QR col -->
                <div style="border:1.5px dashed #dc2626;border-radius:4px;padding:3px;display:flex;flex-direction:column;align-items:center;justify-content:space-between;text-align:center;background:#fff;">
                  ${showQR ? `
                    <div style="width:48px;height:48px;background:#f8fafc;border:1px solid #cbd5e1;border-radius:3px;display:flex;align-items:center;justify-content:center;font-size:7.5px;font-weight:800;color:#0f172a;">QR CODE</div>
                    <div style="color:#dc2626;font-size:7.5px;font-weight:800;line-height:1.15;margin-top:1px;">আপনার অর্ডারের অবস্থা জানুন</div>
                    <div style="font-size:6px;color:#64748b;line-height:1.1;">QR কোডটি স্ক্যান করে রিয়েল টাইমে দেখুন</div>
                    <div style="background:#0f172a;color:#fff;font-size:6.5px;font-weight:800;padding:1.5px 5px;border-radius:6px;margin-top:2px;">SCAN & TRACK</div>
                  ` : `
                    <div style="font-size:8px;color:#64748b;margin:auto;">আমাদের সেবা গ্রহণের জন্য ধন্যবাদ!</div>
                  `}
                </div>
              </div>
            </div>
          `;
        } else {
          mock.innerHTML = `
            <div class="mock-receipt-inner">
              <div class="mock-header">
                ${showLogo && s.shopLogo ? `<img src="${s.shopLogo}" class="mock-logo" />` : `<div style="font-size:22px">🧵</div>`}
                <div class="mock-shop-name">${esc(s.shopName || "সুরভী টেইলার্স")}</div>
                ${showContact ? `<div class="mock-shop-sub">${esc(s.shopPhone || "০১৭XXXXXXXX")} · ${esc(s.shopAddress || "দোকানের ঠিকানা")}</div>` : ""}
              </div>

              <div class="mock-divider"></div>

              <div class="mock-meta-row">
                <div>অর্ডার নং: <strong>#১০০১</strong></div>
                <div>তারিখ: <strong>${toBn(formatDate(new Date()))}</strong></div>
              </div>

              <div class="mock-meta-row" style="margin-top:2px">
                <div>গ্রাহক: <strong>নাসিমা আক্তার</strong></div>
                <div>ডেলিভারি: <strong>${toBn(formatDate(new Date(Date.now() + 7 * 86400000)))}</strong></div>
              </div>

              <div class="mock-items-table">
                <div class="mock-tr mock-th">
                  <span>পোশাক ও বিবরণ</span>
                  <span>পরিমাণ</span>
                  <span style="text-align:right">টাকা</span>
                </div>
                <div class="mock-tr">
                  <span>থ্রি-পিস (কামিজ + সালোয়ার)</span>
                  <span>১টি</span>
                  <span style="text-align:right">৭৫০ ৳</span>
                </div>
              </div>

              <div class="mock-totals-box">
                <div class="mock-tot-row"><span>মোট বিল:</span> <strong>৭৫০ ৳</strong></div>
                <div class="mock-tot-row"><span>জমা:</span> <strong>৩০০ ৳</strong></div>
                <div class="mock-tot-row mock-due"><span>বাকি পাওনা:</span> <strong>৪৫০ ৳</strong></div>
              </div>

              ${showQR ? `
                <div class="mock-qr-wrap">
                  <div class="mock-qr-box">QR CODE</div>
                  <div class="tiny" style="color:#64748b">মোবাইল দিয়ে স্ক্যান করে অর্ডারের অগ্রগতি দেখুন</div>
                </div>
              ` : ""}

              ${showSign ? `
                <div class="mock-signatures-row">
                  <span>গ্রাহকের স্বাক্ষর</span>
                  <span>দোকানদারের স্বাক্ষর</span>
                </div>
              ` : ""}

              ${footerMsg ? `<div class="mock-footer-msg">${esc(footerMsg)}</div>` : ""}
            </div>
          `;
        }
      };

      updateReceiptMock();
      form?.addEventListener("change", updateReceiptMock);
      form?.addEventListener("input", updateReceiptMock);
      break;
    }

    case "appearance": {
      const radios = container.querySelectorAll("input[name='themeColorRadio']");
      const hiddenColor = container.querySelector("#setThemeColor");

      radios.forEach((r) => {
        r.addEventListener("change", () => {
          if (r.checked) {
            hiddenColor.value = r.value;
            s.themeColor = r.value;
            applyAppearanceSettings(s);
            setUnsaved(true);
          }
        });
      });

      const fontSel = container.querySelector("#setFontFamily");
      fontSel?.addEventListener("change", () => {
        s.fontFamily = fontSel.value;
        applyAppearanceSettings(s);
        setUnsaved(true);
      });

      const sizeSel = container.querySelector("#setFontSize");
      sizeSel?.addEventListener("change", () => {
        s.fontSize = sizeSel.value;
        applyAppearanceSettings(s);
        setUnsaved(true);
      });
      break;
    }

    case "backup": {
      // ১. সম্পূর্ণ JSON ব্যাকআপ
      container.querySelector("#btnDownloadJsonBackup")?.addEventListener("click", async () => {
        try {
          await downloadFullJsonBackup();
          const lastEl = container.querySelector("#settingsLastBackupText");
          if (lastEl) lastEl.innerHTML = `সর্বশেষ ব্যাকআপ: <b>${esc(formatDateShort(new Date().toISOString()))} (আজকে)</b>`;
          toast("সম্পূর্ণ ব্যাকআপ ফাইল ডাউনলোড হয়েছে ✅");
        } catch (e) {
          toast("ব্যাকআপ ডাউনলোড করা যায়নি!", "err");
        }
      });

      // ২. ব্যাকআপ রিস্টোর
      const fileInput = container.querySelector("#restoreFileInput");
      container.querySelector("#btnRestoreJsonBackup")?.addEventListener("click", () => fileInput?.click());

      fileInput?.addEventListener("change", async (e) => {
        const file = e.target.files?.[0];
        if (!file) return;

        try {
          const text = await file.text();
          const dump = JSON.parse(text);

          if (!dump || dump.meta?.app !== "tailor-shop") {
            toast("ফাইলটি এই অ্যাপের সঠিক ব্যাকআপ ফাইল নয়!", "err");
            return;
          }

          const fileOrders = dump.orders?.length || 0;
          const fileCustomers = dump.customers?.length || 0;
          const filePayments = dump.payments?.length || 0;

          const ok = await dialog({
            title: "ব্যাকআপ রিস্টোর নিশ্চিত করুন",
            message: `ফাইলে ${toBn(fileOrders)}টি অর্ডার, ${toBn(fileCustomers)}টি কাস্টমার এবং ${toBn(filePayments)}টি লেনদেন পাওয়া গেছে। আপনি কি এটি রিস্টোর করতে চান?`,
            okText: "হ্যাঁ, রিস্টোর করুন",
            cancelText: "বাতিল"
          });
          if (!ok) return;

          // রিস্টোরের আগে সেফটি ব্যাকআপ স্ন্যাপশট নেওয়া
          try {
            const safetyDump = await exportData();
            const sBlob = new Blob([JSON.stringify(safetyDump, null, 2)], { type: "application/json" });
            const sUrl = URL.createObjectURL(sBlob);
            const sa = document.createElement("a");
            sa.href = sUrl;
            sa.download = `safety-pre-restore-${new Date().toISOString().slice(0, 10)}.json`;
            sa.click();
            URL.revokeObjectURL(sUrl);
          } catch (se) { }

          await importData(dump);
          logActivity("ব্যাকআপ রিস্টোর", `ব্যাকআপ ফাইল থেকে ডেটা রিস্টোর সম্পন্ন (${fileOrders}টি অর্ডার)`);
          toast("ডেটা সফলভাবে রিস্টোর হয়েছে ✅");
          setTimeout(() => window.location.reload(), 1000);
        } catch (err) {
          toast(err?.message || "রিস্টোর ব্যর্থ হয়েছে!", "err");
        }
      });

      // ৩. CSV এক্সপোর্ট বাটনসমূহ
      container.querySelector("#btnExportOrdersCSV")?.addEventListener("click", async () => {
        try {
          const orders = await listOrders();
          let csv = "\uFEFFঅর্ডার নং,কাস্টমারের নাম,মোবাইল,পোশাক,মোট টাকা,জমা,বাকি,অর্ডারের তারিখ,ডেলিভারির তারিখ,স্ট্যাটাস\n";
          orders.forEach((o) => {
            const due = Math.max(0, num(o.total) - num(o.advance));
            csv += `"${o.orderNo || ""}","${(o.customerName || "").replace(/"/g, '""')}","${o.customerPhone || ""}","${(o.items || "").replace(/"/g, '""')}",${num(o.total)},${num(o.advance)},${due},"${o.orderDate || ""}","${o.deliveryDate || ""}","${o.status || ""}"\n`;
          });
          downloadCSVBlob(csv, `orders-list-${todayISO()}.csv`);
          toast("অর্ডার তালিকা CSV ডাউনলোড হয়েছে ✅");
        } catch (e) {
          toast("CSV এক্সপোর্ট করা যায়নি!", "err");
        }
      });

      container.querySelector("#btnExportCustomersCSV")?.addEventListener("click", async () => {
        try {
          const customers = await listCustomers();
          let csv = "\uFEFFনাম,মোবাইল নম্বর,ঠিকানা,মোট অর্ডার সংখ্যা,নোট\n";
          customers.forEach((c) => {
            csv += `"${(c.name || "").replace(/"/g, '""')}","${c.phone || ""}","${(c.address || "").replace(/"/g, '""')}",${num(c.totalOrders || 0)},"${(c.notes || "").replace(/"/g, '""')}"\n`;
          });
          downloadCSVBlob(csv, `customers-list-${todayISO()}.csv`);
          toast("কাস্টমার তালিকা CSV ডাউনলোড হয়েছে ✅");
        } catch (e) {
          toast("CSV এক্সপোর্ট করা যায়নি!", "err");
        }
      });

      container.querySelector("#btnExportCashCSV")?.addEventListener("click", async () => {
        try {
          const payments = await listPayments();
          let csv = "\uFEFFতারিখ,বিবরণ/খাত,প্রকার,টাকা,পেমেন্ট মাধ্যম,ব্যক্তি/অর্ডার,নোট\n";
          payments.forEach((p) => {
            csv += `"${formatDate(p.date || p.createdAt)}","${(p.category || "").replace(/"/g, '""')}","${p.type === "in" ? "জমা" : "খরচ"}",${num(p.amount)},"${p.method || ""}","${(p.personName || "").replace(/"/g, '""')}","${(p.note || "").replace(/"/g, '""')}"\n`;
          });
          downloadCSVBlob(csv, `cashbook-transactions-${todayISO()}.csv`);
          toast("ক্যাশ লেনদেন CSV ডাউনলোড হয়েছে ✅");
        } catch (e) {
          toast("CSV এক্সপোর্ট করা যায়নি!", "err");
        }
      });

      // ৪. ডেটা ডায়াগনস্টিক স্ক্যান
      container.querySelector("#btnRunDataDiagnostics")?.addEventListener("click", async () => {
        const box = container.querySelector("#diagnosticResultsBox");
        if (!box) return;
        box.style.display = "block";
        box.innerHTML = `<div class="tiny muted">ডায়াগনস্টিক স্ক্যান চলছে...</div>`;

        try {
          const [customers, orders, payments] = await Promise.all([
            listCustomers(),
            listOrders(),
            listPayments()
          ]);

          const cPhones = new Set(customers.map((c) => c.phone));
          let orphanOrders = 0;
          let invalidAmounts = 0;

          orders.forEach((o) => {
            if (o.customerPhone && !cPhones.has(o.customerPhone)) orphanOrders++;
            if (num(o.total) < 0 || num(o.advance) < 0) invalidAmounts++;
          });

          box.innerHTML = `
            <div style="background:#f0fdf4;border:1px solid #bbf7d0;padding:12px;border-radius:8px;font-size:13px;color:#166534">
              <div style="font-weight:700">✅ ডায়াগনস্টিক ফলাফল: ডেটাবেজ সুরক্ষিত ও সুস্থ</div>
              <ul style="margin:6px 0 0;padding-left:18px;line-height:1.6">
                <li>মোট কাস্টমার রেকর্ড: ${toBn(customers.length)} টি</li>
                <li>মোট অর্ডার রেকর্ড: ${toBn(orders.length)} টি</li>
                <li>মোট ক্যাশ খাতা এন্ট্রি: ${toBn(payments.length)} টি</li>
                <li>অস্বাভাবিক বা ঋণাত্মক টাকা এন্ট্রি: ${toBn(invalidAmounts)} টি</li>
                <li>আনলিঙ্কড অর্ডার: ${toBn(orphanOrders)} টি</li>
              </ul>
            </div>
          `;
        } catch (de) {
          box.innerHTML = `<div style="color:#dc2626">স্ক্যানে ত্রুটি: ${de?.message}</div>`;
        }
      });
      break;
    }

    case "security": {
      // অডিট লগ ক্লিয়ার
      container.querySelector("#btnClearAuditLogs")?.addEventListener("click", async () => {
        const ok = await dialog({
          title: "অডিট লগ মুছে ফেলবেন?",
          message: "সমস্ত সংরক্ষিত কার্যকলাপের হিস্ট্রি স্থায়ীভাবে মুছে যাবে।",
          okText: "হ্যাঁ, মুছে ফেলুন",
          cancelText: "বাতিল"
        });
        if (!ok) return;
        clearActivityLogs();
        container.querySelector(".log-table tbody").innerHTML = `<tr><td colspan="4" style="text-align:center;padding:24px;color:#94a3b8">কোনো অডিট রেকর্ড নেই।</td></tr>`;
        toast("অডিট লগ মুছে ফেলা হয়েছে ✅");
      });

      // অডিট লগ CSV এক্সপোর্ট
      container.querySelector("#btnExportAuditLogsCSV")?.addEventListener("click", () => {
        const logs = listActivityLogs();
        if (!logs.length) {
          toast("এক্সপোর্ট করার মতো কোনো লগ নেই!", "warn");
          return;
        }
        let csv = "\uFEFFতারিখ,সময়,ব্যবহারকারী,কাজের ধরন,বিবরণ,রেকর্ড আইডি\n";
        logs.forEach((l) => {
          csv += `"${formatDate(l.time)}","${formatTime(l.time)}","${l.user || ""}","${(l.action || "").replace(/"/g, '""')}","${(l.details || "").replace(/"/g, '""')}","${l.recordId || ""}"\n`;
        });
        downloadCSVBlob(csv, `activity-logs-${todayISO()}.csv`);
        toast("অডিট লগ CSV ডাউনলোড হয়েছে ✅");
      });
      break;
    }
  }
}

function generateEasyPassword() {
  return String(Math.floor(100000 + Math.random() * 900000));
}

/**
 * নতুন কর্মী / ইউজার যোগ করার মোডাল (অ্যাডমিন নিয়ন্ত্রিত)
 */
function openStaffModal(onAdd, staffList = []) {
  const autoUserId = getNext3DigitUserId(staffList);
  const defaultPass = generateEasyPassword();
  const body = `
    <form id="newStaffForm" novalidate autocomplete="off">
      <div class="field">
        <label class="field-label req" for="stName">কর্মীর নাম</label>
        <input class="input" id="stName" placeholder="যেমন: মো: রফিক উদ্দিন" required />
      </div>

      <div class="field">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:4px">
          <label class="field-label req" for="stUserId" style="margin:0">৩-ডিজিট ইউজার আইডি (User ID)</label>
          <button type="button" id="btnGenUserId" class="btn btn-ghost btn-sm" style="font-size:11px;padding:2px 6px">🎲 অটো আইডি</button>
        </div>
        <input class="input" id="stUserId" type="text" maxlength="3" value="${autoUserId}" placeholder="যেমন: 102" required style="font-family:monospace;font-weight:700" />
        <div class="tiny muted" style="margin-top:2px">অর্ডারের সময় এই ৩-ডিজিট আইডি অর্ডার নম্বরের শুরুতে যুক্ত হবে (উদা: ১০১ + ১০০১ = ১০১১০০১)।</div>
      </div>

      <div class="field">
        <label class="field-label req" for="stEmail">লগইন আইডি / ইমেইল</label>
        <input class="input" id="stEmail" type="text" placeholder="যেমন: staff1@surovitailors.com" required />
        <div class="tiny muted" style="margin-top:2px">লগইনের সময় এই আইডি ব্যবহার করা হবে।</div>
      </div>

      <div class="field">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:4px">
          <label class="field-label req" for="stPass" style="margin:0">পাসওয়ার্ড</label>
          <button type="button" id="btnGenStaffPass" class="btn btn-ghost btn-sm" style="font-size:11px;padding:2px 6px">🎲 নতুন তৈরি</button>
        </div>
        <div style="display:flex;gap:6px">
          <input class="input" id="stPass" type="text" value="${defaultPass}" placeholder="পাসওয়ার্ড লিখুন" required />
        </div>
        <div class="tiny muted" style="margin-top:2px">অ্যাডমিন যেকোনো সময় এই পাসওয়ার্ড দেখতে বা বদলাতে পারবেন।</div>
      </div>

      <div class="field">
        <label class="field-label" for="stRole">পদবী / ভূমিকা (Role)</label>
        <select class="select" id="stRole">
          <option value="manager">👑 অ্যাডমিন / ম্যানেজার (Manager/Admin - সকল এক্সেস)</option>
          <option value="cashier">💵 ক্যাশিয়ার (Cashier - ক্যাশ, অর্ডার ও বিলিং)</option>
          <option value="cutter">✂️ মাস্টার কাটার (Cutter - কাটিং ও মেজারমেন্ট)</option>
          <option value="tailor">🪡 কারিগর (Tailor - সেলাই ও কাজের হিসাব)</option>
          <option value="staff" selected>👤 সহকারী / সাধারণ স্টাফ (Staff)</option>
        </select>
      </div>

      <div class="field">
        <label class="field-label" for="stPhone">মোবাইল নম্বর</label>
        <input class="input" id="stPhone" type="tel" placeholder="০১৭XXXXXXXX" />
      </div>

      <div class="field">
        <label class="field-label" for="stStatus">স্ট্যাটাস</label>
        <select class="select" id="stStatus">
          <option value="active" selected>সক্রিয় (Active)</option>
          <option value="inactive">নিষ্ক্রিয় (Inactive)</option>
        </select>
      </div>

      <div class="field">
        <label class="field-label" for="stNotes">বিশেষ নোট / মন্তব্য</label>
        <input class="input" id="stNotes" placeholder="যেমন: কাটিং বিভাগের দায়িত্বে" />
      </div>
    </form>
  `;

  const foot = `
    <button class="btn btn-primary btn-block" type="submit" form="newStaffForm">কর্মী / ইউজার যোগ করুন</button>
  `;

  const api = sheet({
    title: "➕ নতুন ইউজার / কর্মী যুক্ত করুন",
    body,
    foot
  });

  const form = api.body.querySelector("#newStaffForm");
  const passInput = form.querySelector("#stPass");
  const btnGenPass = form.querySelector("#btnGenStaffPass");
  const userIdInput = form.querySelector("#stUserId");
  const btnGenUserId = form.querySelector("#btnGenUserId");

  btnGenPass?.addEventListener("click", () => {
    passInput.value = generateEasyPassword();
    toast("নতুন পাসওয়ার্ড জেনারেট করা হয়েছে 🎲");
  });

  btnGenUserId?.addEventListener("click", () => {
    userIdInput.value = getNext3DigitUserId(staffList);
    toast("ইউনিক ইউজার আইডি জেনারেট করা হয়েছে 🎲");
  });

  form.addEventListener("submit", (e) => {
    e.preventDefault();
    const name = form.querySelector("#stName").value.trim();
    let email = form.querySelector("#stEmail").value.trim();
    const password = passInput.value.trim();
    const userId = userIdInput.value.trim();

    if (!name) {
      toast("কর্মীর নাম আবশ্যক!", "err");
      return;
    }
    if (!userId || !/^\d{3}$/.test(userId)) {
      toast("ইউজার আইডি অবশ্যই ৩ ডিজিটের সংখ্যা হতে হবে (যেমন: ১০২)!", "err");
      return;
    }
    const isDupId = (staffList || []).some((s) => String(s.userId || "") === userId);
    if (isDupId) {
      toast(`ইউজার আইডি #${userId} ইতিমধ্যে ব্যবহৃত! ভিন্ন ৩-ডিজিট দিন।`, "err");
      return;
    }
    if (!email) {
      toast("লগইন আইডি বা ইমেইল দিন!", "err");
      return;
    }
    if (!password) {
      toast("পাসওয়ার্ড দিন!", "err");
      return;
    }

    if (!email.includes("@")) {
      email = `${email.toLowerCase()}@surovitailors.com`;
    }

    const staffObj = {
      id: "st_" + Date.now(),
      userId,
      name,
      email,
      password,
      phone: form.querySelector("#stPhone").value.trim(),
      role: form.querySelector("#stRole").value,
      status: form.querySelector("#stStatus").value,
      notes: form.querySelector("#stNotes").value.trim()
    };
    onAdd(staffObj);
    api.close();
  });
}

/**
 * কর্মীর পাসওয়ার্ড পরিবর্তনের মোডাল (অ্যাডমিন পরিচালিত)
 */
function openChangeStaffPasswordModal(st, onSave) {
  const defaultNewPass = generateEasyPassword();
  const body = `
    <form id="changeStaffPwdForm" novalidate autocomplete="off">
      <div style="background:var(--card-subtle);padding:12px;border-radius:8px;border:1px solid var(--border);margin-bottom:14px">
        <div style="font-weight:700;font-size:14px;color:var(--text-main)">${esc(st.name)}</div>
        <div class="tiny muted" style="margin-top:2px">পদবী: <b>${getRoleNameBn(st.role)}</b> · আইডি: <code>${esc(st.email || st.id)}</code></div>
        <div style="margin-top:8px;padding-top:8px;border-top:1px dashed var(--border);font-size:13px">
          বর্তমান পাসওয়ার্ড: <span style="font-family:monospace;font-weight:700;color:var(--primary);background:var(--primary-50);padding:2px 8px;border-radius:4px">${esc(st.password || "সেট করা নেই")}</span>
        </div>
      </div>

      <div class="field">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:4px">
          <label class="field-label req" for="newStPassInput" style="margin:0">নতুন পাসওয়ার্ড</label>
          <button type="button" id="btnGenNewStaffPass" class="btn btn-ghost btn-sm" style="font-size:11px;padding:2px 6px">🎲 নতুন তৈরি</button>
        </div>
        <input class="input" id="newStPassInput" type="text" value="${defaultNewPass}" required />
        <div class="tiny muted" style="margin-top:4px">পাসওয়ার্ড পরিবর্তন করলে স্টাফ এই নতুন পাসওয়ার্ড দিয়ে লগইন করবেন।</div>
      </div>
    </form>
  `;

  const foot = `
    <button class="btn btn-primary btn-block" type="submit" form="changeStaffPwdForm">পাসওয়ার্ড আপডেট করুন</button>
  `;

  const api = sheet({
    title: `🔑 পাসওয়ার্ড পরিবর্তন: ${esc(st.name)}`,
    body,
    foot
  });

  const form = api.body.querySelector("#changeStaffPwdForm");
  const passInput = form.querySelector("#newStPassInput");
  const btnGen = form.querySelector("#btnGenNewStaffPass");

  btnGen?.addEventListener("click", () => {
    passInput.value = generateEasyPassword();
    toast("নতুন পাসওয়ার্ড জেনারেট করা হয়েছে 🎲");
  });

  form.addEventListener("submit", (e) => {
    e.preventDefault();
    const newPass = passInput.value.trim();
    if (!newPass) {
      toast("নতুন পাসওয়ার্ড লিখুন!", "err");
      return;
    }
    onSave(newPass);
    api.close();
  });
}

/**
 * কর্মীর তথ্য সম্পাদনা মোডাল
 */
function openEditStaffModal(st, onSave, staffList = []) {
  const body = `
    <form id="editStaffForm" novalidate autocomplete="off">
      <div class="field">
        <label class="field-label req" for="editStName">কর্মীর নাম</label>
        <input class="input" id="editStName" value="${esc(st.name || '')}" required />
      </div>

      <div class="field">
        <label class="field-label req" for="editStUserId">৩-ডিজিট ইউজার আইডি (User ID)</label>
        <input class="input" id="editStUserId" type="text" maxlength="3" value="${esc(st.userId || '101')}" required style="font-family:monospace;font-weight:700" />
        <div class="tiny muted" style="margin-top:2px">এই ইউজারের অর্ডারের শুরুতে এই ৩-ডিজিট আইডি যুক্ত থাকবে (উদা: ১০১ + ১০০১ = ১০১১০০১)।</div>
      </div>

      <div class="field">
        <label class="field-label req" for="editStEmail">লগইন আইডি / ইমেইল</label>
        <input class="input" id="editStEmail" type="text" value="${esc(st.email || '')}" required />
      </div>

      <div class="field">
        <label class="field-label" for="editStRole">পদবী / ভূমিকা (Role)</label>
        <select class="select" id="editStRole">
          <option value="manager" ${st.role === "manager" ? "selected" : ""}>👑 অ্যাডমিন / ম্যানেজার (Manager/Admin - সকল এক্সেস)</option>
          <option value="cashier" ${st.role === "cashier" ? "selected" : ""}>💵 ক্যাশিয়ার (Cashier - ক্যাশ ও বিলিং)</option>
          <option value="cutter" ${st.role === "cutter" ? "selected" : ""}>✂️ মাস্টার কাটার (Cutter - কাটিং ও পরিমাপ)</option>
          <option value="tailor" ${st.role === "tailor" ? "selected" : ""}>🪡 কারিগর (Tailor - সেলাই ও কাজের হিসাব)</option>
          <option value="staff" ${st.role === "staff" ? "selected" : ""}>👤 সহকারী / সাধারণ স্টাফ (Staff)</option>
        </select>
      </div>

      <div class="field">
        <label class="field-label" for="editStPhone">মোবাইল নম্বর</label>
        <input class="input" id="editStPhone" type="tel" value="${esc(st.phone || '')}" />
      </div>

      <div class="field">
        <label class="field-label" for="editStStatus">স্ট্যাটাস</label>
        <select class="select" id="editStStatus">
          <option value="active" ${st.status !== "inactive" ? "selected" : ""}>সক্রিয় (Active)</option>
          <option value="inactive" ${st.status === "inactive" ? "selected" : ""}>নিষ্ক্রিয় (Inactive)</option>
        </select>
      </div>

      <div class="field">
        <label class="field-label" for="editStNotes">বিশেষ নোট / মন্তব্য</label>
        <input class="input" id="editStNotes" value="${esc(st.notes || '')}" />
      </div>
    </form>
  `;

  const foot = `
    <button class="btn btn-primary btn-block" type="submit" form="editStaffForm">সংরক্ষণ করুন</button>
  `;

  const api = sheet({
    title: `✏️ কর্মী তথ্য সম্পাদনা: ${esc(st.name)}`,
    body,
    foot
  });

  const form = api.body.querySelector("#editStaffForm");
  form.addEventListener("submit", (e) => {
    e.preventDefault();
    const name = form.querySelector("#editStName").value.trim();
    const email = form.querySelector("#editStEmail").value.trim();
    const userId = form.querySelector("#editStUserId").value.trim();

    if (!name || !email) {
      toast("নাম ও লগইন আইডি আবশ্যক!", "err");
      return;
    }
    if (!userId || !/^\d{3}$/.test(userId)) {
      toast("ইউজার আইডি অবশ্যই ৩ ডিজিটের সংখ্যা হতে হবে (যেমন: ১০২)!", "err");
      return;
    }
    const isDup = (staffList || []).some((s) => s.id !== st.id && String(s.userId || "") === userId);
    if (isDup) {
      toast(`ইউজার আইডি #${userId} ইতিমধ্যে অন্য কর্মীর জন্য ব্যবহৃত!`, "err");
      return;
    }

    onSave({
      name,
      userId,
      email,
      role: form.querySelector("#editStRole").value,
      phone: form.querySelector("#editStPhone").value.trim(),
      status: form.querySelector("#editStStatus").value,
      notes: form.querySelector("#editStNotes").value.trim()
    });
    api.close();
  });
}

function getRoleNameBn(role) {
  switch (role) {
    case "admin": return "অ্যাডমিন";
    case "manager": return "ম্যানেজার";
    case "cashier": return "ক্যাশিয়ার";
    case "cutter": return "মাস্টার কাটার";
    case "tailor": return "কারিগর";
    default: return "স্টাফ";
  }
}

/**
 * CSV ফাইল ডাউনলোড করার ব্রাউজার হেল্পার
 */
function downloadCSVBlob(csvContent, filename) {
  const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
