var _0 = ["canAccessReports", "innerHTML", "name", "role", "state", "settings", "currency", "\u09F3", "_3", "all", "catch", "_4", "reportMonth", "filter", "date", "createdAt", "_5", "status", "dellecnac", "split", "", "reverse", "join", "orderDate", "_6", "_7", "in", "out", "_8", "data", "customers", "reduce", "max", "total", "discount", "_11", "detelpmoc", "completedAt", "assignedAt", "totalBill", "rate", "quantity", "amount", "_14", "map", "karigorId", "id", "length", "work", "paid", "sort", "_16", "_17", "forEach", "net", "abs", "_19", "type", "tuo", "category", "\u09AF\u09CD\u09A8\u09BE\u09AF\u09CD\u09A8\u0985", "_21", "entries", "_22", "_23", "_24", "ko", "regnad", "totalDue", "key", " ", "slice", "_25", "round", "min", "count", "orderNo", "customerName", "querySelector", "rekciPhtnom#", "addEventListener", "egnahc", "target", "value", "querySelectorAll", "]redro-eud-nepo-atad[", "kcilc", "openOrderSheet", "dataset", "openDueOrder", "tropeRtnirPntb#", "shopName", "\u09AA\u09B6 \u09B8\u09CD\u09B0\u09BE\u09B2\u0987\u09C7\u099F", "tropeRvsCntb#", "_26", "\u09B8\u09BE\u09AE", "\u09BE\u09AE\u099C \u09A6\u0997\u09A8", "\u099A\u09B0\u0996 \u09A6\u0997\u09A8", "\u09A6\u0997\u09A8 \u099F\u09BF\u09A8", "\u09B0\u09BE\u09A1\u09CD\u09B0\u0985 \u09B0\u09C7\u09B8\u09BE\u09AE", "\u09AF\u09CD\u09B2\u09C2\u09AE \u09B0\u09BE\u09A1\u09CD\u09B0\u0985", "\u09B2\u09BF\u09AC \u09B0\u0997\u09BF\u09B0\u09BE\u0995", "\u09A8\u09BE\u09A6\u09B0\u09CD\u09AA \u09B0\u0997\u09BF\u09B0\u09BE\u0995", "\u09BF\u0995\u09BE\u09AC \u099F\u09CB\u09AE", ",", "\uFEFF", "\n", ";8-ftu=tesrahc;vsc/txet", "createObjectURL", "createElement", "a", "href", "download", "click", "revokeObjectURL", "\u2705 \u09C7\u099B\u09C7\u09DF\u09B9 \u09A1\u09CB\u09B2\u09A8\u0989\u09BE\u09A1 VSC \u099F\u09CD\u09B0\u09CB\u09AA\u09BF\u09B0", "monthLabelText", "sum", "cur", "netCash", "monthOrderCount", "monthOrderValue", "monthKarigorBill", "monthKarigorPaid", "tallyRec", "tallyPay", "catRows", "karigorRows", "_31", "open", "knalb_", "\u0964\u09C7\u099B\u0986 \u09BE\u09B0\u0995 \u0995\u09B2\u09CD\u09AC \u09AA\u0986-\u09AA\u09AA", "nraw", "document", "write", "close"];
import { money, toBn, esc, monthKey, monthLabel, formatDateShort, todayISO, num } from '\u002e\u002e\u002f\u0075\u0074\u0069\u006c\u0073\u002e\u006a\u0073';
import { getUserPermissions, getRoleNameBn } from '\u002e\u002e\u002f\u0063\u006f\u006e\u0066\u0069\u0067\u002e\u006a\u0073';
import { listPayments, listOrders, listKarigors, listKarigorTasks, listKarigorPayments, listTallyParties, listTallyEntries, computeTallyPartyBalance, cashSummary, monthlyCash, orderDue, dashboardStats, getCurrentUser } from '\u002e\u002e\u002f\u0073\u0074\u006f\u0072\u0065\u002e\u006a\u0073';
import { toast } from '\u002e\u002e\u002f\u0075\u0069\u002e\u006a\u0073';
export async function renderReports(root, ctx) {
  var _ = function (s, h) {
    return s + h;
  }(314341 ^ 314339, 641060 ^ 641056);
  const _1 = getCurrentUser();
  _ = function () {
    return 360388 ^ 360386;
  }();
  var _2 = function (s, h) {
    return s + h;
  }(461154 ^ 461162, 794442 ^ 794444);
  const _a = getUserPermissions(_1);
  _2 = (734888 ^ 734893) + (313594 ^ 313596);
  if (!_a[_0[0]]) {
    root[_0[1]] = `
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
          আপনার আইডিতে (${esc(_1[_0[2]])} - ${getRoleNameBn(_1[_0[3]])}) আর্থিক রিপোর্ট দেখার অনুমতি নেই।
        </p>
        <button class="btn btn-primary" onclick="window.location.hash='#/dashboard'">ড্যাশবোর্ডে ফিরে যান</button>
      </div>
    `;
    return;
  }
  var _3 = function (s, h) {
    return s + h;
  }(395805 ^ 395804, 246369 ^ 246371);
  const _b = ctx[_0[4]][_0[5]][_0[6]] || _0[7];
  _3 = function () {
    return _0[8];
  }();
  const [payments, orders, karigors, kTasks, kPayments, tallyParties, tallyEntries] = await Promise[_0[9]]([listPayments(), listOrders(), listKarigors()[_0[10]](() => []), listKarigorTasks()[_0[10]](() => []), listKarigorPayments()[_0[10]](() => []), listTallyParties()[_0[10]](() => []), listTallyEntries()[_0[10]](() => [])]);
  var _4 = _0[11];
  const _c = ctx[_0[4]][_0[12]] || monthKey(new Date());
  _4 = function () {
    return 854738 ^ 854746;
  }();
  var _5 = function (s, h) {
    return s + h;
  }(906240 ^ 906241, 199111 ^ 199111);
  const _d = payments[_0[13]](p => monthKey(p[_0[14]] || p[_0[15]]) === _c);
  _5 = function () {
    return _0[16];
  }();
  var _6 = function (s, h) {
    return s + h;
  }(950266 ^ 950264, 215292 ^ 215284);
  const _e = orders[_0[13]](o => o[_0[17]] !== _0[18][_0[19]](_0[20])[_0[21]]()[_0[22]](_0[20]) && monthKey(o[_0[23]] || o[_0[15]]) === _c);
  _6 = function () {
    return _0[24];
  }();
  var _7 = _0[25];
  const _f = cashSummary(_d);
  _7 = function () {
    return _0[25];
  }();
  var _8 = function (s, h) {
    return s ^ h;
  }(459743, 459741);
  const _g = function (s, h) {
    return s - h;
  }(_f[_0[26]], _f[_0[27]]);
  _8 = function () {
    return _0[28];
  }();
  var _9 = function (s, h) {
    return s ^ h;
  }(952462, 952461);
  const _h = dashboardStats({
    orders,
    payments,
    customers: ctx[_0[4]][_0[29]][_0[30]]
  });
  _9 = (737695 ^ 737691) + (119179 ^ 119180);
  var _10 = function (s, h) {
    return s ^ h;
  }(228880, 228887);
  const _i = _e[_0[31]]((s, o) => s + Math[_0[32]](892300 ^ 892300, num(o[_0[33]]) - num(o[_0[34]])), 689049 ^ 689049);
  _10 = function () {
    return 673070 ^ 673065;
  }();
  var _11 = _0[35];
  const _j = kTasks[_0[13]](t => t[_0[17]] === _0[36][_0[19]](_0[20])[_0[21]]()[_0[22]](_0[20]) && monthKey(t[_0[37]] || t[_0[38]] || t[_0[15]]) === _c);
  _11 = function () {
    return 857895 ^ 857903;
  }();
  var _12 = function (s, h) {
    return s + h;
  }(629050 ^ 629043, 207886 ^ 207880);
  const _k = kPayments[_0[13]](p => monthKey(p[_0[14]] || p[_0[15]]) === _c);
  _12 = function () {
    return 690877 ^ 690868;
  }();
  var _13 = function (s, h) {
    return s ^ h;
  }(564694, 564689);
  const _l = _j[_0[31]]((s, t) => s + num(t[_0[39]] || t[_0[40]] * t[_0[41]]), 937313 ^ 937313);
  _13 = (243716 ^ 243716) + (677944 ^ 677944);
  var _14 = function (s, h) {
    return s + h;
  }(108239 ^ 108234, 655598 ^ 655597);
  const _m = _k[_0[31]]((s, p) => s + num(p[_0[42]]), 773342 ^ 773342);
  _14 = function () {
    return _0[43];
  }();
  var _15 = function (s, h) {
    return s + h;
  }(135521 ^ 135524, 288660 ^ 288660);
  const _n = karigors[_0[44]](k => {
    const _o = _j[_0[13]](t => t[_0[45]] === k[_0[46]])[_0[31]]((s, t) => s + num(t[_0[39]] || t[_0[40]] * t[_0[41]]), 751555 ^ 751555);
    const _p = _k[_0[13]](p => p[_0[45]] === k[_0[46]])[_0[31]]((s, p) => s + num(p[_0[42]]), 674819 ^ 674819);
    return {
      name: k[_0[2]],
      work: _o,
      paid: _p,
      count: _j[_0[13]](t => t[_0[45]] === k[_0[46]])[_0[47]]
    };
  })[_0[13]](r => r[_0[48]] > (313490 ^ 313490) || r[_0[49]] > (111530 ^ 111530))[_0[50]]((a, b) => b[_0[48]] - a[_0[48]]);
  _15 = function () {
    return 212742 ^ 212743;
  }();
  var _16 = function (s, h) {
    return s + h;
  }(505480 ^ 505481, 366893 ^ 366884);
  let _q = function (s, h) {
    return s ^ h;
  }(277616, 277616);
  _16 = function () {
    return _0[51];
  }();
  var _17 = function (s, h) {
    return s + h;
  }(205789 ^ 205787, 735438 ^ 735438);
  let _r = function (s, h) {
    return s ^ h;
  }(298363, 298363);
  _17 = function () {
    return _0[52];
  }();
  tallyParties[_0[53]](p => {
    var _18 = function (s, h) {
      return s + h;
    }(406100 ^ 406109, 530935 ^ 530934);
    const _s = computeTallyPartyBalance(p, tallyEntries);
    _18 = function () {
      return 345303 ^ 345297;
    }();
    if (_s[_0[54]] > (564164 ^ 564164)) _q += _s[_0[54]];else if (_s[_0[54]] < (243521 ^ 243521)) _r += Math[_0[55]](_s[_0[54]]);
  });
  var _19 = function (s, h) {
    return s + h;
  }(895906 ^ 895915, 194083 ^ 194085);
  const _t = {};
  _19 = function () {
    return _0[56];
  }();
  _d[_0[13]](p => p[_0[57]] === _0[58][_0[19]](_0[20])[_0[21]]()[_0[22]](_0[20]))[_0[53]](p => {
    var _20 = function (s, h) {
      return s + h;
    }(185414 ^ 185411, 446287 ^ 446283);
    const _u = p[_0[59]] || _0[60][_0[19]](_0[20])[_0[21]]()[_0[22]](_0[20]);
    _20 = function () {
      return 141010 ^ 141008;
    }();
    _t[_u] = (_t[_u] || 383977 ^ 383977) + num(p[_0[42]]);
  });
  var _21 = _0[61];
  const _v = Object[_0[62]](_t)[_0[50]]((a, b) => b[732307 ^ 732306] - a[381412 ^ 381413]);
  _21 = function () {
    return 821654 ^ 821655;
  }();
  var _22 = _0[63];
  const _w = monthlyCash(payments, 765707 ^ 765709);
  _22 = function () {
    return _0[63];
  }();
  var _23 = _0[64];
  const _x = Math[_0[32]](250073 ^ 250072, ..._w[_0[44]](b => Math[_0[32]](b[_0[26]], b[_0[27]])));
  _23 = function () {
    return _0[64];
  }();
  var _24 = _0[65];
  const _y = orders[_0[13]](o => o[_0[17]] !== _0[18][_0[19]](_0[20])[_0[21]]()[_0[22]](_0[20]) && orderDue(o) > (341187 ^ 341187))[_0[50]]((a, b) => orderDue(b) - orderDue(a));
  _24 = (737301 ^ 737302) + (832744 ^ 832751);
  root[_0[1]] = `
    <div class="page-head">
      <div>
        <h1 class="page-title">হিসাবের রিপোর্ট</h1>
        <p class="page-sub">${monthLabel(_c)} মাসের পূর্ণাঙ্গ আর্থিক ও উৎপাদন বিশ্লেষণ</p>
      </div>
      <div class="header-actions">
        <input class="input" id="monthPicker" type="month" value="${_c}" style="width:155px;height:36px" />
        <button class="btn btn-sm btn-outline" id="btnPrintReport" title="রিপোর্ট প্রিন্ট করুন">🖨️ প্রিন্ট</button>
        <button class="btn btn-sm btn-outline" id="btnCsvReport" title="CSV এক্সেল ডাউনলোড">📥 CSV</button>
      </div>
    </div>

    <div class="stat-grid">
      <div class="stat ok"><div class="ico">⬇</div><div><div class="val">${money(_f[_0[26]], _b)}</div><div class="lbl">মাসের নগদ জমা</div></div></div>
      <div class="stat warn"><div class="ico">⬆</div><div><div class="val">${money(_f[_0[27]], _b)}</div><div class="lbl">মাসের নগদ খরচ</div></div></div>
      <div class="stat ${_g >= (283705 ^ 283705) ? _0[66][_0[19]](_0[20])[_0[21]]()[_0[22]](_0[20]) : _0[67][_0[19]](_0[20])[_0[21]]()[_0[22]](_0[20])}"><div class="ico">💹</div><div><div class="val">${money(_g, _b)}</div><div class="lbl">নিট নগদ উদ্বৃত্ত</div></div></div>
      <div class="stat"><div class="ico">🧾</div><div><div class="val">${toBn(_e[_0[47]])} টি</div><div class="lbl">অর্ডার (${money(_i, _b)})</div></div></div>
      <div class="stat ${_h[_0[68]] > (610250 ^ 610250) ? _0[67][_0[19]](_0[20])[_0[21]]()[_0[22]](_0[20]) : _0[66][_0[19]](_0[20])[_0[21]]()[_0[22]](_0[20])}"><div class="ico">💰</div><div><div class="val">${money(_h[_0[68]], _b)}</div><div class="lbl">অর্ডারের মোট বাকি</div></div></div>
      <div class="stat"><div class="ico">📒</div><div><div class="val">${money(_q, _b)}</div><div class="lbl">টালি পাওনা (দেনা: ${money(_r, _b)})</div></div></div>
    </div>

    <div class="dashboard-columns" style="margin-top:16px">
      <div class="card">
        <div class="card-title" style="margin-bottom:10px">শেষ ৬ মাসের জমা-খরচ তুলনা</div>
        <div class="bars">
          ${_w[_0[44]](b => `
            <div class="bar-col">
              <div class="bar-pair">
                <div class="bar" style="height:${Math[_0[32]](337727 ^ 337723, b[_0[26]] / _x * (119909 ^ 119809))}%" title="জমা ${money(b[_0[26]], _b)}"></div>
                <div class="bar out" style="height:${Math[_0[32]](968064 ^ 968068, b[_0[27]] / _x * (573741 ^ 573769))}%" title="খরচ ${money(b[_0[27]], _b)}"></div>
              </div>
              <span class="lbl">${esc(monthLabel(b[_0[69]])[_0[19]](_0[70])[278336 ^ 278336][_0[71]](963216 ^ 963216, 211112 ^ 211115))}</span>
            </div>
          `)[_0[22]](_0[20])}
        </div>
        <div class="legend">
          <span><i style="background:var(--teal-600)"></i>জমা</span>
          <span><i style="background:#f59e0b"></i>খরচ</span>
        </div>
      </div>

      <div class="card">
        <div class="card-title" style="margin-bottom:10px">খাত অনুযায়ী খরচ (${monthLabel(_c)})</div>
        ${_v[_0[47]] ? _v[_0[44]](([cat, amt]) => {
    var _25 = _0[72];
    const _z = Math[_0[73]](amt / (_f[_0[27]] || 354431 ^ 354430) * (244008 ^ 244044));
    _25 = function () {
      return _0[72];
    }();
    return `
            <div style="margin-bottom:10px">
              <div class="kv" style="padding:2px 0;border:0">
                <span>${esc(cat)}</span>
                <strong>${money(amt, _b)} <span class="tiny muted">(${toBn(_z)}%)</span></strong>
              </div>
              <div style="height:6px;background:var(--card-subtle);border-radius:999px;overflow:hidden">
                <div style="height:100%;width:${Math[_0[74]](674462 ^ 674554, _z)}%;background:var(--warning);border-radius:999px"></div>
              </div>
            </div>
          `;
  })[_0[22]](_0[20]) : `<p class="tiny muted" style="text-align:center;padding:18px">এই মাসে কোনো খরচ নেই।</p>`}
      </div>
    </div>

    ${_n[_0[47]] ? `
      <div class="card" style="margin-top:14px">
        <div class="card-head" style="margin-bottom:8px">
          <span class="card-title">কারিগর উৎপাদন সারাংশ (${monthLabel(_c)})</span>
          <span class="tiny muted">মোট কাজ: <b>${money(_l, _b)}</b> · প্রদান: <b>${money(_m, _b)}</b></span>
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
              ${_n[_0[44]](r => `
                <tr>
                  <td><b>${esc(r[_0[2]])}</b></td>
                  <td style="text-align:center">${toBn(r[_0[75]])} টি</td>
                  <td style="text-align:right;font-weight:700">${money(r[_0[48]], _b)}</td>
                  <td style="text-align:right;font-weight:700;color:var(--danger)">${money(r[_0[49]], _b)}</td>
                </tr>
              `)[_0[22]](_0[20])}
            </tbody>
          </table>
        </div>
      </div>
    ` : _0[20]}

    <div class="section-title">
      <span>কার কার বাকি আছে (${toBn(_y[_0[47]])} জন)</span>
    </div>
    <div class="card">
      ${_y[_0[47]] ? _y[_0[44]](o => `
            <div class="kv" data-open-due-order="${esc(o[_0[46]])}" role="button" tabindex="0" style="cursor:pointer">
              <span><b>#${toBn(o[_0[76]] || _0[20])}</b> · ${esc(o[_0[77]])}</span>
              <strong class="amount neg">${money(orderDue(o), _b)}</strong>
            </div>
          `)[_0[22]](_0[20]) : `<p class="tiny muted" style="text-align:center;padding:12px">🎉 কারো বাকি নেই।</p>`}
    </div>
  `;
  root[_0[78]](_0[79][_0[19]](_0[20])[_0[21]]()[_0[22]](_0[20]))?.[_0[80]](_0[81][_0[19]](_0[20])[_0[21]]()[_0[22]](_0[20]), e => {
    ctx[_0[4]][_0[12]] = e[_0[82]][_0[83]] || monthKey(new Date());
    renderReports(root, ctx);
  });
  root[_0[84]](_0[85][_0[19]](_0[20])[_0[21]]()[_0[22]](_0[20]))[_0[53]](row => {
    row[_0[80]](_0[86][_0[19]](_0[20])[_0[21]]()[_0[22]](_0[20]), () => ctx[_0[87]](row[_0[88]][_0[89]]));
  });
  root[_0[78]](_0[90][_0[19]](_0[20])[_0[21]]()[_0[22]](_0[20]))?.[_0[80]](_0[86][_0[19]](_0[20])[_0[21]]()[_0[22]](_0[20]), () => {
    printMonthlyReport({
      shopName: ctx[_0[4]][_0[5]]?.[_0[91]] || _0[92][_0[19]](_0[20])[_0[21]]()[_0[22]](_0[20]),
      monthLabelText: monthLabel(_c),
      sum: _f,
      netCash: _g,
      monthOrderCount: _e[_0[47]],
      monthOrderValue: _i,
      monthKarigorBill: _l,
      monthKarigorPaid: _m,
      totalDue: _h[_0[68]],
      tallyRec: _q,
      tallyPay: _r,
      catRows: _v,
      karigorRows: _n,
      cur: _b
    });
  });
  root[_0[78]](_0[93][_0[19]](_0[20])[_0[21]]()[_0[22]](_0[20]))?.[_0[80]](_0[86][_0[19]](_0[20])[_0[21]]()[_0[22]](_0[20]), () => {
    var _26 = _0[94];
    const _1a = [[_0[95][_0[19]](_0[20])[_0[21]]()[_0[22]](_0[20]), _0[96][_0[19]](_0[20])[_0[21]]()[_0[22]](_0[20]), _0[97][_0[19]](_0[20])[_0[21]]()[_0[22]](_0[20]), _0[98][_0[19]](_0[20])[_0[21]]()[_0[22]](_0[20]), _0[99][_0[19]](_0[20])[_0[21]]()[_0[22]](_0[20]), _0[100][_0[19]](_0[20])[_0[21]]()[_0[22]](_0[20]), _0[101][_0[19]](_0[20])[_0[21]]()[_0[22]](_0[20]), _0[102][_0[19]](_0[20])[_0[21]]()[_0[22]](_0[20]), _0[103][_0[19]](_0[20])[_0[21]]()[_0[22]](_0[20])][_0[22]](_0[104]), [monthLabel(_c), _f[_0[26]], _f[_0[27]], _g, _e[_0[47]], _i, _l, _m, _h[_0[68]]][_0[22]](_0[104])];
    _26 = function () {
      return 762980 ^ 762980;
    }();
    var _27 = function (s, h) {
      return s ^ h;
    }(856719, 856711);
    const _1b = new Blob([_0[105] + _1a[_0[22]](_0[106])], {
      type: _0[107][_0[19]](_0[20])[_0[21]]()[_0[22]](_0[20])
    });
    _27 = (178660 ^ 178663) + (440830 ^ 440831);
    var _28 = function (s, h) {
      return s + h;
    }(810885 ^ 810883, 208052 ^ 208048);
    const url = URL[_0[108]](_1b);
    _28 = function () {
      return 295147 ^ 295149;
    }();
    var _29 = function (s, h) {
      return s + h;
    }(580417 ^ 580421, 648966 ^ 648967);
    const a = document[_0[109]](_0[110]);
    _29 = (446488 ^ 446495) + (116580 ^ 116579);
    a[_0[111]] = url;
    a[_0[112]] = `report-${_c}.csv`;
    a[_0[113]]();
    setTimeout(() => URL[_0[114]](url), 470205 ^ 470869);
    toast(_0[115][_0[19]](_0[20])[_0[21]]()[_0[22]](_0[20]));
  });
}
function printMonthlyReport(d) {
  var _30 = function (s, h) {
    return s ^ h;
  }(209799, 209795);
  const _3g = `<!doctype html><html lang="bn"><head><meta charset="utf-8"><title>মাসিক রিপোর্ট - ${esc(d[_0[116]])}</title>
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
  <h2>${esc(d[_0[91]])} — মাসিক হিসাব রিপোর্ট</h2>
  <div class="sub">${esc(d[_0[116]])} · প্রিন্ট: ${formatDateShort(todayISO())}</div>
  <div class="grid">
    <div class="box">নগদ জমা: <b>${money(d[_0[117]][_0[26]], d[_0[118]])}</b></div>
    <div class="box">নগদ খরচ: <b>${money(d[_0[117]][_0[27]], d[_0[118]])}</b></div>
    <div class="box">নিট নগদ উদ্বৃত্ত: <b>${money(d[_0[119]], d[_0[118]])}</b></div>
    <div class="box">মাসের অর্ডার: <b>${toBn(d[_0[120]])} টি (${money(d[_0[121]], d[_0[118]])})</b></div>
    <div class="box">কারিগর কাজের বিল: <b>${money(d[_0[122]], d[_0[118]])}</b></div>
    <div class="box">কারিগরকে প্রদান: <b>${money(d[_0[123]], d[_0[118]])}</b></div>
    <div class="box">অর্ডারের মোট বাকি: <b>${money(d[_0[68]], d[_0[118]])}</b></div>
    <div class="box">টালি পাওনা / দেনা: <b>${money(d[_0[124]], d[_0[118]])} / ${money(d[_0[125]], d[_0[118]])}</b></div>
  </div>
  ${d[_0[126]][_0[47]] ? `<h4>খাতভিত্তিক খরচ</h4><table><thead><tr><th>খাত</th><th style="text-align:right">টাকা</th></tr></thead><tbody>${d[_0[126]][_0[44]](([c, a]) => `<tr><td>${esc(c)}</td><td style="text-align:right">${money(a, d[_0[118]])}</td></tr>`)[_0[22]](_0[20])}</tbody></table>` : _0[20]}
  ${d[_0[127]][_0[47]] ? `<h4>কারিগর সারাংশ</h4><table><thead><tr><th>কারিগর</th><th style="text-align:right">কাজ</th><th style="text-align:right">প্রদান</th></tr></thead><tbody>${d[_0[127]][_0[44]](r => `<tr><td>${esc(r[_0[2]])}</td><td style="text-align:right">${money(r[_0[48]], d[_0[118]])}</td><td style="text-align:right">${money(r[_0[49]], d[_0[118]])}</td></tr>`)[_0[22]](_0[20])}</tbody></table>` : _0[20]}
  </body></html>`;
  _30 = function () {
    return 398640 ^ 398648;
  }();
  var _31 = _0[128];
  const w = window[_0[129]](_0[20], _0[130][_0[19]](_0[20])[_0[21]]()[_0[22]](_0[20]));
  _31 = function () {
    return _0[128];
  }();
  if (!w) {
    toast(_0[131][_0[19]](_0[20])[_0[21]]()[_0[22]](_0[20]), _0[132][_0[19]](_0[20])[_0[21]]()[_0[22]](_0[20]));
    return;
  }
  w[_0[133]][_0[129]]();
  w[_0[133]][_0[134]](_3g);
  w[_0[133]][_0[135]]();
}