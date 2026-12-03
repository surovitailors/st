/* =============================================================
   UI হেল্পার — টোস্ট, বটম-শিট, কনফার্ম ডায়ালগ, স্ট্যাটাস পিল
   ============================================================= */

import { esc, money, formatDateShort, normalizePhone, daysLeftLabel } from "./utils.js";
import { ORDER_STATUSES } from "./config.js";

// ---------- টোস্ট ----------

export function toast(message, type = "ok", ms = 2800) {
  const box = document.getElementById("toasts");
  if (!box) return;
  const el = document.createElement("div");
  el.className = `toast ${type}`;
  el.setAttribute("role", type === "err" ? "alert" : "status");
  el.innerHTML = `<span>${type === "err" ? "⚠️" : type === "warn" ? "ℹ️" : "✅"}</span><span>${esc(message)}</span>`;
  box.appendChild(el);
  setTimeout(() => {
    el.style.transition = "opacity .25s, transform .25s";
    el.style.opacity = "0";
    el.style.transform = "translateY(8px)";
    setTimeout(() => el.remove(), 260);
  }, ms);
}

// ---------- বটম শিট / মডাল ----------

/**
 * sheet({ title, body, foot, onMount, onClose, wide, staticBackdrop })
 * body ও foot হলো HTML স্ট্রিং — esc() দিয়ে নিরাপদ করে বসাতে হবে।
 * staticBackdrop: true হলে বাইরে ক্লিক করলে উইন্ডো বন্ধ হবে না (accidental close বন্ধ)।
 */
export function sheet({ title = "", body = "", foot = "", onMount, onClose, wide = false, staticBackdrop = false } = {}) {
  const overlay = document.createElement("div");
  overlay.className = `overlay${wide ? " overlay-wide" : ""}`;
  overlay.innerHTML = `
    <div class="sheet${wide ? " sheet-wide" : ""}" role="dialog" aria-modal="true" aria-label="${esc(title)}">
      <div class="sheet-grab"></div>
      <div class="sheet-head">
        <h3>${esc(title)}</h3>
        <button class="sheet-close" type="button" data-sheet-close aria-label="বন্ধ করুন">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg>
        </button>
      </div>
      <div class="sheet-body">${body}</div>
      ${foot ? `<div class="sheet-foot">${foot}</div>` : ""}
    </div>`;

  document.body.appendChild(overlay);
  document.body.style.overflow = "hidden";
  requestAnimationFrame(() => overlay.classList.add("open"));

  const onKey = (e) => {
    if (e.key === "Escape") {
      if (staticBackdrop) return;
      close();
    }
  };
  document.addEventListener("keydown", onKey);

  const close = () => {
    document.removeEventListener("keydown", onKey);
    overlay.querySelectorAll(".sheet-foot .btn").forEach((b) => busy(b, false));
    hideActionLoader();
    overlay.classList.remove("open");
    document.body.style.overflow = "";
    setTimeout(() => overlay.remove(), 240);
    if (typeof onClose === "function") onClose();
  };

  overlay.addEventListener("click", (e) => {
    if (e.target.closest("[data-sheet-close]")) {
      close();
      return;
    }
    if (e.target === overlay) {
      if (staticBackdrop) {
        const sheetEl = overlay.querySelector(".sheet");
        if (sheetEl) {
          sheetEl.classList.remove("sheet-static-bounce");
          void sheetEl.offsetWidth; // re-trigger animation
          sheetEl.classList.add("sheet-static-bounce");
        }
        return;
      }
      close();
    }
  });

  const api = {
    el: overlay,
    body: overlay.querySelector(".sheet-body"),
    foot: overlay.querySelector(".sheet-foot"),
    close,
    setBusy(isBusy) {
      overlay.querySelectorAll(".sheet-foot .btn").forEach((b) => busy(b, isBusy));
    }
  };

  if (typeof onMount === "function") onMount(api);
  return api;
}

// ---------- কনফার্ম ডায়ালগ ----------

export function dialog({
  emoji = "❓",
  title = "নিশ্চিত করুন",
  message = "",
  okText = "হ্যাঁ",
  cancelText = "না",
  danger = false,
  checkboxLabel = "",
  checkboxDefault = false,
  returnDetails = false
} = {}) {
  hideActionLoader();
  return new Promise((resolve) => {
    const overlay = document.createElement("div");
    overlay.className = "overlay";
    overlay.innerHTML = `
      <div class="dialog" role="alertdialog" aria-modal="true">
        <span class="emoji">${emoji}</span>
        <h3>${esc(title)}</h3>
        <p>${esc(message)}</p>
        ${checkboxLabel ? `
          <label style="display:flex;align-items:center;justify-content:center;gap:8px;margin:10px auto 4px;padding:8px 12px;background:var(--card-subtle,#f8fafc);border:1px solid var(--border,#e2e8f0);border-radius:10px;font-size:13px;font-weight:700;color:var(--text-main);cursor:pointer;user-select:none">
            <input type="checkbox" data-dialog-check ${checkboxDefault ? "checked" : ""} style="width:16px;height:16px;accent-color:var(--primary,#D92338)" />
            <span>${esc(checkboxLabel)}</span>
          </label>
        ` : ""}
        <div class="btn-row">
          <button class="btn btn-ghost" type="button" data-cancel>${esc(cancelText)}</button>
          <button class="btn ${danger ? "btn-danger" : ""}" type="button" data-ok>${esc(okText)}</button>
        </div>
      </div>`;
    document.body.appendChild(overlay);
    requestAnimationFrame(() => overlay.classList.add("open"));

    const finish = (value) => {
      const checked = Boolean(overlay.querySelector("[data-dialog-check]")?.checked);
      overlay.classList.remove("open");
      setTimeout(() => overlay.remove(), 220);
      resolve(returnDetails ? { ok: value, checked } : value);
    };

    overlay.addEventListener("click", (e) => {
      if (e.target === overlay || e.target.closest("[data-cancel]")) finish(false);
      if (e.target.closest("[data-ok]")) finish(true);
    });

    document.addEventListener("keydown", function onKey(e) {
      if (e.key === "Escape") {
        document.removeEventListener("keydown", onKey);
        finish(false);
      }
    });
  });
}

export function confirmDelete(name = "এই তথ্যটি") {
  return dialog({
    emoji: "🗑️",
    title: "মুছে ফেলবেন?",
    message: `${name} মুছে ফেললে আর ফিরে পাওয়া যাবে না।`,
    okText: "মুছে ফেলুন",
    cancelText: "থাক",
    danger: true
  });
}

// ---------- ফর্ম হেল্পার ----------

/** ফর্মের সব নাম-ভ্যালু একটি অবজেক্টে */
export function formData(form) {
  const out = {};
  new FormData(form).forEach((value, key) => {
    const v = typeof value === "string" ? value.trim() : value;
    if (out[key] !== undefined) {
      out[key] = Array.isArray(out[key]) ? [...out[key], v] : [out[key], v];
    } else {
      out[key] = v;
    }
  });
  form.querySelectorAll("input[type=checkbox]").forEach((cb) => {
    out[cb.name] = cb.checked;
  });
  form.querySelectorAll("input[type=radio]:checked").forEach((r) => {
    out[r.name] = r.value;
  });
  return out;
}

let actionLoaderTimer = null;
const activeBusyEls = new Set();

function pruneDisconnectedBusyEls() {
  for (const b of activeBusyEls) {
    if (!b || !b.isConnected) activeBusyEls.delete(b);
  }
}

function ensureActionLoader() {
  let el = document.getElementById("appActionLoader");
  if (!el) {
    el = document.createElement("div");
    el.id = "appActionLoader";
    el.className = "app-action-loader";
    el.innerHTML = `
      <div class="app-action-loader-card" role="status" aria-live="polite">
        <div class="loader-orbit">
          <div class="loader-orbit-ring"></div>
          <div class="loader-orbit-core">🧵</div>
        </div>
        <div class="loader-orbit-text" id="appActionLoaderText">প্রক্রিয়া চলছে…</div>
        <div class="loader-dots" aria-hidden="true"><span></span><span></span><span></span></div>
      </div>
    `;
    document.body.appendChild(el);
  }
  return el;
}

export function showActionLoader(text = "সংরক্ষণ করা হচ্ছে…") {
  clearTimeout(actionLoaderTimer);
  const el = ensureActionLoader();
  const txt = el.querySelector("#appActionLoaderText");
  if (txt) txt.textContent = text;
  el.classList.add("show");
}

export function hideActionLoader() {
  clearTimeout(actionLoaderTimer);
  actionLoaderTimer = null;
  activeBusyEls.clear();
  const el = document.getElementById("appActionLoader");
  if (el) el.classList.remove("show");
}

export function busy(el, isBusy = true, loaderText = "সংরক্ষণ করা হচ্ছে…") {
  if (!el) return;
  pruneDisconnectedBusyEls();
  if (isBusy) {
    if (el.dataset.busy === "1") return;
    el.dataset.busy = "1";
    el.dataset.label = el.innerHTML;
    el.disabled = true;
    el.innerHTML = `<span class="spinner" style="width:15px;height:15px;border-width:2px"></span> অপেক্ষা করুন…`;
    activeBusyEls.add(el);
    if (!actionLoaderTimer) {
      actionLoaderTimer = setTimeout(() => {
        pruneDisconnectedBusyEls();
        if (activeBusyEls.size > 0) showActionLoader(loaderText);
      }, 180);
    }
  } else {
    activeBusyEls.delete(el);
    delete el.dataset.busy;
    el.disabled = false;
    if (el.dataset.label) el.innerHTML = el.dataset.label;
    if (activeBusyEls.size === 0) hideActionLoader();
  }
}

/**
 * ডাবল-ক্লিক / ডুপ্লিকেট সাবমিট প্রতিরোধক হেল্পার
 */
export async function guardAction(btn, asyncFn) {
  if (!btn || btn.disabled || btn.dataset.busy === "1") return;
  busy(btn, true);
  try {
    return await asyncFn();
  } finally {
    busy(btn, false);
  }
}

/**
 * টাচ বা মাউস লং-প্রেস + সিলেকশন মোড ট্যাপ হ্যান্ডলার
 */
export function bindLongPressSelect(elements, {
  getId,
  isSelecting = () => false,
  onLongPress,
  onTapWhenSelecting,
  onTapNormal,
  ignoreSelector = "button, a, input, select, textarea, label, .no-long-press",
  duration = 450
} = {}) {
  elements.forEach((el) => {
    let pressTimer = null;
    let startX = 0;
    let startY = 0;
    let didLongPress = false;

    const cancelPress = () => {
      if (pressTimer) {
        clearTimeout(pressTimer);
        pressTimer = null;
      }
    };

    const trigger = () => {
      cancelPress();
      const id = getId ? getId(el) : el.dataset.id;
      if (!id) return;
      didLongPress = true;
      try { globalThis.getSelection?.()?.removeAllRanges(); } catch (_) {}
      if (navigator.vibrate) {
        try { navigator.vibrate(45); } catch (_) {}
      }
      if (typeof onLongPress === "function") onLongPress(id, el);
    };

    el.addEventListener("touchstart", (e) => {
      if (e.target.closest(ignoreSelector)) return;
      const t = e.touches[0];
      startX = t.clientX;
      startY = t.clientY;
      didLongPress = false;
      pressTimer = setTimeout(trigger, duration);
    }, { passive: true });

    el.addEventListener("touchmove", (e) => {
      if (!pressTimer) return;
      const t = e.touches[0];
      if (Math.abs(t.clientX - startX) > 10 || Math.abs(t.clientY - startY) > 10) cancelPress();
    }, { passive: true });

    el.addEventListener("touchend", cancelPress);
    el.addEventListener("touchcancel", cancelPress);

    el.addEventListener("mousedown", (e) => {
      if (e.button !== 0 || e.ctrlKey || e.metaKey || e.target.closest(ignoreSelector)) return;
      startX = e.clientX;
      startY = e.clientY;
      didLongPress = false;
      pressTimer = setTimeout(trigger, duration);
    });

    el.addEventListener("mousemove", (e) => {
      if (!pressTimer) return;
      if (Math.abs(e.clientX - startX) > 8 || Math.abs(e.clientY - startY) > 8) cancelPress();
    });

    el.addEventListener("mouseup", cancelPress);
    el.addEventListener("mouseleave", cancelPress);

    el.addEventListener("click", (e) => {
      if (didLongPress) {
        e.preventDefault();
        e.stopImmediatePropagation();
        didLongPress = false;
        return;
      }
      if (e.target.closest(ignoreSelector)) return;
      const id = getId ? getId(el) : el.dataset.id;
      if (!id) return;
      if (e.ctrlKey || e.metaKey) {
        e.preventDefault();
        e.stopPropagation();
        try { globalThis.getSelection?.()?.removeAllRanges(); } catch (_) {}
        if (isSelecting()) {
          if (typeof onTapWhenSelecting === "function") onTapWhenSelecting(id, el, e);
        } else if (typeof onLongPress === "function") {
          onLongPress(id, el);
        }
        return;
      }
      if (isSelecting()) {
        e.preventDefault();
        e.stopPropagation();
        if (typeof onTapWhenSelecting === "function") onTapWhenSelecting(id, el, e);
      } else if (typeof onTapNormal === "function") {
        onTapNormal(id, el, e);
      }
    });
  });
}

const bulkShortcutEntries = [];
let bulkShortcutListenerInstalled = false;

/**
 * ফাইল ম্যানেজারের মতো Ctrl+A (সব সিলেক্ট) ও Esc (সিলেকশন বাতিল) হেল্পার
 */
export function registerBulkShortcuts(scopeEl, { onSelectAll, onEscape } = {}) {
  if (!scopeEl) return;
  for (let i = bulkShortcutEntries.length - 1; i >= 0; i--) {
    const item = bulkShortcutEntries[i];
    if (item.scopeEl === scopeEl || item.scopeEl?.isConnected === false) {
      bulkShortcutEntries.splice(i, 1);
    }
  }
  bulkShortcutEntries.push({ scopeEl, onSelectAll, onEscape });

  if (bulkShortcutListenerInstalled || typeof document === "undefined") return;
  bulkShortcutListenerInstalled = true;

  document.addEventListener("keydown", (e) => {
    const isSelectAll = (e.ctrlKey || e.metaKey) && !e.altKey && !e.shiftKey && String(e.key || "").toLowerCase() === "a";
    const isEscape = e.key === "Escape";
    if (!isSelectAll && !isEscape) return;

    const target = e.target;
    if (isSelectAll && target?.closest) {
      const editable = target.closest("input, textarea, select, [contenteditable='true'], [contenteditable='']");
      if (editable && editable.type !== "checkbox" && editable.type !== "radio") return;
    }

    const openOverlays = Array.from(document.querySelectorAll(".overlay.open"));
    const topOverlay = openOverlays[openOverlays.length - 1] || null;

    let activeEntry = null;
    for (let i = bulkShortcutEntries.length - 1; i >= 0; i--) {
      const entry = bulkShortcutEntries[i];
      if (entry.scopeEl?.isConnected === false) {
        bulkShortcutEntries.splice(i, 1);
        continue;
      }
      if (topOverlay) {
        if (topOverlay.contains(entry.scopeEl)) {
          activeEntry = entry;
          break;
        }
      } else {
        activeEntry = entry;
        break;
      }
    }

    if (!activeEntry) return;

    if (isSelectAll && typeof activeEntry.onSelectAll === "function") {
      e.preventDefault();
      try { globalThis.getSelection?.()?.removeAllRanges(); } catch (_) {}
      activeEntry.onSelectAll();
    } else if (isEscape && !topOverlay && typeof activeEntry.onEscape === "function") {
      if (activeEntry.onEscape()) {
        e.preventDefault();
      }
    }
  });
}

/** ফিল্ডের নিচে ভুলের বার্তা দেখানো / মুছে ফেলা */
export function fieldError(input, message = "") {
  const field = input?.closest(".field");
  if (!field) return;
  const box = field.querySelector(".error-text");
  if (message) {
    field.classList.add("has-error");
    if (box) box.textContent = message;
  } else {
    field.classList.remove("has-error");
  }
}

export function clearErrors(formEl) {
  formEl?.querySelectorAll(".field.has-error").forEach((f) => f.classList.remove("has-error"));
}

/** ভুল বার্তা টোস্টে দেখানো */
export function showFormError(err) {
  const msg = String(err?.message || err || "কিছু ভুল হয়েছে।");
  toast(msg, "err", 3600);
  return msg;
}

// ---------- স্ট্যাটাস ব্যাজ ----------

export function statusInfo(statusId) {
  return ORDER_STATUSES.find((s) => s.id === statusId) || ORDER_STATUSES[0];
}

export function statusPill(statusId, { withIcon = true } = {}) {
  const s = statusInfo(statusId);
  const tone =
    s.id === "delivered" ? "pill-teal"
      : s.id === "ready" ? "pill-ok"
        : s.id === "cancelled" ? "pill-danger"
          : "pill-warn";
  return `<span class="pill ${tone}">${withIcon ? s.icon + " " : ""}${esc(s.label)}</span>`;
}

export function duePill(order) {
  const total = Number(order?.total || 0);
  const paid = Number(order?.advance || 0);
  const due = Math.max(0, total - paid);
  if (due <= 0 && total > 0) return `<span class="pill pill-ok">সম্পূর্ণ পরিশোধ</span>`;
  if (paid > 0) return `<span class="pill pill-warn">বাকি ${money(due)}</span>`;
  return `<span class="pill pill-danger">বাকি ${money(due)}</span>`;
}

export function deliveryPill(order) {
  if (!order?.deliveryDate) return "";
  const { text, tone } = daysLeftLabel(order.deliveryDate);
  const cls = tone === "danger" ? "pill-danger" : tone === "warn" ? "pill-warn" : tone === "ok" ? "pill-teal" : "";
  return `<span class="pill ${cls}">📅 ${esc(text)}</span>`;
}

export function dateLabel(value) {
  return value ? formatDateShort(value) : "—";
}

// ---------- অন্যান্য ----------

export function avatarHtml(name, color, cls = "") {
  return `<span class="avatar ${cls}" style="background:${color}" aria-hidden="true">${esc(initialsSafe(name))}</span>`;
}

function initialsSafe(name) {
  const parts = String(name || "").trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return "?";
  if (parts.length === 1) return parts[0].slice(0, 1);
  return parts[0].slice(0, 1) + parts[parts.length - 1].slice(0, 1);
}

export function emptyState({ emoji = "📭", title = "কিছু নেই", text = "", action = "" } = {}) {
  return `<div class="empty">
    <span class="emoji">${emoji}</span>
    <h3>${esc(title)}</h3>
    ${text ? `<p>${esc(text)}</p>` : ""}
    ${action}
  </div>`;
}

export function loadingHtml(text = "লোড হচ্ছে…") {
  return `<div class="loading"><div class="spinner"></div><span>${esc(text)}</span></div>`;
}

export function skeletonList(count = 4) {
  return `<div class="list">${Array.from({ length: count }, () => '<div class="skeleton"></div>').join("")}</div>`;
}

/** কল ও হোয়াটসঅ্যাপ বাটন */
export function phoneActions(phone) {
  const p = normalizePhone(phone);
  if (!p) return "";
  return `
    <a class="btn btn-soft btn-sm" href="tel:${p}" data-no-router>📞 কল</a>
    <a class="btn btn-soft btn-sm" href="https://wa.me/88${p}" target="_blank" rel="noopener" data-no-router>💬 হোয়াটসঅ্যাপ</a>`;
}

export { money, esc };

