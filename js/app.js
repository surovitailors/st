/* =============================================================
   টেইলার্স শপ ম্যানেজমেন্ট — মূল অ্যাপলিকেশন (রাউটার ও শেল)
   ============================================================= */

import {
  auth, mode, loadSettings, saveSettings, getSettings,
  listCustomers, listOrders, listPayments, listKarigors, listKarigorTasks, listKarigorPayments,
  listTallyParties, listTallyEntries, subscribe,
  exportData, importData, getActiveUsers, getCurrentUser, setCurrentUser,
  getBackupStatus, snoozeBackupReminder, downloadFullJsonBackup,
  getInitialAppSnapshot, refreshCollection, backfillPublicTracking
} from "./store.js";
import { getRoleNameBn, getUserPermissions, canUser } from "./config.js";
import { DEFAULT_TAILOR_OPTIONS, OPTION_CATEGORIES, getTailorOptions } from "./tailor-options.js";
import { renderDashboard } from "./views/dashboard.js";
import { renderOrders, renderOrderCalendarView } from "./views/orders-list.js";
import { renderCustomers, openCustomerForm, openCustomerSheet } from "./views/customers.js";
import { renderCash } from "./views/cash.js";
import { renderTally, openTallyPartyLedger } from "./views/tally.js";
import { renderReports } from "./views/reports.js";
import { renderKarigor, openKarigorModal, openBatchKarigorDailyEntryModal } from "./views/karigor.js";
import { renderSettings, applyAppearanceSettings } from "./views/settings.js";
import { renderSmsCenter } from "./views/sms-center.js";
import { openOrderForm } from "./views/order-form.js";
import { openOrderSheet } from "./views/order-sheet.js";
import { openPaymentForm } from "./views/payment-form.js";
import { toast, sheet, dialog, busy } from "./ui.js";
import { esc, toBn, toEn, formatPhone, formatDateShort, money } from "./utils.js";

// অ্যাপ স্টেট
const state = {
  data: {
    customers: [],
    orders: [],
    payments: [],
    karigors: [],
    karigorTasks: [],
    karigorPayments: [],
    tallyParties: [],
    tallyEntries: []
  },
  settings: {},
  currentRoute: "dashboard",
  ordersFilter: "active",
  ordersQuery: "",
  customerQuery: "",
  cashTab: "all",
  cashRange: "month",
  reportMonth: ""
};

const bootEl = document.getElementById("boot");
const appEl = document.getElementById("app");

// কনটেক্সট অবজেক্ট (ভিউ গুলোতে পাস করা হয়)
const ctx = {
  state,
  navigate,
  refresh,
  openOrderForm: (order, preset) => openOrderForm(ctx, order, preset),
  openOrderSheet: (orderId) => openOrderSheet(ctx, orderId),
  openCustomerForm: (customer) => openCustomerForm(ctx, customer),
  openCustomerSheet: (customerId) => openCustomerSheet(ctx, customerId),
  openPaymentForm: (type, order) => openPaymentForm(ctx, type, order),
  openKarigorModal: (karigor, onSaved) => openKarigorModal(ctx, karigor, onSaved),
  openBatchKarigorDailyEntryModal: (onSaved) => openBatchKarigorDailyEntryModal(ctx, onSaved),
  openSettingsModal,
  updateHeaderInfo: () => updateHeaderInfo()
};

// ------------------------------------------------------------
//  অ্যাপলিকেশন শুরু
// ------------------------------------------------------------

async function initApp() {
  registerServiceWorker();
  setupInstallPromptListener();

  // ১. অফলাইন ক্যাশ থেকে তাৎক্ষণিক থিম ও ডেটা লোড (০ms স্টার্টআপ)
  state.settings = getSettings();
  applyAppearanceSettings(state.settings);

  const hasCachedSession = mode !== "firebase" || Boolean(localStorage.getItem("tailor.current_user"));
  if (hasCachedSession) {
    state.data = getInitialAppSnapshot();
    showAppShell();
    renderBackupReminderBanner();
    handleHash();
  }

  if (mode === "firebase") {
    // ফায়ারবেস মোডে ব্যাকগ্রাউন্ডে অথ ও রিমোট সিঙ্ক
    auth.onChange(async (firebaseUser) => {
      if (firebaseUser) {
        try {
          const settings = await loadSettings();
          const staffList = Array.isArray(settings.staffList) && settings.staffList.length
            ? settings.staffList
            : DEFAULT_STAFF_LIST;
          const normEmail = String(firebaseUser.email || "").toLowerCase().trim();
          const matched = staffList.find((s) => String(s.email || "").toLowerCase().trim() === normEmail);
          if (matched) {
            if (matched.status === "inactive") {
              toast("আপনার ইউজার অ্যাকাউন্টটি নিষ্ক্রিয় করা আছে।", "err", 5000);
              await auth.signOut();
              showAuthScreen();
              return;
            }
            setCurrentUser(matched);
          }
        } catch (err) {
          console.warn("Auth user sync error:", err);
        }
        const alreadyRendered = appEl.dataset.shellReady === "1" && !appEl.hidden;
        if (!alreadyRendered) {
          state.data = getInitialAppSnapshot();
          showAppShell();
          handleHash();
        } else {
          updateHeaderInfo();
        }
        await refresh(!alreadyRendered, { force: true });
      } else {
        showAuthScreen();
      }
    });
  } else {
    // লোকাল মোডে ডাটা নিশ্চিত করা
    await refresh(false);
  }

  // রিয়েল-টাইম / লোকাল চেঞ্জ সাবস্ক্রিপশন (শুধুমাত্র পরিবর্তিত কালেকশন আপডেট)
  const COLLECTION_STATE_MAP = {
    customers: "customers",
    orders: "orders",
    payments: "payments",
    karigors: "karigors",
    karigor_tasks: "karigorTasks",
    karigor_payments: "karigorPayments",
    tally_parties: "tallyParties",
    tally_entries: "tallyEntries"
  };
  let liveRenderTimer = null;
  subscribe(async (ev) => {
    const key = ev?.collection ? COLLECTION_STATE_MAP[ev.collection] : null;
    if (key && Array.isArray(ev.rows)) {
      state.data[key] = ev.rows;
      clearTimeout(liveRenderTimer);
      liveRenderTimer = setTimeout(() => {
        if (!document.querySelector(".overlay.open")) {
          handleHash();
        }
      }, 280);
    } else {
      clearTimeout(liveRenderTimer);
      liveRenderTimer = setTimeout(() => refresh(false), 250);
    }
  });

  // হ্যাশ পরিবর্তন শুনুন
  window.addEventListener("hashchange", handleHash);

  // ------------------------------------------------------------
  //  গ্লোবাল কিবোর্ড শর্টকাট (যেকোনো স্ক্রিন থেকে নতুন অর্ডার ও প্রিসেট)
  //  Ctrl + 1 : ১ পিস (কামিজ)
  //  Ctrl + 2 : ২ পিস (কামিজ + পায়জামা {ওড়না ছাড়া})
  //  Ctrl + 3 : ৩ পিস (কামিজ + পায়জামা {ওড়না সহ})
  //  Ctrl + K : দ্রুত গ্লোবাল সার্চ
  // ------------------------------------------------------------
  window.addEventListener("keydown", (e) => {
    if (!e.ctrlKey && !e.metaKey) return;
    if (e.altKey || e.shiftKey) return;

    if (e.key.toLowerCase() === "k") {
      e.preventDefault();
      e.stopPropagation();
      openGlobalSearchModal();
      return;
    }

    let preset = null;
    if (e.key === "1" || e.code === "Digit1" || e.code === "Numpad1" || e.key === "১") {
      preset = 1;
    } else if (e.key === "2" || e.code === "Digit2" || e.code === "Numpad2" || e.key === "২") {
      preset = 2;
    } else if (e.key === "3" || e.code === "Digit3" || e.code === "Numpad3" || e.key === "৩") {
      preset = 3;
    }

    if (!preset) return;

    const currentOperator = getCurrentUser();
    if (!canUser("canCreateOrders", currentOperator)) {
      toast("আপনার আইডিতে নতুন অর্ডার তৈরির অনুমতি নেই 🔒", "err", 3500);
      return;
    }

    e.preventDefault();
    e.stopPropagation();

    const openOrderFormEl = document.querySelector("#orderForm");
    if (openOrderFormEl) {
      // যদি অর্ডার ফর্ম ইতিমধ্যে খোলা থাকে তবে সরাসরি দ্রুত প্রিসেট পরিবর্তন
      openOrderFormEl.dispatchEvent(new CustomEvent("apply-piece-preset", { detail: { preset } }));
    } else {
      // অন্য কোনো স্ক্রিন বা শিট খোলা থাকলে তা বন্ধ করে সরাসরি নতুন অর্ডার ওপেন করা
      document.querySelectorAll(".overlay.open").forEach((ov) => {
        ov.querySelector("[data-sheet-close]")?.click() || ov.remove();
      });
      document.body.style.overflow = "";
      ctx.openOrderForm(null, { piecePreset: preset });
    }
  }, true);
}

// ------------------------------------------------------------
//  ডেটা রিফ্রেশ
// ------------------------------------------------------------

let isRefreshing = false;
async function refresh(reRender = true, { force = false } = {}) {
  if (isRefreshing) return;
  isRefreshing = true;
  try {
    if (force && mode === "firebase" && (typeof navigator === "undefined" || navigator.onLine !== false)) {
      await Promise.allSettled([
        refreshCollection("customers"),
        refreshCollection("orders"),
        refreshCollection("payments"),
        refreshCollection("karigors"),
        refreshCollection("karigor_tasks"),
        refreshCollection("karigor_payments"),
        refreshCollection("tally_parties"),
        refreshCollection("tally_entries")
      ]);
    }

    const [customers, orders, payments, karigors, karigorTasks, karigorPayments, tallyParties, tallyEntries, settings] = await Promise.all([
      listCustomers(),
      listOrders(),
      listPayments(),
      listKarigors(),
      listKarigorTasks(),
      listKarigorPayments(),
      listTallyParties().catch(() => []),
      listTallyEntries().catch(() => []),
      force ? loadSettings() : Promise.resolve(getSettings())
    ]);
    state.data.customers = customers;
    state.data.orders = orders;
    state.data.payments = payments;
    state.data.karigors = karigors;
    state.data.karigorTasks = karigorTasks;
    state.data.karigorPayments = karigorPayments;
    state.data.tallyParties = tallyParties;
    state.data.tallyEntries = tallyEntries;
    state.settings = settings;

    updateHeaderInfo();
    renderBackupReminderBanner();
    backfillPublicTracking(orders, settings)
      .then((count) => {
        if (count > 0) toast(`🔄 ${toBn(count)}টি অর্ডারের কাস্টমার ট্র্যাকিং সিঙ্ক সম্পন্ন হয়েছে ✅`, "ok", 2800);
      })
      .catch(() => {});

    if (reRender || (!document.querySelector(".overlay.open") && force)) {
      handleHash();
    }
  } catch (err) {
    console.error("Refresh error:", err);
  } finally {
    isRefreshing = false;
  }
}

// ------------------------------------------------------------
//  অথেনটিকেশন স্ক্রিন (Firebase মোডে প্রয়োজন হলে)
// ------------------------------------------------------------

function showAuthScreen() {
  bootEl.hidden = false;
  bootEl.style.display = "";
  appEl.hidden = true;
  appEl.style.display = "none";
  appEl.dataset.shellReady = "0";

  const settings = getSettings();
  const shopName = settings.shopName || "সুরভী টেইলার্স";

  bootEl.innerHTML = `
    <div class="auth-card">
      <div class="auth-logo">🧵</div>
      <h1>${esc(shopName)}</h1>
      <p class="sub">হিসাব রাখতে লগইন করুন</p>

      <div style="margin-bottom:14px;padding:8px 12px;background:#fff1f2;border:1px solid #fecdd3;border-radius:8px;font-size:12px;color:#991b1b;text-align:center">
        🔒 <b>সুরক্ষিত সিস্টেম:</b> শুধুমাত্র অ্যাডমিন অনুমোদিত স্টাফগণ লগইন করতে পারবেন।
      </div>

      <form id="authForm" novalidate autocomplete="off">
        <div class="field" id="f-email">
          <label class="field-label req" for="authEmail">লগইন আইডি / ইমেইল</label>
          <input class="input" id="authEmail" type="text" placeholder="ইমেইল বা ইউজার আইডি লিখুন" required />
          <div class="error-text">সঠিক ইউজার আইডি বা ইমেইল লিখুন।</div>
        </div>
        <div class="field" id="f-pass">
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:4px">
            <label class="field-label req" for="authPass" style="margin:0">পাসওয়ার্ড</label>
            <button type="button" id="btnToggleAuthPass" style="background:none;border:none;cursor:pointer;font-size:12px;color:#b91c1c;font-weight:600">👁️ পাসওয়ার্ড দেখুন</button>
          </div>
          <input class="input" id="authPass" type="password" placeholder="পাসওয়ার্ড লিখুন" required />
          <div class="error-text">পাসওয়ার্ড লিখুন।</div>
        </div>
        <button class="btn btn-primary btn-lg btn-block" type="submit" id="authBtn">লগইন করুন</button>
      </form>

      <div class="auth-foot" style="margin-top:14px;display:flex;justify-content:space-between;align-items:center">
        <button type="button" id="forgotBtn" style="font-size:12px;color:#64748b;background:none;border:none;cursor:pointer">পাসওয়ার্ড ভুলে গেছেন?</button>
        <button type="button" class="btn btn-ghost btn-sm" id="btnContinueLocal" style="font-size:12px;color:#64748b">
          📱 অফলাইনে চালান
        </button>
      </div>
    </div>`;

  const form = bootEl.querySelector("#authForm");
  const authBtn = bootEl.querySelector("#authBtn");
  const emailInput = bootEl.querySelector("#authEmail");
  const passInput = bootEl.querySelector("#authPass");
  const btnToggleAuthPass = bootEl.querySelector("#btnToggleAuthPass");

  // পাসওয়ার্ড শো / হাইড টগল
  btnToggleAuthPass?.addEventListener("click", () => {
    if (passInput.type === "password") {
      passInput.type = "text";
      btnToggleAuthPass.textContent = "🙈 পাসওয়ার্ড লুকান";
    } else {
      passInput.type = "password";
      btnToggleAuthPass.textContent = "👁️ পাসওয়ার্ড দেখুন";
    }
  });

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    const loginInput = emailInput.value.trim();
    const pass = passInput.value;
    if (!loginInput || !pass) {
      toast("আইডি/ইমেইল ও পাসওয়ার্ড দিন", "err");
      return;
    }

    busy(authBtn, true, "লগইন করা হচ্ছে…");
    try {
      const curSettings = await loadSettings();
      const staffList = Array.isArray(curSettings.staffList) && curSettings.staffList.length
        ? curSettings.staffList
        : DEFAULT_STAFF_LIST;

      const normInput = loginInput.toLowerCase();
      // স্টাফ লিস্টে ম্যাচিং খোঁজা (ইমেইল, নাম, ফোন বা আইডি)
      const matched = staffList.find((st) => {
        const sEmail = String(st.email || "").toLowerCase().trim();
        const sName = String(st.name || "").toLowerCase().trim();
        const sPhone = String(st.phone || "").trim();
        const sId = String(st.id || "").toLowerCase().trim();
        return sEmail === normInput ||
               sEmail.split("@")[0] === normInput ||
               sPhone === loginInput ||
               sId === normInput ||
               sName === normInput;
      });

      // ১. স্টাফ যাচাই
      if (matched) {
        if (matched.status === "inactive") {
          throw new Error("এই ইউজার অ্যাকাউন্টটি নিষ্ক্রিয় রয়েছে। অ্যাডমিনের সাথে যোগাযোগ করুন।");
        }
        if (matched.password && matched.password !== pass) {
          throw new Error("ভুল পাসওয়ার্ড! সঠিক পাসওয়ার্ড দিয়ে চেষ্টা করুন।");
        }
      }

      // ২. ফায়ারবেস ক্লাউড মোডে অথেন্টিকেশন
      if (mode === "firebase") {
        const authEmail = matched?.email || (normInput.includes("@") ? normInput : `${normInput}@surovitailors.com`);
        try {
          await auth.signIn(authEmail, pass);
        } catch (authErr) {
          // যদি ফায়ারবেস অথে ইউজার এখনও সরাসরি খোলা না থাকে কিন্তু স্টাফ লিস্টে অনুমোদিত থাকে
          if (matched && (authErr.code === "auth/user-not-found" || authErr.code === "auth/invalid-credential")) {
            try {
              await auth.signUp(authEmail, pass);
            } catch (signupErr) {
              console.warn("Auto-provision auth warning:", signupErr);
              throw authErr;
            }
          } else {
            throw authErr;
          }
        }
      }

      // ৩. সফল লগইন: কারেন্ট ইউজার নির্ধারণ
      if (matched) {
        setCurrentUser(matched);
      } else {
        const active = getActiveUsers();
        if (active[0]) setCurrentUser(active[0]);
      }

      showAppShell();
      await refresh();
      toast(`স্বাগতম, ${matched ? matched.name : "ইউজার"}! ✅`, "ok");
    } catch (err) {
      toast(auth.errorBn(err?.code) || err?.message || "লগইন করা যায়নি", "err");
    } finally {
      busy(authBtn, false);
    }
  });

  bootEl.querySelector("#forgotBtn")?.addEventListener("click", () => {
    toast("পাসওয়ার্ড ভুলে গেলে প্রধান অ্যাডমিনের সাথে যোগাযোগ করুন। অ্যাডমিন সেটিংস থেকে আপনার পাসওয়ার্ড দেখে দিতে বা পরিবর্তন করতে পারবেন।", "info", 6000);
  });

  bootEl.querySelector("#btnContinueLocal")?.addEventListener("click", async () => {
    showAppShell();
    await refresh();
    toast("লোকাল মোডে প্রবেশ করা হয়েছে 📱", "info", 3000);
  });
}

// ------------------------------------------------------------
//  মূল শেল লেআউট
// ------------------------------------------------------------

function showAppShell() {
  bootEl.hidden = true;
  bootEl.style.display = "none";
  appEl.hidden = false;
  appEl.style.display = "";

  if (appEl.dataset.shellReady === "1") {
    updateHeaderInfo();
    return;
  }
  appEl.dataset.shellReady = "1";

  const s = state.settings;
  appEl.innerHTML = `
    <!-- টপবার -->
    <header class="topbar">
      <div class="topbar-left">
        <button class="icon-btn sidebar-toggle-btn" id="btnToggleSidebar" title="সাইডবার টগল (সংকোচন / প্রসারণ)" aria-label="সাইডবার টগল">
          <svg class="ico-sidebar-panel" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
            <rect width="18" height="18" x="3" y="3" rx="2" ry="2"/>
            <line x1="9" y1="3" x2="9" y2="21"/>
          </svg>
        </button>
        <div class="brand">
          <div class="logo">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
              <path d="M12 2v20M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6"/>
            </svg>
          </div>
          <div>
            <div class="shop-name" id="headShopName">${esc(s.shopName || "আমার টেইলার্স")}</div>
            <div class="shop-sub" id="headShopSub">${esc(s.shopPhone ? formatPhone(s.shopPhone) : "টেইলার্স শপ")}</div>
          </div>
        </div>
      </div>

      <!-- কেন্দ্রীয় শর্টকাট ও লাইভ সিঙ্ক ব্যাজ -->
      <div class="topbar-center-info">
        <span class="topbar-shortcut-pill" title="সরাসরি নতুন অর্ডারের শর্টকাট">
          <kbd>Ctrl+1</kbd> ১পিস · <kbd>Ctrl+2</kbd> ২পিস · <kbd>Ctrl+3</kbd> ৩পিস
        </span>
        <span class="topbar-sync-pill" id="topbarSyncPill">
          <span class="sync-dot" id="topbarSyncDot"></span>
          <span id="topbarSyncText">${mode === "firebase" ? "ক্লাউড সিঙ্ক · ক্যাশ" : "অফলাইন ক্যাশ"}</span>
        </span>
      </div>

      <!-- ডানপাশের অ্যাকশন বাটনসমূহ -->
      <div class="top-actions">
        <button type="button" class="topbar-search-btn" id="btnGlobalSearch" title="অর্ডার, কাস্টমার বা পার্টি খুঁজুন (Ctrl+K)" aria-label="গ্লোবাল সার্চ">
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/></svg>
          <span>খুঁজুন</span>
          <kbd>Ctrl+K</kbd>
        </button>

        <!-- বর্তমান সক্রিয় ইউজার ব্যাজ (শুধুমাত্র প্রদর্শনের জন্য, পরিবর্তন অপশন ছাড়া) -->
        <div class="top-operator-badge" title="বর্তমান লগইনকৃত ইউজার">
          <span style="font-size:13px">👤</span>
          <span id="headOperatorName">অ্যাডমিন</span>
        </div>

        <button class="btn btn-primary btn-sm top-new-order-btn" id="topBtnNewOrder" title="নতুন অর্ডার তৈরি করুন">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
            <line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/>
          </svg>
          <span>নতুন অর্ডার</span>
        </button>

        <button class="icon-btn theme-toggle-btn" id="btnThemeToggle" title="থিম পরিবর্তন (লাইট / ডার্ক)" aria-label="থিম পরিবর্তন">
          <svg class="theme-icon-sun" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
            <circle cx="12" cy="12" r="5"/><line x1="12" y1="1" x2="12" y2="3"/><line x1="12" y1="21" x2="12" y2="23"/><line x1="4.22" y1="4.22" x2="5.64" y2="5.64"/><line x1="18.36" y1="18.36" x2="19.78" y2="19.78"/><line x1="1" y1="12" x2="3" y2="12"/><line x1="21" y1="12" x2="23" y2="12"/><line x1="4.22" y1="19.78" x2="5.64" y2="18.36"/><line x1="18.36" y1="5.64" x2="19.78" y2="4.22"/>
          </svg>
          <svg class="theme-icon-moon" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
            <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/>
          </svg>
        </button>

        <button class="icon-btn" id="btnInstallApp" title="মোবাইল/কম্পিউটার অ্যাপ হিসেবে ইন্সটল করুন" aria-label="অ্যাপ ইন্সটল" style="display:none">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>
        </button>

        <button class="icon-btn" id="btnSettings" title="সেটিংস" aria-label="সেটিংস">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
            <circle cx="12" cy="12" r="3"/>
            <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1 0 2.83 2 2 0 0 1-2.83 0l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-2 2 2 2 0 0 1-2-2v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83 0 2 2 0 0 1 0-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1-2-2 2 2 0 0 1 2-2h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 0-2.83 2 2 0 0 1 2.83 0l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 2-2 2 2 0 0 1 2 2v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 0 2 2 0 0 1 0 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 2 2 2 2 0 0 1-2 2h-.09a1.65 1.65 0 0 0-1.51 1z"/>
          </svg>
        </button>
        ${mode === "firebase" ? `
        <button class="icon-btn" id="btnLogout" title="লগআউট" aria-label="লগআউট">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
            <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/>
            <polyline points="16 17 21 12 16 7"/>
            <line x1="21" y1="12" x2="9" y2="12"/>
          </svg>
        </button>` : ""}
      </div>
    </header>

    <!-- মোবাইল ব্যাকড্রপ (ড্রয়ারের জন্য) -->
    <div class="sidebar-backdrop" id="sidebarBackdrop"></div>

    <!-- মূল কাঠামো -->
    <div class="shell" id="appShell">
      <aside class="sidebar" id="appSidebar">
        <nav id="sideNav">
          <a href="#/dashboard" data-route="dashboard" title="ড্যাশবোর্ড">
            <span class="nav-ico">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m3 9 9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><polyline points="9 22 9 12 15 12 15 22"/></svg>
            </span>
            <span class="nav-lbl">ড্যাশবোর্ড</span>
          </a>
          <a href="#/orders" data-route="orders" title="অর্ডার তালিকা">
            <span class="nav-ico">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/></svg>
            </span>
            <span class="nav-lbl">অর্ডার তালিকা</span>
          </a>
          <a href="#/calendar" data-route="calendar" title="অর্ডার ক্যালেন্ডার">
            <span class="nav-ico">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="18" height="18" rx="2" ry="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg>
            </span>
            <span class="nav-lbl">অর্ডার ক্যালেন্ডার</span>
          </a>
          <a href="#/customers" data-route="customers" title="কাস্টমার">
            <span class="nav-ico">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg>
            </span>
            <span class="nav-lbl">কাস্টমার</span>
          </a>
          <a href="#/karigor" data-route="karigor" title="কারিগর ও কাজ">
            <span class="nav-ico">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="6" cy="6" r="3"/><circle cx="6" cy="18" r="3"/><line x1="20" y1="4" x2="8.12" y2="15.88"/><line x1="14.47" y1="14.48" x2="20" y2="20"/><line x1="8.12" y1="8.12" x2="12" y2="12"/></svg>
            </span>
            <span class="nav-lbl">কারিগর ও কাজ</span>
          </a>
          <a href="#/cash" data-route="cash" title="ক্যাশ খাতা">
            <span class="nav-ico">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect width="20" height="14" x="2" y="5" rx="2"/><line x1="2" x2="22" y1="10" y2="10"/></svg>
            </span>
            <span class="nav-lbl">ক্যাশ খাতা</span>
          </a>
          <a href="#/tally" data-route="tally" title="টালি খাতা (বাকি ও লেনদেন)">
            <span class="nav-ico">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"/><line x1="8" y1="7" x2="16" y2="7"/><line x1="8" y1="11" x2="16" y2="11"/></svg>
            </span>
            <span class="nav-lbl">টালি খাতা</span>
          </a>
          <a href="#/sms" data-route="sms" title="ফোন এসএমএস সেন্টার ও কিউ">
            <span class="nav-ico">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg>
            </span>
            <span class="nav-lbl">ফোন এসএমএস</span>
          </a>
          <a href="#/reports" data-route="reports" title="রিপোর্ট ও হিসাব">
            <span class="nav-ico">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="12" x2="12" y1="20" y2="10"/><line x1="18" x2="18" y1="20" y2="4"/><line x1="6" x2="6" y1="20" y2="16"/></svg>
            </span>
            <span class="nav-lbl">রিপোর্ট ও হিসাব</span>
          </a>
          <a href="#/settings" data-route="settings" title="সেটিংস">
            <span class="nav-ico">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1 0 2.83 2 2 0 0 1-2.83 0l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-2 2 2 2 0 0 1-2-2v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83 0 2 2 0 0 1 0-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1-2-2 2 2 0 0 1 2-2h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 0-2.83 2 2 0 0 1 2.83 0l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 2-2 2 2 0 0 1 2 2v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 0 2 2 0 0 1 0 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 2 2 2 2 0 0 1-2 2h-.09a1.65 1.65 0 0 0-1.51 1z"/></svg>
            </span>
            <span class="nav-lbl">সেটিংস</span>
          </a>
        </nav>
        <div class="sidebar-foot">
          <div style="display:flex;align-items:center;gap:6px;font-size:12px">
            <span style="display:inline-block;width:8px;height:8px;border-radius:50%;background:#059669"></span>
            <span>মোড: <strong>${mode === "firebase" ? "ক্লাউড সিঙ্ক" : "ডিভাইস স্টোরেজ"}</strong></span>
          </div>
          <div style="margin-top:8px;padding-top:8px;border-top:1px dashed var(--border);display:flex;flex-direction:column;gap:6px">
            <a href="./track.html" target="_blank" style="font-weight:600;font-size:12px;display:flex;align-items:center;gap:4px">
              <span>ট্র্যাকিং পেজ</span>
              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/><polyline points="15 3 21 3 21 9"/><line x1="10" y1="14" x2="21" y2="3"/></svg>
            </a>
            <button type="button" id="sideInstallBtn" class="btn btn-xs btn-outline" style="display:none;justify-content:center;font-size:11.5px;padding:4px 8px">
              📲 অ্যাপ ইন্সটল করুন
            </button>
          </div>
        </div>
      </aside>

      <main class="main">
        <div id="backupReminderHost"></div>
        <div id="viewRoot"></div>
      </main>
    </div>

    <!-- মোবাইল বটম নেভ (ক্লিন ৫টি প্রধান বাটন) -->
    <nav class="bottom-nav" id="bottomNav">
      <button data-route="dashboard">
        <span class="nav-ico">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="m3 9 9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><polyline points="9 22 9 12 15 12 15 22"/></svg>
        </span>
        <span>হোম</span>
      </button>
      <button data-route="orders">
        <span class="nav-ico">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="16" y1="13" x2="8" y2="13"/></svg>
        </span>
        <span>অর্ডার</span>
      </button>
      <button data-route="karigor">
        <span class="nav-ico">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="6" cy="6" r="3"/><circle cx="6" cy="18" r="3"/><line x1="20" y1="4" x2="8.12" y2="15.88"/><line x1="14.47" y1="14.48" x2="20" y2="20"/></svg>
        </span>
        <span>কারিগর</span>
      </button>
      <button data-route="tally">
        <span class="nav-ico">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"/></svg>
        </span>
        <span>টালি</span>
      </button>
      <button data-route="cash">
        <span class="nav-ico">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect width="20" height="14" x="2" y="5" rx="2"/><line x1="2" x2="22" y1="10" y2="10"/></svg>
        </span>
        <span>ক্যাশ</span>
      </button>
      <button type="button" id="botBtnMenu">
        <span class="nav-ico">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="3" y1="12" x2="21" y2="12"/><line x1="3" y1="6" x2="21" y2="6"/><line x1="3" y1="18" x2="21" y2="18"/></svg>
        </span>
        <span>মেনু</span>
      </button>
    </nav>

    <!-- ভাসমান প্লাস বাটন -->
    <button class="fab" id="fabBtn" title="নতুন অর্ডার" aria-label="নতুন অর্ডার">
      <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>
    </button>

    <!-- PWA অ্যাপ ইন্সটল বার (মোবাইল ও ডেস্কটপের জন্য) -->
    <div class="install-bar" id="pwaInstallBar" role="region" aria-label="অ্যাপ ইন্সটল">
      <img src="./icons/icon-192.png" alt="অ্যাপ আইকন" style="width:38px;height:38px;border-radius:10px;flex:none" />
      <div class="txt">
        <b>📲 ফোনে অ্যাপ হিসেবে ইন্সটল করুন</b>
        <span>অফলাইনেও দ্রুত খুলবে এবং হোম স্ক্রিন থেকে ব্যবহার করা যাবে।</span>
      </div>
      <button type="button" id="btnBarInstall">ইন্সটল করুন</button>
      <button type="button" class="dismiss" id="btnBarInstallDismiss" title="পরে" aria-label="বন্ধ করুন">✕</button>
    </div>
  `;

  // বাটন ইভেন্ট
  document.getElementById("btnSettings")?.addEventListener("click", () => {
    const user = getCurrentUser();
    if (!canUser("canAccessSettings", user)) {
      toast("আপনার আইডিতে সেটিংসে প্রবেশের অনুমতি নেই 🔒", "err", 3500);
      return;
    }
    openSettingsModal();
  });
  document.getElementById("btnLogout")?.addEventListener("click", async () => {
    const ok = await dialog({
      emoji: "🚪",
      title: "লগআউট করবেন?",
      message: "আপনি কি অ্যাকাউন্ট থেকে লগআউট করতে চান?",
      okText: "হ্যাঁ, লগআউট",
      cancelText: "থাক"
    });
    if (ok) {
      try {
        localStorage.removeItem("tailor.current_user");
        await auth.signOut();
      } catch (err) {
        console.warn("Sign out notice:", err);
      }
      showAuthScreen();
      toast("লগআউট সম্পন্ন হয়েছে");
    }
  });

  document.getElementById("fabBtn")?.addEventListener("click", () => {
    const user = getCurrentUser();
    if (!canUser("canCreateOrders", user)) {
      toast("আপনার আইডিতে নতুন অর্ডার তৈরির অনুমতি নেই 🔒", "err", 3500);
      return;
    }
    ctx.openOrderForm();
  });
  document.getElementById("topBtnNewOrder")?.addEventListener("click", () => {
    const user = getCurrentUser();
    if (!canUser("canCreateOrders", user)) {
      toast("আপনার আইডিতে নতুন অর্ডার তৈরির অনুমতি নেই 🔒", "err", 3500);
      return;
    }
    ctx.openOrderForm();
  });

  // সাইডবার এলিমেন্ট ও স্ট্যাটাস
  const shellEl = document.getElementById("appShell");
  const sidebarEl = document.getElementById("appSidebar");
  const backdropEl = document.getElementById("sidebarBackdrop");

  // ডেক্সটপ সাইডবার সংরক্ষিত স্ট্যাটাস পুনরুদ্ধার
  if (localStorage.getItem("tailor.sidebar_collapsed") === "1" && window.innerWidth >= 900) {
    shellEl?.classList.add("sidebar-collapsed");
  }

  // সাইডবার টগল বাটন হ্যান্ডলার (ডেস্কটপে কলাপ্স, মোবাইলে ড্রয়ার)
  document.getElementById("btnToggleSidebar")?.addEventListener("click", () => {
    if (window.innerWidth < 900) {
      const isOpen = sidebarEl?.classList.contains("sidebar-drawer-open");
      if (isOpen) {
        sidebarEl?.classList.remove("sidebar-drawer-open");
        backdropEl?.classList.remove("active");
      } else {
        sidebarEl?.classList.add("sidebar-drawer-open");
        backdropEl?.classList.add("active");
      }
    } else {
      shellEl?.classList.toggle("sidebar-collapsed");
      const isCollapsed = shellEl?.classList.contains("sidebar-collapsed");
      try {
        localStorage.setItem("tailor.sidebar_collapsed", isCollapsed ? "1" : "0");
      } catch (e) {}
    }
  });

  // মোবাইল ড্রয়ার ব্যাকড্রপ ক্লিক
  backdropEl?.addEventListener("click", () => {
    sidebarEl?.classList.remove("sidebar-drawer-open");
    backdropEl?.classList.remove("active");
  });

  // সাইডবার নেভ লিংক ক্লিকে মোবাইলে ড্রয়ার বন্ধ করা
  document.querySelectorAll("#sideNav a").forEach((a) => {
    a.addEventListener("click", () => {
      if (window.innerWidth < 900) {
        sidebarEl?.classList.remove("sidebar-drawer-open");
        backdropEl?.classList.remove("active");
      }
    });
  });

  // কুইক থিম টগল (লাইট / ডার্ক)
  document.getElementById("btnThemeToggle")?.addEventListener("click", async () => {
    const currentMode = state.settings.themeMode || "light";
    const nextMode = currentMode === "dark" ? "light" : "dark";
    state.settings.themeMode = nextMode;
    applyAppearanceSettings(state.settings);
    try {
      await saveSettings(state.settings);
    } catch (e) {}
    toast(nextMode === "dark" ? "ডার্ক মোড সক্রিয় করা হয়েছে 🌙" : "লাইট মোড সক্রিয় করা হয়েছে ☀️");
  });

  // বটম নেভিগেশন ক্লিক
  document.getElementById("bottomNav")?.querySelectorAll("button[data-route]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const r = btn.dataset.route;
      if (r) navigate(r);
    });
  });

  document.getElementById("botBtnMenu")?.addEventListener("click", () => {
    sidebarEl?.classList.add("sidebar-drawer-open");
    backdropEl?.classList.add("active");
  });

  document.getElementById("btnGlobalSearch")?.addEventListener("click", () => {
    openGlobalSearchModal();
  });

  bindInstallButtons();
  updateInstallUI();
  updateOnlineStatusBadge();
  window.addEventListener("online", updateOnlineStatusBadge);
  window.addEventListener("offline", updateOnlineStatusBadge);
  handleHash();
}

function updateOnlineStatusBadge() {
  const dot = document.getElementById("topbarSyncDot");
  const txt = document.getElementById("topbarSyncText");
  if (!dot || !txt) return;
  const online = typeof navigator === "undefined" || navigator.onLine !== false;
  if (!online) {
    dot.style.background = "#f59e0b";
    txt.textContent = "অফলাইন (ক্যাশ মোড)";
  } else {
    dot.style.background = "#10B981";
    txt.textContent = mode === "firebase" ? "ক্লাউড সিঙ্ক · ক্যাশ" : "অফলাইন ক্যাশ";
  }
}

function updateHeaderInfo() {
  const nameEl = document.getElementById("headShopName");
  const subEl = document.getElementById("headShopSub");
  const logoEl = document.querySelector(".topbar .brand .logo");
  const operatorEl = document.getElementById("headOperatorName");
  if (nameEl) nameEl.textContent = state.settings.shopName || "আমার টেইলার্স";
  if (subEl) subEl.textContent = state.settings.shopPhone ? formatPhone(state.settings.shopPhone) : "টেইলার্স শপ";
  if (operatorEl) {
    const cur = getCurrentUser();
    operatorEl.textContent = `${cur.name} (${getRoleNameBn(cur.role)})`;
  }
  if (logoEl) {
    if (state.settings.shopLogo) {
      logoEl.innerHTML = `<img src="${state.settings.shopLogo}" alt="লোগো" style="width:100%;height:100%;object-fit:cover;border-radius:10px" />`;
      logoEl.style.padding = "0";
    } else {
      logoEl.innerHTML = "🧵";
      logoEl.style.padding = "";
    }
  }
  applyAppearanceSettings(state.settings);
  updateNavVisibility();
}

/** আইডির রোল ও পারমিশন অনুযায়ী নেভিগেশন ও বাটন প্রদর্শন বা লুকিয়ে রাখা */
function updateNavVisibility() {
  const user = getCurrentUser();
  const perms = getUserPermissions(user);

  // ১. সাইডবার নেভ আইটেম
  const sideSettings = document.querySelector('#sideNav a[data-route="settings"]');
  if (sideSettings) sideSettings.style.display = perms.canAccessSettings ? "" : "none";

  const sideCash = document.querySelector('#sideNav a[data-route="cash"]');
  if (sideCash) sideCash.style.display = perms.canAccessCash ? "" : "none";

  const sideTally = document.querySelector('#sideNav a[data-route="tally"]');
  if (sideTally) sideTally.style.display = perms.canAccessCash ? "" : "none";

  const sideReports = document.querySelector('#sideNav a[data-route="reports"]');
  if (sideReports) sideReports.style.display = perms.canAccessReports ? "" : "none";

  const sideKarigor = document.querySelector('#sideNav a[data-route="karigor"]');
  if (sideKarigor) sideKarigor.style.display = perms.canAccessKarigor ? "" : "none";

  // ২. বটম নেভ বাটন (সর্বোচ্চ ৫টি আইটেম বজায় রাখা: হোম, অর্ডার, কারিগর, টালি, মেনু; ক্যাশ সাইড প্যানেলে থাকবে)
  const botCash = document.querySelector('#bottomNav button[data-route="cash"]');
  if (botCash) botCash.style.display = "none";

  const botTally = document.querySelector('#bottomNav button[data-route="tally"]');
  if (botTally) botTally.style.display = perms.canAccessCash ? "" : "none";

  const botKarigor = document.querySelector('#bottomNav button[data-route="karigor"]');
  if (botKarigor) botKarigor.style.display = perms.canAccessKarigor ? "" : "none";

  // ৩. নতুন অর্ডার বাটনসমূহ (FAB এবং টপবার বাটন)
  const fabBtn = document.getElementById("fabBtn");
  if (fabBtn) fabBtn.style.display = perms.canCreateOrders ? "" : "none";

  const topBtnNewOrder = document.getElementById("topBtnNewOrder");
  if (topBtnNewOrder) topBtnNewOrder.style.display = perms.canCreateOrders ? "" : "none";

  const topBtnSettings = document.getElementById("btnSettings");
  if (topBtnSettings) topBtnSettings.style.display = perms.canAccessSettings ? "" : "none";
}

// ------------------------------------------------------------
//  রাউটার লজিক
// ------------------------------------------------------------

function navigate(route, params = {}) {
  let path = route.startsWith("/") ? route.slice(1) : route;
  if (!path.startsWith("#")) path = `#/${path}`;
  window.location.hash = path;
}

function parseHash() {
  const raw = window.location.hash.replace(/^#\/?/, "") || "dashboard";
  const [route, queryStr] = raw.split("?");
  const params = {};
  if (queryStr) {
    const sp = new URLSearchParams(queryStr);
    sp.forEach((v, k) => { params[k] = v; });
  }
  return { route: route || "dashboard", params };
}

async function handleHash() {
  const { route, params } = parseHash();
  state.currentRoute = route;

  // মোবাইল ড্রয়ার খোলা থাকলে রুট পরিবর্তনের পর বন্ধ করা
  const sidebarEl = document.getElementById("appSidebar");
  const backdropEl = document.getElementById("sidebarBackdrop");
  if (sidebarEl?.classList.contains("sidebar-drawer-open")) {
    sidebarEl.classList.remove("sidebar-drawer-open");
    backdropEl?.classList.remove("active");
  }

  // নেভ আইটেমগুলোতে অ্যাক্টিভ ক্লাস সেট করা
  document.querySelectorAll("#sideNav a").forEach((a) => {
    if (a.dataset.route === route || (route === "orders" && params.view === "calendar" && a.dataset.route === "calendar")) {
      a.classList.add("active");
    } else {
      a.classList.remove("active");
    }
  });

  document.querySelectorAll("#bottomNav button").forEach((b) => {
    if (b.dataset.route === route) b.classList.add("active");
    else b.classList.remove("active");
  });

  const viewRoot = document.getElementById("viewRoot");
  if (!viewRoot) return;

  const currentUser = getCurrentUser();
  const perms = getUserPermissions(currentUser);

  // রুট অনুযায়ী পারমিশন যাচাই (সীমাবদ্ধতা থাকলে সুরক্ষিত ড্যাশবোর্ডে রিডাইরেক্ট)
  if (route === "settings" && !perms.canAccessSettings) {
    toast("আপনার আইডিতে সেটিংস দেখার বা পরিবর্তনের অনুমতি নেই 🔒", "err", 4000);
    navigate("dashboard");
    return;
  }
  if (route === "cash" && !perms.canAccessCash) {
    toast("আপনার আইডিতে ক্যাশ খাতা ব্যবহারের অনুমতি নেই 🔒", "err", 4000);
    navigate("dashboard");
    return;
  }
  if (route === "tally" && !perms.canAccessCash) {
    toast("আপনার আইডিতে টালি খাতা ব্যবহারের অনুমতি নেই 🔒", "err", 4000);
    navigate("dashboard");
    return;
  }
  if (route === "reports" && !perms.canAccessReports) {
    toast("আপনার আইডিতে আর্থিক রিপোর্ট দেখার অনুমতি নেই 🔒", "err", 4000);
    navigate("dashboard");
    return;
  }
  if (route === "karigor" && !perms.canAccessKarigor) {
    toast("আপনার আইডিতে কারিগর বিভাগ ব্যবহারের অনুমতি নেই 🔒", "err", 4000);
    navigate("dashboard");
    return;
  }

  // ভিউ রেন্ডার
  switch (route) {
    case "dashboard":
      await renderDashboard(viewRoot, ctx);
      break;
    case "orders":
      if (params.view === "calendar") {
        await renderOrderCalendarView(viewRoot, ctx, params);
      } else {
        await renderOrders(viewRoot, ctx, params);
      }
      break;
    case "calendar":
      await renderOrderCalendarView(viewRoot, ctx, params);
      break;
    case "customers":
      await renderCustomers(viewRoot, ctx, params);
      break;
    case "karigor":
      await renderKarigor(viewRoot, ctx, params);
      break;
    case "cash":
      await renderCash(viewRoot, ctx, params);
      break;
    case "tally":
      await renderTally(viewRoot, ctx, params);
      break;
    case "sms":
      await renderSmsCenter(viewRoot, ctx, params);
      break;
    case "reports":
      await renderReports(viewRoot, ctx);
      break;
    case "settings":
      await renderSettings(viewRoot, ctx, params);
      break;
    default:
      await renderDashboard(viewRoot, ctx);
      break;
  }

  window.scrollTo({ top: 0, behavior: "instant" });
}

// ------------------------------------------------------------
//  সেটিংস মডাল (রিডাইরেক্ট করে অ্যাডভান্সড সেটিংস সেন্টারে পাঠায়)
// ------------------------------------------------------------

function openSettingsModal() {
  navigate("settings");
}

// ------------------------------------------------------------
//  গ্লোবাল কুইক সার্চ (Ctrl+K)
// ------------------------------------------------------------

function openGlobalSearchModal() {
  const cur = state.settings.currency || "৳";
  const currentUser = getCurrentUser();
  const perms = getUserPermissions(currentUser);

  const renderMatches = (rawQ) => {
    const q = String(rawQ || "").trim().toLowerCase();
    const qDigits = toEn(q).replace(/\D/g, "");
    if (!q) {
      return `<div class="muted" style="text-align:center;padding:24px 10px;font-size:13px">অর্ডার নম্বর, কাস্টমারের নাম, মোবাইল নম্বর, টালি পার্টি বা কারিগরের নাম লিখুন…</div>`;
    }

    const matchText = (...fields) => {
      const joined = fields.map((f) => String(f || "")).join(" ").toLowerCase();
      if (joined.includes(q)) return true;
      if (qDigits.length >= 2) {
        const digitsJoined = toEn(joined).replace(/\D/g, "");
        if (digitsJoined.includes(qDigits)) return true;
      }
      return false;
    };

    const orders = (state.data.orders || []).filter((o) => matchText(o.orderNo, o.customerName, o.customerPhone, o.items)).slice(0, 6);
    const customers = (state.data.customers || []).filter((c) => matchText(c.name, c.phone, c.address)).slice(0, 5);
    const parties = perms.canAccessCash ? (state.data.tallyParties || []).filter((p) => matchText(p.name, p.phone)).slice(0, 5) : [];
    const karigors = perms.canAccessKarigor ? (state.data.karigors || []).filter((k) => matchText(k.name, k.phone, k.specialty)).slice(0, 4) : [];

    const totalFound = orders.length + customers.length + parties.length + karigors.length;
    if (!totalFound) {
      return `<div class="muted" style="text-align:center;padding:24px 10px;font-size:13px">কোনো মিল পাওয়া যায়নি।</div>`;
    }

    return `
      <div style="display:flex;flex-direction:column;gap:10px">
        ${orders.length ? `
          <div>
            <div class="tiny muted" style="font-weight:700;margin-bottom:4px">অর্ডার (${toBn(orders.length)})</div>
            <div style="display:flex;flex-direction:column;gap:6px">
              ${orders.map((o) => `
                <div class="global-search-item" data-gs-type="order" data-gs-id="${esc(o.id)}" role="button" tabindex="0">
                  <div>
                    <div style="font-weight:700;font-size:13.5px">#${toBn(o.orderNo || "")} · ${esc(o.customerName)}</div>
                    <div class="tiny muted">${formatPhone(o.customerPhone)} · ${esc(o.items || "")}</div>
                  </div>
                  <strong style="color:var(--primary)">${money(o.total || 0, cur)}</strong>
                </div>
              `).join("")}
            </div>
          </div>
        ` : ""}
        ${customers.length ? `
          <div>
            <div class="tiny muted" style="font-weight:700;margin-bottom:4px">কাস্টমার (${toBn(customers.length)})</div>
            <div style="display:flex;flex-direction:column;gap:6px">
              ${customers.map((c) => `
                <div class="global-search-item" data-gs-type="customer" data-gs-id="${esc(c.id)}" role="button" tabindex="0">
                  <div>
                    <div style="font-weight:700;font-size:13.5px">${esc(c.name)}</div>
                    <div class="tiny muted">${formatPhone(c.phone)}${c.address ? ` · ${esc(c.address)}` : ""}</div>
                  </div>
                  <span class="tiny muted">প্রোফাইল ›</span>
                </div>
              `).join("")}
            </div>
          </div>
        ` : ""}
        ${parties.length ? `
          <div>
            <div class="tiny muted" style="font-weight:700;margin-bottom:4px">টালি খাতা পার্টি (${toBn(parties.length)})</div>
            <div style="display:flex;flex-direction:column;gap:6px">
              ${parties.map((p) => `
                <div class="global-search-item" data-gs-type="tally" data-gs-id="${esc(p.id)}" role="button" tabindex="0">
                  <div>
                    <div style="font-weight:700;font-size:13.5px">${esc(p.name)}</div>
                    <div class="tiny muted">${formatPhone(p.phone)} · ${p.type === "supplier" ? "সাপ্লায়ার" : "কাস্টমার"}</div>
                  </div>
                  <span class="tiny muted">টালি খাতা ›</span>
                </div>
              `).join("")}
            </div>
          </div>
        ` : ""}
        ${karigors.length ? `
          <div>
            <div class="tiny muted" style="font-weight:700;margin-bottom:4px">কারিগর (${toBn(karigors.length)})</div>
            <div style="display:flex;flex-direction:column;gap:6px">
              ${karigors.map((k) => `
                <div class="global-search-item" data-gs-type="karigor" data-gs-id="${esc(k.id)}" role="button" tabindex="0">
                  <div>
                    <div style="font-weight:700;font-size:13.5px">${esc(k.name)}</div>
                    <div class="tiny muted">${formatPhone(k.phone)}${k.specialty ? ` · ${esc(k.specialty)}` : ""}</div>
                  </div>
                  <span class="tiny muted">হিসাব ›</span>
                </div>
              `).join("")}
            </div>
          </div>
        ` : ""}
      </div>
    `;
  };

  sheet({
    title: "দ্রুত অনুসন্ধান (Global Search)",
    body: `
      <div class="form-stack">
        <input type="search" id="globalSearchInput" class="input" placeholder="অর্ডার নং, নাম বা মোবাইল নম্বর লিখুন..." style="font-size:14.5px" />
        <div id="globalSearchResults" style="max-height:55vh;overflow-y:auto">${renderMatches("")}</div>
      </div>
    `,
    foot: `<button class="btn btn-ghost" data-sheet-close>বন্ধ করুন</button>`,
    onMount: (a) => {
      const inp = a.body.querySelector("#globalSearchInput");
      const resBox = a.body.querySelector("#globalSearchResults");
      let timer = null;

      const bindItems = () => {
        resBox?.querySelectorAll(".global-search-item").forEach((el) => {
          el.addEventListener("click", () => {
            const type = el.dataset.gsType;
            const id = el.dataset.gsId;
            a.close();
            if (type === "order") ctx.openOrderSheet(id);
            else if (type === "customer") ctx.openCustomerSheet(id);
            else if (type === "tally") {
              navigate("tally");
              setTimeout(() => openTallyPartyLedger(ctx, id, () => refresh(true)), 80);
            } else if (type === "karigor") {
              navigate(`karigor?karigorId=${encodeURIComponent(id)}`);
            }
          });
        });
      };

      inp?.addEventListener("input", () => {
        clearTimeout(timer);
        timer = setTimeout(() => {
          if (resBox) resBox.innerHTML = renderMatches(inp.value);
          bindItems();
        }, 80);
      });

  setTimeout(() => inp?.focus(), 100);
    }
  });
}

// ------------------------------------------------------------
//  অফলাইন PWA সার্ভিস ওয়ার্কার ও ইন্সটল সাপোর্ট
// ------------------------------------------------------------

let deferredInstallPrompt = null;
const INSTALL_DISMISS_KEY = "tailor.install_dismissed_until";

function isStandaloneMode() {
  return window.matchMedia?.("(display-mode: standalone)").matches || window.navigator.standalone === true;
}

function isIosBrowser() {
  return /iphone|ipad|ipod/i.test(navigator.userAgent || "") && !window.MSStream;
}

function registerServiceWorker() {
  if (!("serviceWorker" in navigator)) return;
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("./sw.js", { updateViaCache: "none" }).catch((err) => {
      console.warn("ServiceWorker registration notice:", err?.message || err);
    });
  });
}

function setupInstallPromptListener() {
  window.addEventListener("beforeinstallprompt", (e) => {
    e.preventDefault();
    deferredInstallPrompt = e;
    updateInstallUI();
  });

  window.addEventListener("appinstalled", () => {
    deferredInstallPrompt = null;
    updateInstallUI();
    toast("অ্যাপটি আপনার ডিভাইসে সফলভাবে ইন্সটল হয়েছে! 🎉");
  });
}

function updateInstallUI() {
  const standalone = isStandaloneMode();
  const canInstallNative = Boolean(deferredInstallPrompt);
  const showIosHint = isIosBrowser() && !standalone;
  const visible = !standalone && (canInstallNative || showIosHint);

  const topBtn = document.getElementById("btnInstallApp");
  const sideBtn = document.getElementById("sideInstallBtn");
  const bar = document.getElementById("pwaInstallBar");

  if (topBtn) topBtn.style.display = visible ? "" : "none";
  if (sideBtn) sideBtn.style.display = visible ? "flex" : "none";

  if (bar) {
    let dismissedUntil = 0;
    try {
      dismissedUntil = Number(localStorage.getItem(INSTALL_DISMISS_KEY) || 0);
    } catch {}
    if (visible && Date.now() > dismissedUntil) {
      bar.classList.add("show");
    } else {
      bar.classList.remove("show");
    }
  }
}

async function triggerAppInstall() {
  if (deferredInstallPrompt) {
    deferredInstallPrompt.prompt();
    const { outcome } = await deferredInstallPrompt.userChoice;
    if (outcome === "accepted") {
      deferredInstallPrompt = null;
      updateInstallUI();
    }
    return;
  }
  if (isIosBrowser() && !isStandaloneMode()) {
    await dialog({
      emoji: "📲",
      title: "iPhone / iPad-এ ইন্সটল করুন",
      message: "Safari ব্রাউজারের নিচের Share (⎙) বাটনে ট্যাপ করে 'Add to Home Screen' সিলেক্ট করুন।",
      okText: "বুঝেছি",
      cancelText: "বন্ধ করুন"
    });
  }
}

function bindInstallButtons() {
  document.getElementById("btnInstallApp")?.addEventListener("click", triggerAppInstall);
  document.getElementById("sideInstallBtn")?.addEventListener("click", triggerAppInstall);
  document.getElementById("btnBarInstall")?.addEventListener("click", triggerAppInstall);
  document.getElementById("btnBarInstallDismiss")?.addEventListener("click", () => {
    try {
      const until = Date.now() + 7 * 24 * 60 * 60 * 1000;
      localStorage.setItem(INSTALL_DISMISS_KEY, String(until));
    } catch {}
    document.getElementById("pwaInstallBar")?.classList.remove("show");
  });
}

// ------------------------------------------------------------
//  পিরিয়ডিক / রিমোট ব্যাকআপ রিমাইন্ডার
// ------------------------------------------------------------

function renderBackupReminderBanner() {
  const host = document.getElementById("backupReminderHost");
  if (!host) return;

  const currentUser = getCurrentUser();
  const perms = getUserPermissions(currentUser);
  const hasRecords = (state.data.orders?.length || 0) > 0 || (state.data.customers?.length || 0) > 0;
  if (!perms.canAccessSettings || !hasRecords) {
    host.innerHTML = "";
    return;
  }

  const status = getBackupStatus(state.settings?.backupReminderDays);
  if (!status.isDue || status.isSnoozed) {
    host.innerHTML = "";
    return;
  }

  const msg = status.daysSinceBackup === null
    ? "আপনার দোকানের সব হিসাব সুরক্ষিত রাখতে এখনই একটি পূর্ণাঙ্গ JSON ব্যাকআপ ডাউনলোড করে রাখুন।"
    : `সর্বশেষ ব্যাকআপ নেওয়া হয়েছিল ${toBn(status.daysSinceBackup)} দিন আগে (${formatDateShort(status.lastBackupAt)})। নিরাপদ থাকতে নতুন ব্যাকআপ ডাউনলোড করুন।`;

  host.innerHTML = `
    <div class="backup-reminder-banner" role="alert">
      <div class="backup-reminder-info">
        <span style="font-size:20px;flex:none">💾</span>
        <div>
          <div style="font-weight:800;color:var(--warning)">ডেটা ব্যাকআপ রিমাইন্ডার</div>
          <div style="font-size:12.5px;color:var(--text-muted)">${esc(msg)}</div>
        </div>
      </div>
      <div class="backup-reminder-actions">
        <button type="button" class="btn btn-primary btn-sm" id="btnReminderBackupNow">
          📥 এখনই ব্যাকআপ নিন (JSON)
        </button>
        <button type="button" class="btn btn-ghost btn-sm" id="btnReminderSnooze">
          পরে (২৪ ঘন্টা)
        </button>
      </div>
    </div>
  `;

  host.querySelector("#btnReminderBackupNow")?.addEventListener("click", async (e) => {
    const btn = e.currentTarget;
    busy(btn, true, "ব্যাকআপ তৈরি হচ্ছে…");
    try {
      await downloadFullJsonBackup();
      host.innerHTML = "";
      toast("সম্পূর্ণ সিস্টেমের ব্যাকআপ (JSON) ডাউনলোড হয়েছে ✅");
    } catch (err) {
      toast("ব্যাকআপ ডাউনলোড করতে সমস্যা হয়েছে!", "err");
    } finally {
      busy(btn, false);
    }
  });

  host.querySelector("#btnReminderSnooze")?.addEventListener("click", () => {
    snoozeBackupReminder(24);
    host.innerHTML = "";
    toast("২৪ ঘন্টার জন্য ব্যাকআপ রিমাইন্ডার স্থগিত করা হয়েছে", "info");
  });
}

// ------------------------------------------------------------
//  যেকোনো জায়গায় মোবাইল নম্বরে ডাবল ট্যাপ/ক্লিকে ডায়ালার ওপেন
// ------------------------------------------------------------

function extractDialablePhone(target) {
  if (!target || !(target instanceof Element)) return "";
  if (target.closest("input, textarea, select, option, [contenteditable='true']")) return "";

  const dataEl = target.closest("[data-phone]");
  if (dataEl?.dataset?.phone) {
    const clean = toEn(dataEl.dataset.phone).replace(/[^\d+]/g, "");
    const m = clean.match(/(?:\+?88)?(01[3-9]\d{8})/);
    if (m) return m[1];
  }

  let el = target;
  for (let depth = 0; depth < 4 && el && el !== document.body; depth++) {
    const txt = (el.textContent || "").trim();
    if (txt.length > 0 && txt.length <= 120) {
      const en = toEn(txt);
      const m = en.match(/(?:\+?88)?(01[3-9]\d{2})[-\s]?(\d{6})/);
      if (m) return `${m[1]}${m[2]}`;
    }
    el = el.parentElement;
  }
  return "";
}

function bindDoubleTapDialer() {
  if (window.__tailorDialerBound) return;
  window.__tailorDialerBound = true;

  let lastDialAt = 0;
  let lastTapAt = 0;
  let lastTapTarget = null;
  let lastTapX = 0;
  let lastTapY = 0;

  const triggerDial = (target, ev) => {
    const now = Date.now();
    if (now - lastDialAt < 800) return false;
    const phone = extractDialablePhone(target);
    if (!phone) return false;
    lastDialAt = now;
    if (ev) {
      ev.preventDefault();
      ev.stopPropagation();
    }
    toast(`📞 ডায়ালারে খোলা হচ্ছে: ${formatPhone(phone)}`, "info", 2200);
    window.location.href = `tel:${phone}`;
    return true;
  };

  document.addEventListener("dblclick", (e) => {
    triggerDial(e.target, e);
  });

  document.addEventListener("touchend", (e) => {
    if (e.changedTouches.length !== 1) return;
    const t = e.changedTouches[0];
    const now = Date.now();
    const isSameSpot =
      lastTapTarget &&
      (e.target === lastTapTarget || lastTapTarget.contains(e.target) || e.target.contains(lastTapTarget)) &&
      Math.abs(t.clientX - lastTapX) < 24 &&
      Math.abs(t.clientY - lastTapY) < 24;

    if (isSameSpot && now - lastTapAt <= 360) {
      lastTapAt = 0;
      lastTapTarget = null;
      triggerDial(e.target, e);
    } else {
      lastTapAt = now;
      lastTapTarget = e.target;
      lastTapX = t.clientX;
      lastTapY = t.clientY;
    }
  }, { passive: false });
}

// ------------------------------------------------------------
//  স্টার্ট
// ------------------------------------------------------------

bindDoubleTapDialer();
initApp().catch((err) => {
  console.error("Initialization error:", err);
  if (bootEl) {
    bootEl.innerHTML = `<div class="auth-card banner danger">⚠️ অ্যাপ শুরু হতে সমস্যা হয়েছে: ${esc(err?.message || err)}</div>`;
  }
});
