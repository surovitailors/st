var _0 = ["ni", "split", "", "reverse", "join", "id", "type", "_3", "_4", "amount", "max", "total", "advance", "category", "\u09A7\u09CB\u09B6\u09BF\u09B0\u09AA \u09BF\u0995\u09BE\u09AC", "method", "\u09B6\u09BE\u09AF\u09CD\u0995", "date", "customerName", "_9", "orderNo", "note", "evitca", "tuo", "map", "detceles", "\u09BE\u09A8\u09A6\u09BE\u09AA\u09CD\u09AE\u09B8 \u09A8\u09C7\u09A6\u09A8\u09C7\u09B2 \u09BE\u09AE\u099C", "\u09BE\u09A8\u09A6\u09BE\u09AA\u09CD\u09AE\u09B8 \u09A8\u09C7\u09A6\u09A8\u09C7\u09B2 \u099A\u09B0\u0996", "\u09A8\u09C1\u09B0\u0995 \u0997\u09CB\u09AF \u09BE\u09AE\u099C \u09A8\u09C1\u09A4\u09A8", "\u09A8\u09C1\u09B0\u0995 \u0997\u09CB\u09AF \u099A\u09B0\u0996 \u09A8\u09C1\u09A4\u09A8", "\uD83D\uDCBE \u09AA\u09B0\u09BF\u09AC\u09B0\u09CD\u09A4\u09A8 \u09B8\u0982\u09B0\u0995\u09CD\u09B7\u09A3 \u0995\u09B0\u09C1\u09A8", "\u09A8\u09C1\u09B0\u0995 \u09A3\u09B7\u09CD\u0995\u09B0\u0982\u09B8 \u2795", "_12", "body", "querySelector", "mroFyap#", "_14", "querySelectorAll", "]epyt-atad[", "forEach", "addEventListener", "kcilc", "dataset", "classList", "toggle", "epyTyap#", "value", "_15", "tsiLtac#", "innerHTML", "yrogetac#", "timbus", "preventDefault", "dleif.", "remove", "rorre-sah", "tnuoma#", "_17", "trim", "emaNremotsuc#", "_20", "oNredro#", "tnuoma-f#", "add", "\u09A8\u09C1\u0996\u09BF\u09B2 \u09A3\u09BE\u09AE\u09BF\u09B0\u09AA \u09B0\u09BE\u0995\u09BE\u099F", "rre", "yrogetac-f#", "\u09A8\u09C1\u0996\u09BF\u09B2 \u09A4\u09BE\u0996", "foot", "]\"timbus\"=epyt[nottub", "dohtem#", "etad#", "toISOString", "eton#", "orderId", "createdAt", "close", "\u2705 \u09C7\u099B\u09C7\u09BC\u09AF\u09B9 \u099F\u09C7\u09A1\u09AA\u0986 \u09A8\u09C7\u09A6\u09A8\u09C7\u09B2", "\u2705 \u09C7\u099B\u09C7\u09BC\u09AF\u09B9 \u0997\u09CB\u09AF \u09BE\u09AE\u099C", "\u2705 \u09C7\u099B\u09C7\u09BC\u09AF\u09B9 \u0997\u09CB\u09AF \u099A\u09B0\u0996", "refresh", "message", "\u09BF\u09A8\u09BC\u09AF\u09BE\u09AF \u09BE\u09B0\u0995 \u09A3\u09B7\u09CD\u0995\u09B0\u0982\u09B8"];
import { esc, num, toBn, toInputDate, money } from '\u002e\u002e\u002f\u0075\u0074\u0069\u006c\u0073\u002e\u006a\u0073';
import { CASH_CATEGORIES, PAYMENT_METHODS } from '\u002e\u002e\u002f\u0063\u006f\u006e\u0066\u0069\u0067\u002e\u006a\u0073';
import { savePayment } from '\u002e\u002e\u002f\u0073\u0074\u006f\u0072\u0065\u002e\u006a\u0073';
import { sheet, toast, busy } from '\u002e\u002e\u002f\u0075\u0069\u002e\u006a\u0073';
export function openPaymentForm(ctx, defaultType = _0[0][_0[1]](_0[2])[_0[3]]()[_0[4]](_0[2]), order = null, editPayment = null) {
  var _ = function (s, h) {
    return s + h;
  }(402708 ^ 402716, 195830 ^ 195830);
  const _1 = Boolean(editPayment?.[_0[5]]);
  _ = (345461 ^ 345458) + (897833 ^ 897834);
  var _2 = function (s, h) {
    return s + h;
  }(711242 ^ 711243, 536289 ^ 536293);
  const _a = editPayment ? editPayment[_0[6]] : defaultType;
  _2 = function () {
    return 721271 ^ 721268;
  }();
  var _3 = _0[7];
  const _b = CASH_CATEGORIES[_a] || [];
  _3 = function () {
    return 280865 ^ 280865;
  }();
  var _4 = _0[8];
  const _c = editPayment ? esc(toBn(editPayment[_0[9]])) : order ? esc(toBn(Math[_0[10]](910476 ^ 910476, num(order[_0[11]]) - num(order[_0[12]])))) : _0[2];
  _4 = function () {
    return _0[8];
  }();
  var _5 = function (s, h) {
    return s + h;
  }(701169 ^ 701170, 548972 ^ 548965);
  const _d = editPayment ? editPayment[_0[13]] : order ? _0[14][_0[1]](_0[2])[_0[3]]()[_0[4]](_0[2]) : _b[815338 ^ 815338] || _0[2];
  _5 = function () {
    return 497582 ^ 497583;
  }();
  var _6 = function (s, h) {
    return s + h;
  }(191729 ^ 191732, 323451 ^ 323443);
  const _e = editPayment?.[_0[15]] || _0[16][_0[1]](_0[2])[_0[3]]()[_0[4]](_0[2]);
  _6 = (960505 ^ 960506) + (426316 ^ 426318);
  var _7 = function (s, h) {
    return s + h;
  }(463796 ^ 463798, 769830 ^ 769827);
  const _f = toInputDate(editPayment?.[_0[17]] || new Date());
  _7 = (900596 ^ 900605) + (716164 ^ 716173);
  var _8 = function (s, h) {
    return s ^ h;
  }(446046, 446047);
  const _g = editPayment?.[_0[18]] || order?.[_0[18]] || _0[2];
  _8 = function () {
    return 413205 ^ 413213;
  }();
  var _9 = _0[19];
  const _h = editPayment?.[_0[20]] || order?.[_0[20]] || _0[2];
  _9 = function () {
    return _0[19];
  }();
  var _10 = function (s, h) {
    return s ^ h;
  }(934222, 934223);
  const _i = editPayment?.[_0[21]] || _0[2];
  _10 = function () {
    return 536634 ^ 536633;
  }();
  var _11 = function (s, h) {
    return s + h;
  }(173749 ^ 173748, 676121 ^ 676112);
  const _j = `
    <form id="payForm" novalidate autocomplete="off">
      <div class="tabs" style="margin-bottom:12px">
        <button type="button" data-type="in" class="${_a === _0[0][_0[1]](_0[2])[_0[3]]()[_0[4]](_0[2]) ? _0[22][_0[1]](_0[2])[_0[3]]()[_0[4]](_0[2]) : _0[2]}">⬇ জমা (Income)</button>
        <button type="button" data-type="out" class="${_a === _0[23][_0[1]](_0[2])[_0[3]]()[_0[4]](_0[2]) ? _0[22][_0[1]](_0[2])[_0[3]]()[_0[4]](_0[2]) : _0[2]}">⬆ খরচ (Expense)</button>
      </div>

      <input type="hidden" name="type" id="payType" value="${_a}" />

      <div class="field" id="f-amount">
        <label class="field-label req" for="amount">টাকার পরিমাণ</label>
        <input class="input" id="amount" name="amount" inputmode="decimal"
          value="${_c}" placeholder="০" required style="font-size:16px;font-weight:700" />
        <div class="error-text">টাকার পরিমাণ লিখুন।</div>
      </div>

      <div class="field" id="f-category">
        <label class="field-label req" for="category">খাত / বিবরণ</label>
        <input class="input" id="category" name="category" list="catList"
          value="${esc(_d)}" placeholder="খাত লিখুন বা বেছে নিন" required />
        <datalist id="catList">
          ${_b[_0[24]](c => `<option value="${esc(c)}"></option>`)[_0[4]](_0[2])}
        </datalist>
        <div class="error-text">খাত লিখুন।</div>
      </div>

      <div class="field-row">
        <div class="field">
          <label class="field-label" for="method">পরিশোধের মাধ্যম</label>
          <select class="select" id="method" name="method">
            ${PAYMENT_METHODS[_0[24]](m => `<option value="${esc(m)}" ${_e === m ? _0[25][_0[1]](_0[2])[_0[3]]()[_0[4]](_0[2]) : _0[2]}>${esc(m)}</option>`)[_0[4]](_0[2])}
          </select>
        </div>
        <div class="field">
          <label class="field-label" for="date">তারিখ</label>
          <input class="input" id="date" name="date" type="date" value="${_f}" />
        </div>
      </div>

      <div class="field-row">
        <div class="field">
          <label class="field-label" for="customerName">গ্রাহক / সংশ্লিষ্ট ব্যক্তি</label>
          <input class="input" id="customerName" name="customerName" value="${esc(_g)}" placeholder="যেমন: রহিম / বাড়িওয়ালা" />
        </div>
        <div class="field">
          <label class="field-label" for="orderNo">অর্ডার নং (ঐচ্ছিক)</label>
          <input class="input" id="orderNo" name="orderNo" type="text" inputmode="numeric" value="${_h ? toBn(_h) : _0[2]}" placeholder="যেমন: ১০৮৬০" />
        </div>
      </div>

      <div class="field">
        <label class="field-label" for="note">নোট / অতিরিক্ত তথ্য</label>
        <input class="input" id="note" name="note" value="${esc(_i)}" placeholder="যেমন: দোকান ভাড়া, ফেব্রিক কেনা" />
      </div>
    </form>`;
  _11 = function () {
    return 354015 ^ 354009;
  }();
  var _12 = function (s, h) {
    return s + h;
  }(492837 ^ 492844, 810938 ^ 810936);
  const _k = sheet({
    title: _1 ? _a === _0[0][_0[1]](_0[2])[_0[3]]()[_0[4]](_0[2]) ? _0[26][_0[1]](_0[2])[_0[3]]()[_0[4]](_0[2]) : _0[27][_0[1]](_0[2])[_0[3]]()[_0[4]](_0[2]) : _a === _0[0][_0[1]](_0[2])[_0[3]]()[_0[4]](_0[2]) ? _0[28][_0[1]](_0[2])[_0[3]]()[_0[4]](_0[2]) : _0[29][_0[1]](_0[2])[_0[3]]()[_0[4]](_0[2]),
    body: _j,
    foot: `
      <div style="display:flex;align-items:center;justify-content:flex-end;gap:10px;width:100%">
        <button class="btn btn-ghost" type="button" data-sheet-close>✕ বাতিল</button>
        <button class="btn btn-primary" type="submit" form="payForm">
          ${_1 ? _0[30] : _0[31][_0[1]](_0[2])[_0[3]]()[_0[4]](_0[2])}
        </button>
      </div>
    `
  });
  _12 = function () {
    return _0[32];
  }();
  var _13 = function (s, h) {
    return s + h;
  }(116049 ^ 116051, 185469 ^ 185468);
  const _l = _k[_0[33]][_0[34]](_0[35][_0[1]](_0[2])[_0[3]]()[_0[4]](_0[2]));
  _13 = (923385 ^ 923385) + (590733 ^ 590734);
  var _14 = _0[36];
  let _m = _a;
  _14 = (210195 ^ 210198) + (875490 ^ 875495);
  _k[_0[33]][_0[37]](_0[38][_0[1]](_0[2])[_0[3]]()[_0[4]](_0[2]))[_0[39]](btn => btn[_0[40]](_0[41][_0[1]](_0[2])[_0[3]]()[_0[4]](_0[2]), () => {
    _m = btn[_0[42]][_0[6]];
    _k[_0[33]][_0[37]](_0[38][_0[1]](_0[2])[_0[3]]()[_0[4]](_0[2]))[_0[39]](b => b[_0[43]][_0[44]](_0[22][_0[1]](_0[2])[_0[3]]()[_0[4]](_0[2]), b === btn));
    _l[_0[34]](_0[45][_0[1]](_0[2])[_0[3]]()[_0[4]](_0[2]))[_0[46]] = _m;
    var _15 = function (s, h) {
      return s + h;
    }(890684 ^ 890682, 731095 ^ 731103);
    const _n = CASH_CATEGORIES[_m] || [];
    _15 = function () {
      return _0[47];
    }();
    _l[_0[34]](_0[48][_0[1]](_0[2])[_0[3]]()[_0[4]](_0[2]))[_0[49]] = _n[_0[24]](c => `<option value="${esc(c)}"></option>`)[_0[4]](_0[2]);
    if (!_1 || _l[_0[34]](_0[50][_0[1]](_0[2])[_0[3]]()[_0[4]](_0[2]))[_0[46]] === _0[2]) {
      _l[_0[34]](_0[50][_0[1]](_0[2])[_0[3]]()[_0[4]](_0[2]))[_0[46]] = _n[618190 ^ 618190] || _0[2];
    }
  }));
  var _16 = function (s, h) {
    return s ^ h;
  }(935250, 935249);
  let _o = ![];
  _16 = (469265 ^ 469264) + (810645 ^ 810642);
  _l[_0[40]](_0[51][_0[1]](_0[2])[_0[3]]()[_0[4]](_0[2]), async e => {
    e[_0[52]]();
    if (_o) return;
    _l[_0[37]](_0[53][_0[1]](_0[2])[_0[3]]()[_0[4]](_0[2]))[_0[39]](f => f[_0[43]][_0[54]](_0[55][_0[1]](_0[2])[_0[3]]()[_0[4]](_0[2])));
    var _17 = function (s, h) {
      return s + h;
    }(598859 ^ 598856, 752299 ^ 752299);
    const _p = num(_l[_0[34]](_0[56][_0[1]](_0[2])[_0[3]]()[_0[4]](_0[2]))[_0[46]]);
    _17 = function () {
      return _0[57];
    }();
    var _18 = function (s, h) {
      return s + h;
    }(953621 ^ 953617, 809837 ^ 809835);
    const _q = _l[_0[34]](_0[50][_0[1]](_0[2])[_0[3]]()[_0[4]](_0[2]))[_0[46]][_0[58]]();
    _18 = (954556 ^ 954552) + (773488 ^ 773489);
    var _19 = function (s, h) {
      return s + h;
    }(204981 ^ 204989, 121616 ^ 121622);
    const _r = _l[_0[34]](_0[59][_0[1]](_0[2])[_0[3]]()[_0[4]](_0[2]))[_0[46]][_0[58]]();
    _19 = function () {
      return 956530 ^ 956528;
    }();
    var _20 = _0[60];
    const _s = num(_l[_0[34]](_0[61][_0[1]](_0[2])[_0[3]]()[_0[4]](_0[2]))[_0[46]]);
    _20 = function () {
      return 927813 ^ 927820;
    }();
    if (_p <= (131218 ^ 131218)) {
      _l[_0[34]](_0[62][_0[1]](_0[2])[_0[3]]()[_0[4]](_0[2]))[_0[43]][_0[63]](_0[55][_0[1]](_0[2])[_0[3]]()[_0[4]](_0[2]));
      toast(_0[64][_0[1]](_0[2])[_0[3]]()[_0[4]](_0[2]), _0[65][_0[1]](_0[2])[_0[3]]()[_0[4]](_0[2]));
      return;
    }
    if (!_q) {
      _l[_0[34]](_0[66][_0[1]](_0[2])[_0[3]]()[_0[4]](_0[2]))[_0[43]][_0[63]](_0[55][_0[1]](_0[2])[_0[3]]()[_0[4]](_0[2]));
      toast(_0[67][_0[1]](_0[2])[_0[3]]()[_0[4]](_0[2]), _0[65][_0[1]](_0[2])[_0[3]]()[_0[4]](_0[2]));
      return;
    }
    var _21 = function (s, h) {
      return s + h;
    }(859086 ^ 859085, 873037 ^ 873028);
    const _t = _k[_0[68]][_0[34]](_0[69][_0[1]](_0[2])[_0[3]]()[_0[4]](_0[2]));
    _21 = (395340 ^ 395338) + (441545 ^ 441536);
    _o = function () {
      return !![];
    }();
    busy(_t, !![]);
    try {
      var _22 = function (s, h) {
        return s + h;
      }(938306 ^ 938304, 862147 ^ 862148);
      const _u = {
        type: _m,
        amount: _p,
        category: _q,
        method: _l[_0[34]](_0[70][_0[1]](_0[2])[_0[3]]()[_0[4]](_0[2]))[_0[46]],
        date: _l[_0[34]](_0[71][_0[1]](_0[2])[_0[3]]()[_0[4]](_0[2]))[_0[46]] || new Date()[_0[72]](),
        note: _l[_0[34]](_0[73][_0[1]](_0[2])[_0[3]]()[_0[4]](_0[2]))[_0[46]][_0[58]](),
        orderId: editPayment?.[_0[74]] || order?.[_0[5]] || _0[2],
        orderNo: _s || order?.[_0[20]] || 645222 ^ 645222,
        customerName: _r || order?.[_0[18]] || _0[2]
      };
      _22 = function () {
        return 779814 ^ 779808;
      }();
      if (_1) {
        _u[_0[5]] = editPayment[_0[5]];
        _u[_0[75]] = editPayment[_0[75]];
      }
      await savePayment(_u);
      _k[_0[76]]();
      toast(_1 ? _0[77][_0[1]](_0[2])[_0[3]]()[_0[4]](_0[2]) : _m === _0[0][_0[1]](_0[2])[_0[3]]()[_0[4]](_0[2]) ? _0[78][_0[1]](_0[2])[_0[3]]()[_0[4]](_0[2]) : _0[79][_0[1]](_0[2])[_0[3]]()[_0[4]](_0[2]));
      await ctx[_0[80]]();
    } catch (err) {
      toast(err?.[_0[81]] || _0[82][_0[1]](_0[2])[_0[3]]()[_0[4]](_0[2]), _0[65][_0[1]](_0[2])[_0[3]]()[_0[4]](_0[2]));
    } finally {
      _o = function () {
        return ![];
      }();
      busy(_t, ![]);
    }
  });
  return _k;
}