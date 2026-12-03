/* =============================================================
   ফোন-সিম এসএমএস সিস্টেম (Phone-SIM SMS Engine)
   -------------------------------------------------------------
   ১) অটো Android গেটওয়ে (SMS Gateway for Android / Traccar / MacroDroid)
      — /api/sms-send প্রক্সির মাধ্যমে CORS ছাড়াই ফোনের সিমে অটো SMS পাঠায়
   ২) ডিরেক্ট ফোনের মেসেজিং অ্যাপ (sms:+88017...?body=...)
   ৩) ফোন কম্প্যানিয়ন আউটবক্স কিউ (পিসি -> ফোনে ১-ট্যাপ বা পোলিং)
   ============================================================= */

import { toEn, toBn, esc, money, formatDateShort, num } from "./utils.js";
import { defaultSettings, ORDER_STATUSES } from "./config.js";
import { getSettings, saveSmsLog, logActivity, orderDue } from "./store.js";
import { sheet, toast, guardAction } from "./ui.js";

/**
 * বাংলাদেশের ও আন্তর্জাতিক নম্বরকে E.164 ফরম্যাটে রূপান্তর (+8801XXXXXXXXX)
 */
export function normalizeSmsPhone(raw) {
  const s = toEn(String(raw || "")).trim();
  if (!s) return "";
  const hasPlus = s.startsWith("+");
  const digits = s.replace(/\D/g, "");
  if (digits.length < 10) return "";
  if (digits.startsWith("880") && digits.length >= 13) return "+" + digits;
  if (digits.startsWith("01") && digits.length === 11) return "+88" + digits;
  if (digits.startsWith("1") && digits.length === 10) return "+880" + digits;
  return hasPlus ? "+" + digits : (digits.length >= 11 ? "+" + digits : "");
}

export const COMPACT_ENGLISH_SMS_TPLS = {
  order_create: "Order #{orderNoEn} OK. Bill:{totalEn} Due:{dueEn} Del:{delEn} -{shopNameEn}",
  order_ready: "Order #{orderNoEn} READY. Due:{dueEn}. Please collect. -{shopNameEn}",
  order_delivered: "Order #{orderNoEn} Delivered. Thank you! -{shopNameEn}",
  payment_received: "#{orderNoEn} Paid:{paidEn} Due:{dueEn}. Thanks -{shopNameEn}",
  due_reminder: "Dear {customerNameEn}, Due:{dueEn}{orderRefEn}. Please pay -{shopNameEn}",
  karigor_assign: "{karigorNameEn}, Work:#{orderNoEn} Rate:{rateEn} -{shopNameEn}",
  karigor_status: "{karigorNameEn}, Work:{workEn} Paid:{paidEn} {balEn} -{shopNameEn}"
};

const LEGACY_VERBOSE_TPLS = new Set([
  "আসসালামু আলাইকুম {customerName}, {shopName}-এ আপনার অর্ডার #{orderNo} ({items}) নেওয়া হয়েছে। মোট: {total}, জমা: {advance}, বাকি: {due}। সম্ভাব্য ডেলিভারি: {deliveryDate}। ফোনে যোগাযোগ: {shopPhone}",
  "সুখবর {customerName}! {shopName}-এ আপনার অর্ডার #{orderNo} ({items}) তৈরি হয়ে গেছে। বাকি: {due}। ডেলিভারির জন্য চলে আসুন। ধন্যবাদ, {shopPhone}",
  "ধন্যবাদ {customerName}! {shopName} থেকে আপনার অর্ডার #{orderNo} ডেলিভারি সম্পন্ন হয়েছে। পুনরায় আসার আমন্ত্রণ রইল। {shopPhone}",
  "প্রিয় {customerName}, আপনার অর্ডার #{orderNo}-এ {paid} জমা হয়েছে। বর্তমান বাকি: {due}। — {shopName} ({shopPhone})",
  "প্রিয় {customerName}, {shopName}-এ আপনার {due} বকেয়া রয়েছে{orderRef}। অনুগ্রহ করে সুবিধামতো পরিশোধ করুন। ধন্যবাদ, {shopPhone}",
  "{karigorName}, নতুন কাজ: অর্ডার #{orderNo} ({items} - {workType}), মজুরি {rate}। — {shopName}",
  "{karigorName}, আপনার কাজের স্ট্যাটাস: মোট কাজ {work}, গৃহীত {paid}, বর্তমান পাওনা/জের: {balance} (চলমান কাজ: {activeCount}টি)। — {shopName}"
]);

const CAT_TO_SETTING_KEY = {
  order_create: "smsTplOrderCreate",
  order_ready: "smsTplOrderReady",
  order_delivered: "smsTplOrderDelivered",
  payment_received: "smsTplPayment",
  due_reminder: "smsTplDueReminder",
  karigor_assign: "smsTplKarigorAssign",
  karigor_status: "smsTplKarigorStatus"
};

/**
 * SMS অক্ষর ও পার্ট সংখ্যা নির্ণায়ক (বাংলা/ইউনিকোড ৭০ অক্ষর, ইংরেজি ১৬০ অক্ষর = ১ SMS)
 */
export function measureSms(text = "") {
  const str = String(text || "");
  const length = str.length;
  const isUnicode = /[^\x00-\x7F]/.test(str);
  const singleLimit = isUnicode ? 70 : 160;
  const multiLimit = isUnicode ? 67 : 153;
  const parts = length === 0 ? 0 : (length <= singleLimit ? 1 : Math.ceil(length / multiLimit));
  return { length, isUnicode, singleLimit, parts };
}

export function compactMoney(amount, cur = "৳") {
  return `${toBn(Math.round(num(amount, 0)))}${cur}`;
}

export function compactMoneyEn(amount) {
  return `${Math.round(num(amount, 0))}tk`;
}

export function compactDateShort(raw) {
  const full = formatDateShort(raw);
  if (!full || full === "—") return "—";
  const m = full.split("/");
  return m.length >= 2 ? `${m[0]}/${m[1]}` : full;
}

export function shortShopLabel(name = "") {
  const raw = String(name || defaultSettings.shopName).trim();
  const first = raw.split(/\s+/)[0] || raw;
  return first.length >= 3 ? first.slice(0, 14) : raw.slice(0, 14);
}

export function resolveSmsShopLabel(shopName = "", settings = {}) {
  const full = String(shopName || defaultSettings.shopName || "").trim();
  return settings?.smsUseFullShopName ? full : shortShopLabel(full);
}

export function asciiFallback(str = "", fallback = "Tailor") {
  const cleaned = toEn(String(str || "")).replace(/[^\x20-\x7E]/g, "").trim();
  return cleaned || fallback;
}

export function resolveSmsTemplate(cat, settings = {}) {
  const s = settings || {};
  if (s.smsCompactEnglish && COMPACT_ENGLISH_SMS_TPLS[cat]) {
    return COMPACT_ENGLISH_SMS_TPLS[cat];
  }
  const key = CAT_TO_SETTING_KEY[cat];
  if (!key) return "";
  const saved = String(s[key] || "").trim();
  if (!saved || LEGACY_VERBOSE_TPLS.has(saved)) {
    return defaultSettings[key] || "";
  }
  return saved;
}

/**
 * টেমপ্লেটের {placeholder} পরিবর্তন করা
 */
export function renderSmsTemplate(template, vars = {}) {
  let out = String(template || "");
  Object.entries(vars || {}).forEach(([k, v]) => {
    const val = v == null ? "" : String(v);
    out = out.replaceAll(`{${k}}`, val);
  });
  return out.replace(/\{[a-zA-Z0-9_]+\}/g, "").replace(/\s{2,}/g, " ").trim();
}

/**
 * অর্ডার থেকে টেমপ্লেট ভেরিয়েবল তৈরি (মিনিমাম-অক্ষর বান্ধব)
 */
export function buildOrderVars(order = {}, settings = {}) {
  const s = settings || {};
  const cur = s.currency || "৳";
  const total = num(order.total, 0);
  const advance = num(order.advance, 0);
  const due = orderDue(order);
  const stObj = ORDER_STATUSES.find((x) => x.id === order.status);
  const origin = typeof window !== "undefined" && window.location?.origin && !window.location.origin.startsWith("file")
    ? window.location.origin
    : "";
  const trackUrl = origin && order.id ? `${origin}/track.html?order=${encodeURIComponent(order.id)}` : "";
  const shopName = s.shopName || defaultSettings.shopName;
  const orderNoEn = order.orderNo ? String(num(order.orderNo, 0)) : "";

  const shopLabel = resolveSmsShopLabel(shopName, s);

  return {
    shopName,
    shopShort: shopLabel,
    shopNameEn: asciiFallback(shopLabel, "Shop"),
    shopPhone: s.shopPhone || defaultSettings.shopPhone || "",
    customerName: order.customerName || "গ্রাহক",
    customerNameEn: asciiFallback(order.customerName, "Customer"),
    orderNo: order.orderNo ? toBn(order.orderNo) : "",
    orderNoEn,
    orderRef: order.orderNo ? ` (#${toBn(order.orderNo)})` : "",
    orderRefEn: orderNoEn ? ` (#${orderNoEn})` : "",
    items: order.items || "পোশাক",
    quantity: toBn(order.quantity || 1),
    total: compactMoney(total, cur),
    totalEn: compactMoneyEn(total),
    advance: compactMoney(advance, cur),
    due: compactMoney(due, cur),
    dueEn: compactMoneyEn(due),
    paid: compactMoney(advance, cur),
    paidEn: compactMoneyEn(advance),
    deliveryDate: order.deliveryDate ? compactDateShort(order.deliveryDate) : "শিগগির",
    delEn: order.deliveryDate ? toEn(compactDateShort(order.deliveryDate)) : "Soon",
    statusLabel: stObj?.label || order.status || "",
    trackUrl
  };
}

/**
 * মোবাইল ব্রাউজার ডিটেকশন
 */
export function isMobileDevice() {
  if (typeof navigator === "undefined") return false;
  return /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent || "");
}

/**
 * ফোনের নিজস্ব SMS অ্যাপ খোলার URI তৈরি
 */
export function buildSmsUri(phone, message) {
  const clean = normalizeSmsPhone(phone) || String(phone || "").trim();
  return `sms:${clean}?body=${encodeURIComponent(String(message || ""))}`;
}

/**
 * ফোনের নেটিভ মেসেজিং অ্যাপ চালু করা
 */
export function openPhoneSmsApp(phone, message) {
  if (typeof document === "undefined") return false;
  const uri = buildSmsUri(phone, message);
  const a = document.createElement("a");
  a.href = uri;
  a.setAttribute("data-no-router", "");
  a.style.display = "none";
  document.body.appendChild(a);
  a.click();
  setTimeout(() => a.remove(), 400);
  return true;
}

/**
 * পিসি থেকে ফোনের পোলিং কিউতে পাঠানো (server.js থাকলে)
 */
async function pushToServerQueue(item) {
  if (typeof fetch !== "function" || typeof window === "undefined") return false;
  if (!window.location?.protocol?.startsWith("http")) return false;
  try {
    await fetch("/api/sms-queue", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(item)
    });
    return true;
  } catch {
    return false;
  }
}

export async function ackServerQueue(id) {
  if (!id || typeof fetch !== "function" || typeof window === "undefined") return;
  if (!window.location?.protocol?.startsWith("http")) return;
  try {
    await fetch("/api/sms-ack", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id })
    });
  } catch { }
}

function buildSmsGateHeaders(settings = {}) {
  const headers = {};
  if (settings.smsGatewayUser || settings.smsGatewayPass) {
    const creds = `${settings.smsGatewayUser || ""}:${settings.smsGatewayPass || ""}`;
    headers["Authorization"] = "Basic " + btoa(unescape(encodeURIComponent(creds)));
  } else if (settings.smsGatewayToken) {
    headers["Authorization"] = `Bearer ${settings.smsGatewayToken.trim()}`;
  }
  return headers;
}

function resolveSmsGateBaseUrl(rawUrl) {
  let url = String(rawUrl || "").trim();
  if (!/^https?:\/\//i.test(url)) {
    url = (url.includes("sms-gate.app") ? "https://" : "http://") + url;
  }
  url = url.replace(/\/\/www\.api\.sms-gate\.app/i, "//api.sms-gate.app");
  if (url.includes("api.sms-gate.app")) {
    if (!url.includes("/3rdparty/v1/message")) {
      url = "https://api.sms-gate.app/3rdparty/v1/message";
    }
  } else if (!url.endsWith("/message") && !url.includes("/message?")) {
    url = url.replace(/\/+$/, "") + "/message";
  }
  return url;
}

async function sendGatewayHttpRequest({ url, method = "POST", headers = {}, body = null }) {
  const canUseProxy = typeof window !== "undefined" && window.location?.protocol?.startsWith("http");
  if (canUseProxy) {
    try {
      const proxyRes = await fetch("/api/sms-send", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url, method, headers, body })
      });
      if (proxyRes.status !== 404 && proxyRes.status !== 405) {
        const data = await proxyRes.json().catch(() => ({}));
        if (proxyRes.ok && data?.ok) {
          return data.body || "";
        }
        throw new Error(data?.error || `ফোন গেটওয়ে রেসপন্স: HTTP ${data?.status || proxyRes.status}`);
      }
    } catch (err) {
      if (err?.message && !err.message.includes("Failed to fetch")) {
        throw err;
      }
    }
  }

  const fetchOpts = { method, headers: { ...headers } };
  if (method !== "GET" && body != null) {
    fetchOpts.headers["Content-Type"] = "application/json; charset=UTF-8";
    fetchOpts.body = JSON.stringify(body);
  }
  const directRes = await fetch(url, fetchOpts);
  const text = await directRes.text().catch(() => "");
  if (!directRes.ok) {
    throw new Error(`গেটওয়ে HTTP ${directRes.status}${text ? `: ${text.slice(0, 80)}` : ""}`);
  }
  return text;
}

function parseSmsGateState(rawBody) {
  let json = null;
  try {
    json = typeof rawBody === "string" ? JSON.parse(rawBody) : rawBody;
  } catch (_) {
    return null;
  }
  if (!json || typeof json !== "object") return null;
  const rec = Array.isArray(json.recipients) && json.recipients.length ? json.recipients[0] : null;
  const rawState = String(rec?.state || json.state || "").trim();
  const stateLower = rawState.toLowerCase();
  const errorText = String(rec?.error || json.error || "").trim();
  return {
    id: json.id ? String(json.id) : "",
    state: rawState,
    stateLower,
    error: errorText
  };
}

/**
 * Android ফোন গেটওয়ে (SMS Gateway for Android / Traccar / MacroDroid / Custom) দিয়ে সরাসরি পাঠানো
 */
export async function sendViaGateway(phone, message, settings = {}) {
  const rawUrl = String(settings.smsGatewayUrl || "").trim();
  if (!rawUrl) {
    throw new Error("সেটিংস থেকে আপনার Android ফোনের SMS Gateway URL বসান।");
  }

  const preset = settings.smsGatewayPreset || "sms_gate";
  const simSlot = Math.max(1, num(settings.smsSimSlot, 1));
  let headers = {};
  let url = rawUrl;
  let method = "POST";
  let body = null;

  if (preset === "sms_gate") {
    // SMS Gateway for Android (capcom6 / sms-gate.app)
    url = resolveSmsGateBaseUrl(rawUrl);
    headers = buildSmsGateHeaders(settings);
    const gatePhone = /^01\d{9}$/.test(phone) ? `+88${phone}` : phone;
    body = {
      phoneNumbers: [gatePhone],
      textMessage: { text: message },
      simNumber: simSlot,
      ttl: 300
    };
  } else if (preset === "traccar") {
    // Traccar SMS Gateway (slot: 0 = SIM 1, 1 = SIM 2; E.164 +88 ফরম্যাট)
    if (settings.smsGatewayToken) {
      headers["Authorization"] = settings.smsGatewayToken.trim();
    }
    const traccarTo = /^01\d{9}$/.test(phone) ? `+88${phone}` : phone;
    body = {
      to: traccarTo,
      message,
      slot: Math.max(0, (Number(simSlot) || 1) - 1)
    };
  } else if (preset === "macrodroid") {
    // MacroDroid Webhook (GET query parameters কাজ করে সহজেই)
    method = "GET";
    if (url.includes("{phone}") || url.includes("{message}")) {
      url = url
        .replaceAll("{phone}", encodeURIComponent(phone))
        .replaceAll("{message}", encodeURIComponent(message))
        .replaceAll("{sim}", encodeURIComponent(String(simSlot)));
    } else {
      const sep = url.includes("?") ? "&" : "?";
      url = `${url}${sep}phone=${encodeURIComponent(phone)}&message=${encodeURIComponent(message)}&sim=${simSlot}`;
    }
  } else {
    // কাস্টম JSON ওয়েবহুক
    if (settings.smsGatewayToken) {
      const tok = settings.smsGatewayToken.trim();
      headers["Authorization"] = tok.includes(" ") ? tok : `Bearer ${tok}`;
    }
    body = {
      phone,
      to: phone,
      message,
      text: message,
      simSlot,
      sender: settings.shopName || ""
    };
  }

  const text = await sendGatewayHttpRequest({ url, method, headers, body });
  const parsed = preset === "sms_gate" ? parseSmsGateState(text) : null;
  if (parsed?.stateLower === "failed") {
    throw new Error(parsed.error || "ফোন থেকে SMS পাঠানো ব্যর্থ হয়েছে (ব্যালেন্স বা সিম চেক করুন)।");
  }
  return {
    ok: true,
    via: `gateway_${preset}`,
    response: text,
    gatewayMessageId: parsed?.id || "",
    gatewayState: parsed?.state || "",
    statusUrl: parsed?.id && preset === "sms_gate" ? `${url.split("?")[0].replace(/\/+$/, "")}/${encodeURIComponent(parsed.id)}` : "",
    authHeaders: headers
  };
}

/**
 * SMS Gate (sms-gate.app) থেকে একটি মেসেজের আসল Sent / Delivered / Failed স্ট্যাটাস যাচাই
 */
export async function checkSmsDeliveryStatus(logItem, settings = null) {
  const s = settings || getSettingsSnapshot() || {};
  const msgId = String(logItem?.gatewayMessageId || "").trim();
  if (!msgId) return { ok: false, state: "", error: "গেটওয়ে মেসেজ আইডি পাওয়া যায়নি" };

  const baseUrl = resolveSmsGateBaseUrl(s.smsGatewayUrl || "");
  const statusUrl = logItem.statusUrl || `${baseUrl.split("?")[0].replace(/\/+$/, "")}/${encodeURIComponent(msgId)}`;
  const headers = buildSmsGateHeaders(s);

  const raw = await sendGatewayHttpRequest({ url: statusUrl, method: "GET", headers });
  const parsed = parseSmsGateState(raw);
  if (!parsed) return { ok: false, state: "", error: "গেটওয়ে স্ট্যাটাস পড়া যায়নি" };

  const st = parsed.stateLower;
  let nextStatus = logItem.status || "pending";
  if (st === "delivered") nextStatus = "delivered";
  else if (st === "sent") nextStatus = "sent";
  else if (st === "failed") nextStatus = "failed";
  else if (st === "pending" || st === "processed") nextStatus = "pending";

  const updated = await saveSmsLog({
    ...logItem,
    status: nextStatus,
    gatewayState: parsed.state,
    error: st === "failed" ? (parsed.error || "ফোন থেকে SMS পাঠানো ব্যর্থ হয়েছে (ব্যালেন্স/সিম/নেটওয়ার্ক চেক করুন)") : "",
    sentAt: (st === "sent" || st === "delivered") ? (logItem.sentAt || new Date().toISOString()) : logItem.sentAt,
    deliveredAt: st === "delivered" ? new Date().toISOString() : logItem.deliveredAt
  });
  if (typeof window !== "undefined") window.dispatchEvent(new CustomEvent("tailor:sms-updated"));
  return { ok: st !== "failed", status: nextStatus, state: parsed.state, error: parsed.error, log: updated };
}

function startSmsGateDeliveryPolling(logItem, statusUrl, settings, { silent = false, recipientLabel = "" } = {}) {
  if (!logItem?.id || !logItem?.gatewayMessageId || !statusUrl) return;
  const delays = [2200, 4500, 8000, 13000, 19000];
  let idx = 0;
  let sentToasted = false;

  const tick = async () => {
    try {
      const res = await checkSmsDeliveryStatus({ ...logItem, statusUrl }, settings);
      if (res.status === "delivered") {
        if (!silent) toast(`✅ ${recipientLabel}-এর কাছে SMS ডেলিভারি সফল হয়েছে!`, "ok", 3800);
        return;
      }
      if (res.status === "failed") {
        toast(`❌ ${recipientLabel}-কে SMS পাঠানো ব্যর্থ হয়েছে: ${res.error || "ফোনে ব্যালেন্স/নেটওয়ার্ক/সিম চেক করুন"}`, "err", 7000);
        return;
      }
      if (res.status === "sent" && !sentToasted) {
        sentToasted = true;
        if (!silent) toast(`📲 ফোনের সিম থেকে ${recipientLabel}-কে SMS পাঠানো হয়েছে ✅`, "ok", 3200);
      }
    } catch (_) {
      // নেটওয়ার্ক সাময়িক ত্রুটিতে পরের বার আবার চেষ্টা করবে
    }
    idx++;
    if (idx < delays.length) {
      setTimeout(tick, delays[idx] - delays[idx - 1]);
    } else if (!sentToasted && !silent) {
      toast(`⚠️ ${recipientLabel}-এর SMS এখনো ফোনে অপেক্ষমাণ — ফোনের ইন্টারনেট ও গেটওয়ে অ্যাপ চালু আছে কিনা দেখুন`, "warn", 5200);
    }
  };

  setTimeout(tick, delays[0]);
}

/**
 * ইউনিফাইড Phone-SIM SMS প্রেরণ ফাংশন
 */
export async function sendPhoneSms({
  phone,
  recipientName = "",
  recipientType = "customer",
  message,
  category = "custom",
  orderId = "",
  orderNo = "",
  karigorId = "",
  partyId = "",
  settings = null,
  forceIntent = false,
  existingLogId = "",
  silent = false
} = {}) {
  const s = settings || getSettings();
  const normPhone = normalizeSmsPhone(phone);
  const cleanMsg = String(message || "").trim();

  if (!normPhone) {
    if (!silent) toast("গ্রাহক/প্রাপকের সঠিক মোবাইল নম্বর নেই!", "warn");
    return { ok: false, status: "invalid_phone", error: "সঠিক মোবাইল নম্বর নেই" };
  }
  if (!cleanMsg) {
    if (!silent) toast("এসএমএস-এর টেক্সট ফাঁকা রাখা যাবে না!", "warn");
    return { ok: false, status: "empty_message", error: "মেসেজ ফাঁকা" };
  }

  const effectiveMode = forceIntent ? "phone_intent" : (s.smsMode || "phone_direct");
  const simSlot = Math.max(1, num(s.smsSimSlot, 1));

  // মোড ১: অটো Android ফোন গেটওয়ে
  if (effectiveMode === "auto_gateway" && String(s.smsGatewayUrl || "").trim()) {
    try {
      const gw = await sendViaGateway(normPhone, cleanMsg, s);
      const isPendingGate = Boolean(gw.gatewayMessageId) && String(gw.gatewayState || "").toLowerCase() !== "sent" && String(gw.gatewayState || "").toLowerCase() !== "delivered";
      const initStatus = String(gw.gatewayState || "").toLowerCase() === "delivered"
        ? "delivered"
        : (isPendingGate ? "pending" : "sent");

      const saved = await saveSmsLog({
        id: existingLogId,
        phone: normPhone,
        recipientName,
        recipientType,
        category,
        message: cleanMsg,
        status: initStatus,
        via: gw.via,
        gatewayMessageId: gw.gatewayMessageId || "",
        gatewayState: gw.gatewayState || "",
        orderId,
        orderNo,
        karigorId,
        partyId,
        simSlot,
        sentAt: initStatus === "sent" || initStatus === "delivered" ? new Date().toISOString() : ""
      });
      if (existingLogId) ackServerQueue(existingLogId);
      if (typeof window !== "undefined") window.dispatchEvent(new CustomEvent("tailor:sms-updated"));
      logActivity("ফোন SMS প্রেরণ", `${recipientName || normPhone} (${normPhone}) — ${category}`, saved?.id || orderId || "");

      const recLabel = recipientName || normPhone;
      if (isPendingGate && gw.statusUrl) {
        if (!silent) toast(`⏳ ${recLabel}-এর SMS ফোনে পাঠানো হয়েছে, ডেলিভারি যাচাই হচ্ছে…`, "info", 2600);
        startSmsGateDeliveryPolling(saved, gw.statusUrl, s, { silent, recipientLabel: recLabel });
      } else {
        if (!silent) toast(`📲 আপনার ফোনের সিম দিয়ে ${recLabel}-কে SMS পাঠানো হয়েছে ✅`, "ok");
      }
      return { ok: true, status: initStatus, log: saved };
    } catch (err) {
      const saved = await saveSmsLog({
        id: existingLogId,
        phone: normPhone,
        recipientName,
        recipientType,
        category,
        message: cleanMsg,
        status: "queued",
        via: "gateway_fallback_queue",
        error: err?.message || "ফোন গেটওয়ে পাওয়া যায়নি",
        orderId,
        orderNo,
        karigorId,
        partyId,
        simSlot
      });
      await pushToServerQueue({
        id: saved?.id,
        phone: normPhone,
        recipientName,
        category,
        message: cleanMsg,
        simSlot
      });
      if (typeof window !== "undefined") window.dispatchEvent(new CustomEvent("tailor:sms-updated"));
      if (!silent) {
        toast(`ফোন গেটওয়ে পাওয়া যায়নি — এসএমএস কিউতে জমা হয়েছে (#/sms থেকে পাঠান): ${err?.message || ""}`, "warn", 4200);
      }
      return { ok: false, status: "queued", error: err?.message, log: saved };
    }
  }

  // মোড ২: সরাসরি ফোনের নিজস্ব SMS অ্যাপ (অথবা ম্যানুয়াল ফোন ট্রিগার)
  if (effectiveMode === "phone_intent" || (effectiveMode === "phone_direct" && (forceIntent || isMobileDevice()))) {
    openPhoneSmsApp(normPhone, cleanMsg);
    const saved = await saveSmsLog({
      id: existingLogId,
      phone: normPhone,
      recipientName,
      recipientType,
      category,
      message: cleanMsg,
      status: "intent_opened",
      via: "phone_sms_app",
      orderId,
      orderNo,
      karigorId,
      partyId,
      simSlot,
      sentAt: new Date().toISOString()
    });
    if (existingLogId) ackServerQueue(existingLogId);
    if (typeof window !== "undefined") window.dispatchEvent(new CustomEvent("tailor:sms-updated"));
    if (!silent) toast(`📱 ${recipientName || normPhone}-এর মেসেজ আপনার ফোনের SMS অ্যাপে খোলা হয়েছে — Send চাপুন ✅`, "ok", 3200);
    return { ok: true, status: "intent_opened", log: saved };
  }

  // মোড ৩: পিসি থেকে সাবমিট দিলে ফোনের কিউ (Companion Outbox)-তে জমা রাখা
  const saved = await saveSmsLog({
    id: existingLogId,
    phone: normPhone,
    recipientName,
    recipientType,
    category,
    message: cleanMsg,
    status: "queued",
    via: "phone_companion_queue",
    orderId,
    orderNo,
    karigorId,
    partyId,
    simSlot
  });
  await pushToServerQueue({
    id: saved?.id,
    phone: normPhone,
    recipientName,
    category,
    message: cleanMsg,
    simSlot
  });
  if (typeof window !== "undefined") window.dispatchEvent(new CustomEvent("tailor:sms-updated"));
  if (!silent) {
    toast(`📲 ${recipientName || normPhone}-এর SMS ফোনের আউটবক্স কিউতে যুক্ত হয়েছে (#/sms থেকে ১-ক্লিকে পাঠান)`, "info", 3800);
  }
  return { ok: true, status: "queued", log: saved };
}

/**
 * স্বয়ংক্রিয় ট্রিগারসমূহ (Order Create, Status Update, Payment, Karigor)
 */
export async function triggerOrderCreatedSms(order, settings = null, { force = false } = {}) {
  const s = settings || getSettings();
  if (!force && (!s.smsEnabled || s.autoSmsOrderCreate === false)) return null;
  if (!normalizeSmsPhone(order?.customerPhone)) return null;
  const vars = buildOrderVars(order, s);
  const msg = renderSmsTemplate(resolveSmsTemplate("order_create", s), vars);
  return sendPhoneSms({
    phone: order.customerPhone,
    recipientName: order.customerName,
    recipientType: "customer",
    message: msg,
    category: "order_create",
    orderId: order.id || "",
    orderNo: order.orderNo || "",
    settings: s
  });
}

export async function triggerOrderStatusSms(order, status, settings = null) {
  const s = settings || getSettings();
  if (!s.smsEnabled || !order) return null;
  if (!normalizeSmsPhone(order.customerPhone)) return null;

  let cat = "";
  if (status === "ready" && s.autoSmsOrderReady !== false) cat = "order_ready";
  else if (status === "delivered" && s.autoSmsOrderDelivered) cat = "order_delivered";
  else return null;

  const vars = buildOrderVars(order, s);
  const msg = renderSmsTemplate(resolveSmsTemplate(cat, s), vars);
  return sendPhoneSms({
    phone: order.customerPhone,
    recipientName: order.customerName,
    recipientType: "customer",
    message: msg,
    category: cat,
    orderId: order.id || "",
    orderNo: order.orderNo || "",
    settings: s
  });
}

export async function triggerOrderPaymentSms(order, paidAmount, newDue, settings = null) {
  const s = settings || getSettings();
  if (!s.smsEnabled || s.autoSmsPayment === false) return null;
  if (!normalizeSmsPhone(order?.customerPhone) || num(paidAmount, 0) <= 0) return null;
  const cur = s.currency || "৳";
  const dueAmt = Math.max(0, num(newDue, 0));
  const vars = {
    ...buildOrderVars(order, s),
    paid: compactMoney(paidAmount, cur),
    paidEn: compactMoneyEn(paidAmount),
    due: compactMoney(dueAmt, cur),
    dueEn: compactMoneyEn(dueAmt)
  };
  const msg = renderSmsTemplate(resolveSmsTemplate("payment_received", s), vars);
  return sendPhoneSms({
    phone: order.customerPhone,
    recipientName: order.customerName,
    recipientType: "customer",
    message: msg,
    category: "payment_received",
    orderId: order.id || "",
    orderNo: order.orderNo || "",
    settings: s
  });
}

export async function triggerKarigorAssignSms(karigor, assignment = {}, settings = null) {
  const s = settings || getSettings();
  if (!s.smsEnabled || !s.autoSmsKarigorAssign) return null;
  if (!normalizeSmsPhone(karigor?.phone)) return null;
  const cur = s.currency || "৳";
  const shopName = s.shopName || defaultSettings.shopName;
  const rateAmt = num(assignment.rate, 0) * num(assignment.quantity, 1);
  const orderNoEn = assignment.orderNo ? String(num(assignment.orderNo, 0)) : "-";
  const shopLabel = resolveSmsShopLabel(shopName, s);
  const vars = {
    shopName,
    shopShort: shopLabel,
    shopNameEn: asciiFallback(shopLabel, "Shop"),
    shopPhone: s.shopPhone || defaultSettings.shopPhone || "",
    karigorName: karigor.name || "কারিগর",
    karigorNameEn: asciiFallback(karigor.name, "Karigor"),
    orderNo: assignment.orderNo ? toBn(assignment.orderNo) : "—",
    orderNoEn,
    items: assignment.itemName || assignment.items || "পোশাক",
    workType: assignment.workType || "সেলাই",
    rate: compactMoney(rateAmt, cur),
    rateEn: compactMoneyEn(rateAmt)
  };
  const msg = renderSmsTemplate(resolveSmsTemplate("karigor_assign", s), vars);
  return sendPhoneSms({
    phone: karigor.phone,
    recipientName: karigor.name,
    recipientType: "karigor",
    message: msg,
    category: "karigor_assign",
    karigorId: karigor.id || "",
    orderId: assignment.orderId || "",
    orderNo: assignment.orderNo || "",
    settings: s
  });
}

export async function triggerKarigorStatusSms(karigor, stats = {}, settings = null, { force = false } = {}) {
  const s = settings || getSettings();
  if (!force && (!s.smsEnabled || !s.autoSmsKarigorPayment)) return null;
  if (!normalizeSmsPhone(karigor?.phone)) return null;
  const cur = s.currency || "৳";
  const shopName = s.shopName || defaultSettings.shopName;
  const net = num(stats.netDue, 0);
  const workNum = num(stats.totalWork, 0);
  const paidNum = num(stats.totalPaid, 0);
  const balText = net >= 0 ? `পাওনা:${compactMoney(net, cur)}` : `জের:${compactMoney(Math.abs(net), cur)}`;
  const balEn = net >= 0 ? `Due:${compactMoneyEn(net)}` : `Adv:${compactMoneyEn(Math.abs(net))}`;
  const shopLabel = resolveSmsShopLabel(shopName, s);
  const vars = {
    shopName,
    shopShort: shopLabel,
    shopNameEn: asciiFallback(shopLabel, "Shop"),
    shopPhone: s.shopPhone || defaultSettings.shopPhone || "",
    karigorName: karigor.name || "কারিগর",
    karigorNameEn: asciiFallback(karigor.name, "Karigor"),
    work: compactMoney(workNum, cur),
    workEn: compactMoneyEn(workNum),
    paid: compactMoney(paidNum, cur),
    paidEn: compactMoneyEn(paidNum),
    balance: balText,
    balEn,
    activeCount: toBn(num(stats.activeCount, 0))
  };
  const msg = renderSmsTemplate(resolveSmsTemplate("karigor_status", s), vars);
  return sendPhoneSms({
    phone: karigor.phone,
    recipientName: karigor.name,
    recipientType: "karigor",
    message: msg,
    category: "karigor_status",
    karigorId: karigor.id || "",
    settings: s
  });
}

/**
 * সার্বজনীন SMS কম্পোজ ও পাঠানোর মডাল (একক ও বাল্ক উভয়ের জন্য)
 */
export function openSmsComposerModal(ctx, {
  phone = "",
  recipientName = "",
  recipientType = "customer",
  defaultCategory = "custom",
  vars = {},
  customMessage = "",
  recipientsList = null,
  orderId = "",
  orderNo = "",
  karigorId = "",
  partyId = "",
  onSent = null
} = {}) {
  const s = ctx?.state?.settings || getSettings();
  const isBulk = Array.isArray(recipientsList) && recipientsList.length > 0;
  const validBulk = isBulk ? recipientsList.filter((r) => normalizeSmsPhone(r.phone)) : [];

  if (isBulk && !validBulk.length) {
    toast("নির্বাচিত তালিকায় কারো সঠিক মোবাইল নম্বর নেই!", "warn");
    return null;
  }

  const getTemplateByCategory = (cat) => resolveSmsTemplate(cat, s);

  const shopName = s.shopName || defaultSettings.shopName;
  const enrichCompactVars = (raw = {}) => {
    const dueStr = raw.due != null ? String(raw.due) : "";
    const workStr = raw.work != null ? String(raw.work) : "";
    const paidStr = raw.paid != null ? String(raw.paid) : "";
    const balStr = raw.balance != null ? String(raw.balance) : "";
    const shopLabel = resolveSmsShopLabel(shopName, s);
    return {
      shopName,
      shopShort: shopLabel,
      shopNameEn: asciiFallback(shopLabel, "Shop"),
      shopPhone: s.shopPhone || defaultSettings.shopPhone || "",
      ...raw,
      customerNameEn: raw.customerNameEn || asciiFallback(raw.customerName, "Customer"),
      karigorNameEn: raw.karigorNameEn || asciiFallback(raw.karigorName, "Karigor"),
      dueEn: raw.dueEn || (dueStr ? asciiFallback(dueStr.replace(/৳/g, "tk").replace(/\s+/g, ""), "0tk") : "0tk"),
      workEn: raw.workEn || (workStr ? asciiFallback(workStr.replace(/৳/g, "tk").replace(/\s+/g, ""), "0tk") : "0tk"),
      paidEn: raw.paidEn || (paidStr ? asciiFallback(paidStr.replace(/৳/g, "tk").replace(/\s+/g, ""), "0tk") : "0tk"),
      balEn: raw.balEn || (balStr ? asciiFallback(balStr.replace(/পাওনা/g, "Due").replace(/জের/g, "Adv").replace(/৳/g, "tk").replace(/\s+/g, ""), "") : "")
    };
  };
  const baseVars = enrichCompactVars(vars);

  const initMsg = customMessage || (defaultCategory !== "custom"
    ? (isBulk ? getTemplateByCategory(defaultCategory) : renderSmsTemplate(getTemplateByCategory(defaultCategory), baseVars))
    : "");
  const initMetric = measureSms(isBulk && validBulk[0] ? renderSmsTemplate(initMsg, enrichCompactVars({ customerName: validBulk[0].name, karigorName: validBulk[0].name, ...(validBulk[0].vars || {}) })) : initMsg);

  const hasGateway = s.smsMode === "auto_gateway" && Boolean(String(s.smsGatewayUrl || "").trim());
  const modeHint = hasGateway
    ? "🚀 আপনার Android ফোনের গেটওয়ের মাধ্যমে সিম কার্ড থেকে অটো SMS যাবে।"
    : isMobileDevice()
      ? "📱 সরাসরি আপনার ফোনের মেসেজিং অ্যাপ খুলে সিম থেকে পাঠানো যাবে।"
      : "📲 পিসি থেকে পাঠালে ফোনের SMS অ্যাপে অথবা আউটবক্স কিউ (#/sms)-তে জমা হবে (গেটওয়ে URL দিলে অটো যাবে)।";

  const body = `
    <div class="form-stack">
      <div style="background:var(--card-subtle);border:1px solid var(--border);border-top:2.5px solid #D92338;border-radius:10px;padding:10px 12px;font-size:12.5px;color:var(--text-main)">
        <div><b>📱 আমার ফোন থেকে SMS</b> — সিম #${toBn(s.smsSimSlot || 1)}</div>
        <div class="tiny" style="margin-top:2px;color:var(--text-muted)">${esc(modeHint)}</div>
      </div>

      ${isBulk ? `
        <div class="card" style="padding:10px 12px;background:var(--card-subtle,#f8fafc)">
          <div style="font-weight:700;font-size:13px;margin-bottom:4px">👥 নির্বাচিত প্রাপক: ${toBn(validBulk.length)} জন</div>
          <div class="tiny muted" style="max-height:70px;overflow:auto">
            ${validBulk.map((r) => `${esc(r.name || "প্রাপক")} (${esc(r.phone)})`).join(" · ")}
          </div>
          ${validBulk.length !== recipientsList.length ? `<div class="tiny" style="color:#d97706;margin-top:4px">⚠️ ${toBn(recipientsList.length - validBulk.length)} জনের নম্বর না থাকায় বাদ দেওয়া হয়েছে।</div>` : ""}
        </div>
      ` : `
        <div class="settings-grid-2">
          <div class="field">
            <label class="field-label" for="smsCompName">প্রাপকের নাম</label>
            <input class="input" id="smsCompName" value="${esc(recipientName)}" placeholder="নাম" />
          </div>
          <div class="field">
            <label class="field-label req" for="smsCompPhone">মোবাইল নম্বর</label>
            <input class="input" id="smsCompPhone" type="tel" value="${esc(phone)}" placeholder="017XXXXXXXX" />
          </div>
        </div>
      `}

      <div class="field">
        <label class="field-label" for="smsCompTemplate">দ্রুত টেমপ্লেট বাছাই করুন</label>
        <select class="select" id="smsCompTemplate">
          <option value="custom" ${defaultCategory === "custom" ? "selected" : ""}>✍️ কাস্টম / নিজের মতো মেসেজ</option>
          <option value="order_create" ${defaultCategory === "order_create" ? "selected" : ""}>📦 অর্ডার কনফার্মেশন</option>
          <option value="order_ready" ${defaultCategory === "order_ready" ? "selected" : ""}>✅ ড্রেস তৈরি হয়েছে (রেডি)</option>
          <option value="due_reminder" ${defaultCategory === "due_reminder" ? "selected" : ""}>💰 বকেয়া / পাওনা তাগাদা</option>
          <option value="payment_received" ${defaultCategory === "payment_received" ? "selected" : ""}>🧾 পেমেন্ট জমা রিসিট</option>
          <option value="order_delivered" ${defaultCategory === "order_delivered" ? "selected" : ""}>📦 ডেলিভারি ধন্যবাদ</option>
          <option value="karigor_assign" ${defaultCategory === "karigor_assign" ? "selected" : ""}>✂️ কারিগর নতুন কাজ</option>
          <option value="karigor_status" ${defaultCategory === "karigor_status" ? "selected" : ""}>🧑‍🔧 কারিগর কাজের স্ট্যাটাস</option>
        </select>
      </div>

      <div class="field">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap">
          <label class="field-label req" for="smsCompMsg">মেসেজের বিবরণ ${isBulk ? "(সবার জন্য টেমপ্লেট)" : ""}</label>
          <span class="pill ${initMetric.parts <= 1 ? "pill-ok" : "pill-warn"}" id="smsCharCount" style="font-size:11px;padding:2px 8px">
            ${toBn(initMetric.length)}/${toBn(initMetric.singleLimit)} অক্ষর · ${toBn(initMetric.parts)}টি SMS
          </span>
        </div>
        <textarea class="textarea" id="smsCompMsg" rows="3" placeholder="সংক্ষিপ্ত মেসেজ লিখুন...">${esc(initMsg)}</textarea>
        <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;margin-top:4px">
          <span class="tiny muted">${initMetric.isUnicode ? "বাংলা SMS (৭০ অক্ষরে ১ SMS)" : "ইংরেজি SMS (১৬০ অক্ষরে ১ SMS)"}</span>
          <button type="button" class="btn btn-xs btn-soft" id="btnSmsShortEnglish" title="১৬০ অক্ষরের মিনিমাম ইংরেজি ভার্সনে রূপান্তর">🇬🇧 মিনিমাম ১৬০-অক্ষর মোড</button>
        </div>
        ${isBulk ? `
          <div id="bulkSmsLivePreview" style="margin-top:8px;padding:8px 10px;border-radius:8px;background:var(--card-subtle,#f8fafc);border:1px dashed var(--border);font-size:11.5px;color:var(--text-muted);line-height:1.5"></div>
        ` : ""}
      </div>
    </div>
  `;

  const api = sheet({
    title: isBulk ? `📱 বাল্ক SMS পাঠান (${toBn(validBulk.length)} জন)` : "📱 ফোনের সিম থেকে SMS পাঠান",
    body,
    foot: `
      ${!isBulk ? `<button class="btn btn-outline" id="btnSmsOpenPhoneApp" title="সরাসরি আপনার ফোনের Messaging অ্যাপ খুলবে">📲 ফোনের মেসেজ অ্যাপ</button>` : ""}
      <button class="btn btn-primary" id="btnSmsSendNow" style="background:#D92338;border-color:#D92338;font-weight:700">
        ${hasGateway ? "🚀 ফোনের সিম দিয়ে পাঠান" : (isBulk ? "📲 ফোনের কিউতে পাঠান" : "📱 SMS পাঠান")}
      </button>
      <button class="btn btn-ghost" data-sheet-close>বাতিল</button>
    `,
    onMount: (a) => {
      const tplSel = a.body.querySelector("#smsCompTemplate");
      const msgEl = a.body.querySelector("#smsCompMsg");
      const countEl = a.body.querySelector("#smsCharCount");
      const previewEl = a.body.querySelector("#bulkSmsLivePreview");
      const buildRecVars = (rec) => enrichCompactVars({
        customerName: rec?.name || "গ্রাহক",
        karigorName: rec?.name || "কারিগর",
        orderNo: rec?.orderNo ? toBn(rec.orderNo) : "",
        ...(rec?.vars || {})
      });
      const updateCount = () => {
        if (!countEl || !msgEl) return;
        const sampleText = isBulk && validBulk[0]
          ? renderSmsTemplate(msgEl.value, buildRecVars(validBulk[0]))
          : msgEl.value;
        const m = measureSms(sampleText);
        countEl.className = `pill ${m.parts <= 1 ? "pill-ok" : "pill-warn"}`;
        countEl.textContent = `${toBn(m.length)}/${toBn(m.singleLimit)} অক্ষর · ${toBn(m.parts)}টি SMS`;
        if (previewEl && isBulk) {
          const samples = validBulk.slice(0, 2).map((r, idx) => {
            const txt = msgEl.value.includes("{")
              ? renderSmsTemplate(msgEl.value, buildRecVars(r))
              : msgEl.value;
            return `<div><b>${toBn(idx + 1)}. ${esc(r.name || r.phone)}:</b> ${esc(txt)}</div>`;
          }).join("");
          previewEl.innerHTML = `<div style="font-weight:700;color:var(--text-main);margin-bottom:2px">👁️ প্রাপক অনুযায়ী প্রিভিউ (যার যার নাম ও টাকা):</div>${samples}`;
        }
      };
      updateCount();
      msgEl?.addEventListener("input", updateCount);

      a.body.querySelector("#btnSmsShortEnglish")?.addEventListener("click", () => {
        const cat = tplSel?.value || "custom";
        const enTpl = COMPACT_ENGLISH_SMS_TPLS[cat] || asciiFallback(msgEl?.value, "Order update");
        if (isBulk) {
          msgEl.value = enTpl;
        } else {
          msgEl.value = renderSmsTemplate(enTpl, baseVars);
        }
        updateCount();
      });

      tplSel?.addEventListener("change", () => {
        const cat = tplSel.value;
        if (cat === "custom") return;
        const rawTpl = getTemplateByCategory(cat);
        if (isBulk) {
          msgEl.value = rawTpl;
        } else {
          msgEl.value = renderSmsTemplate(rawTpl, baseVars);
        }
        updateCount();
      });

      const sendBtn = a.foot?.querySelector("#btnSmsSendNow");
      sendBtn?.addEventListener("click", () => guardAction(sendBtn, async () => {
        const msg = msgEl?.value.trim();
        if (!msg) {
          toast("মেসেজ লিখুন।", "err");
          msgEl?.focus();
          return;
        }

        if (isBulk) {
          let sent = 0;
          let queued = 0;
          for (const rec of validBulk) {
            const finalText = msg.includes("{")
              ? renderSmsTemplate(msg, buildRecVars(rec))
              : msg;
            const res = await sendPhoneSms({
              phone: rec.phone,
              recipientName: rec.name,
              recipientType: rec.type || recipientType,
              message: finalText,
              category: tplSel?.value || defaultCategory,
              orderId: rec.orderId || "",
              orderNo: rec.orderNo || "",
              karigorId: rec.karigorId || "",
              partyId: rec.partyId || "",
              settings: s,
              silent: true
            });
            if (res.status === "sent" || res.status === "delivered" || res.status === "pending") sent++;
            else queued++;
          }
          a.close();
          if (sent > 0) {
            toast(`🚀 ${toBn(sent)}টি SMS ফোনের গেটওয়েতে পাঠানো হয়েছে${queued ? ` (${toBn(queued)}টি কিউতে)` : ""} — ডেলিভারি ব্যর্থ হলে সাথে সাথে নোটিফিকেশন পাবেন 📲`, "ok", 4500);
          } else {
            toast(`📲 ${toBn(queued)} জনের SMS ফোনের কিউ (#/sms)-তে যুক্ত হয়েছে ✅`, "ok", 4000);
          }
          if (typeof onSent === "function") onSent();
          return;
        }

        const pVal = a.body.querySelector("#smsCompPhone")?.value.trim();
        const nVal = a.body.querySelector("#smsCompName")?.value.trim();
        const res = await sendPhoneSms({
          phone: pVal,
          recipientName: nVal,
          recipientType,
          message: msg,
          category: tplSel?.value || defaultCategory,
          orderId,
          orderNo,
          karigorId,
          partyId,
          settings: s
        });
        if (res.ok || res.status === "queued") {
          a.close();
          if (typeof onSent === "function") onSent(res);
        }
      }));

      const intentBtn = a.foot?.querySelector("#btnSmsOpenPhoneApp");
      intentBtn?.addEventListener("click", () => guardAction(intentBtn, async () => {
        const msg = msgEl?.value.trim();
        const pVal = a.body.querySelector("#smsCompPhone")?.value.trim();
        const nVal = a.body.querySelector("#smsCompName")?.value.trim();
        if (!msg) {
          toast("মেসেজ লিখুন।", "err");
          return;
        }
        const res = await sendPhoneSms({
          phone: pVal,
          recipientName: nVal,
          recipientType,
          message: msg,
          category: tplSel?.value || defaultCategory,
          orderId,
          orderNo,
          karigorId,
          partyId,
          settings: s,
          forceIntent: true
        });
        if (res.ok) {
          a.close();
          if (typeof onSent === "function") onSent(res);
        }
      }));
    }
  });
  return api;
}
