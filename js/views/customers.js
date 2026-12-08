var _0 = ["_3", "state", "settings", "currency", "\u09F3", "data", "_4", "q", "customerQuery", "", "_5", "_6", "map", "filter", "customerId", "id", "customerPhone", "phone", "reduce", "status", "dellecnac", "split", "reverse", "join", "dereviled", "length", "orderNo", "sort", "innerHTML", "yramirp-ntb", "tfos-ntb", "\u09B2\u09BF\u09A4\u09BE\u09AC \u2715", "\u099F\u09CD\u0995\u09C7\u09B2\u09BF\u09B8 \uFE0F\u2611", "every", "has", "\u09A8\u09C1\u09B0\u0995 \u09B2\u09BF\u09A4\u09BE\u09AC \u09AC\u09B8", "size", "querySelectorAll", "]remotsuc-wen-atad[", "forEach", "addEventListener", "kcilc", "querySelector", "edoMtceleStsuCntb#", "clear", "llAtceleStsuCntb#", "_7", "_8", "delete", "add", "lecnaCkluBtsuCntb#", "smSkluBtsuCntb#", "name", "remotsuc", "_due", "some", "rednimer_eud", "motsuc", "eteleDkluBtsuCntb#", "_12", "from", "_13", "refresh", "_14", "hcraeStsuc#", "tupni", "_15", "value", "trim", "_16", "find", "tsiLtsuc#", "tnuoCtsuc#", "textContent", "]remotsuc-atad[", "dataset", "customer", "_19", "localeCompare", "nb", "_20", "toLowerCase", "replace", "_23", "includes", "_24", "address", "\uD83D\uDD0D", "\uD83D\uDC65", "\u09BF\u09A8\u09BC\u09AF\u09BE\u09AF \u09BE\u09BC\u09AF\u0993\u09BE\u09AA \u09C1\u099B\u09BF\u0995", "\u0987\u09C7\u09A8 \u09B0\u09BE\u09AE\u099F\u09CD\u09B8\u09BE\u0995 \u09CB\u09A8\u09CB\u0995 \u09CB\u09A8\u0996\u098F", "\u0964\u09A8\u09C1\u099C\u0981\u09C1\u0996 \u09C7\u09BC\u09AF\u09BF\u09A6 \u09B0\u09AC\u09CD\u09AE\u09A8 \u09BE\u09AC \u09AE\u09BE\u09A8 \u09AF\u09CD\u09A8\u0985", "\u0964\u09C7\u09AC\u09B9 \u09BF\u09B0\u09C8\u09A4 \u09C7\u0995\u09C7\u09A5 \u09C7\u099C\u09BF\u09A8 \u09B0\u09BE\u09AE\u099F\u09CD\u09B8\u09BE\u0995 \u0987\u09C7\u09B2\u09B0\u0995 \u0997\u09CB\u09AF \u09B0\u09BE\u09A1\u09CD\u09B0\u0985", "detceles-klub", "dekcehc", "_orders", "_active", "isArray", "savedDresses", "_orderNos", "slice", "\u203A \u09A4\u09BF\u09B0\u09BE\u09A4\u09CD\u09B8\u09BF\u09AC", "khc-tsuc.", "stopPropagation", "custChk", "checked", "customers", "_27", "\u09BF\u09A8\u09BC\u09AF\u09BE\u09AF \u09BE\u09BC\u09AF\u0993\u09BE\u09AA \u09B0\u09BE\u09AE\u099F\u09CD\u09B8\u09BE\u0995", "rre", "_30", "measurements", "_32", "regnad", "ko", "keys", "key", "label", "note", "items", "quantity", "total", "_33", "\u09AC\u09BE\u09B8\u09BF\u09B9 \u09B0\u09C7\u09B0\u09BE\u09AE\u099F\u09CD\u09B8\u09BE\u0995", "el", "]redro-wen-atad[", "close", "smSteehStsuCntb#", "]tide-atad[", "]led-atad[", "\u09C7\u099B\u09C7\u09BC\u09AF\u09B9 \u09BE\u09B2\u09C7\u09AB \u09C7\u099B\u09C1\u09AE \u09B0\u09BE\u09AE\u099F\u09CD\u09B8\u09BE\u0995", "message", "\u09BF\u09A8\u09BC\u09AF\u09BE\u09AF \u09BE\u09B2\u09C7\u09AB \u09C7\u099B\u09C1\u09AE", "]redro-atad[", "openOrderSheet", "order"];
import { money, toBn, toEn, esc, avatarColor, formatPhone, normalizePhone, num } from '\u002e\u002e\u002f\u0075\u0074\u0069\u006c\u0073\u002e\u006a\u0073';
import { orderDue, saveCustomer, deleteCustomer, listOrders } from '\u002e\u002e\u002f\u0073\u0074\u006f\u0072\u0065\u002e\u006a\u0073';
import { sheet, toast, confirmDelete, avatarHtml, emptyState, phoneActions, statusPill, duePill, dialog, busy, guardAction, bindLongPressSelect, registerBulkShortcuts } from '\u002e\u002e\u002f\u0075\u0069\u002e\u006a\u0073';
import { MEASUREMENTS } from '\u002e\u002f\u006f\u0072\u0064\u0065\u0072\u0073\u002d\u006c\u0069\u0073\u0074\u002e\u006a\u0073';
import { openOrderForm } from '\u002e\u002f\u006f\u0072\u0064\u0065\u0072\u002d\u0066\u006f\u0072\u006d\u002e\u006a\u0073';
import { openSmsComposerModal } from '\u002e\u002e\u002f\u0073\u006d\u0073\u002e\u006a\u0073';
var _ = function (s, h) {
  return s + h;
}(181583 ^ 181579, 131220 ^ 131221);
let custSelecting = ![];
_ = (784813 ^ 784812) + (873292 ^ 873293);
var _2 = function (s, h) {
  return s + h;
}(552863 ^ 552862, 896035 ^ 896036);
const selectedCustIds = new Set();
_2 = function () {
  return 988231 ^ 988238;
}();
export async function renderCustomers(root, ctx, params = {}) {
  var _3 = _0[0];
  const _1 = ctx[_0[1]][_0[2]][_0[3]] || _0[4];
  _3 = function () {
    return 514690 ^ 514695;
  }();
  const {
    customers,
    orders
  } = ctx[_0[1]][_0[5]];
  var _4 = _0[6];
  const _a = params[_0[7]] ?? ctx[_0[1]][_0[8]] ?? _0[9];
  _4 = function () {
    return 139496 ^ 139501;
  }();
  ctx[_0[1]][_0[8]] = _a;
  var _5 = function (s, h) {
    return s ^ h;
  }(743332, 743332);
  const _b = filterCustomers(customers, _a);
  _5 = function () {
    return _0[10];
  }();
  var _6 = _0[11];
  const _c = _b[_0[12]](c => {
    const _d = orders[_0[13]](o => o[_0[14]] === c[_0[15]] || normalizePhone(o[_0[16]]) === normalizePhone(c[_0[17]]));
    const _e = _d[_0[18]]((s, o) => s + (o[_0[19]] === _0[20][_0[21]](_0[9])[_0[22]]()[_0[23]](_0[9]) ? 915238 ^ 915238 : orderDue(o)), 815303 ^ 815303);
    const _f = _d[_0[13]](o => o[_0[19]] !== _0[24][_0[21]](_0[9])[_0[22]]()[_0[23]](_0[9]) && o[_0[19]] !== _0[20][_0[21]](_0[9])[_0[22]]()[_0[23]](_0[9]))[_0[25]];
    const _g = _d[_0[12]](o => o[_0[26]])[_0[13]](Boolean)[_0[27]]((a, b) => Number(b) - Number(a));
    return {
      ...c,
      _orders: _d[_0[25]],
      _active: _f,
      _due: _e,
      _orderNos: _g
    };
  });
  _6 = function () {
    return 180422 ^ 180418;
  }();
  root[_0[28]] = `
    <div class="page-head">
      <div>
        <div class="page-title">কাস্টমার</div>
        <div class="page-sub" id="custCount">${toBn(_c[_0[25]])} জন কাস্টমার</div>
      </div>
      <div style="display:flex;gap:8px;align-items:center">
        <button class="btn btn-sm ${custSelecting ? _0[29][_0[21]](_0[9])[_0[22]]()[_0[23]](_0[9]) : _0[30][_0[21]](_0[9])[_0[22]]()[_0[23]](_0[9])}" id="btnCustSelectMode" title="চেপে ধরেও সিলেক্ট করতে পারবেন">
          ${custSelecting ? _0[31][_0[21]](_0[9])[_0[22]]()[_0[23]](_0[9]) : _0[32][_0[21]](_0[9])[_0[22]]()[_0[23]](_0[9])}
        </button>
        <button class="btn btn-sm" data-new-customer>➕ নতুন</button>
      </div>
    </div>

    <div class="search">
      <input class="input" id="custSearch" type="search" placeholder="নাম বা মোবাইল নম্বর দিয়ে খুঁজুন…" value="${esc(_a)}" />
    </div>

    ${custSelecting ? `
      <div class="bulk-select-strip">
        <div style="display:flex;align-items:center;gap:10px">
          <button class="btn btn-sm btn-soft" id="btnCustSelectAll">
            ${_c[_0[25]] > (701237 ^ 701237) && _c[_0[33]](c => selectedCustIds[_0[34]](c[_0[15]])) ? _0[35][_0[21]](_0[9])[_0[22]]()[_0[23]](_0[9]) : `সব সিলেক্ট (${toBn(_c[_0[25]])})`}
          </button>
          <span class="tiny muted">নির্বাচিত: <b>${toBn(selectedCustIds[_0[36]])}</b> জন</span>
        </div>
        <span class="tiny muted">💡 কার্ডে ট্যাপ বা চেপে ধরে সিলেক্ট করুন</span>
      </div>
    ` : `<div class="tiny muted" style="margin:-6px 0 8px 2px">💡 একাধিক সিলেক্ট করতে যেকোনো কাস্টমার কার্ড চেপে ধরুন (Long press)</div>`}

    <div class="list grid" id="custList">${custListHtml(_c, _1, _a)}</div>

    ${custSelecting && selectedCustIds[_0[36]] > (198248 ^ 198248) ? `
      <div class="bulk-bar" id="custBulkBar">
        <div class="count-info">
          <span>☑️</span>
          <span>${toBn(selectedCustIds[_0[36]])} জন কাস্টমার নির্বাচিত</span>
        </div>
        <div class="actions">
          <button class="btn btn-sm btn-primary" id="btnCustBulkSms" style="background:#D92338;border-color:#D92338">📱 বাল্ক SMS</button>
          <button class="btn btn-sm btn-danger" id="btnCustBulkDelete">🗑️ নির্বাচিত মুছুন</button>
          <button class="btn btn-sm btn-ghost" id="btnCustBulkCancel" style="color:#fff" title="বাতিল">✕</button>
        </div>
      </div>
    ` : _0[9]}
  `;
  root[_0[37]](_0[38][_0[21]](_0[9])[_0[22]]()[_0[23]](_0[9]))[_0[39]](b => b[_0[40]](_0[41][_0[21]](_0[9])[_0[22]]()[_0[23]](_0[9]), () => openCustomerForm(ctx)));
  root[_0[42]](_0[43][_0[21]](_0[9])[_0[22]]()[_0[23]](_0[9]))?.[_0[40]](_0[41][_0[21]](_0[9])[_0[22]]()[_0[23]](_0[9]), () => {
    custSelecting = !custSelecting;
    if (!custSelecting) selectedCustIds[_0[44]]();
    renderCustomers(root, ctx, params);
  });
  root[_0[42]](_0[45][_0[21]](_0[9])[_0[22]]()[_0[23]](_0[9]))?.[_0[40]](_0[41][_0[21]](_0[9])[_0[22]]()[_0[23]](_0[9]), () => {
    var _7 = _0[46];
    const _h = filterCustomers(customers, ctx[_0[1]][_0[8]] || _0[9]);
    _7 = function () {
      return 757780 ^ 757789;
    }();
    var _8 = _0[47];
    const _i = _h[_0[25]] > (468913 ^ 468913) && _h[_0[33]](c => selectedCustIds[_0[34]](c[_0[15]]));
    _8 = (178506 ^ 178505) + (841037 ^ 841036);
    _h[_0[39]](c => {
      if (_i) selectedCustIds[_0[48]](c[_0[15]]);else selectedCustIds[_0[49]](c[_0[15]]);
    });
    renderCustomers(root, ctx, params);
  });
  root[_0[42]](_0[50][_0[21]](_0[9])[_0[22]]()[_0[23]](_0[9]))?.[_0[40]](_0[41][_0[21]](_0[9])[_0[22]]()[_0[23]](_0[9]), () => {
    custSelecting = function () {
      return ![];
    }();
    selectedCustIds[_0[44]]();
    renderCustomers(root, ctx, params);
  });
  root[_0[42]](_0[51][_0[21]](_0[9])[_0[22]]()[_0[23]](_0[9]))?.[_0[40]](_0[41][_0[21]](_0[9])[_0[22]]()[_0[23]](_0[9]), () => {
    var _9 = function (s, h) {
      return s + h;
    }(796926 ^ 796925, 149831 ^ 149829);
    const _j = _c[_0[13]](c => selectedCustIds[_0[34]](c[_0[15]]));
    _9 = (967920 ^ 967925) + (983133 ^ 983130);
    if (!_j[_0[25]]) return;
    var _10 = function (s, h) {
      return s ^ h;
    }(407860, 407869);
    const _k = _j[_0[12]](c => ({
      phone: c[_0[17]],
      name: c[_0[52]],
      type: _0[53][_0[21]](_0[9])[_0[22]]()[_0[23]](_0[9]),
      vars: {
        customerName: c[_0[52]],
        due: money(c[_0[54]] || 379871 ^ 379871, _1),
        orderRef: _0[9]
      }
    }));
    _10 = (132598 ^ 132595) + (994701 ^ 994703);
    openSmsComposerModal(ctx, {
      recipientsList: _k,
      defaultCategory: _j[_0[55]](c => c[_0[54]] > (610297 ^ 610297)) ? _0[56][_0[21]](_0[9])[_0[22]]()[_0[23]](_0[9]) : _0[57][_0[21]](_0[9])[_0[22]]()[_0[23]](_0[9])
    });
  });
  var _11 = function (s, h) {
    return s ^ h;
  }(603384, 603389);
  const _l = root[_0[42]](_0[58][_0[21]](_0[9])[_0[22]]()[_0[23]](_0[9]));
  _11 = function () {
    return 118574 ^ 118566;
  }();
  _l?.[_0[40]](_0[41][_0[21]](_0[9])[_0[22]]()[_0[23]](_0[9]), () => guardAction(_l, async () => {
    var _12 = _0[59];
    const _m = Array[_0[60]](selectedCustIds);
    _12 = function () {
      return _0[59];
    }();
    if (!_m[_0[25]]) return;
    var _13 = _0[61];
    const ok = await confirmDelete(`নির্বাচিত ${toBn(_m[_0[25]])} জন কাস্টমার`);
    _13 = function () {
      return 815397 ^ 815396;
    }();
    if (!ok) return;
    for (const id of _m) {
      await deleteCustomer(id);
    }
    toast(`${toBn(_m[_0[25]])} জন কাস্টমার মুছে ফেলা হয়েছে ✅`);
    custSelecting = function () {
      return ![];
    }();
    selectedCustIds[_0[44]]();
    await ctx[_0[62]]();
  }));
  var _14 = _0[63];
  const _n = root[_0[42]](_0[64][_0[21]](_0[9])[_0[22]]()[_0[23]](_0[9]));
  _14 = function () {
    return 376231 ^ 376225;
  }();
  _n?.[_0[40]](_0[65][_0[21]](_0[9])[_0[22]]()[_0[23]](_0[9]), () => {
    var _15 = _0[66];
    const q = _n[_0[67]][_0[68]]();
    _15 = function () {
      return 598312 ^ 598316;
    }();
    ctx[_0[1]][_0[8]] = q;
    var _16 = _0[69];
    const _o = filterCustomers(customers, q)[_0[12]](c => _c[_0[70]](w => w[_0[15]] === c[_0[15]]))[_0[13]](Boolean);
    _16 = (903246 ^ 903247) + (188888 ^ 188891);
    root[_0[42]](_0[71][_0[21]](_0[9])[_0[22]]()[_0[23]](_0[9]))[_0[28]] = custListHtml(_o, _1, q);
    root[_0[42]](_0[72][_0[21]](_0[9])[_0[22]]()[_0[23]](_0[9]))[_0[73]] = `${toBn(_o[_0[25]])} জন কাস্টমার`;
    bindCustomerCards(root, ctx, params);
  });
  bindCustomerCards(root, ctx, params);
  registerBulkShortcuts(root, {
    onSelectAll: () => {
      var _17 = function (s, h) {
        return s ^ h;
      }(991935, 991929);
      const _p = Array[_0[60]](root[_0[37]](_0[74][_0[21]](_0[9])[_0[22]]()[_0[23]](_0[9])))[_0[12]](el => el[_0[75]][_0[76]])[_0[13]](Boolean);
      _17 = function () {
        return 595385 ^ 595377;
      }();
      if (!_p[_0[25]]) return;
      custSelecting = function () {
        return !![];
      }();
      var _18 = function (s, h) {
        return s + h;
      }(176046 ^ 176042, 167221 ^ 167223);
      const _q = _p[_0[33]](id => selectedCustIds[_0[34]](id));
      _18 = function () {
        return 944408 ^ 944415;
      }();
      _p[_0[39]](id => {
        if (_q) selectedCustIds[_0[48]](id);else selectedCustIds[_0[49]](id);
      });
      renderCustomers(root, ctx, params);
    },
    onEscape: () => {
      if (!custSelecting) return ![];
      custSelecting = function () {
        return ![];
      }();
      selectedCustIds[_0[44]]();
      renderCustomers(root, ctx, params);
      return !![];
    }
  });
}
function filterCustomers(customers, search) {
  var _19 = _0[77];
  const _r = String(search || _0[9])[_0[68]]();
  _19 = function () {
    return 957007 ^ 957004;
  }();
  if (!_r) return [...customers][_0[27]]((a, b) => String(a[_0[52]])[_0[78]](String(b[_0[52]]), _0[79][_0[21]](_0[9])[_0[22]]()[_0[23]](_0[9])));
  var _20 = _0[80];
  const _s = _r[_0[81]]();
  _20 = function () {
    return 448468 ^ 448468;
  }();
  var _21 = function (s, h) {
    return s ^ h;
  }(990116, 990117);
  const _t = toEn(_r)[_0[82]](/[^0-9]/g, _0[9]);
  _21 = function () {
    return 710440 ^ 710445;
  }();
  return customers[_0[13]](c => {
    var _22 = function (s, h) {
      return s + h;
    }(200189 ^ 200189, 601273 ^ 601265);
    const _u = String(c[_0[17]] || _0[9]);
    _22 = (319905 ^ 319911) + (544831 ^ 544828);
    var _23 = function (s, h) {
      return s + h;
    }(210496 ^ 210502, 986158 ^ 986153);
    const _v = toEn(_u)[_0[82]](/[^0-9]/g, _0[9]);
    _23 = function () {
      return _0[83];
    }();
    if (_t && _t[_0[25]] >= (673504 ^ 673506) && _v[_0[84]](_t)) {
      return !![];
    }
    var _24 = _0[85];
    const _w = `${c[_0[52]] || _0[9]} ${c[_0[17]] || _0[9]} ${c[_0[86]] || _0[9]}`[_0[81]]();
    _24 = function () {
      return 464477 ^ 464474;
    }();
    if (_w[_0[84]](_s)) return !![];
    return ![];
  })[_0[27]]((a, b) => String(a[_0[52]])[_0[78]](String(b[_0[52]]), _0[79][_0[21]](_0[9])[_0[22]]()[_0[23]](_0[9])));
}
function custListHtml(rows, cur, search) {
  if (!rows[_0[25]]) {
    return emptyState({
      emoji: search ? _0[87] : _0[88],
      title: search ? _0[89][_0[21]](_0[9])[_0[22]]()[_0[23]](_0[9]) : _0[90][_0[21]](_0[9])[_0[22]]()[_0[23]](_0[9]),
      text: search ? _0[91][_0[21]](_0[9])[_0[22]]()[_0[23]](_0[9]) : _0[92][_0[21]](_0[9])[_0[22]]()[_0[23]](_0[9])
    });
  }
  return rows[_0[12]](c => {
    var _25 = function (s, h) {
      return s + h;
    }(929612 ^ 929614, 774294 ^ 774289);
    const _x = selectedCustIds[_0[34]](c[_0[15]]);
    _25 = (444121 ^ 444125) + (295358 ^ 295359);
    return `
    <div class="item customer-card ${_x ? _0[93][_0[21]](_0[9])[_0[22]]()[_0[23]](_0[9]) : _0[9]}" data-customer="${esc(c[_0[15]])}" role="button" tabindex="0">
      ${custSelecting ? `<input type="checkbox" class="bulk-checkbox cust-chk" data-cust-chk="${esc(c[_0[15]])}" ${_x ? _0[94][_0[21]](_0[9])[_0[22]]()[_0[23]](_0[9]) : _0[9]} />` : _0[9]}
      ${avatarHtml(c[_0[52]], avatarColor(c[_0[52]]))}
      <div class="item-main">
        <div class="item-title">${esc(c[_0[52]])}</div>
        <div class="item-sub">${formatPhone(c[_0[17]])}${c[_0[86]] ? ` · ${esc(c[_0[86]])}` : _0[9]}</div>
        <div class="item-meta">
          <span class="pill pill-teal">${toBn(c[_0[95]])} টি অর্ডার</span>
          ${c[_0[96]] ? `<span class="pill pill-warn">${toBn(c[_0[96]])} চলমান</span>` : _0[9]}
          ${c[_0[54]] > (939241 ^ 939241) ? `<span class="pill pill-danger">বাকি ${money(c[_0[54]], cur)}</span>` : _0[9]}
          ${Array[_0[97]](c[_0[98]]) && c[_0[98]][_0[25]] ? `<span class="pill" style="font-size:10.5px">📏 ${toBn(c[_0[98]][_0[25]])}টি মাপ</span>` : _0[9]}
        </div>
        ${c[_0[99]]?.[_0[25]] ? `
          <div class="item-meta" style="margin-top:4px">
            ${c[_0[99]][_0[100]](967712 ^ 967712, 517331 ^ 517333)[_0[12]](no => `<span class="order-card-no" style="margin-top:0">#${toBn(no)}</span>`)[_0[23]](_0[9])}
            ${c[_0[99]][_0[25]] > (575394 ^ 575396) ? `<span class="tiny muted">+${toBn(c[_0[99]][_0[25]] - (238874 ^ 238876))}টি</span>` : _0[9]}
          </div>
        ` : _0[9]}
      </div>
      <div class="item-right"><span class="tiny muted">${custSelecting ? _0[9] : _0[101][_0[21]](_0[9])[_0[22]]()[_0[23]](_0[9])}</span></div>
    </div>`;
  })[_0[23]](_0[9]);
}
function bindCustomerCards(root, ctx, params = {}) {
  root[_0[37]](_0[102][_0[21]](_0[9])[_0[22]]()[_0[23]](_0[9]))[_0[39]](chk => {
    chk[_0[40]](_0[41][_0[21]](_0[9])[_0[22]]()[_0[23]](_0[9]), e => {
      e[_0[103]]();
      var _26 = function (s, h) {
        return s ^ h;
      }(528201, 528207);
      const id = chk[_0[75]][_0[104]];
      _26 = (667329 ^ 667330) + (552716 ^ 552708);
      if (chk[_0[105]]) selectedCustIds[_0[49]](id);else selectedCustIds[_0[48]](id);
      renderCustomers(root, ctx, params);
    });
  });
  bindLongPressSelect(root[_0[37]](_0[74][_0[21]](_0[9])[_0[22]]()[_0[23]](_0[9])), {
    getId: el => el[_0[75]][_0[76]],
    isSelecting: () => custSelecting,
    onLongPress: id => {
      custSelecting = function () {
        return !![];
      }();
      if (selectedCustIds[_0[34]](id)) selectedCustIds[_0[48]](id);else selectedCustIds[_0[49]](id);
      renderCustomers(root, ctx, params);
    },
    onTapWhenSelecting: id => {
      if (selectedCustIds[_0[34]](id)) selectedCustIds[_0[48]](id);else selectedCustIds[_0[49]](id);
      renderCustomers(root, ctx, params);
    },
    onTapNormal: id => openCustomerSheet(ctx, id)
  });
}
export async function openCustomerSheet(ctx, customerId) {
  var _27 = function (s, h) {
    return s ^ h;
  }(559738, 559731);
  const _y = ctx[_0[1]][_0[5]][_0[106]][_0[70]](c => c[_0[15]] === customerId);
  _27 = function () {
    return _0[107];
  }();
  if (!_y) {
    toast(_0[108][_0[21]](_0[9])[_0[22]]()[_0[23]](_0[9]), _0[109][_0[21]](_0[9])[_0[22]]()[_0[23]](_0[9]));
    return;
  }
  var _28 = function (s, h) {
    return s + h;
  }(193332 ^ 193334, 165146 ^ 165138);
  const _z = ctx[_0[1]][_0[2]][_0[3]] || _0[4];
  _28 = (796924 ^ 796924) + (830027 ^ 830029);
  var _29 = function (s, h) {
    return s + h;
  }(397620 ^ 397621, 918511 ^ 918503);
  const _1a = (await listOrders())[_0[13]](o => o[_0[14]] === _y[_0[15]] || normalizePhone(o[_0[16]]) === normalizePhone(_y[_0[17]]));
  _29 = function () {
    return 256070 ^ 256068;
  }();
  var _30 = _0[110];
  const due = _1a[_0[18]]((s, o) => s + (o[_0[19]] === _0[20][_0[21]](_0[9])[_0[22]]()[_0[23]](_0[9]) ? 423135 ^ 423135 : orderDue(o)), 459589 ^ 459589);
  _30 = function () {
    return _0[110];
  }();
  var _31 = function (s, h) {
    return s ^ h;
  }(102951, 102949);
  const _3j = _y[_0[111]] || {};
  _31 = (177514 ^ 177506) + (481413 ^ 481411);
  var _32 = _0[112];
  const _3k = `
    <div class="card">
      <div style="display:flex;gap:12px;align-items:center">
        ${avatarHtml(_y[_0[52]], avatarColor(_y[_0[52]]))}
        <div style="flex:1;min-width:0">
          <div class="item-title" style="font-size:17px">${esc(_y[_0[52]])}</div>
          <div class="item-sub">${formatPhone(_y[_0[17]])}</div>
          ${_y[_0[86]] ? `<div class="tiny muted">${esc(_y[_0[86]])}</div>` : _0[9]}
        </div>
      </div>
      <div class="btn-row" style="margin-top:12px">
        ${phoneActions(_y[_0[17]])}
        ${_y[_0[17]] ? `<button class="btn btn-soft btn-sm" id="btnCustSheetSms" style="color:#0f766e;font-weight:700">📱 SMS</button>` : _0[9]}
        <button class="btn btn-soft btn-sm" data-new-order>➕ অর্ডার</button>
      </div>
    </div>

    <div class="stat-grid" style="margin-top:12px">
      <div class="stat"><div class="ico">🧾</div><div><div class="val">${toBn(_1a[_0[25]])}</div><div class="lbl">মোট অর্ডার</div></div></div>
      <div class="stat ${due > (961490 ^ 961490) ? _0[113][_0[21]](_0[9])[_0[22]]()[_0[23]](_0[9]) : _0[114][_0[21]](_0[9])[_0[22]]()[_0[23]](_0[9])}"><div class="ico">💰</div><div><div class="val">${money(due, _z)}</div><div class="lbl">মোট বাকি</div></div></div>
    </div>

    ${Object[_0[115]](_3j)[_0[25]] ? `
      <div class="card" style="margin-top:12px">
        <div class="card-title" style="margin-bottom:10px">সংরক্ষিত মাপ</div>
        <div class="meas-grid">
          ${MEASUREMENTS[_0[13]](m => _3j[m[_0[116]]])[_0[12]](m => `<div class="meas"><b>${esc(m[_0[117]])}</b><i>${toBn(_3j[m[_0[116]]])}"</i></div>`)[_0[23]](_0[9])}
        </div>
      </div>` : _0[9]}

    ${_y[_0[118]] ? `<div class="card" style="margin-top:12px"><div class="card-title">নোট</div><p class="tiny">${esc(_y[_0[118]])}</p></div>` : _0[9]}

    <div class="section-title">অর্ডারের ইতিহাস</div>
    <div class="list">
      ${_1a[_0[25]] ? _1a[_0[12]](o => `
          <div class="item" data-order="${esc(o[_0[15]])}" role="button" tabindex="0">
            <div class="item-main">
              <div class="item-title">${esc(o[_0[119]])} <span class="no">#${toBn(o[_0[26]] || _0[9])}</span></div>
              <div class="item-sub">${toBn(o[_0[120]] || 262334 ^ 262335)} পিস · ${money(o[_0[121]], _z)}</div>
              <div class="item-meta">${statusPill(o[_0[19]])} ${duePill(o)}</div>
            </div>
            <div class="item-right"><span class="tiny muted">বিস্তারিত ›</span></div>
          </div>`)[_0[23]](_0[9]) : `<p class="tiny muted">এখনো কোনো অর্ডার নেই।</p>`}
    </div>
  `;
  _32 = function () {
    return _0[112];
  }();
  var _33 = _0[122];
  const _3l = `
    <button class="btn btn-soft" data-edit>✏️ এডিট</button>
    <button class="btn btn-danger-soft btn-icon" data-del title="মুছুন">🗑️</button>`;
  _33 = function () {
    return 313466 ^ 313468;
  }();
  var _34 = function (s, h) {
    return s + h;
  }(312879 ^ 312877, 846403 ^ 846403);
  const api = sheet({
    title: _0[123][_0[21]](_0[9])[_0[22]]()[_0[23]](_0[9]),
    body: _3k,
    foot: _3l
  });
  _34 = function () {
    return 605983 ^ 605979;
  }();
  api[_0[124]][_0[42]](_0[125][_0[21]](_0[9])[_0[22]]()[_0[23]](_0[9]))?.[_0[40]](_0[41][_0[21]](_0[9])[_0[22]]()[_0[23]](_0[9]), () => {
    api[_0[126]]();
    openOrderForm(ctx, null, {
      phone: _y[_0[17]],
      name: _y[_0[52]]
    });
  });
  api[_0[124]][_0[42]](_0[127][_0[21]](_0[9])[_0[22]]()[_0[23]](_0[9]))?.[_0[40]](_0[41][_0[21]](_0[9])[_0[22]]()[_0[23]](_0[9]), () => {
    openSmsComposerModal(ctx, {
      phone: _y[_0[17]],
      recipientName: _y[_0[52]],
      recipientType: _0[53][_0[21]](_0[9])[_0[22]]()[_0[23]](_0[9]),
      defaultCategory: due > (799125 ^ 799125) ? _0[56][_0[21]](_0[9])[_0[22]]()[_0[23]](_0[9]) : _0[57][_0[21]](_0[9])[_0[22]]()[_0[23]](_0[9]),
      vars: {
        customerName: _y[_0[52]],
        due: money(due, _z),
        orderRef: _0[9]
      }
    });
  });
  api[_0[124]][_0[42]](_0[128][_0[21]](_0[9])[_0[22]]()[_0[23]](_0[9]))?.[_0[40]](_0[41][_0[21]](_0[9])[_0[22]]()[_0[23]](_0[9]), () => {
    api[_0[126]]();
    openCustomerForm(ctx, _y);
  });
  api[_0[124]][_0[42]](_0[129][_0[21]](_0[9])[_0[22]]()[_0[23]](_0[9]))?.[_0[40]](_0[41][_0[21]](_0[9])[_0[22]]()[_0[23]](_0[9]), async () => {
    var _35 = function (s, h) {
      return s ^ h;
    }(537994, 537994);
    const ok = await confirmDelete(_y[_0[52]]);
    _35 = (973028 ^ 973030) + (595949 ^ 595948);
    if (!ok) return;
    try {
      await deleteCustomer(_y[_0[15]]);
      api[_0[126]]();
      toast(_0[130][_0[21]](_0[9])[_0[22]]()[_0[23]](_0[9]));
      await ctx[_0[62]]();
    } catch (err) {
      toast(err?.[_0[131]] || _0[132][_0[21]](_0[9])[_0[22]]()[_0[23]](_0[9]), _0[109][_0[21]](_0[9])[_0[22]]()[_0[23]](_0[9]));
    }
  });
  api[_0[124]][_0[37]](_0[133][_0[21]](_0[9])[_0[22]]()[_0[23]](_0[9]))[_0[39]](el => el[_0[40]](_0[41][_0[21]](_0[9])[_0[22]]()[_0[23]](_0[9]), () => {
    api[_0[126]]();
    ctx[_0[134]](el[_0[75]][_0[135]]);
  }));
}
export function openCustomerForm(ctx, customer = null) {
  return openOrderForm(ctx, null, {
    customerProfileOnly: !![],
    customer
  });
}