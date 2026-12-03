/* =============================================================
   ভিউ: রিপোর্ট ও লাভ-ক্ষতি বিশ্লেষণ
   -------------------------------------------------------------
   - মাসিক জমা, খরচ, নিট ব্যালেন্স ও অর্ডার আয়
   - কারিগর উৎপাদন ও মজুরি সারাংশ
   - টালি খাতা পাওনা/দেনা সমন্বয়
   - খাতভিত্তিক খরচ বার ও ৬ মাসের তুলনামূলক গ্রাফ
   - ক্লিকেবল বকেয়া অর্ডার তালিকা, প্রিন্ট ও CSV ডাউনলোড
   ============================================================= */

import { money, toBn, esc, monthKey, monthLabel, formatDateShort, todayISO, num } from "../utils.js";
import { getUserPermissions, getRoleNameBn } from "../config.js";
import {
  listPayments,
  listOrders,
  listKarigors,
  listKarigorTasks,
  listKarigorPayments,
  listTallyParties,
  listTallyEntries,
  computeTallyPartyBalance,
  cashSummary,
  monthlyCash,
  orderDue,
  dashboardStats,
  getCurrentUser
} from "../store.js";
import { toast } from "../ui.js";

export async function renderReports(root, ctx) {
  const currentUser = getCurrentUser();
  const perms = getUserPermissions(currentUser);
  if (!perms.canAccessReports) {
    root.innerHTML = `
      <div class="page-head">
        <div>
          <h1 class="page-title">হিসাবের রিপোর্ট</h1>
          <p class="page-sub">মাসিক হিসাব ও আর্থিক রিপোর্ট</p>
        </div>
      </div>
      <div class="empty" style="padding:48px 16px;text-align:center">
        <div style="font-size:42px;margin-bottom:12px">🔒</div>
        <h2 style="font-size:18px;font-weight:700;color:var(--text-main)">অনুমতি সীমাবদ্ধ</h2>
        <p class="muted" style="max-width:400px;margin:8px auto 16px">
          আপনার আইডিতে (${esc(currentUser.name)} - ${getRoleNameBn(currentUser.role)}) আর্থিক রিপোর্ট দেখার অনুমতি নেই।
        </p>
        <button class="btn btn-primary" onclick="window.location.hash='#/dashboard'">ড্যাশবোর্ডে ফিরে যান</button>
      </div>
    `;
    return;
  }

  const cur = ctx.state.settings.currency || "৳";
  const [payments, orders, karigors, kTasks, kPayments, tallyParties, tallyEntries] = await Promise.all([
    listPayments(),
    listOrders(),
    listKarigors().catch(() => []),
    listKarigorTasks().catch(() => []),
    listKarigorPayments().catch(() => []),
    listTallyParties().catch(() => []),
    listTallyEntries().catch(() => [])
  ]);

  const month = ctx.state.reportMonth || monthKey(new Date());

  const monthPayments = payments.filter((p) => monthKey(p.date || p.createdAt) === month);
  const monthOrders = orders.filter((o) => o.status !== "cancelled" && monthKey(o.orderDate || o.createdAt) === month);
  const sum = cashSummary(monthPayments);
  const netCash = sum.in - sum.out;
  const stats = dashboardStats({ orders, payments, customers: ctx.state.data.customers });

  const monthOrderValue = monthOrders.reduce((s, o) => s + Math.max(0, num(o.total) - num(o.discount)), 0);

  // মাসিক কারিগর কাজের বিল ও পেমেন্ট
  const monthKTasks = kTasks.filter((t) => t.status === "completed" && monthKey(t.completedAt || t.assignedAt || t.createdAt) === month);
  const monthKPays = kPayments.filter((p) => monthKey(p.date || p.createdAt) === month);
  const monthKarigorBill = monthKTasks.reduce((s, t) => s + num(t.totalBill || (t.rate * t.quantity)), 0);
  const monthKarigorPaid = monthKPays.reduce((s, p) => s + num(p.amount), 0);

  const karigorRows = karigors.map((k) => {
    const work = monthKTasks.filter((t) => t.karigorId === k.id).reduce((s, t) => s + num(t.totalBill || (t.rate * t.quantity)), 0);
    const paid = monthKPays.filter((p) => p.karigorId === k.id).reduce((s, p) => s + num(p.amount), 0);
    return { name: k.name, work, paid, count: monthKTasks.filter((t) => t.karigorId === k.id).length };
  }).filter((r) => r.work > 0 || r.paid > 0).sort((a, b) => b.work - a.work);

  // টালি খাতা পাওনা ও দেনা
  let tallyRec = 0;
  let tallyPay = 0;
  tallyParties.forEach((p) => {
    const bal = computeTallyPartyBalance(p, tallyEntries);
    if (bal.net > 0) tallyRec += bal.net;
    else if (bal.net < 0) tallyPay += Math.abs(bal.net);
  });

  // খাত অনুযায়ী খরচ
  const byCat = {};
  monthPayments.filter((p) => p.type === "out").forEach((p) => {
    const cat = p.category || "অন্যান্য";
    byCat[cat] = (byCat[cat] || 0) + num(p.amount);
  });
  const catRows = Object.entries(byCat).sort((a, b) => b[1] - a[1]);

  // শেষ ৬ মাসের চার্ট
  const bars = monthlyCash(payments, 6);
  const maxVal = Math.max(1, ...bars.map((b) => Math.max(b.in, b.out)));

  // বাকি আছে এমন অর্ডার
  const dueOrders = orders
    .filter((o) => o.status !== "cancelled" && orderDue(o) > 0)
    .sort((a, b) => orderDue(b) - orderDue(a));

  root.innerHTML = `
    <div class="page-head">
      <div>
        <h1 class="page-title">হিসাবের রিপোর্ট</h1>
        <p class="page-sub">${monthLabel(month)} মাসের পূর্ণাঙ্গ আর্থিক ও উৎপাদন বিশ্লেষণ</p>
      </div>
      <div class="header-actions">
        <input class="input" id="monthPicker" type="month" value="${month}" style="width:155px;height:36px" />
        <button class="btn btn-sm btn-outline" id="btnPrintReport" title="রিপোর্ট প্রিন্ট করুন">🖨️ প্রিন্ট</button>
        <button class="btn btn-sm btn-outline" id="btnCsvReport" title="CSV এক্সেল ডাউনলোড">📥 CSV</button>
      </div>
    </div>

    <div class="stat-grid">
      <div class="stat ok"><div class="ico">⬇</div><div><div class="val">${money(sum.in, cur)}</div><div class="lbl">মাসের নগদ জমা</div></div></div>
      <div class="stat warn"><div class="ico">⬆</div><div><div class="val">${money(sum.out, cur)}</div><div class="lbl">মাসের নগদ খরচ</div></div></div>
      <div class="stat ${netCash >= 0 ? "ok" : "danger"}"><div class="ico">💹</div><div><div class="val">${money(netCash, cur)}</div><div class="lbl">নিট নগদ উদ্বৃত্ত</div></div></div>
      <div class="stat"><div class="ico">🧾</div><div><div class="val">${toBn(monthOrders.length)} টি</div><div class="lbl">অর্ডার (${money(monthOrderValue, cur)})</div></div></div>
      <div class="stat ${stats.totalDue > 0 ? "danger" : "ok"}"><div class="ico">💰</div><div><div class="val">${money(stats.totalDue, cur)}</div><div class="lbl">অর্ডারের মোট বাকি</div></div></div>
      <div class="stat"><div class="ico">📒</div><div><div class="val">${money(tallyRec, cur)}</div><div class="lbl">টালি পাওনা (দেনা: ${money(tallyPay, cur)})</div></div></div>
    </div>

    <div class="dashboard-columns" style="margin-top:16px">
      <div class="card">
        <div class="card-title" style="margin-bottom:10px">শেষ ৬ মাসের জমা-খরচ তুলনা</div>
        <div class="bars">
          ${bars.map((b) => `
            <div class="bar-col">
              <div class="bar-pair">
                <div class="bar" style="height:${Math.max(4, (b.in / maxVal) * 100)}%" title="জমা ${money(b.in, cur)}"></div>
                <div class="bar out" style="height:${Math.max(4, (b.out / maxVal) * 100)}%" title="খরচ ${money(b.out, cur)}"></div>
              </div>
              <span class="lbl">${esc(monthLabel(b.key).split(" ")[0].slice(0, 3))}</span>
            </div>
          `).join("")}
        </div>
        <div class="legend">
          <span><i style="background:var(--teal-600)"></i>জমা</span>
          <span><i style="background:#f59e0b"></i>খরচ</span>
        </div>
      </div>

      <div class="card">
        <div class="card-title" style="margin-bottom:10px">খাত অনুযায়ী খরচ (${monthLabel(month)})</div>
        ${catRows.length ? catRows.map(([cat, amt]) => {
          const pct = Math.round((amt / (sum.out || 1)) * 100);
          return `
            <div style="margin-bottom:10px">
              <div class="kv" style="padding:2px 0;border:0">
                <span>${esc(cat)}</span>
                <strong>${money(amt, cur)} <span class="tiny muted">(${toBn(pct)}%)</span></strong>
              </div>
              <div style="height:6px;background:var(--card-subtle);border-radius:999px;overflow:hidden">
                <div style="height:100%;width:${Math.min(100, pct)}%;background:var(--warning);border-radius:999px"></div>
              </div>
            </div>
          `;
        }).join("") : `<p class="tiny muted" style="text-align:center;padding:18px">এই মাসে কোনো খরচ নেই।</p>`}
      </div>
    </div>

    ${karigorRows.length ? `
      <div class="card" style="margin-top:14px">
        <div class="card-head" style="margin-bottom:8px">
          <span class="card-title">কারিগর উৎপাদন সারাংশ (${monthLabel(month)})</span>
          <span class="tiny muted">মোট কাজ: <b>${money(monthKarigorBill, cur)}</b> · প্রদান: <b>${money(monthKarigorPaid, cur)}</b></span>
        </div>
        <div class="table-wrap">
          <table class="table" style="font-size:13px">
            <thead>
              <tr>
                <th>কারিগর</th>
                <th style="text-align:center">সম্পন্ন কাজ</th>
                <th style="text-align:right">কাজের বিল</th>
                <th style="text-align:right">টাকা নিয়েছে</th>
              </tr>
            </thead>
            <tbody>
              ${karigorRows.map((r) => `
                <tr>
                  <td><b>${esc(r.name)}</b></td>
                  <td style="text-align:center">${toBn(r.count)} টি</td>
                  <td style="text-align:right;font-weight:700">${money(r.work, cur)}</td>
                  <td style="text-align:right;font-weight:700;color:var(--danger)">${money(r.paid, cur)}</td>
                </tr>
              `).join("")}
            </tbody>
          </table>
        </div>
      </div>
    ` : ""}

    <div class="section-title">
      <span>কার কার বাকি আছে (${toBn(dueOrders.length)} জন)</span>
    </div>
    <div class="card">
      ${dueOrders.length
        ? dueOrders.map((o) => `
            <div class="kv" data-open-due-order="${esc(o.id)}" role="button" tabindex="0" style="cursor:pointer">
              <span><b>#${toBn(o.orderNo || "")}</b> · ${esc(o.customerName)}</span>
              <strong class="amount neg">${money(orderDue(o), cur)}</strong>
            </div>
          `).join("")
        : `<p class="tiny muted" style="text-align:center;padding:12px">🎉 কারো বাকি নেই।</p>`}
    </div>
  `;

  root.querySelector("#monthPicker")?.addEventListener("change", (e) => {
    ctx.state.reportMonth = e.target.value || monthKey(new Date());
    renderReports(root, ctx);
  });

  root.querySelectorAll("[data-open-due-order]").forEach((row) => {
    row.addEventListener("click", () => ctx.openOrderSheet(row.dataset.openDueOrder));
  });

  root.querySelector("#btnPrintReport")?.addEventListener("click", () => {
    printMonthlyReport({
      shopName: ctx.state.settings?.shopName || "টেইলার্স শপ",
      monthLabelText: monthLabel(month),
      sum,
      netCash,
      monthOrderCount: monthOrders.length,
      monthOrderValue,
      monthKarigorBill,
      monthKarigorPaid,
      totalDue: stats.totalDue,
      tallyRec,
      tallyPay,
      catRows,
      karigorRows,
      cur
    });
  });

  root.querySelector("#btnCsvReport")?.addEventListener("click", () => {
    const lines = [
      ["মাস", "নগদ জমা", "নগদ খরচ", "নিট নগদ", "মাসের অর্ডার", "অর্ডার মূল্য", "কারিগর বিল", "কারিগর প্রদান", "মোট বাকি"].join(","),
      [monthLabel(month), sum.in, sum.out, netCash, monthOrders.length, monthOrderValue, monthKarigorBill, monthKarigorPaid, stats.totalDue].join(",")
    ];
    const blob = new Blob(["\uFEFF" + lines.join("\n")], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `report-${month}.csv`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    toast("রিপোর্ট CSV ডাউনলোড হয়েছে ✅");
  });
}

function printMonthlyReport(d) {
  const html = `<!doctype html><html lang="bn"><head><meta charset="utf-8"><title>মাসিক রিপোর্ট - ${esc(d.monthLabelText)}</title>
  <style>
    body{font-family:'Noto Sans Bengali',Arial,sans-serif;padding:24px;color:#111;max-width:760px;margin:0 auto}
    h2{margin:0;text-align:center;color:#b91c1c}
    .sub{text-align:center;color:#555;font-size:13px;margin-bottom:16px}
    .grid{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-bottom:16px}
    .box{border:1px solid #fecdd3;background:#fff;padding:10px;border-radius:6px}
    table{width:100%;border-collapse:collapse;font-size:13px;margin-bottom:16px}
    th,td{border:1px solid #cbd5e1;padding:7px 9px}
    th{background:#b91c1c;color:#fff;text-align:left}
    @media print{.no-print{display:none}}
  </style></head><body>
  <div class="no-print" style="text-align:right;margin-bottom:10px"><button onclick="window.print()" style="padding:7px 14px;cursor:pointer">🖨️ প্রিন্ট করুন</button></div>
  <h2>${esc(d.shopName)} — মাসিক হিসাব রিপোর্ট</h2>
  <div class="sub">${esc(d.monthLabelText)} · প্রিন্ট: ${formatDateShort(todayISO())}</div>
  <div class="grid">
    <div class="box">নগদ জমা: <b>${money(d.sum.in, d.cur)}</b></div>
    <div class="box">নগদ খরচ: <b>${money(d.sum.out, d.cur)}</b></div>
    <div class="box">নিট নগদ উদ্বৃত্ত: <b>${money(d.netCash, d.cur)}</b></div>
    <div class="box">মাসের অর্ডার: <b>${toBn(d.monthOrderCount)} টি (${money(d.monthOrderValue, d.cur)})</b></div>
    <div class="box">কারিগর কাজের বিল: <b>${money(d.monthKarigorBill, d.cur)}</b></div>
    <div class="box">কারিগরকে প্রদান: <b>${money(d.monthKarigorPaid, d.cur)}</b></div>
    <div class="box">অর্ডারের মোট বাকি: <b>${money(d.totalDue, d.cur)}</b></div>
    <div class="box">টালি পাওনা / দেনা: <b>${money(d.tallyRec, d.cur)} / ${money(d.tallyPay, d.cur)}</b></div>
  </div>
  ${d.catRows.length ? `<h4>খাতভিত্তিক খরচ</h4><table><thead><tr><th>খাত</th><th style="text-align:right">টাকা</th></tr></thead><tbody>${d.catRows.map(([c, a]) => `<tr><td>${esc(c)}</td><td style="text-align:right">${money(a, d.cur)}</td></tr>`).join("")}</tbody></table>` : ""}
  ${d.karigorRows.length ? `<h4>কারিগর সারাংশ</h4><table><thead><tr><th>কারিগর</th><th style="text-align:right">কাজ</th><th style="text-align:right">প্রদান</th></tr></thead><tbody>${d.karigorRows.map((r) => `<tr><td>${esc(r.name)}</td><td style="text-align:right">${money(r.work, d.cur)}</td><td style="text-align:right">${money(r.paid, d.cur)}</td></tr>`).join("")}</tbody></table>` : ""}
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
