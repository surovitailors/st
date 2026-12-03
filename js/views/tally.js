/* =============================================================
   ভিউ: টালি খাতা (Tally Khata — ডিজিটাল বাকি ও লেনদেন খাতা)
   -------------------------------------------------------------
   - কাস্টমার ও সাপ্লায়ার (মহাজন) তালিকা ও হিসাব
   - দিলাম (বাকি/প্রদান) ও পেলাম (আদায়/গ্রহণ) দ্রুত এন্ট্রি
   - মোট পাবো (পাওনা) ও মোট দেবো (দেনা) রিয়েল-টাইম ড্যাশবোর্ড
   - হোয়াটসঅ্যাপ / কল তাগাদা রিমাইন্ডার
   - শপ কাস্টমার ইমপোর্ট ও লেজার স্টেটমেন্ট প্রিন্ট
   - ঐচ্ছিক ক্যাশ খাতা সিঙ্ক
   ============================================================= */

import {
  esc,
  num,
  toBn,
  money,
  formatPhone,
  formatDateShort,
  todayISO,
  toInputDate,
  dateLabel,
  avatarColor
} from "../utils.js";
import { PAYMENT_METHODS } from "../config.js";
import {
  listTallyParties,
  getTallyParty,
  saveTallyParty,
  deleteTallyParty,
  listTallyEntries,
  addTallyEntry,
  deleteTallyEntry,
  computeTallyPartyBalance,
  listCustomers
} from "../store.js";
import { sheet, dialog, confirmDelete, toast, avatarHtml, emptyState, guardAction, bindLongPressSelect, registerBulkShortcuts } from "../ui.js";
import { openSmsComposerModal, sendPhoneSms, resolveSmsShopLabel, asciiFallback } from "../sms.js";
import { getSettings } from "../store.js";

let activeFilter = "all"; // "all" | "customer" | "supplier" | "receivable" | "payable"
let searchQuery = "";
let tallySelecting = false;
const selectedPartyIds = new Set();

/**
 * মূল টালি খাতা ভিউ রেন্ডার
 */
export async function renderTally(container, ctx) {
  const cur = ctx?.state?.settings?.currency || "৳";
  const [parties, entries] = await Promise.all([
    listTallyParties(),
    listTallyEntries()
  ]);

  // প্রতিটি পার্টির ব্যালেন্স ও শেষ লেনদেন হিসাব
  const enriched = parties.map((p) => {
    const partyEntries = entries.filter((e) => e.partyId === p.id);
    const bal = computeTallyPartyBalance(p, partyEntries);
    const lastEntry = partyEntries[0] || null;
    return {
      ...p,
      ...bal,
      txCount: partyEntries.length,
      lastDate: lastEntry ? (lastEntry.date || lastEntry.createdAt) : (p.updatedAt || p.createdAt)
    };
  });

  // সামগ্রিক সারসংক্ষেপ
  let totalReceivable = 0; // মোট পাবো
  let receivableCount = 0;
  let totalPayable = 0; // মোট দেবো
  let payableCount = 0;

  enriched.forEach((p) => {
    if (p.net > 0) {
      totalReceivable += p.net;
      receivableCount++;
    } else if (p.net < 0) {
      totalPayable += Math.abs(p.net);
      payableCount++;
    }
  });

  const todayPrefix = toInputDate(new Date());
  let todayGiven = 0;
  let todayReceived = 0;
  entries.forEach((e) => {
    const d = toInputDate(e.date || e.createdAt);
    if (d === todayPrefix) {
      if (e.kind === "received") todayReceived += num(e.amount, 0);
      else todayGiven += num(e.amount, 0);
    }
  });

  // ফিল্টার ও সার্চ প্রয়োগ
  const q = searchQuery.trim().toLowerCase();
  const filtered = enriched.filter((p) => {
    if (activeFilter === "customer" && p.type !== "customer") return false;
    if (activeFilter === "supplier" && p.type !== "supplier") return false;
    if (activeFilter === "receivable" && p.net <= 0) return false;
    if (activeFilter === "payable" && p.net >= 0) return false;
    if (q) {
      const nameMatch = String(p.name || "").toLowerCase().includes(q);
      const phoneMatch = String(p.phone || "").toLowerCase().includes(q);
      if (!nameMatch && !phoneMatch) return false;
    }
    return true;
  });

  // পাওনা/দেনা যাদের আছে তাদের আগে রাখা
  filtered.sort((a, b) => Math.abs(b.net) - Math.abs(a.net));

  container.innerHTML = `
    <div class="view-header">
      <div class="header-main">
        <h1 class="view-title">📒 টালি খাতা (বাকি ও লেনদেন)</h1>
        <p class="view-sub">কাস্টমার ও সাপ্লায়ারের দিলাম-পেলাম হিসাব, বাকি তাগাদা এবং পূর্ণাঙ্গ লেজার</p>
      </div>
      <div class="header-actions">
        <button class="btn btn-primary" id="btnTallyQuickEntry" style="background:#D92338;border-color:#D92338;font-weight:700">
          ⚡ দ্রুত দিলাম / পেলাম
        </button>
        <button class="btn btn-primary" id="btnTallyNewParty">
          + নতুন পার্টি
        </button>
        <button class="btn btn-outline" id="btnTallyImportCustomers" title="দোকানের কাস্টমার তালিকা থেকে টালি খাতায় যুক্ত করুন">
          👥 শপ কাস্টমার আনুন
        </button>
        <button class="btn btn-outline" id="btnTallySummaryPrint" title="টালি খাতার সম্পূর্ণ হিসাব প্রিন্ট করুন">
          🖨️ প্রিন্ট
        </button>
        <button class="btn ${tallySelecting ? "btn-primary" : "btn-outline"}" id="btnTallySelectMode" title="একাধিক পার্টি একসাথে সিলেক্ট করুন (অথবা কার্ড চেপে ধরুন)">
          ${tallySelecting ? "✕ বাতিল" : "☑️ সিলেক্ট"}
        </button>
      </div>
    </div>

    <!-- টালি খাতার সারসংক্ষেপ কার্ড -->
    <div class="tally-summary-grid">
      <div class="tally-stat-card tally-stat-receivable">
        <div class="tally-stat-label">মোট পাবো (পাওনা)</div>
        <div class="tally-stat-value">${money(totalReceivable, cur)}</div>
        <div class="tally-stat-sub">${toBn(receivableCount)} জন পার্টির কাছে পাওনা</div>
      </div>

      <div class="tally-stat-card tally-stat-payable">
        <div class="tally-stat-label">মোট দেবো (দেনা / অগ্রিম)</div>
        <div class="tally-stat-value">${money(totalPayable, cur)}</div>
        <div class="tally-stat-sub">${toBn(payableCount)} জন পার্টিকে দেবো</div>
      </div>

      <div class="tally-stat-card tally-stat-today">
        <div class="tally-stat-label">আজকের লেনদেন</div>
        <div class="tally-today-split">
          <div><span class="dot-given"></span> দিলাম: <b style="color:#dc2626">${money(todayGiven, cur)}</b></div>
          <div><span class="dot-received"></span> পেলাম: <b style="color:#059669">${money(todayReceived, cur)}</b></div>
        </div>
        <div class="tally-stat-sub">আজকের মোট দিলাম ও পেলাম</div>
      </div>

      <div class="tally-stat-card tally-stat-total">
        <div class="tally-stat-label">মোট নিবন্ধিত পার্টি</div>
        <div class="tally-stat-value">${toBn(enriched.length)} জন</div>
        <div class="tally-stat-sub">কাস্টমার ${toBn(enriched.filter((p) => p.type === "customer").length)} · সাপ্লায়ার ${toBn(enriched.filter((p) => p.type === "supplier").length)}</div>
      </div>
    </div>

    <!-- ফিল্টার ট্যাব ও সার্চ -->
    <div class="tally-toolbar card" style="padding:12px 14px;margin-bottom:14px">
      <div class="tally-filter-tabs">
        <button class="tally-tab ${activeFilter === "all" ? "active" : ""}" data-filter="all">সব (${toBn(enriched.length)})</button>
        <button class="tally-tab ${activeFilter === "receivable" ? "active" : ""}" data-filter="receivable">পাবো / পাওনা (${toBn(receivableCount)})</button>
        <button class="tally-tab ${activeFilter === "payable" ? "active" : ""}" data-filter="payable">দেবো / দেনা (${toBn(payableCount)})</button>
        <button class="tally-tab ${activeFilter === "customer" ? "active" : ""}" data-filter="customer">কাস্টমার</button>
        <button class="tally-tab ${activeFilter === "supplier" ? "active" : ""}" data-filter="supplier">সাপ্লায়ার / মহাজন</button>
      </div>
      <div class="tally-search-wrap">
        <input type="search" id="tallySearchInput" class="input" placeholder="নাম বা মোবাইল নম্বর দিয়ে খুঁজুন..." value="${esc(searchQuery)}" style="height:36px;font-size:13px" />
      </div>
    </div>

    ${tallySelecting ? `
      <div class="bulk-select-strip">
        <div style="display:flex;align-items:center;gap:10px">
          <button class="btn btn-sm btn-soft" id="btnTallySelectAll">
            ${filtered.length > 0 && filtered.every((p) => selectedPartyIds.has(p.id)) ? "সব বাতিল করুন" : `সব সিলেক্ট (${toBn(filtered.length)})`}
          </button>
          <span class="tiny muted">নির্বাচিত: <b>${toBn(selectedPartyIds.size)}</b> জন</span>
        </div>
        <span class="tiny muted">💡 কার্ডে ট্যাপ করে বা চেপে ধরে সিলেক্ট করুন</span>
      </div>
    ` : `<div class="tiny muted" style="margin:-6px 0 10px 2px">💡 একাধিক সিলেক্ট করতে যেকোনো কার্ডে চেপে ধরুন (Long press) অথবা "☑️ সিলেক্ট" চাপুন</div>`}

    <!-- পার্টি তালিকা -->
    <div class="tally-party-list" id="tallyPartyList">
      ${filtered.length ? filtered.map((p) => renderPartyCard(p, cur)).join("") : emptyState({
    emoji: "📒",
    title: enriched.length ? "কোনো পার্টি পাওয়া যায়নি" : "টালি খাতা এখন খালি",
    text: enriched.length
      ? "সার্চ বা ফিল্টার পরিবর্তন করে আবার চেষ্টা করুন।"
      : "বাকি-বকেয়া হিসাব রাখতে '+ নতুন পার্টি' বা '👥 শপ কাস্টমার আনুন' বাটনে ক্লিক করুন।"
  })}
    </div>

    ${tallySelecting && selectedPartyIds.size > 0 ? `
      <div class="bulk-bar" id="tallyBulkBar">
        <div class="count-info">
          <span>☑️</span>
          <span>${toBn(selectedPartyIds.size)}টি পার্টি নির্বাচিত</span>
        </div>
        <div class="actions">
          <button class="btn btn-sm btn-primary" id="btnTallyBulkSms" style="background:#0f766e">📱 তাগাদা SMS</button>
          <button class="btn btn-sm btn-soft" id="btnTallyBulkPrint">🖨️ প্রিন্ট</button>
          <button class="btn btn-sm btn-danger" id="btnTallyBulkDelete">🗑️ মুছুন</button>
          <button class="btn btn-sm btn-ghost" id="btnTallyBulkCancel" style="color:#fff" title="বাতিল">✕</button>
        </div>
      </div>
    ` : ""}
  `;

  bindTallyEvents(container, ctx, enriched, entries, filtered, cur);
}

function renderPartyCard(p, cur) {
  const isRec = p.net > 0;
  const isPay = p.net < 0;
  const absNet = Math.abs(p.net);
  const typeLabel = p.type === "supplier" ? "সাপ্লায়ার" : "কাস্টমার";
  const typeClass = p.type === "supplier" ? "tally-type-supplier" : "tally-type-customer";
  const isSelected = selectedPartyIds.has(p.id);

  let balanceHtml = `<span class="tally-bal-zero">পরিশোধিত (০ ${cur})</span>`;
  if (isRec) {
    balanceHtml = `
      <div class="tally-bal-amount rec">${money(absNet, cur)}</div>
      <div class="tally-bal-tag rec">পাবো (পাওনা)</div>
    `;
  } else if (isPay) {
    balanceHtml = `
      <div class="tally-bal-amount pay">${money(absNet, cur)}</div>
      <div class="tally-bal-tag pay">দেবো (দেনা)</div>
    `;
  }

  return `
    <div class="card tally-party-card ${isSelected ? "bulk-selected" : ""}" data-party-id="${esc(p.id)}">
      <div class="tally-party-main" data-open-ledger="${esc(p.id)}" role="button" tabindex="0">
        <div class="tally-party-left">
          ${tallySelecting ? `<input type="checkbox" class="bulk-checkbox tally-party-chk" data-party-chk="${esc(p.id)}" ${isSelected ? "checked" : ""} />` : ""}
          ${avatarHtml(p.name, avatarColor(p.name), "avatar-md")}
          <div class="tally-party-info">
            <div class="tally-party-name-row">
              <span class="tally-party-name">${esc(p.name)}</span>
              <span class="tally-type-badge ${typeClass}">${typeLabel}</span>
            </div>
            <div class="tally-party-meta">
              <span>${p.phone ? formatPhone(p.phone) : "ফোন নেই"}</span>
              <span>•</span>
              <span>লেনদেন: ${toBn(p.txCount)}টি</span>
              ${p.lastDate ? `<span>• ${dateLabel(p.lastDate)}</span>` : ""}
            </div>
          </div>
        </div>
        <div class="tally-party-right">
          ${balanceHtml}
        </div>
      </div>

      <div class="tally-party-actions">
        <button class="btn btn-sm tally-btn-given" data-quick-tx="given" data-party="${esc(p.id)}" title="বাকি দিলাম বা টাকা প্রদান করলাম">
          🔴 দিলাম
        </button>
        <button class="btn btn-sm tally-btn-received" data-quick-tx="received" data-party="${esc(p.id)}" title="বাকি আদায় বা টাকা পেলাম">
          🟢 পেলাম
        </button>
        ${isRec && p.phone ? `
          <button class="btn btn-sm btn-outline" data-tagada="${esc(p.id)}" title="তাগাদা মেসেজ পাঠান">
            📲 তাগাদা
          </button>
        ` : ""}
        ${p.phone ? `<button class="btn btn-sm btn-soft" data-sms-party="${esc(p.id)}" title="ফোনের সিম দিয়ে SMS পাঠান">📱 SMS</button>` : ""}
        <button class="btn btn-sm btn-ghost" data-open-ledger-btn="${esc(p.id)}">
          📖 খাতা
        </button>
      </div>
    </div>
  `;
}

function bindTallyEvents(container, ctx, parties, entries, filteredList, cur) {
  const reload = () => renderTally(container, ctx);

  container.querySelector("#btnTallyNewParty")?.addEventListener("click", () => {
    openTallyPartyModal(ctx, null, reload);
  });

  container.querySelector("#btnTallyQuickEntry")?.addEventListener("click", () => {
    openTallyEntryModal(ctx, null, "given", reload);
  });

  container.querySelector("#btnTallyImportCustomers")?.addEventListener("click", () => {
    openImportCustomersModal(ctx, reload);
  });

  container.querySelector("#btnTallySummaryPrint")?.addEventListener("click", () => {
    printTallySummary(parties, ctx?.state?.settings, cur);
  });

  container.querySelector("#btnTallySelectMode")?.addEventListener("click", () => {
    tallySelecting = !tallySelecting;
    if (!tallySelecting) selectedPartyIds.clear();
    reload();
  });

  container.querySelector("#btnTallySelectAll")?.addEventListener("click", () => {
    const visibleIds = filteredList.map((p) => p.id);
    const allChecked = visibleIds.length > 0 && visibleIds.every((id) => selectedPartyIds.has(id));
    visibleIds.forEach((id) => {
      if (allChecked) selectedPartyIds.delete(id);
      else selectedPartyIds.add(id);
    });
    reload();
  });

  container.querySelector("#btnTallyBulkCancel")?.addEventListener("click", () => {
    tallySelecting = false;
    selectedPartyIds.clear();
    reload();
  });

  container.querySelector("#btnTallyBulkPrint")?.addEventListener("click", () => {
    const sel = parties.filter((p) => selectedPartyIds.has(p.id));
    if (sel.length) printTallySummary(sel, ctx?.state?.settings, cur);
  });

  container.querySelector("#btnTallyBulkSms")?.addEventListener("click", () => {
    const sel = parties.filter((p) => selectedPartyIds.has(p.id));
    if (!sel.length) return;
    const recipientsList = sel.map((p) => ({
      phone: p.phone,
      name: p.name,
      type: "tally_party",
      partyId: p.id,
      vars: {
        customerName: p.name,
        due: money(Math.abs(p.net || 0), cur),
        orderRef: ""
      }
    }));
    openSmsComposerModal(ctx, { recipientsList, defaultCategory: "due_reminder" });
  });

  const bulkDelBtn = container.querySelector("#btnTallyBulkDelete");
  bulkDelBtn?.addEventListener("click", () => guardAction(bulkDelBtn, async () => {
    const ids = Array.from(selectedPartyIds);
    if (!ids.length) return;
    const ok = await confirmDelete(`নির্বাচিত ${toBn(ids.length)}টি পার্টি ও তাদের সকল লেনদেন`);
    if (!ok) return;
    for (const id of ids) {
      await deleteTallyParty(id);
    }
    toast(`${toBn(ids.length)}টি পার্টি মুছে ফেলা হয়েছে ✅`);
    tallySelecting = false;
    selectedPartyIds.clear();
    reload();
  }));

  container.querySelectorAll(".tally-tab").forEach((btn) => {
    btn.addEventListener("click", () => {
      activeFilter = btn.dataset.filter || "all";
      reload();
    });
  });

  const bindPartyCardActions = (scopeEl) => {
    scopeEl.querySelectorAll(".tally-party-chk").forEach((chk) => {
      chk.addEventListener("click", (e) => {
        e.stopPropagation();
        const id = chk.dataset.partyChk;
        if (chk.checked) selectedPartyIds.add(id);
        else selectedPartyIds.delete(id);
        reload();
      });
    });

    bindLongPressSelect(scopeEl.querySelectorAll(".tally-party-card"), {
      getId: (el) => el.dataset.partyId,
      isSelecting: () => tallySelecting,
      onLongPress: (id) => {
        tallySelecting = true;
        if (selectedPartyIds.has(id)) selectedPartyIds.delete(id);
        else selectedPartyIds.add(id);
        reload();
      },
      onTapWhenSelecting: (id) => {
        if (selectedPartyIds.has(id)) selectedPartyIds.delete(id);
        else selectedPartyIds.add(id);
        reload();
      },
      onTapNormal: (id) => {
        openTallyPartyLedger(ctx, id, reload);
      }
    });

    scopeEl.querySelectorAll("[data-open-ledger-btn]").forEach((el) => {
      el.addEventListener("click", (e) => {
        e.stopPropagation();
        openTallyPartyLedger(ctx, el.dataset.openLedgerBtn, reload);
      });
    });

    scopeEl.querySelectorAll("[data-quick-tx]").forEach((btn) => {
      btn.addEventListener("click", (e) => {
        e.stopPropagation();
        openTallyEntryModal(ctx, btn.dataset.party, btn.dataset.quickTx, reload);
      });
    });

    scopeEl.querySelectorAll("[data-tagada]").forEach((btn) => {
      btn.addEventListener("click", (e) => {
        e.stopPropagation();
        const party = parties.find((p) => p.id === btn.dataset.tagada);
        if (party) openTagadaModal(party, ctx?.state?.settings, cur, ctx);
      });
    });

    scopeEl.querySelectorAll("[data-sms-party]").forEach((btn) => {
      btn.addEventListener("click", (e) => {
        e.stopPropagation();
        const party = parties.find((p) => p.id === btn.dataset.smsParty);
        if (!party) return;
        openSmsComposerModal(ctx, {
          phone: party.phone,
          recipientName: party.name,
          recipientType: "tally_party",
          partyId: party.id,
          defaultCategory: party.net > 0 ? "due_reminder" : "custom",
          vars: { customerName: party.name, due: money(Math.abs(party.net || 0), cur), orderRef: "" }
        });
      });
    });
  };

  let tallySearchTimer = null;
  const searchEl = container.querySelector("#tallySearchInput");
  searchEl?.addEventListener("input", (e) => {
    searchQuery = e.target.value || "";
    clearTimeout(tallySearchTimer);
    tallySearchTimer = setTimeout(() => {
      const q = searchQuery.trim().toLowerCase();
      const filtered = parties
        .filter((p) => {
          if (activeFilter === "customer" && p.type !== "customer") return false;
          if (activeFilter === "supplier" && p.type !== "supplier") return false;
          if (activeFilter === "receivable" && p.net <= 0) return false;
          if (activeFilter === "payable" && p.net >= 0) return false;
          if (q) {
            const nameMatch = String(p.name || "").toLowerCase().includes(q);
            const phoneMatch = String(p.phone || "").toLowerCase().includes(q);
            if (!nameMatch && !phoneMatch) return false;
          }
          return true;
        })
        .sort((a, b) => Math.abs(b.net) - Math.abs(a.net));

      const listEl = container.querySelector("#tallyPartyList");
      if (listEl) {
        listEl.innerHTML = filtered.length
          ? filtered.map((p) => renderPartyCard(p, cur)).join("")
          : emptyState({
            emoji: "📒",
            title: parties.length ? "কোনো পার্টি পাওয়া যায়নি" : "টালি খাতা এখন খালি",
            text: parties.length
              ? "সার্চ বা ফিল্টার পরিবর্তন করে আবার চেষ্টা করুন।"
              : "বাকি-বকেয়া হিসাব রাখতে '+ নতুন পার্টি' বা '👥 শপ কাস্টমার আনুন' বাটনে ক্লিক করুন।"
          });
        bindPartyCardActions(listEl);
      }
    }, 60);
  });

  bindPartyCardActions(container);

  registerBulkShortcuts(container, {
    onSelectAll: () => {
      const visibleIds = Array.from(container.querySelectorAll(".tally-party-card[data-party-id]")).map((el) => el.dataset.partyId).filter(Boolean);
      if (!visibleIds.length) return;
      tallySelecting = true;
      const allChecked = visibleIds.every((id) => selectedPartyIds.has(id));
      visibleIds.forEach((id) => {
        if (allChecked) selectedPartyIds.delete(id);
        else selectedPartyIds.add(id);
      });
      reload();
    },
    onEscape: () => {
      if (!tallySelecting) return false;
      tallySelecting = false;
      selectedPartyIds.clear();
      reload();
      return true;
    }
  });
}

/**
 * নতুন পার্টি যোগ / এডিট মডাল
 */
export function openTallyPartyModal(ctx, party = null, onSaved = null) {
  const isEdit = Boolean(party?.id);
  const p = party || {
    name: "",
    phone: "",
    type: "customer",
    address: "",
    notes: "",
    openingBalance: 0,
    openingType: "receivable"
  };

  const body = `
    <form id="tallyPartyForm" class="form-stack" novalidate autocomplete="off">
      <div class="field">
        <label class="field-label req" for="tpName">নাম (কাস্টমার / সাপ্লায়ার)</label>
        <input class="input" id="tpName" value="${esc(p.name)}" placeholder="যেমন: রহিম মিয়া বা মদিনা ক্লথ স্টোর" required />
      </div>

      <div class="settings-grid-2">
        <div class="field">
          <label class="field-label" for="tpPhone">মোবাইল নম্বর</label>
          <input class="input" id="tpPhone" type="tel" value="${esc(p.phone)}" placeholder="০১৭xxxxxxxx" />
        </div>
        <div class="field">
          <label class="field-label" for="tpType">পার্টির ধরন</label>
          <select class="select" id="tpType">
            <option value="customer" ${p.type !== "supplier" ? "selected" : ""}>কাস্টমার (গ্রাহক)</option>
            <option value="supplier" ${p.type === "supplier" ? "selected" : ""}>সাপ্লায়ার / মহাজন</option>
          </select>
        </div>
      </div>

      <div class="settings-grid-2">
        <div class="field">
          <label class="field-label" for="tpOpeningBal">পূর্বের ব্যালেন্স (যদি থাকে)</label>
          <input class="input" id="tpOpeningBal" type="number" min="0" value="${num(p.openingBalance, 0) || ""}" placeholder="০" />
        </div>
        <div class="field">
          <label class="field-label" for="tpOpeningType">পূর্বের ব্যালেন্সের ধরন</label>
          <select class="select" id="tpOpeningType">
            <option value="receivable" ${p.openingType !== "payable" ? "selected" : ""}>পাবো (আমার পাওনা)</option>
            <option value="payable" ${p.openingType === "payable" ? "selected" : ""}>দেবো (আমার দেনা)</option>
          </select>
        </div>
      </div>

      <div class="field">
        <label class="field-label" for="tpAddress">ঠিকানা / নোট (ঐচ্ছিক)</label>
        <input class="input" id="tpAddress" value="${esc(p.address || p.notes || "")}" placeholder="ঠিকানা বা অতিরিক্ত তথ্য..." />
      </div>
    </form>
  `;

  sheet({
    title: isEdit ? "✏️ পার্টির তথ্য সম্পাদনা" : "➕ টালি খাতায় নতুন পার্টি",
    body,
    foot: `
      <button class="btn btn-primary" id="btnSaveTallyParty">💾 ${isEdit ? "আপডেট করুন" : "সংরক্ষণ করুন"}</button>
      <button class="btn btn-ghost" data-sheet-close>বাতিল</button>
    `,
    onMount: (a) => {
      const nameInput = a.body.querySelector("#tpName");
      setTimeout(() => nameInput?.focus(), 120);

      const savePartyBtn = a.foot?.querySelector("#btnSaveTallyParty");
      savePartyBtn?.addEventListener("click", () => guardAction(savePartyBtn, async () => {
        const name = nameInput?.value.trim();
        if (!name) {
          toast("পার্টির নাম লিখুন।", "err");
          nameInput?.focus();
          return;
        }
        try {
          await saveTallyParty({
            id: p.id,
            name,
            phone: a.body.querySelector("#tpPhone")?.value.trim() || "",
            type: a.body.querySelector("#tpType")?.value || "customer",
            openingBalance: num(a.body.querySelector("#tpOpeningBal")?.value, 0),
            openingType: a.body.querySelector("#tpOpeningType")?.value || "receivable",
            address: a.body.querySelector("#tpAddress")?.value.trim() || ""
          });
          toast(isEdit ? "পার্টির তথ্য আপডেট হয়েছে ✅" : "নতুন পার্টি টালি খাতায় যুক্ত হয়েছে ✅");
          a.close();
          if (typeof onSaved === "function") onSaved();
        } catch (err) {
          toast(err?.message || "সংরক্ষণ করা যায়নি", "err");
        }
      }));
    }
  });
}

/**
 * দিলাম / পেলাম দ্রুত লেনদেন এন্ট্রি মডাল
 */
export async function openTallyEntryModal(ctx, presetPartyId = null, defaultKind = "given", onSaved = null) {
  const cur = ctx?.state?.settings?.currency || "৳";
  const [parties, allEntries] = await Promise.all([
    listTallyParties(),
    listTallyEntries()
  ]);

  if (!parties.length) {
    toast("আগে অন্তত একজন পার্টি (কাস্টমার/সাপ্লায়ার) যোগ করুন।", "warn");
    openTallyPartyModal(ctx, null, onSaved);
    return;
  }

  let selectedKind = defaultKind === "received" ? "received" : "given";
  const todayStr = todayISO();

  const body = `
    <div class="form-stack">
      <!-- দিলাম / পেলাম সুইচ ট্যাব -->
      <div class="tally-kind-switch">
        <button type="button" class="tally-kind-btn given ${selectedKind === "given" ? "active" : ""}" data-kind="given">
          🔴 দিলাম <small>(বাকি দিলাম / প্রদান)</small>
        </button>
        <button type="button" class="tally-kind-btn received ${selectedKind === "received" ? "active" : ""}" data-kind="received">
          🟢 পেলাম <small>(টাকা আদায় / মাল নিলাম)</small>
        </button>
      </div>

      <div class="field">
        <label class="field-label req" for="teParty">পার্টি / কাস্টমার নির্বাচন</label>
        <select class="select" id="teParty">
          <option value="">-- পার্টি বাছাই করুন --</option>
          ${parties.map((p) => {
    const bal = computeTallyPartyBalance(p, allEntries);
    const tag = bal.net > 0 ? `পাবো ${money(bal.net, cur)}` : (bal.net < 0 ? `দেবো ${money(Math.abs(bal.net), cur)}` : "সমান");
    return `<option value="${esc(p.id)}" ${p.id === presetPartyId ? "selected" : ""}>${esc(p.name)} (${tag})</option>`;
  }).join("")}
        </select>
      </div>

      <div class="settings-grid-2">
        <div class="field">
          <label class="field-label req" for="teAmount">টাকার পরিমাণ (${cur})</label>
          <input class="input" id="teAmount" type="number" min="1" step="1" placeholder="০" style="font-size:18px;font-weight:700" />
        </div>
        <div class="field">
          <label class="field-label" for="teDate">তারিখ</label>
          <input class="input" id="teDate" type="date" value="${todayStr}" />
        </div>
      </div>

      <div class="settings-grid-2">
        <div class="field">
          <label class="field-label" for="teMethod">মাধ্যম</label>
          <select class="select" id="teMethod">
            ${PAYMENT_METHODS.map((m) => `<option value="${esc(m)}">${esc(m)}</option>`).join("")}
          </select>
        </div>
        <div class="field">
          <label class="field-label" for="teNote">বিবরণ / নোট</label>
          <input class="input" id="teNote" placeholder="যেমন: কাপড়ের দাম বা নগদ জমা" />
        </div>
      </div>

      <!-- ব্যালেন্স প্রিভিউ -->
      <div id="teBalancePreview" class="tally-balance-preview" style="display:none"></div>

      <label style="display:flex;align-items:center;gap:8px;font-size:12.5px;cursor:pointer;padding:8px 10px;background:var(--card-subtle,#f8fafc);border:1px solid var(--border);border-radius:8px">
        <input type="checkbox" id="teSyncCash" style="width:16px;height:16px;accent-color:#D92338" />
        <span>নগদ <b>ক্যাশ খাতায়ও</b> যুক্ত করুন (যদি নগদ টাকা আদায় বা প্রদান হয়)</span>
      </label>

      <label id="teSendSmsWrap" style="display:flex;align-items:center;gap:8px;font-size:12.5px;cursor:pointer;padding:8px 10px;background:var(--card-subtle,#f8fafc);border:1px solid var(--border);border-radius:8px">
        <input type="checkbox" id="teSendSms" style="width:16px;height:16px;accent-color:#D92338" />
        <span>📱 সেভ করার সাথে সাথে পার্টিকে <b>SMS</b> পাঠান (ঐচ্ছিক)</span>
      </label>
    </div>
  `;

  sheet({
    title: "⚡ টালি খাতা লেনদেন এন্ট্রি",
    body,
    foot: `
      <button class="btn btn-primary" id="btnSaveTallyEntry" style="background:#D92338;border-color:#D92338;font-weight:700">💾 হিসাব সংরক্ষণ করুন</button>
      <button class="btn btn-ghost" data-sheet-close>বাতিল</button>
    `,
    onMount: (a) => {
      const partySel = a.body.querySelector("#teParty");
      const amtInput = a.body.querySelector("#teAmount");
      const previewEl = a.body.querySelector("#teBalancePreview");
      const kindBtns = a.body.querySelectorAll(".tally-kind-btn");

      function updatePreview() {
        const pId = partySel?.value;
        const pObj = parties.find((x) => x.id === pId);
        if (!pObj || !previewEl) {
          if (previewEl) previewEl.style.display = "none";
          return;
        }
        const curBal = computeTallyPartyBalance(pObj, allEntries).net;
        const amt = num(amtInput?.value, 0);
        const nextBal = selectedKind === "received" ? curBal - amt : curBal + amt;
        const fmt = (v) => v > 0 ? `<b style="color:#dc2626">পাবো ${money(v, cur)}</b>` : (v < 0 ? `<b style="color:#d97706">দেবো ${money(Math.abs(v), cur)}</b>` : `<b>০ ${cur} (পরিশোধিত)</b>`);

        previewEl.style.display = "flex";
        previewEl.innerHTML = `
          <span>বর্তমান: ${fmt(curBal)}</span>
          <span>→</span>
          <span>নতুন ব্যালেন্স: ${fmt(nextBal)}</span>
        `;
      }

      kindBtns.forEach((b) => {
        b.addEventListener("click", () => {
          selectedKind = b.dataset.kind === "received" ? "received" : "given";
          kindBtns.forEach((x) => x.classList.toggle("active", x === b));
          updatePreview();
        });
      });

      partySel?.addEventListener("change", updatePreview);
      amtInput?.addEventListener("input", updatePreview);
      updatePreview();

      setTimeout(() => amtInput?.focus(), 140);

      const saveEntryBtn = a.foot?.querySelector("#btnSaveTallyEntry");
      saveEntryBtn?.addEventListener("click", () => guardAction(saveEntryBtn, async () => {
        const pId = partySel?.value;
        if (!pId) {
          toast("পার্টি নির্বাচন করুন।", "err");
          partySel?.focus();
          return;
        }
        const amount = num(amtInput?.value, 0);
        if (amount <= 0) {
          toast("সঠিক টাকার পরিমাণ লিখুন।", "err");
          amtInput?.focus();
          return;
        }
        const pObj = parties.find((x) => x.id === pId);
        const wantSms = Boolean(a.body.querySelector("#teSendSms")?.checked);
        try {
          await addTallyEntry({
            partyId: pId,
            partyName: pObj?.name || "",
            kind: selectedKind,
            amount,
            date: a.body.querySelector("#teDate")?.value || todayStr,
            method: a.body.querySelector("#teMethod")?.value || "ক্যাশ",
            note: a.body.querySelector("#teNote")?.value.trim() || "",
            syncCashKhata: Boolean(a.body.querySelector("#teSyncCash")?.checked)
          });
          toast(`${selectedKind === "received" ? "🟢 পেলাম" : "🔴 দিলাম"} ${money(amount, cur)} সংরক্ষিত হয়েছে ✅`);
          if (wantSms) {
            if (!pObj?.phone) {
              toast("এই পার্টির মোবাইল নম্বর নেই — SMS পাঠানো যায়নি।", "warn");
            } else {
              const s = ctx?.state?.settings || getSettings();
              const curBal = computeTallyPartyBalance(pObj, allEntries).net;
              const nextBal = selectedKind === "received" ? curBal - amount : curBal + amount;
              const shopLabel = resolveSmsShopLabel(s.shopName, s);
              const balTextBn = nextBal > 0
                ? `বাকি:${toBn(nextBal)}৳`
                : (nextBal < 0 ? `অগ্রিম:${toBn(Math.abs(nextBal))}৳` : "পরিশোধিত");
              const smsMsg = s.smsCompactEnglish
                ? `${selectedKind === "received" ? "Paid" : "Added"}:${amount}tk, ${nextBal > 0 ? `Due:${nextBal}tk` : nextBal < 0 ? `Adv:${Math.abs(nextBal)}tk` : "Clear"} -${asciiFallback(shopLabel, "Shop")}`
                : `${pObj.name}, ${selectedKind === "received" ? "জমা" : "হিসাব"}:${toBn(amount)}৳। ${balTextBn} -${shopLabel}`;
              sendPhoneSms({
                phone: pObj.phone,
                recipientName: pObj.name,
                recipientType: pObj.type === "supplier" ? "supplier" : "customer",
                message: smsMsg,
                category: "tally_entry",
                partyId: pId,
                settings: s
              }).catch(() => {});
            }
          }
          a.close();
          if (typeof onSaved === "function") onSaved();
        } catch (err) {
          toast(err?.message || "হিসাব সেভ করা যায়নি", "err");
        }
      }));
    }
  });
}

/**
 * নির্দিষ্ট পার্টির পূর্ণাঙ্গ লেজার / খাতা শিট
 */
export async function openTallyPartyLedger(ctx, partyId, onChanged = null) {
  const cur = ctx?.state?.settings?.currency || "৳";
  const [party, entries] = await Promise.all([
    getTallyParty(partyId),
    listTallyEntries(partyId)
  ]);

  if (!party) {
    toast("পার্টি পাওয়া যায়নি", "err");
    return;
  }

  const bal = computeTallyPartyBalance(party, entries);
  const isRec = bal.net > 0;
  const isPay = bal.net < 0;

  let statusBox = `<div class="tally-ledger-bal zero"><span>হিসাব সমান</span><b>০ ${cur}</b></div>`;
  if (isRec) {
    statusBox = `<div class="tally-ledger-bal rec"><span>মোট পাবো (পাওনা)</span><b>${money(bal.net, cur)}</b></div>`;
  } else if (isPay) {
    statusBox = `<div class="tally-ledger-bal pay"><span>মোট দেবো (দেনা)</span><b>${money(Math.abs(bal.net), cur)}</b></div>`;
  }

  const body = `
    <div class="tally-ledger-wrap">
      <!-- পার্টির হেডার ও ব্যালেন্স -->
      <div class="tally-ledger-head">
        <div>
          <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap">
            <h3 style="margin:0;font-size:17px">${esc(party.name)}</h3>
            <span class="tally-type-badge ${party.type === "supplier" ? "tally-type-supplier" : "tally-type-customer"}">${party.type === "supplier" ? "সাপ্লায়ার" : "কাস্টমার"}</span>
          </div>
          <div style="font-size:12.5px;color:var(--text-muted);margin-top:3px">
            ${party.phone ? `📞 ${formatPhone(party.phone)}` : "ফোন নেই"}
            ${party.address ? ` · 📍 ${esc(party.address)}` : ""}
          </div>
        </div>
        ${statusBox}
      </div>

      <!-- দ্রুত দিলাম / পেলাম / তাগাদা বাটন -->
      <div class="tally-ledger-actions">
        <button class="btn tally-btn-given" id="ledgerBtnGiven" style="flex:1;justify-content:center;font-weight:700">
          🔴 দিলাম (বাকি/প্রদান)
        </button>
        <button class="btn tally-btn-received" id="ledgerBtnReceived" style="flex:1;justify-content:center;font-weight:700">
          🟢 পেলাম (আদায়/জমা)
        </button>
      </div>

      <div style="display:flex;gap:8px;flex-wrap:wrap;justify-content:space-between;align-items:center">
        <div style="font-size:12px;color:var(--text-muted)">
          মোট দিলাম: <b>${money(bal.givenTotal, cur)}</b> · মোট পেলাম: <b>${money(bal.receivedTotal, cur)}</b>
          ${bal.openingSigned !== 0 ? ` · পূর্বের জের: <b>${money(Math.abs(bal.openingSigned), cur)} (${bal.openingSigned > 0 ? "পাওনা" : "দেনা"})</b>` : ""}
        </div>
        <div style="display:flex;gap:6px;flex-wrap:wrap">
          ${entries.length ? `<button class="btn btn-sm btn-outline" id="ledgerBtnBulkSelect" title="একাধিক লেনদেন সিলেক্ট করুন (বা রো চেপে ধরুন)">☑️ সিলেক্ট</button>` : ""}
          ${entries.length ? `<button class="btn btn-sm btn-danger" id="ledgerBtnBulkDelete" style="display:none">🗑️ নির্বাচিত মুছুন (<span id="ledgerSelCount">০</span>)</button>` : ""}
          ${isRec && party.phone ? `<button class="btn btn-sm btn-outline" id="ledgerBtnTagada">📲 তাগাদা</button>` : ""}
          ${party.phone ? `<button class="btn btn-sm btn-soft" id="ledgerBtnSms" style="color:#0f766e">📱 SMS</button>` : ""}
          <button class="btn btn-sm btn-outline" id="ledgerBtnPrint">🖨️ স্টেটমেন্ট</button>
          <button class="btn btn-sm btn-outline" id="ledgerBtnEdit">✏️ এডিট</button>
          <button class="btn btn-sm btn-ghost" id="ledgerBtnDelete" style="color:#dc2626">🗑️</button>
        </div>
      </div>

      <!-- লেনদেনের তালিকা -->
      <div class="tally-tx-table-wrap">
        ${entries.length ? `
          <table class="tally-tx-table" id="ledgerTxTable">
            <thead>
              <tr>
                <th class="ledger-sel-col" style="display:none;width:32px;text-align:center">
                  <input type="checkbox" class="bulk-checkbox" id="ledgerChkAll" />
                </th>
                <th>তারিখ ও বিবরণ</th>
                <th style="text-align:right;color:#dc2626">দিলাম</th>
                <th style="text-align:right;color:#059669">পেলাম</th>
                <th style="width:36px"></th>
              </tr>
            </thead>
            <tbody>
              ${entries.map((e) => `
                <tr data-entry-id="${esc(e.id)}" style="cursor:pointer">
                  <td class="ledger-sel-col" style="display:none;text-align:center">
                    <input type="checkbox" class="bulk-checkbox ledger-tx-chk" value="${esc(e.id)}" />
                  </td>
                  <td>
                    <div style="font-weight:600;font-size:12.5px">${formatDateShort(e.date || e.createdAt)} · <span style="color:var(--text-muted);font-weight:400">${esc(e.method || "ক্যাশ")}</span></div>
                    ${e.note ? `<div style="font-size:12px;color:var(--text-muted)">${esc(e.note)}</div>` : ""}
                  </td>
                  <td style="text-align:right;font-weight:700;color:#dc2626">
                    ${e.kind !== "received" ? money(e.amount, cur) : "—"}
                  </td>
                  <td style="text-align:right;font-weight:700;color:#059669">
                    ${e.kind === "received" ? money(e.amount, cur) : "—"}
                  </td>
                  <td style="text-align:center">
                    <button class="btn btn-xs btn-ghost" data-del-tx="${esc(e.id)}" title="মুছুন" style="color:#ef4444;padding:2px 6px">✕</button>
                  </td>
                </tr>
              `).join("")}
            </tbody>
          </table>
        ` : `<div style="padding:24px;text-align:center;color:var(--text-muted);font-size:13px">এখনও কোনো লেনদেন এন্ট্রি করা হয়নি।</div>`}
      </div>
    </div>
  `;

  sheet({
    title: `📖 ${party.name} — খাতা`,
    body,
    foot: `<button class="btn btn-ghost" data-sheet-close>বন্ধ করুন</button>`,
    wide: true,
    onMount: (a) => {
      const refreshLedger = () => {
        a.close();
        if (typeof onChanged === "function") onChanged();
        openTallyPartyLedger(ctx, partyId, onChanged);
      };

      a.body.querySelector("#ledgerBtnGiven")?.addEventListener("click", () => {
        openTallyEntryModal(ctx, partyId, "given", refreshLedger);
      });

      a.body.querySelector("#ledgerBtnReceived")?.addEventListener("click", () => {
        openTallyEntryModal(ctx, partyId, "received", refreshLedger);
      });

      a.body.querySelector("#ledgerBtnTagada")?.addEventListener("click", () => {
        openTagadaModal({ ...party, net: bal.net }, ctx?.state?.settings, cur, ctx);
      });

      a.body.querySelector("#ledgerBtnSms")?.addEventListener("click", () => {
        openSmsComposerModal(ctx, {
          phone: party.phone,
          recipientName: party.name,
          recipientType: "tally_party",
          partyId: party.id,
          defaultCategory: bal.net > 0 ? "due_reminder" : "custom",
          vars: { customerName: party.name, due: money(Math.abs(bal.net || 0), cur), orderRef: "" }
        });
      });

      a.body.querySelector("#ledgerBtnPrint")?.addEventListener("click", () => {
        printTallyStatement(party, entries, bal, ctx?.state?.settings, cur);
      });

      a.body.querySelector("#ledgerBtnEdit")?.addEventListener("click", () => {
        openTallyPartyModal(ctx, party, refreshLedger);
      });

      const delPartyBtn = a.body.querySelector("#ledgerBtnDelete");
      delPartyBtn?.addEventListener("click", () => guardAction(delPartyBtn, async () => {
        const ok = await confirmDelete(`"${party.name}" এবং তার সব লেনদেন মুছে ফেলতে চান?`);
        if (!ok) return;
        await deleteTallyParty(party.id);
        toast("পার্টি মুছে ফেলা হয়েছে");
        a.close();
        if (typeof onChanged === "function") onChanged();
      }));

      a.body.querySelectorAll("[data-del-tx]").forEach((btn) => {
        btn.addEventListener("click", () => guardAction(btn, async () => {
          const ok = await confirmDelete("এই লেনদেনটি মুছে ফেলতে চান?");
          if (!ok) return;
          await deleteTallyEntry(btn.dataset.delTx);
          toast("লেনদেন মুছে ফেলা হয়েছে");
          refreshLedger();
        }));
      });

      // লেজার এন্ট্রির বাল্ক সিলেকশন + লং প্রেস
      let ledgerSelecting = false;
      const selEntries = new Set();
      const selCols = a.body.querySelectorAll(".ledger-sel-col");
      const btnSelToggle = a.body.querySelector("#ledgerBtnBulkSelect");
      const btnBulkDelTx = a.body.querySelector("#ledgerBtnBulkDelete");
      const chkAllTx = a.body.querySelector("#ledgerChkAll");
      const selCountEl = a.body.querySelector("#ledgerSelCount");

      const syncLedgerBulkUI = () => {
        selCols.forEach((c) => { c.style.display = ledgerSelecting ? "" : "none"; });
        if (btnSelToggle) btnSelToggle.textContent = ledgerSelecting ? "✕ বাতিল" : "☑️ সিলেক্ট";
        if (btnBulkDelTx) btnBulkDelTx.style.display = ledgerSelecting && selEntries.size > 0 ? "inline-flex" : "none";
        if (selCountEl) selCountEl.textContent = toBn(selEntries.size);
        a.body.querySelectorAll(".ledger-tx-chk").forEach((c) => {
          const checked = selEntries.has(c.value);
          c.checked = checked;
          c.closest("tr")?.classList.toggle("bulk-selected", checked);
        });
        if (chkAllTx) {
          const allChks = Array.from(a.body.querySelectorAll(".ledger-tx-chk"));
          chkAllTx.checked = allChks.length > 0 && allChks.every((c) => c.checked);
        }
      };

      btnSelToggle?.addEventListener("click", () => {
        ledgerSelecting = !ledgerSelecting;
        if (!ledgerSelecting) selEntries.clear();
        syncLedgerBulkUI();
      });

      chkAllTx?.addEventListener("change", () => {
        a.body.querySelectorAll(".ledger-tx-chk").forEach((c) => {
          if (chkAllTx.checked) selEntries.add(c.value);
          else selEntries.delete(c.value);
        });
        syncLedgerBulkUI();
      });

      a.body.querySelectorAll(".ledger-tx-chk").forEach((c) => {
        c.addEventListener("click", (ev) => {
          ev.stopPropagation();
          if (c.checked) selEntries.add(c.value);
          else selEntries.delete(c.value);
          syncLedgerBulkUI();
        });
      });

      bindLongPressSelect(a.body.querySelectorAll("tr[data-entry-id]"), {
        getId: (tr) => tr.dataset.entryId,
        isSelecting: () => ledgerSelecting,
        onLongPress: (id) => {
          ledgerSelecting = true;
          if (selEntries.has(id)) selEntries.delete(id);
          else selEntries.add(id);
          syncLedgerBulkUI();
        },
        onTapWhenSelecting: (id) => {
          if (selEntries.has(id)) selEntries.delete(id);
          else selEntries.add(id);
          syncLedgerBulkUI();
        }
      });

      btnBulkDelTx?.addEventListener("click", () => guardAction(btnBulkDelTx, async () => {
        const ids = Array.from(selEntries);
        if (!ids.length) return;
        const ok = await confirmDelete(`নির্বাচিত ${toBn(ids.length)}টি লেনদেন`);
        if (!ok) return;
        for (const id of ids) {
          await deleteTallyEntry(id);
        }
        toast(`${toBn(ids.length)}টি লেনদেন মুছে ফেলা হয়েছে ✅`);
        refreshLedger();
      }));

      registerBulkShortcuts(a.body, {
        onSelectAll: () => {
          const ids = Array.from(a.body.querySelectorAll(".ledger-tx-chk")).map((c) => c.value);
          if (!ids.length) return;
          ledgerSelecting = true;
          const allChecked = ids.every((id) => selEntries.has(id));
          ids.forEach((id) => {
            if (allChecked) selEntries.delete(id);
            else selEntries.add(id);
          });
          syncLedgerBulkUI();
        }
      });
    }
  });
}

/**
 * তাগাদা (বাকি আদায়ের রিমাইন্ডার) মডাল
 */
function openTagadaModal(party, settings, cur, ctx = null) {
  const shopName = settings?.shopName || "আমাদের দোকান";
  const amountText = money(Math.abs(party.net), cur);
  const rawPhone = String(party.phone || "").replace(/\D/g, "");
  const waPhone = rawPhone.startsWith("0") ? `88${rawPhone}` : rawPhone;
  const msg = `আসসালামু আলাইকুম ${party.name}। ${shopName} থেকে বলছি। আপনার কাছে আমাদের ${amountText} বাকি রয়েছে। অনুগ্রহ করে সুবিধামতো পরিশোধ করার জন্য অনুরোধ রইল। ধন্যবাদ।`;

  const body = `
    <div class="form-stack">
      <div style="background:#f0fdf4;border:1px solid #bbf7d0;padding:10px 12px;border-radius:8px;font-size:13px">
        <b>${esc(party.name)}</b> — পাওনা: <b style="color:#dc2626">${amountText}</b>
      </div>
      <div class="field">
        <label class="field-label" for="tagadaMsg">তাগাদা বার্তা (প্রয়োজনে বদলাতে পারেন)</label>
        <textarea class="input" id="tagadaMsg" rows="4" style="height:auto;padding:8px">${esc(msg)}</textarea>
      </div>
      <div style="display:flex;gap:8px;flex-wrap:wrap">
        <button type="button" class="btn btn-primary" id="btnSendSmsTagada" style="background:#0f766e;border-color:#0f766e;flex:1;justify-content:center">
          📱 ফোন SMS পাঠান
        </button>
        <a class="btn btn-primary" id="btnSendWaTagada" href="https://wa.me/${waPhone}?text=${encodeURIComponent(msg)}" target="_blank" style="background:#16a34a;border-color:#16a34a;flex:1;justify-content:center">
          💬 WhatsApp-এ পাঠান
        </a>
        ${rawPhone ? `
          <a class="btn btn-outline" href="tel:${esc(rawPhone)}" style="justify-content:center">
            📞 কল করুন
          </a>
        ` : ""}
        <button type="button" class="btn btn-outline" id="btnCopyTagada">📋 কপি</button>
      </div>
    </div>
  `;

  sheet({
    title: "📲 বাকি পরিশোধের তাগাদা",
    body,
    foot: `<button class="btn btn-ghost" data-sheet-close>বন্ধ করুন</button>`,
    onMount: (a) => {
      const txtEl = a.body.querySelector("#tagadaMsg");
      const waBtn = a.body.querySelector("#btnSendWaTagada");
      txtEl?.addEventListener("input", () => {
        if (waBtn) waBtn.href = `https://wa.me/${waPhone}?text=${encodeURIComponent(txtEl.value)}`;
      });
      a.body.querySelector("#btnSendSmsTagada")?.addEventListener("click", () => {
        openSmsComposerModal(ctx, {
          phone: party.phone,
          recipientName: party.name,
          recipientType: "tally_party",
          partyId: party.id,
          defaultCategory: "custom",
          customMessage: txtEl?.value || msg
        });
      });
      a.body.querySelector("#btnCopyTagada")?.addEventListener("click", async () => {
        try {
          await navigator.clipboard.writeText(txtEl?.value || msg);
          toast("তাগাদা মেসেজ কপি করা হয়েছে ✅");
        } catch {
          toast("কপি করা যায়নি", "warn");
        }
      });
    }
  });
}

/**
 * দোকানের কাস্টমার তালিকা থেকে টালি খাতায় ইমপোর্ট মডাল
 */
async function openImportCustomersModal(ctx, onImported) {
  const [customers, parties] = await Promise.all([
    listCustomers(),
    listTallyParties()
  ]);

  const existingPhones = new Set(parties.map((p) => String(p.phone || "").replace(/\D/g, "")).filter(Boolean));
  const existingNames = new Set(parties.map((p) => String(p.name || "").trim().toLowerCase()));

  const candidates = customers.filter((c) => {
    const ph = String(c.phone || "").replace(/\D/g, "");
    const nm = String(c.name || "").trim().toLowerCase();
    if (ph && existingPhones.has(ph)) return false;
    if (!ph && nm && existingNames.has(nm)) return false;
    return Boolean(nm);
  });

  if (!candidates.length) {
    await dialog({
      emoji: "✅",
      title: "সব কাস্টমার ইতিমধ্যে যুক্ত আছে",
      message: "দোকানের সব কাস্টমার ইতিমধ্যেই টালি খাতায় রয়েছে অথবা কোনো নতুন কাস্টমার পাওয়া যায়নি।",
      okText: "ঠিক আছে"
    });
    return;
  }

  const body = `
    <div class="form-stack">
      <div style="display:flex;justify-content:space-between;align-items:center">
        <span style="font-size:12.5px;color:var(--text-muted)">নতুন <b>${toBn(candidates.length)} জন</b> কাস্টমার পাওয়া গেছে</span>
        <label style="font-size:12.5px;cursor:pointer;font-weight:600">
          <input type="checkbox" id="chkImportAll" checked /> সব নির্বাচন করুন
        </label>
      </div>
      <div style="max-height:45vh;overflow-y:auto;border:1px solid var(--border);border-radius:8px;padding:6px">
        ${candidates.map((c) => `
          <label style="display:flex;align-items:center;justify-content:space-between;padding:8px;border-bottom:1px solid var(--border);cursor:pointer;gap:8px">
            <span style="display:flex;align-items:center;gap:8px">
              <input type="checkbox" class="chk-import-cust" value="${esc(c.id)}" checked />
              <b>${esc(c.name)}</b>
            </span>
            <span style="font-size:12px;color:var(--text-muted)">${c.phone ? formatPhone(c.phone) : "ফোন নেই"}</span>
          </label>
        `).join("")}
      </div>
    </div>
  `;

  sheet({
    title: "👥 শপ কাস্টমার টালি খাতায় আনুন",
    body,
    foot: `
      <button class="btn btn-primary" id="btnConfirmImport">📥 নির্বাচিতদের যুক্ত করুন</button>
      <button class="btn btn-ghost" data-sheet-close>বাতিল</button>
    `,
    onMount: (a) => {
      const chkAll = a.body.querySelector("#chkImportAll");
      const items = a.body.querySelectorAll(".chk-import-cust");
      chkAll?.addEventListener("change", () => {
        items.forEach((el) => { el.checked = chkAll.checked; });
      });

      const importBtn = a.foot?.querySelector("#btnConfirmImport");
      importBtn?.addEventListener("click", () => guardAction(importBtn, async () => {
        const ids = Array.from(items).filter((el) => el.checked).map((el) => el.value);
        if (!ids.length) {
          toast("অন্তত একজন কাস্টমার নির্বাচন করুন।", "warn");
          return;
        }
        let count = 0;
        for (const id of ids) {
          const c = candidates.find((x) => x.id === id);
          if (!c) continue;
          await saveTallyParty({
            name: c.name,
            phone: c.phone || "",
            type: "customer",
            address: c.address || ""
          });
          count++;
        }
        toast(`${toBn(count)} জন কাস্টমার টালি খাতায় যুক্ত হয়েছে ✅`);
        a.close();
        if (typeof onImported === "function") onImported();
      }));
    }
  });
}

/**
 * পার্টির একক লেজার স্টেটমেন্ট প্রিন্ট
 */
function printTallyStatement(party, entries, bal, settings, cur) {
  const shopName = settings?.shopName || "টেইলার্স শপ";
  const shopPhone = settings?.shopPhone ? formatPhone(settings.shopPhone) : "";
  const shopAddr = settings?.shopAddress || "";

  const rowsHtml = entries.map((e) => `
    <tr>
      <td>${formatDateShort(e.date || e.createdAt)}</td>
      <td>${esc(e.note || (e.kind === "received" ? "জমা/পেলাম" : "বাকি/দিলাম"))} (${esc(e.method || "ক্যাশ")})</td>
      <td style="text-align:right;color:#b91c1c">${e.kind !== "received" ? money(e.amount, cur) : "—"}</td>
      <td style="text-align:right;color:#047857">${e.kind === "received" ? money(e.amount, cur) : "—"}</td>
    </tr>
  `).join("");

  const html = `<!doctype html><html lang="bn"><head><meta charset="utf-8"><title>${esc(party.name)} - টালি স্টেটমেন্ট</title>
  <style>
    body{font-family:'Noto Sans Bengali',Arial,sans-serif;padding:20px;color:#111;max-width:720px;margin:0 auto}
    .head{text-align:center;border-bottom:2px solid #b91c1c;padding-bottom:10px;margin-bottom:14px}
    .head h2{margin:0;font-size:20px;color:#b91c1c}
    .meta{display:flex;justify-content:space-between;margin-bottom:14px;font-size:13px;background:#fff1f2;padding:10px;border:1px solid #fecdd3;border-radius:6px}
    table{width:100%;border-collapse:collapse;font-size:13px}
    th,td{border:1px solid #cbd5e1;padding:7px 9px}
    th{background:#b91c1c;color:#fff;text-align:left}
    .sum{margin-top:14px;text-align:right;font-size:15px}
    @media print{.no-print{display:none}}
  </style></head><body>
  <div class="no-print" style="text-align:right;margin-bottom:10px"><button onclick="window.print()" style="padding:7px 14px;cursor:pointer">🖨️ প্রিন্ট করুন</button></div>
  <div class="head">
    <h2>${esc(shopName)}</h2>
    <div>${esc(shopAddr)} ${shopPhone ? `· ${esc(shopPhone)}` : ""}</div>
    <div style="margin-top:4px;font-weight:700">টালি খাতা হিসাব স্টেটমেন্ট</div>
  </div>
  <div class="meta">
    <div><b>পার্টি:</b> ${esc(party.name)}<br><b>ফোন:</b> ${party.phone ? formatPhone(party.phone) : "—"}</div>
    <div style="text-align:right"><b>তারিখ:</b> ${formatDateShort(todayISO())}<br><b>নিট হিসাব:</b> ${bal.net > 0 ? `পাবো ${money(bal.net, cur)}` : (bal.net < 0 ? `দেবো ${money(Math.abs(bal.net), cur)}` : `পরিশোধিত (০ ${cur})`)}</div>
  </div>
  <table>
    <thead><tr><th>তারিখ</th><th>বিবরণ</th><th style="text-align:right">দিলাম</th><th style="text-align:right">পেলাম</th></tr></thead>
    <tbody>${rowsHtml || '<tr><td colspan="4" style="text-align:center">কোনো লেনদেন নেই</td></tr>'}</tbody>
  </table>
  <div class="sum">
    মোট দিলাম: <b>${money(bal.givenTotal, cur)}</b> | মোট পেলাম: <b>${money(bal.receivedTotal, cur)}</b><br>
    <div style="margin-top:6px;font-size:17px">${bal.net > 0 ? `মোট পাওনা (পাবো): <b style="color:#b91c1c">${money(bal.net, cur)}</b>` : (bal.net < 0 ? `মোট দেনা (দেবো): <b style="color:#b45309">${money(Math.abs(bal.net), cur)}</b>` : "<b>হিসাব সমান</b>")}</div>
  </div>
  </body></html>`;

  const w = window.open("", "_blank");
  if (!w) {
    toast("পপ-আপ ব্লক করা আছে, প্রিন্ট উইন্ডো খুলতে পারেনি।", "warn");
    return;
  }
  w.document.open();
  w.document.write(html);
  w.document.close();
}

/**
 * পুরো টালি খাতার সারসংক্ষেপ প্রিন্ট
 */
function printTallySummary(parties, settings, cur) {
  const shopName = settings?.shopName || "টেইলার্স শপ";
  const nonZero = parties.filter((p) => p.net !== 0);
  let totRec = 0;
  let totPay = 0;
  nonZero.forEach((p) => {
    if (p.net > 0) totRec += p.net;
    else totPay += Math.abs(p.net);
  });

  const html = `<!doctype html><html lang="bn"><head><meta charset="utf-8"><title>টালি খাতা সারসংক্ষেপ</title>
  <style>
    body{font-family:'Noto Sans Bengali',Arial,sans-serif;padding:20px;color:#111;max-width:760px;margin:0 auto}
    h2{margin:0;text-align:center;color:#b91c1c}
    .sub{text-align:center;color:#555;font-size:13px;margin-bottom:14px}
    table{width:100%;border-collapse:collapse;font-size:13px}
    th,td{border:1px solid #cbd5e1;padding:7px 9px}
    th{background:#b91c1c;color:#fff;text-align:left}
    @media print{.no-print{display:none}}
  </style></head><body>
  <div class="no-print" style="text-align:right;margin-bottom:10px"><button onclick="window.print()" style="padding:7px 14px;cursor:pointer">🖨️ প্রিন্ট করুন</button></div>
  <h2>${esc(shopName)} — টালি খাতা সারসংক্ষেপ</h2>
  <div class="sub">প্রিন্টের তারিখ: ${formatDateShort(todayISO())}</div>
  <table>
    <thead><tr><th>পার্টি</th><th>ধরন</th><th>ফোন</th><th style="text-align:right">পাবো (পাওনা)</th><th style="text-align:right">দেবো (দেনা)</th></tr></thead>
    <tbody>
      ${nonZero.map((p) => `
        <tr>
          <td><b>${esc(p.name)}</b></td>
          <td>${p.type === "supplier" ? "সাপ্লায়ার" : "কাস্টমার"}</td>
          <td>${p.phone ? formatPhone(p.phone) : "—"}</td>
          <td style="text-align:right;color:#b91c1c;font-weight:700">${p.net > 0 ? money(p.net, cur) : "—"}</td>
          <td style="text-align:right;color:#b45309;font-weight:700">${p.net < 0 ? money(Math.abs(p.net), cur) : "—"}</td>
        </tr>
      `).join("") || '<tr><td colspan="5" style="text-align:center">কোনো বাকি বা দেনা নেই</td></tr>'}
    </tbody>
    <tfoot>
      <tr style="background:#f8fafc;font-weight:700">
        <td colspan="3">মোট</td>
        <td style="text-align:right;color:#b91c1c">${money(totRec, cur)}</td>
        <td style="text-align:right;color:#b45309">${money(totPay, cur)}</td>
      </tr>
    </tfoot>
  </table>
  </body></html>`;

  const w = window.open("", "_blank");
  if (!w) {
    toast("পপ-আপ ব্লক করা আছে।", "warn");
    return;
  }
  w.document.open();
  w.document.write(html);
  w.document.close();
}
