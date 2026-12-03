/* =============================================================
   ভিউ: 📱 ফোন এসএমএস সেন্টার, আউটবক্স কিউ ও বাল্ক ক্যাম্পেইন
   ============================================================= */

import { esc, toBn, money, formatDateShort, formatTime, num, toInputDate } from "../utils.js";
import { defaultSettings } from "../config.js";
import {
  getSettings,
  listSmsLogs,
  saveSmsLog,
  deleteSmsLog,
  clearSmsLogs,
  orderDue,
  computeTallyPartyBalance
} from "../store.js";
import { toast, confirmDelete, emptyState, guardAction } from "../ui.js";
import {
  normalizeSmsPhone,
  renderSmsTemplate,
  buildOrderVars,
  sendPhoneSms,
  openPhoneSmsApp,
  openSmsComposerModal,
  ackServerQueue,
  measureSms,
  checkSmsDeliveryStatus
} from "../sms.js";

let smsCenterTab = "queue"; // "queue" | "logs"

export async function renderSmsCenter(root, ctx) {
  const s = ctx?.state?.settings || getSettings();
  const cur = s.currency || "৳";
  const logs = await listSmsLogs();
  const queued = logs.filter((l) => l.status === "queued" || l.status === "failed");
  const sentList = logs.filter((l) => l.status === "sent" || l.status === "delivered" || l.status === "intent_opened");

  const todayPrefix = toInputDate(new Date());
  const todaySent = sentList.filter((l) => toInputDate(l.sentAt || l.createdAt) === todayPrefix).length;

  const isGateway = s.smsMode === "auto_gateway" && Boolean(String(s.smsGatewayUrl || "").trim());
  const modeLabel = isGateway
    ? `🚀 অটো Android গেটওয়ে (${s.smsGatewayPreset || "sms_gate"} · সিম #${toBn(s.smsSimSlot || 1)})`
    : s.smsMode === "phone_intent"
      ? `📱 সরাসরি ফোনের মেসেজ অ্যাপ (সিম #${toBn(s.smsSimSlot || 1)})`
      : `📲 ফোনের আউটবক্স কিউ (সিম #${toBn(s.smsSimSlot || 1)})`;

  root.innerHTML = `
    <div class="view-header">
      <div class="header-main">
        <h1 class="view-title">📱 ফোন এসএমএস সেন্টার</h1>
        <p class="view-sub">আপনার নিজের ফোনের সিম নম্বর ব্যবহার করে কাস্টমার ও কারিগরকে অটো এবং বাল্ক SMS পাঠান</p>
      </div>
      <div class="header-actions">
        <button class="btn btn-primary" id="btnSmsNewCustom" style="background:#0f766e;border-color:#0f766e;font-weight:700">
          ✍️ নতুন SMS পাঠান
        </button>
        <button class="btn btn-outline" id="btnSmsTestQuick">
          🧪 টেস্ট SMS
        </button>
        <button class="btn btn-soft" id="btnSmsOpenSettings">
          ⚙️ ফোন গেটওয়ে সেটিংস
        </button>
      </div>
    </div>

    <!-- সংযোগ ও মোড স্ট্যাটাস ব্যানার -->
    <div class="card" style="margin-bottom:14px;border-left:4px solid ${isGateway ? "#059669" : "#0f766e"};display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:12px">
      <div>
        <div style="font-weight:800;font-size:14px;color:var(--text-main)">
          সক্রিয় মোড: <span style="color:#0f766e">${esc(modeLabel)}</span>
        </div>
        <div class="tiny muted" style="margin-top:3px">
          ${isGateway
            ? `গেটওয়ে URL: <code>${esc(s.smsGatewayUrl)}</code> — সাবমিট দিলেই ফোনের সিম থেকে অটো যাবে।`
            : "অর্ডার সাবমিট/রেডি করলে মোবাইল থেকে সরাসরি SMS যাবে অথবা পিসি থেকে কিউতে জমা হয়ে থাকবে — ফোনে এসে ১ ট্যাপে পাঠাতে পারবেন।"
          }
        </div>
      </div>
      <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap">
        <span class="pill pill-ok" style="font-size:11px">📏 স্টোরেজ সীমা: সর্বোচ্চ ${toBn(s.smsLogMax || 50)}টি লগ</span>
        ${queued.length && isGateway ? `<button class="btn btn-sm btn-primary" id="btnSmsSendAllQueue" style="background:#059669">⚡ অপেক্ষমাণ সব (${toBn(queued.length)}টি) গেটওয়ে দিয়ে পাঠান</button>` : ""}
        <button class="btn btn-sm btn-outline" id="btnSmsSetupHelp">📖 ফোনে সেটআপ গাইড</button>
      </div>
    </div>

    <!-- পরিসংখ্যান কার্ড -->
    <div class="stat-grid" style="margin-bottom:16px">
      <div class="stat ok"><div class="ico">📤</div><div><div class="val">${toBn(todaySent)}</div><div class="lbl">আজ পাঠানো SMS</div></div></div>
      <div class="stat"><div class="ico">✅</div><div><div class="val">${toBn(sentList.length)}</div><div class="lbl">মোট সফল প্রেরণ</div></div></div>
      <div class="stat ${queued.length ? "warn" : ""}"><div class="ico">⏳</div><div><div class="val">${toBn(queued.length)}</div><div class="lbl">অপেক্ষমাণ (ফোনের কিউ)</div></div></div>
      <div class="stat"><div class="ico">📜</div><div><div class="val">${toBn(logs.length)}</div><div class="lbl">মোট SMS রেকর্ড</div></div></div>
    </div>

    <!-- দ্রুত ১-ক্লিক বাল্ক SMS অ্যাকশন -->
    <div class="card" style="margin-bottom:16px">
      <div class="card-head" style="margin-bottom:10px">
        <span class="card-title">⚡ দ্রুত বাল্ক এসএমএস (১-ক্লিকে গ্রুপে পাঠান)</span>
      </div>
      <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:10px">
        <button class="btn btn-outline" id="btnCampaignOrderDue" style="justify-content:flex-start;padding:10px 12px">
          🔴 অর্ডার বকেয়া তাগাদা
        </button>
        <button class="btn btn-outline" id="btnCampaignOrderReady" style="justify-content:flex-start;padding:10px 12px">
          ✅ ড্রেস রেডি ডেলিভারি কল
        </button>
        <button class="btn btn-outline" id="btnCampaignTallyDue" style="justify-content:flex-start;padding:10px 12px">
          📒 টালি খাতা পাওনা তাগাদা
        </button>
        <button class="btn btn-outline" id="btnCampaignKarigorStatus" style="justify-content:flex-start;padding:10px 12px">
          ✂️ সকল কারিগর স্ট্যাটাস
        </button>
      </div>
    </div>

    <!-- কিউ এবং ইতিহাস ট্যাব -->
    <div class="tabs" style="margin-bottom:12px">
      <button type="button" class="${smsCenterTab === "queue" ? "active" : ""}" id="tabSmsQueue">
        ⏳ ফোনের আউটবক্স কিউ (${toBn(queued.length)})
      </button>
      <button type="button" class="${smsCenterTab === "logs" ? "active" : ""}" id="tabSmsLogs">
        📜 সব এসএমএস হিস্ট্রি (${toBn(logs.length)})
      </button>
    </div>

    ${smsCenterTab === "queue" ? renderQueueList(queued) : renderLogsList(logs)}
  `;

  bindSmsCenterEvents(root, ctx, s, cur, logs, queued);
}

function statusBadge(st) {
  if (st === "delivered") return `<span class="pill pill-ok">✅ ডেলিভারি হয়েছে</span>`;
  if (st === "sent") return `<span class="pill pill-ok">📲 সিম থেকে পাঠানো</span>`;
  if (st === "pending") return `<span class="pill pill-amber">⏳ ফোনে যাচাই হচ্ছে</span>`;
  if (st === "intent_opened") return `<span class="pill pill-teal">📱 মেসেজ অ্যাপে খোলা</span>`;
  if (st === "failed") return `<span class="pill pill-danger">❌ ব্যর্থ হয়েছে</span>`;
  return `<span class="pill pill-amber">⏳ ফোনের অপেক্ষায়</span>`;
}

function renderQueueList(queued) {
  if (!queued.length) {
    return emptyState({
      emoji: "🎉",
      title: "কোনো অপেক্ষমাণ SMS নেই",
      text: "পিসি থেকে পাঠানো SMS বা নেটওয়ার্কের কারণে আটকে থাকা মেসেজগুলো এখানে জমা থাকবে, যাতে ফোন থেকে ১-ট্যাপে পাঠানো যায়।"
    });
  }
  return `
    <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;flex-wrap:wrap;gap:8px">
      <div class="tiny muted">💡 আপনার মোবাইল ফোনে এই পেজটি খুলে <b>"📱 সিম অ্যাপে পাঠান"</b> চাপলেই আপনার নম্বর থেকে SMS যাবে।</div>
      <button class="btn btn-sm btn-ghost" id="btnClearQueued" style="color:#dc2626">🗑️ অপেক্ষমাণ সব মুছুন</button>
    </div>
    <div style="display:flex;flex-direction:column;gap:10px">
      ${queued.map((item) => `
        <div class="card" style="padding:12px 14px;display:flex;flex-wrap:wrap;justify-content:space-between;gap:10px;align-items:center">
          <div style="flex:1;min-width:240px">
            <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:4px">
              <b>${esc(item.recipientName || "প্রাপক")}</b>
              <span class="pill pill-teal">${esc(item.phone)}</span>
              ${item.orderNo ? `<span class="pill">#${toBn(item.orderNo)}</span>` : ""}
              ${statusBadge(item.status)}
            </div>
            <div style="font-size:13px;color:var(--text-main);background:var(--card-subtle,#f8fafc);padding:8px 10px;border-radius:8px;border:1px solid var(--border)">
              ${esc(item.message)}
            </div>
            <div class="tiny muted" style="margin-top:4px">
              ${formatDateShort(item.createdAt)} · ${formatTime(item.createdAt)}${item.error ? ` · <span style="color:#dc2626">${esc(item.error)}</span>` : ""}
            </div>
          </div>
          <div style="display:flex;flex-direction:column;gap:6px;min-width:165px">
            <button class="btn btn-sm btn-primary" data-sms-send-phone="${esc(item.id)}" style="background:#0f766e;border-color:#0f766e">
              📱 সিম অ্যাপে পাঠান
            </button>
            <button class="btn btn-sm btn-outline" data-sms-retry-gw="${esc(item.id)}">
              🚀 গেটওয়ে দিয়ে পাঠান
            </button>
            <div style="display:flex;gap:4px">
              <button class="btn btn-xs btn-soft" style="flex:1" data-sms-mark-sent="${esc(item.id)}" title="পাঠানো হয়ে গেছে মার্ক করুন">✓ পাঠানো হয়েছে</button>
              <button class="btn btn-xs btn-ghost" style="color:#dc2626" data-sms-del="${esc(item.id)}" title="মুছুন">🗑️</button>
            </div>
          </div>
        </div>
      `).join("")}
    </div>
  `;
}

function renderLogsList(logs) {
  if (!logs.length) {
    return emptyState({
      emoji: "📜",
      title: "কোনো এসএমএস ইতিহাস নেই",
      text: "অর্ডার নেওয়া, ড্রেস রেডি বা বকেয়া তাগাদার SMS পাঠালে এখানে পূর্ণাঙ্গ লগ সংরক্ষিত থাকবে।"
    });
  }
  return `
    <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px">
      <span class="tiny muted">মোট ${toBn(logs.length)}টি রেকর্ড</span>
      <button class="btn btn-sm btn-ghost" id="btnClearAllSmsLogs" style="color:#dc2626">🗑️ সব হিস্ট্রি মুছুন</button>
    </div>
    <div class="table-wrap card" style="padding:0">
      <table class="table" style="font-size:12.5px">
        <thead>
          <tr>
            <th>তারিখ ও সময়</th>
            <th>প্রাপক ও নম্বর</th>
            <th>মেসেজ</th>
            <th>অবস্থা</th>
            <th style="text-align:right">অ্যাকশন</th>
          </tr>
        </thead>
        <tbody>
          ${logs.map((l) => `
            <tr>
              <td style="white-space:nowrap">
                <div>${formatDateShort(l.sentAt || l.createdAt)}</div>
                <div class="tiny muted">${formatTime(l.sentAt || l.createdAt)}</div>
              </td>
              <td>
                <div style="font-weight:700">${esc(l.recipientName || "—")}</div>
                <div class="tiny muted">${esc(l.phone)}</div>
              </td>
              <td style="max-width:340px">
                <div>${esc(l.message)}</div>
                ${(() => { const m = measureSms(l.message); return `<div class="tiny muted">${toBn(m.length)} অক্ষর · ${toBn(m.parts)}টি SMS</div>`; })()}
                ${l.error ? `<div class="tiny" style="color:var(--danger,#dc2626);margin-top:2px">⚠️ ${esc(l.error)}</div>` : ""}
              </td>
              <td>${statusBadge(l.status)}</td>
              <td style="text-align:right;white-space:nowrap">
                ${l.gatewayMessageId && l.status !== "delivered" && l.status !== "failed" ? `<button class="btn btn-xs btn-outline" data-sms-check-status="${esc(l.id)}" title="ফোন থেকে আসল ডেলিভারি স্ট্যাটাস যাচাই করুন">🔄 স্ট্যাটাস</button>` : ""}
                <button class="btn btn-xs btn-soft" data-sms-resend="${esc(l.id)}" title="আবার পাঠান">🔁 আবার</button>
                <button class="btn btn-xs btn-ghost" data-sms-del="${esc(l.id)}" style="color:#dc2626" title="মুছুন">🗑️</button>
              </td>
            </tr>
          `).join("")}
        </tbody>
      </table>
    </div>
  `;
}

function bindSmsCenterEvents(root, ctx, s, cur, logs, queued) {
  const reload = () => renderSmsCenter(root, ctx);

  root.querySelector("#btnSmsOpenSettings")?.addEventListener("click", () => {
    window.location.hash = "#/settings?tab=sms";
  });

  root.querySelector("#btnSmsNewCustom")?.addEventListener("click", () => {
    openSmsComposerModal(ctx, { onSent: reload });
  });

  root.querySelector("#btnSmsTestQuick")?.addEventListener("click", () => {
    openSmsComposerModal(ctx, {
      phone: s.shopPhone || "",
      recipientName: "টেস্ট",
      defaultCategory: "custom",
      customMessage: s.smsCompactEnglish ? `${s.shopName || "Shop"}: Phone SMS Test OK` : `${s.shopName || "সুরভী"}: ফোন SMS টেস্ট সফল`,
      onSent: reload
    });
  });

  root.querySelector("#btnSmsSetupHelp")?.addEventListener("click", () => {
    window.location.hash = "#/settings?tab=sms";
  });

  root.querySelector("#tabSmsQueue")?.addEventListener("click", () => {
    smsCenterTab = "queue";
    reload();
  });
  root.querySelector("#tabSmsLogs")?.addEventListener("click", () => {
    smsCenterTab = "logs";
    reload();
  });

  // ১. অর্ডার বকেয়া তাগাদা বাল্ক ক্যাম্পেইন
  root.querySelector("#btnCampaignOrderDue")?.addEventListener("click", () => {
    const orders = ctx?.state?.data?.orders || [];
    const dueOrders = orders.filter((o) => o.status !== "cancelled" && orderDue(o) > 0 && normalizeSmsPhone(o.customerPhone));
    if (!dueOrders.length) {
      toast("বকেয়া থাকা কোনো অর্ডারের ফোন নম্বর পাওয়া যায়নি।", "warn");
      return;
    }
    const recipientsList = dueOrders.map((o) => ({
      phone: o.customerPhone,
      name: o.customerName,
      type: "customer",
      orderId: o.id,
      orderNo: o.orderNo,
      vars: buildOrderVars(o, s)
    }));
    openSmsComposerModal(ctx, { recipientsList, defaultCategory: "due_reminder", onSent: reload });
  });

  // ২. রেডি অর্ডার ডেলিভারি কল
  root.querySelector("#btnCampaignOrderReady")?.addEventListener("click", () => {
    const orders = ctx?.state?.data?.orders || [];
    const readyOrders = orders.filter((o) => o.status === "ready" && normalizeSmsPhone(o.customerPhone));
    if (!readyOrders.length) {
      toast("বর্তমানে তৈরি হওয়া (Ready) কোনো অর্ডার নেই।", "warn");
      return;
    }
    const recipientsList = readyOrders.map((o) => ({
      phone: o.customerPhone,
      name: o.customerName,
      type: "customer",
      orderId: o.id,
      orderNo: o.orderNo,
      vars: buildOrderVars(o, s)
    }));
    openSmsComposerModal(ctx, { recipientsList, defaultCategory: "order_ready", onSent: reload });
  });

  // ৩. টালি খাতা পাওনা তাগাদা
  root.querySelector("#btnCampaignTallyDue")?.addEventListener("click", () => {
    const parties = ctx?.state?.data?.tallyParties || [];
    const entries = ctx?.state?.data?.tallyEntries || [];
    const recParties = parties
      .map((p) => {
        const bal = computeTallyPartyBalance(p, entries);
        return { ...p, net: bal.net };
      })
      .filter((p) => p.net > 0 && normalizeSmsPhone(p.phone));
    if (!recParties.length) {
      toast("টালি খাতায় পাওনা আছে এমন কারো ফোন নম্বর পাওয়া যায়নি।", "warn");
      return;
    }
    const recipientsList = recParties.map((p) => ({
      phone: p.phone,
      name: p.name,
      type: "tally_party",
      partyId: p.id,
      vars: {
        customerName: p.name,
        due: money(p.net, cur),
        orderRef: ""
      }
    }));
    openSmsComposerModal(ctx, { recipientsList, defaultCategory: "due_reminder", onSent: reload });
  });

  // ৪. সকল কারিগর স্ট্যাটাস
  root.querySelector("#btnCampaignKarigorStatus")?.addEventListener("click", () => {
    const karigors = (ctx?.state?.data?.karigors || []).filter((k) => k.status !== "inactive" && normalizeSmsPhone(k.phone));
    const tasks = ctx?.state?.data?.karigorTasks || [];
    const pays = ctx?.state?.data?.karigorPayments || [];
    if (!karigors.length) {
      toast("সঠিক মোবাইল নম্বরসহ কোনো সক্রিয় কারিগর পাওয়া যায়নি।", "warn");
      return;
    }
    const recipientsList = karigors.map((k) => {
      const kTasks = tasks.filter((t) => t.karigorId === k.id);
      const kDone = kTasks.filter((t) => t.status === "completed");
      const kActive = kTasks.filter((t) => t.status === "in_progress");
      const kPays = pays.filter((p) => p.karigorId === k.id);
      const earned = kDone.reduce((sum, t) => sum + num(t.totalBill || (t.rate * t.quantity)), 0);
      const paid = kPays.reduce((sum, p) => sum + num(p.amount), 0);
      const net = (earned + num(k.openingDue, 0)) - (paid + num(k.openingAdvance, 0));
      const balText = net >= 0 ? `পাওনা ${money(net, cur)}` : `জের ${money(Math.abs(net), cur)}`;
      return {
        phone: k.phone,
        name: k.name,
        type: "karigor",
        karigorId: k.id,
        vars: {
          karigorName: k.name,
          work: money(earned, cur),
          paid: money(paid, cur),
          balance: balText,
          activeCount: toBn(kActive.length)
        }
      };
    });
    openSmsComposerModal(ctx, { recipientsList, defaultCategory: "karigor_status", onSent: reload });
  });

  // কিউ আইটেম ফোনের সিম অ্যাপে খোলা
  root.querySelectorAll("[data-sms-send-phone]").forEach((btn) => {
    btn.addEventListener("click", () => guardAction(btn, async () => {
      const item = logs.find((l) => l.id === btn.dataset.smsSendPhone);
      if (!item) return;
      openPhoneSmsApp(item.phone, item.message);
      await saveSmsLog({ ...item, status: "intent_opened", via: "phone_sms_app", sentAt: new Date().toISOString() });
      await ackServerQueue(item.id);
      toast(`📱 ${item.recipientName || item.phone}-এর মেসেজ অ্যাপে খোলা হয়েছে — Send চাপুন`);
      reload();
    }));
  });

  // গেটওয়ে রিট্রাই
  root.querySelectorAll("[data-sms-retry-gw]").forEach((btn) => {
    btn.addEventListener("click", () => guardAction(btn, async () => {
      const item = logs.find((l) => l.id === btn.dataset.smsRetryGw);
      if (!item) return;
      if (!String(s.smsGatewayUrl || "").trim()) {
        toast("গেটওয়ে URL সেট করা নেই — আগে সেটিংস থেকে URL দিন বা '📱 সিম অ্যাপে পাঠান' ব্যবহার করুন।", "warn", 4000);
        return;
      }
      await sendPhoneSms({
        ...item,
        settings: { ...s, smsMode: "auto_gateway" },
        existingLogId: item.id
      });
      reload();
    }));
  });

  // ম্যানুয়ালি পাঠানো হয়েছে মার্ক
  root.querySelectorAll("[data-sms-mark-sent]").forEach((btn) => {
    btn.addEventListener("click", () => guardAction(btn, async () => {
      const item = logs.find((l) => l.id === btn.dataset.smsMarkSent);
      if (!item) return;
      await saveSmsLog({ ...item, status: "sent", via: "manual_phone", sentAt: new Date().toISOString() });
      await ackServerQueue(item.id);
      toast("পাঠানো হয়েছে হিসেবে সংরক্ষণ করা হয়েছে ✅");
      reload();
    }));
  });

  // সব অপেক্ষমাণ গেটওয়ে দিয়ে পাঠানো
  const sendAllBtn = root.querySelector("#btnSmsSendAllQueue");
  sendAllBtn?.addEventListener("click", () => guardAction(sendAllBtn, async () => {
    let okCount = 0;
    for (const item of queued) {
      const res = await sendPhoneSms({
        ...item,
        settings: { ...s, smsMode: "auto_gateway" },
        existingLogId: item.id,
        silent: true
      });
      if (res.ok && (res.status === "sent" || res.status === "delivered" || res.status === "pending")) okCount++;
    }
    toast(`🚀 ${toBn(okCount)}টি এসএমএস ফোন গেটওয়ে দিয়ে পাঠানো হয়েছে ✅`);
    reload();
  }));

  // ফোন গেটওয়ে থেকে ডেলিভারি / ব্যর্থ স্ট্যাটাস পুনরায় যাচাই
  root.querySelectorAll("[data-sms-check-status]").forEach((btn) => {
    btn.addEventListener("click", () => guardAction(btn, async () => {
      const item = logs.find((l) => l.id === btn.dataset.smsCheckStatus);
      if (!item) return;
      const res = await checkSmsDeliveryStatus(item, s);
      if (res.status === "delivered") toast("✅ SMS ডেলিভারি সফল হয়েছে!", "ok");
      else if (res.status === "sent") toast("📲 ফোনের সিম থেকে SMS পাঠানো হয়েছে ✅", "ok");
      else if (res.status === "failed") toast(`❌ SMS পাঠানো ব্যর্থ: ${res.error || "ফোনে ব্যালেন্স/সিম চেক করুন"}`, "err", 6000);
      else toast("⏳ SMS এখনো ফোনে অপেক্ষমাণ (ফোন অনলাইন আছে কিনা দেখুন)", "warn", 4000);
      reload();
    }));
  });

  // পুনরায় পাঠানো (হিস্ট্রি থেকে)
  root.querySelectorAll("[data-sms-resend]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const item = logs.find((l) => l.id === btn.dataset.smsResend);
      if (!item) return;
      openSmsComposerModal(ctx, {
        phone: item.phone,
        recipientName: item.recipientName,
        recipientType: item.recipientType,
        defaultCategory: "custom",
        customMessage: item.message,
        orderId: item.orderId,
        orderNo: item.orderNo,
        karigorId: item.karigorId,
        partyId: item.partyId,
        onSent: reload
      });
    });
  });

  // ডিলিট ও ক্লিয়ার
  root.querySelectorAll("[data-sms-del]").forEach((btn) => {
    btn.addEventListener("click", () => guardAction(btn, async () => {
      await deleteSmsLog(btn.dataset.smsDel);
      await ackServerQueue(btn.dataset.smsDel);
      toast("এসএমএস রেকর্ড মুছে ফেলা হয়েছে");
      reload();
    }));
  });

  root.querySelector("#btnClearQueued")?.addEventListener("click", async () => {
    const ok = await confirmDelete("অপেক্ষমাণ সব SMS");
    if (!ok) return;
    await clearSmsLogs("queued");
    toast("অপেক্ষমাণ কিউ পরিষ্কার করা হয়েছে");
    reload();
  });

  root.querySelector("#btnClearAllSmsLogs")?.addEventListener("click", async () => {
    const ok = await confirmDelete("সব এসএমএস হিস্ট্রি");
    if (!ok) return;
    await clearSmsLogs();
    toast("সব হিস্ট্রি মুছে ফেলা হয়েছে");
    reload();
  });
}
