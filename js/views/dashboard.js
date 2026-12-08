var _0 = ["state", "data", "settings", "_2", "_3", "_4", "currency", "\u09F3", "sort", "createdAt", "orderDate", "slice", "filter", "status", "dereviled", "split", "", "reverse", "join", "dellecnac", "_7", "innerHTML", "canCreateOrders", "canAccessCash", "canAccessKarigor", "cashBalance", "gen-nif", "sop-nif", "regnad-llip", "neerg-llip", "\u0995\u09AE\u09CD\u09A4\u09BE\u09A3\u098B / \u09BF\u09A4\u099F\u09BE\u0998", "\u09C7\u099B\u0986 \u09C7\u09A4\u09BE\u09B9", "cashIn", "cashOut", "totalDue", "activeOrders", "newOrdersToday", "dueTodayOrders", "overdueOrders", "eudrevo-tats", "emitno-tats", "length", "map", "\uD83E\uDDFE", "\u0987\u09C7\u09A8 \u09B0\u09BE\u09A1\u09CD\u09B0\u0985 \u09CB\u09A8\u09CB\u0995 \u09CB\u09A8\u0996\u098F", "\u0964\u09A8\u09C1\u09B0\u0995 \u0997\u09CB\u09AF \u09BF\u099F\u09B0\u09BE\u09A1\u09CD\u09B0\u0985 \u09AE\u09A5\u09B0\u09CD\u09AA \u09C7\u09AA\u09C7\u099A \u09C7\u09A8\u099F\u09BE\u09AC \u09B0\u09BE\u09A1\u09CD\u09B0\u0985 \u09A8\u09C1\u09A4\u09A8 \u2795 \u09B0\u09C7\u09B0\u09AA\u0989", "\uD83C\uDF89", "\u09C7\u099B\u09C7\u09BC\u09AF\u09B9 \u09B2\u09C1\u09B8\u0989 \u09BE\u0995\u09BE\u099F \u09AC\u09B8", "\u0964\u0987\u09C7\u09A8 \u09BF\u0995\u09BE\u09AC \u09B0\u09C7\u09B0\u09BE\u09AE\u099F\u09CD\u09B8\u09BE\u0995 \u09CB\u09A8\u09CB\u0995", "querySelectorAll", "]og-atad[", "forEach", "addEventListener", "kcilc", "navigate", "dataset", "go", "querySelector", "]redro-wen-atad[", "openOrderForm", "]tnemyap-wen-atad[", "openPaymentForm", "]rogirak-hctab-atad[", "refresh", "]remotsuc-wen-atad[", "openCustomerForm", "]redro-atad[", "openOrderSheet", "order", "_8", "total", "items", "normalize", "CFN", "test", "_10", "pieceType", "_11", "\u099F\u09C7\u09B8", "\u09B8\u09BF\u09AA", "_12", "id", "customerName", "ms-ratava", "orderNo", "\u0995\u09BE\u09B6\u09CB\u09AA", "quantity", "karigorName", "advance"];
import { money, toBn, formatDate, dateLabel, avatarColor, esc } from '\u002e\u002e\u002f\u0075\u0074\u0069\u006c\u0073\u002e\u006a\u0073';
import { dashboardStats, orderDue, getCurrentUser } from '\u002e\u002e\u002f\u0073\u0074\u006f\u0072\u0065\u002e\u006a\u0073';
import { getUserPermissions } from '\u002e\u002e\u002f\u0063\u006f\u006e\u0066\u0069\u0067\u002e\u006a\u0073';
import { statusPill, deliveryPill, duePill, avatarHtml, emptyState } from '\u002e\u002e\u002f\u0075\u0069\u002e\u006a\u0073';
import { openBatchKarigorDailyEntryModal } from '\u002e\u002f\u006b\u0061\u0072\u0069\u0067\u006f\u0072\u002e\u006a\u0073';
export async function renderDashboard(root, ctx) {
  const {
    orders,
    customers,
    payments
  } = ctx[_0[0]][_0[1]];
  var _ = function (s, h) {
    return s + h;
  }(508303 ^ 508302, 465989 ^ 465984);
  const _1 = ctx[_0[0]][_0[2]];
  _ = function () {
    return 358323 ^ 358331;
  }();
  var _2 = _0[3];
  const _a = getCurrentUser();
  _2 = (592147 ^ 592147) + (126963 ^ 126971);
  var _3 = _0[4];
  const _b = getUserPermissions(_a);
  _3 = function () {
    return _0[4];
  }();
  var _4 = function (s, h) {
    return s + h;
  }(244248 ^ 244255, 237441 ^ 237442);
  const st = dashboardStats({
    orders,
    customers,
    payments
  });
  _4 = function () {
    return _0[5];
  }();
  var _5 = function (s, h) {
    return s + h;
  }(178962 ^ 178966, 320615 ^ 320610);
  const _c = _1[_0[6]] || _0[7];
  _5 = (150369 ^ 150376) + (163330 ^ 163329);
  var _6 = function (s, h) {
    return s ^ h;
  }(928714, 928718);
  const _d = [...orders][_0[8]]((a, b) => new Date(b[_0[9]] || b[_0[10]]) - new Date(a[_0[9]] || a[_0[10]]))[_0[11]](872431 ^ 872431, 599144 ^ 599149);
  _6 = (611592 ^ 611597) + (738403 ^ 738404);
  var _7 = function (s, h) {
    return s ^ h;
  }(407174, 407182);
  const _e = orders[_0[12]](o => o[_0[13]] !== _0[14][_0[15]](_0[16])[_0[17]]()[_0[18]](_0[16]) && o[_0[13]] !== _0[19][_0[15]](_0[16])[_0[17]]()[_0[18]](_0[16]) && orderDue(o) > (115685 ^ 115685))[_0[8]]((a, b) => orderDue(b) - orderDue(a))[_0[11]](316367 ^ 316367, 797302 ^ 797299);
  _7 = function () {
    return _0[20];
  }();
  root[_0[21]] = `
    <!-- পেজ হেডার ও দ্রুত কাজ (Quick Actions) -->
    <div class="dashboard-header-row">
      <div>
        <h1 class="page-title">আজকের হিসাব</h1>
        <div class="page-sub" style="display:flex;align-items:center;gap:6px">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect width="18" height="18" x="3" y="4" rx="2" ry="2"/><line x1="16" x2="16" y1="2" y2="6"/><line x1="8" x2="8" y1="2" y2="6"/><line x1="3" x2="21" y1="10" y2="10"/></svg>
          <span>${esc(formatDate(new Date(), {
    weekday: !![]
  }))}</span>
        </div>
      </div>
      <div class="quick-actions-bar">
        ${_b[_0[22]] ? `
        <button class="btn btn-primary" data-new-order>
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>
          নতুন অর্ডার
        </button>
        ` : _0[16]}
        ${_b[_0[23]] ? `
        <button class="btn btn-outline" data-new-payment>
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect width="20" height="14" x="2" y="5" rx="2"/><line x1="2" x2="22" y1="10" y2="10"/></svg>
          জমা/খরচ
        </button>
        ` : _0[16]}
        ${_b[_0[24]] ? `
        <button class="btn btn-outline" data-batch-karigor style="border-color:#0f766e;color:#0f766e;font-weight:700" title="সকল কারিগরের দৈনিক কাজ ও জমার হিসাব একসাথেই এন্ট্রি করুন">
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="6" cy="6" r="3"/><circle cx="6" cy="18" r="3"/><line x1="20" y1="4" x2="8.12" y2="15.88"/><line x1="14.47" y1="14.48" x2="20" y2="20"/><line x1="8.12" y1="8.12" x2="12" y2="12"/></svg>
          কারিগরদের দৈনিক হিসাব
        </button>
        ` : _0[16]}
        <button class="btn btn-outline" data-new-customer>
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><line x1="19" y1="8" x2="19" y2="14"/><line x1="22" y1="11" x2="16" y2="11"/></svg>
          নতুন কাস্টমার
        </button>
      </div>
    </div>

    ${_b[_0[23]] ? `
    <!-- আর্থিক সারসংক্ষেপ (Financial Summary Card) -->
    <section class="financial-summary-card">
      <div class="fin-main-box ${st[_0[25]] < (279347 ^ 279347) ? _0[26][_0[15]](_0[16])[_0[17]]()[_0[18]](_0[16]) : _0[27][_0[15]](_0[16])[_0[17]]()[_0[18]](_0[16])}">
        <div class="fin-main-label">
          <span class="fin-icon-wrap">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect width="20" height="14" x="2" y="5" rx="2"/><line x1="2" x2="22" y1="10" y2="10"/></svg>
          </span>
          <span>বর্তমান ক্যাশ ব্যালেন্স</span>
          <span class="fin-status-pill ${st[_0[25]] < (246313 ^ 246313) ? _0[28][_0[15]](_0[16])[_0[17]]()[_0[18]](_0[16]) : _0[29][_0[15]](_0[16])[_0[17]]()[_0[18]](_0[16])}">
            ${st[_0[25]] < (620014 ^ 620014) ? _0[30][_0[15]](_0[16])[_0[17]]()[_0[18]](_0[16]) : _0[31][_0[15]](_0[16])[_0[17]]()[_0[18]](_0[16])}
          </span>
        </div>
        <div class="fin-main-value">${money(st[_0[25]], _c)}</div>
        <div class="fin-main-note">দোকানের বর্তমান নগদ ক্যাশ ড্রয়ার হিসাব</div>
      </div>

      <div class="fin-supporting-grid">
        <div class="fin-sub-card fin-income">
          <div class="fin-sub-header">
            <span class="fin-sub-label">মোট জমা</span>
            <div class="fin-sub-icon">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><line x1="12" y1="19" x2="12" y2="5"/><polyline points="5 12 12 5 19 12"/></svg>
            </div>
          </div>
          <div class="fin-sub-val">${money(st[_0[32]], _c)}</div>
          <div class="fin-sub-hint">গৃহীত অগ্রিম ও পরিশোধ</div>
        </div>

        <div class="fin-sub-card fin-expense">
          <div class="fin-sub-header">
            <span class="fin-sub-label">মোট খরচ</span>
            <div class="fin-sub-icon">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><line x1="12" y1="5" x2="12" y2="19"/><polyline points="19 12 12 19 5 12"/></svg>
            </div>
          </div>
          <div class="fin-sub-val">${money(st[_0[33]], _c)}</div>
          <div class="fin-sub-hint">দোকান খরচ ও কারিগর মজুরি</div>
        </div>

        <div class="fin-sub-card fin-due">
          <div class="fin-sub-header">
            <span class="fin-sub-label">মোট বাকি (কাস্টমার)</span>
            <div class="fin-sub-icon">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>
            </div>
          </div>
          <div class="fin-sub-val">${money(st[_0[34]], _c)}</div>
          <div class="fin-sub-hint">অর্ডারের বকেয়া পাওনা</div>
        </div>
      </div>
    </section>
    ` : _0[16]}

    <!-- পরিসংখ্যান কার্ডসমূহ (Statistics Cards) -->
    <div class="stat-grid">
      <div class="stat stat-active" data-go="orders" role="button" tabindex="0">
        <div class="ico">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/></svg>
        </div>
        <div>
          <div class="val">${toBn(st[_0[35]])}</div>
          <div class="lbl">চলমান অর্ডার</div>
        </div>
      </div>

      <div class="stat stat-new" data-go="orders?filter=today" role="button" tabindex="0">
        <div class="ico">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></svg>
        </div>
        <div>
          <div class="val">${toBn(st[_0[36]])}</div>
          <div class="lbl">আজকের নতুন</div>
        </div>
      </div>

      <div class="stat stat-due-today" data-go="orders?filter=dueToday" role="button" tabindex="0">
        <div class="ico">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>
        </div>
        <div>
          <div class="val">${toBn(st[_0[37]])}</div>
          <div class="lbl">আজ ডেলিভারি</div>
        </div>
      </div>

      <div class="stat ${st[_0[38]] ? _0[39][_0[15]](_0[16])[_0[17]]()[_0[18]](_0[16]) : _0[40][_0[15]](_0[16])[_0[17]]()[_0[18]](_0[16])}" data-go="orders?filter=overdue" role="button" tabindex="0">
        <div class="ico">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3Z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg>
        </div>
        <div>
          <div class="val">${toBn(st[_0[38]])}</div>
          <div class="lbl">সময় পেরিয়েছে</div>
        </div>
      </div>
    </div>

    <!-- ড্যাশবোর্ড গ্রিড (৭০% সাম্প্রতিক অর্ডার / ৩০% বেশি যার বাকি) -->
    <div class="dashboard-columns">
      <!-- বাম কলাম (৭০%): সাম্প্রতিক অর্ডার -->
      <div>
        <div class="section-title">
          <span style="display:flex;align-items:center;gap:8px">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="16" y1="13" x2="8" y2="13"/></svg>
            সাম্প্রতিক অর্ডার
          </span>
          <button class="btn btn-sm btn-ghost" data-go="orders" style="font-weight:700;color:var(--primary)">
            সব দেখুন →
          </button>
        </div>
        <div class="list">
          ${_d[_0[41]] ? _d[_0[42]](o => orderRow(o, _c))[_0[18]](_0[16]) : emptyState({
    emoji: _0[43],
    title: _0[44][_0[15]](_0[16])[_0[17]]()[_0[18]](_0[16]),
    text: _0[45][_0[15]](_0[16])[_0[17]]()[_0[18]](_0[16])
  })}
        </div>
      </div>

      <!-- ডান কলাম (৩০%): বেশি যার বাকি -->
      <div>
        <div class="section-title">
          <span style="display:flex;align-items:center;gap:8px">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><path d="M16 8h-6a2 2 0 1 0 0 4h4a2 2 0 1 1 0 4H8"/><line x1="12" y1="6" x2="12" y2="8"/><line x1="12" y1="16" x2="12" y2="18"/></svg>
            বেশি যার বাকি
          </span>
          <button class="btn btn-sm btn-ghost" data-go="cash" style="font-weight:700;color:var(--primary)">
            ক্যাশ খাতা →
          </button>
        </div>
        <div class="list">
          ${_e[_0[41]] ? _e[_0[42]](o => dueOrderRow(o, _c))[_0[18]](_0[16]) : emptyState({
    emoji: _0[46],
    title: _0[47][_0[15]](_0[16])[_0[17]]()[_0[18]](_0[16]),
    text: _0[48][_0[15]](_0[16])[_0[17]]()[_0[18]](_0[16])
  })}
        </div>
      </div>
    </div>
  `;
  root[_0[49]](_0[50][_0[15]](_0[16])[_0[17]]()[_0[18]](_0[16]))[_0[51]](el => el[_0[52]](_0[53][_0[15]](_0[16])[_0[17]]()[_0[18]](_0[16]), () => ctx[_0[54]](el[_0[55]][_0[56]])));
  root[_0[57]](_0[58][_0[15]](_0[16])[_0[17]]()[_0[18]](_0[16]))?.[_0[52]](_0[53][_0[15]](_0[16])[_0[17]]()[_0[18]](_0[16]), () => ctx[_0[59]]());
  root[_0[57]](_0[60][_0[15]](_0[16])[_0[17]]()[_0[18]](_0[16]))?.[_0[52]](_0[53][_0[15]](_0[16])[_0[17]]()[_0[18]](_0[16]), () => ctx[_0[61]]());
  root[_0[57]](_0[62][_0[15]](_0[16])[_0[17]]()[_0[18]](_0[16]))?.[_0[52]](_0[53][_0[15]](_0[16])[_0[17]]()[_0[18]](_0[16]), () => {
    openBatchKarigorDailyEntryModal(ctx, () => ctx[_0[63]]?.());
  });
  root[_0[57]](_0[64][_0[15]](_0[16])[_0[17]]()[_0[18]](_0[16]))?.[_0[52]](_0[53][_0[15]](_0[16])[_0[17]]()[_0[18]](_0[16]), () => ctx[_0[65]]());
  root[_0[49]](_0[66][_0[15]](_0[16])[_0[17]]()[_0[18]](_0[16]))[_0[51]](el => el[_0[52]](_0[53][_0[15]](_0[16])[_0[17]]()[_0[18]](_0[16]), () => ctx[_0[67]](el[_0[55]][_0[68]])));
}
function orderRow(o, cur) {
  var _8 = _0[69];
  const _f = Number(o[_0[70]] || 541014 ^ 541014);
  _8 = function () {
    return _0[69];
  }();
  var _9 = function (s, h) {
    return s + h;
  }(415048 ^ 415050, 528402 ^ 528403);
  const _g = String(o[_0[71]] || _0[16])[_0[72]](_0[73][_0[15]](_0[16])[_0[17]]()[_0[18]](_0[16]));
  _9 = function () {
    return 228857 ^ 228848;
  }();
  var _10 = function (s, h) {
    return s + h;
  }(604858 ^ 604856, 375375 ^ 375374);
  const _h = /\+\s*(পায়জামা|পায়জামা|পাজামা)/[_0[74]](_g);
  _10 = function () {
    return _0[75];
  }();
  var _11 = function (s, h) {
    return s + h;
  }(254773 ^ 254774, 857282 ^ 857283);
  const _i = !_h && /(থ্রি[\s-]*পিস|টু[\s-]*পিস|৩\s*পিস|২\s*পিস)/[_0[74]](`${_g} ${o[_0[76]] || _0[16]}`);
  _11 = function () {
    return _0[77];
  }();
  var _12 = function (s, h) {
    return s + h;
  }(547318 ^ 547314, 954600 ^ 954600);
  const _j = _i ? _0[78][_0[15]](_0[16])[_0[17]]()[_0[18]](_0[16]) : _0[79][_0[15]](_0[16])[_0[17]]()[_0[18]](_0[16]);
  _12 = function () {
    return _0[80];
  }();
  return `
    <div class="order-card" data-order="${esc(o[_0[81]])}" role="button" tabindex="0">
      <div class="order-card-header">
        <div class="order-customer-info">
          ${avatarHtml(o[_0[82]], avatarColor(o[_0[82]]), _0[83][_0[15]](_0[16])[_0[17]]()[_0[18]](_0[16]))}
          <div style="min-width:0;flex:1">
            <div class="order-customer-name">${esc(o[_0[82]])}</div>
            <div class="order-no">অর্ডার #${toBn(o[_0[84]] || _0[16])}</div>
          </div>
        </div>
        <div class="order-amount-box">
          <div class="order-amount">${money(_f, cur)}</div>
          <div class="order-date">${dateLabel(o[_0[10]] || o[_0[9]])}</div>
        </div>
      </div>

      <div class="order-card-body">
        <span class="order-items-badge">
          <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M20.38 3.46 16 2a4 4 0 0 1-8 0L3.62 3.46a2 2 0 0 0-1.34 2.23l.58 3.47a1 1 0 0 0 .99.84H6v10c0 1.1.9 2 2 2h8a2 2 0 0 0 2-2V10h2.15a1 1 0 0 0 .99-.84l.58-3.47a2 2 0 0 0-1.34-2.23z"/></svg>
          ${esc(o[_0[71]] || _0[85][_0[15]](_0[16])[_0[17]]()[_0[18]](_0[16]))}
        </span>
        <span class="order-qty-pill">${toBn(o[_0[86]] || 688809 ^ 688808)} ${_j}</span>
        ${o[_0[87]] ? `<span class="order-karigor-pill">✂️ ${esc(o[_0[87]])}</span>` : _0[16]}
      </div>

      <div class="order-card-footer">
        <div class="order-status-group">
          ${statusPill(o[_0[13]])}
          ${deliveryPill(o)}
        </div>
        <div class="order-due-group">
          ${duePill(o)}
        </div>
      </div>
    </div>
  `;
}
function dueOrderRow(o, cur) {
  var _13 = function (s, h) {
    return s + h;
  }(749392 ^ 749394, 463495 ^ 463494);
  const _k = orderDue(o);
  _13 = function () {
    return 958493 ^ 958484;
  }();
  var _14 = function (s, h) {
    return s ^ h;
  }(713547, 713547);
  const _l = Number(o[_0[88]] || 377787 ^ 377787);
  _14 = function () {
    return 639133 ^ 639135;
  }();
  var _15 = function (s, h) {
    return s + h;
  }(147771 ^ 147769, 659143 ^ 659138);
  const _m = Number(o[_0[70]] || 975195 ^ 975195);
  _15 = function () {
    return 235330 ^ 235338;
  }();
  return `
    <div class="due-order-item" data-order="${esc(o[_0[81]])}" role="button" tabindex="0">
      <div style="display:flex;align-items:center;gap:10px;min-width:0;flex:1">
        ${avatarHtml(o[_0[82]], avatarColor(o[_0[82]]), _0[83][_0[15]](_0[16])[_0[17]]()[_0[18]](_0[16]))}
        <div style="min-width:0;flex:1">
          <div class="item-title" style="margin-bottom:2px">
            <span style="font-weight:700;color:var(--text-main);white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${esc(o[_0[82]])}</span>
            <span class="no">#${toBn(o[_0[84]] || _0[16])}</span>
          </div>
          <div class="item-sub" style="font-size:12px">
            <span>${esc(o[_0[71]] || _0[85][_0[15]](_0[16])[_0[17]]()[_0[18]](_0[16]))}</span>
            <span>·</span>
            <span>${toBn(o[_0[86]] || 469502 ^ 469503)} পিস</span>
          </div>
          <div style="font-size:11px;color:var(--text-muted);margin-top:2px">
            মোট: ${money(_m, cur)} ${_l > (438689 ^ 438689) ? `· জমা: ${money(_l, cur)}` : _0[16]}
          </div>
        </div>
      </div>
      <div class="item-right">
        <span class="amount" style="color:var(--danger);font-size:16px;font-weight:800">
          ${money(_k, cur)}
        </span>
        <span class="pill pill-danger" style="font-size:10.5px;padding:2px 6px">বাকি</span>
      </div>
    </div>
  `;
}