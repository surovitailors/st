var _0 = ["getElementById", "mroFkcart", "split", "", "reverse", "join", "_", "enohp", "_3", "tluseRkcart", "emaNpohs", "dleiFenohp", "_6", "shopName", "textContent", "querySelector", "ogol. daeHkcart#", "_7", "shopLogo", "style", "background", "ffffff#", "padding", "xp3", "innerHTML", "\u09CB\u0997\u09CB\u09B2", "themeColor", "test", "documentElement", "setProperty", "yramirp--", "daeHkcart", "title", "\u09AA\u09B6 \u09B8\u09CD\u09B0\u09BE\u09B2\u0987\u09C7\u099F", "location", "search", "get", "redro", "value", "addEventListener", "timbus", "preventDefault", "_12", "trim", "classList", "remove", "rorre-sah", "add", "focus", "_14", "error", ":rorre gnikcarT", "message", "\u09C7\u099B\u09C7\u09BC\u09AF\u09B9 \u09B2\u09C1\u09AD \u09C1\u099B\u09BF\u0995", "_16", "esaberif", "gnikcarTcilbup", "customerPhone", "push", "warn", ":rorre hctef gnikcarTcilbup erotseriF", "length", "_18", "key", "startsWith", ".gnikcart.roliat", "parse", "getItem", "}{", "some", "orderNo", "items", "replace", "list", "sredro", "sort", "orderDate", "createdAt", "shopPhone", "filter", "id", "dellecnac", "_22", "currency", "\u09F3", "map", "findIndex", "status", "find", "deliveryDate", "trackShowAmount", "total", "max", "advance", "\u0995\u09BE\u09B6\u09CB\u09AA", "quantity", "customerName", "\u2014", "regnad-llip", "ydaer", "ko-llip", "dereviled", "laet-llip", "nraw-llip", "icon", "label", "enod", "tnerruc", "gen tnuoma", "sop tnuoma", "catch"];
import { loadSettings, mode } from '\u002e\u002f\u0073\u0074\u006f\u0072\u0065\u002e\u006a\u0073';
import { localDb } from '\u002e\u002f\u0064\u0062\u002d\u006c\u006f\u0063\u0061\u006c\u002e\u006a\u0073';
import { firebaseDb, initFirebase } from '\u002e\u002f\u0064\u0062\u002d\u0066\u0069\u0072\u0065\u0062\u0061\u0073\u0065\u002e\u006a\u0073';
import { ORDER_STATUSES } from '\u002e\u002f\u0063\u006f\u006e\u0066\u0069\u0067\u002e\u006a\u0073';
import { toBn, esc, money, formatDate, formatTime, normalizePhone, isValidPhone, formatPhone, daysLeftLabel, num } from '\u002e\u002f\u0075\u0074\u0069\u006c\u0073\u002e\u006a\u0073';
import { toast } from '\u002e\u002f\u0075\u0069\u002e\u006a\u0073';
var _ = function (s, h) {
  return s ^ h;
}(801934, 801930);
const form = document[_0[0]](_0[1][_0[2]](_0[3])[_0[4]]()[_0[5]](_0[3]));
_ = function () {
  return _0[6];
}();
var _2 = function (s, h) {
  return s + h;
}(937283 ^ 937280, 825816 ^ 825817);
const phoneInput = document[_0[0]](_0[7][_0[2]](_0[3])[_0[4]]()[_0[5]](_0[3]));
_2 = function () {
  return 615884 ^ 615881;
}();
var _3 = _0[8];
const resultBox = document[_0[0]](_0[9][_0[2]](_0[3])[_0[4]]()[_0[5]](_0[3]));
_3 = (935363 ^ 935365) + (600186 ^ 600184);
var _4 = function (s, h) {
  return s + h;
}(378443 ^ 378444, 487689 ^ 487688);
const shopNameEl = document[_0[0]](_0[10][_0[2]](_0[3])[_0[4]]()[_0[5]](_0[3]));
_4 = (390697 ^ 390688) + (896703 ^ 896702);
var _5 = function (s, h) {
  return s + h;
}(922005 ^ 922012, 114274 ^ 114275);
const phoneField = document[_0[0]](_0[11][_0[2]](_0[3])[_0[4]]()[_0[5]](_0[3]));
_5 = function () {
  return 882538 ^ 882543;
}();
var _6 = _0[12];
let appSettings = null;
_6 = function () {
  return _0[12];
}();
async function init() {
  appSettings = await loadSettings();
  if (shopNameEl && appSettings[_0[13]]) {
    shopNameEl[_0[14]] = appSettings[_0[13]];
  }
  var _7 = function (s, h) {
    return s + h;
  }(103054 ^ 103054, 372628 ^ 372630);
  const _1 = document[_0[15]](_0[16][_0[2]](_0[3])[_0[4]]()[_0[5]](_0[3]));
  _7 = function () {
    return _0[17];
  }();
  if (_1 && appSettings[_0[18]]) {
    _1[_0[19]][_0[20]] = _0[21][_0[2]](_0[3])[_0[4]]()[_0[5]](_0[3]);
    _1[_0[19]][_0[22]] = _0[23][_0[2]](_0[3])[_0[4]]()[_0[5]](_0[3]);
    _1[_0[24]] = `<img src="${esc(appSettings[_0[18]])}" alt="${esc(appSettings[_0[13]] || _0[25][_0[2]](_0[3])[_0[4]]()[_0[5]](_0[3]))}" style="width:100%;height:100%;object-fit:cover;border-radius:13px;display:block" />`;
  }
  if (appSettings[_0[26]] && /^#[0-9a-fA-F]{6}$/[_0[27]](appSettings[_0[26]])) {
    document[_0[28]][_0[19]][_0[29]](_0[30][_0[2]](_0[3])[_0[4]]()[_0[5]](_0[3]), appSettings[_0[26]]);
    var _8 = function (s, h) {
      return s + h;
    }(543120 ^ 543122, 692510 ^ 692510);
    const _a = document[_0[0]](_0[31][_0[2]](_0[3])[_0[4]]()[_0[5]](_0[3]));
    _8 = (483869 ^ 483869) + (696204 ^ 696200);
    if (_a) {
      _a[_0[19]][_0[20]] = `linear-gradient(135deg, ${appSettings[_0[26]]}, color-mix(in srgb, ${appSettings[_0[26]]} 72%, #000))`;
    }
  }
  document[_0[32]] = `অর্ডার ট্র্যাকিং — ${appSettings[_0[13]] || _0[33][_0[2]](_0[3])[_0[4]]()[_0[5]](_0[3])}`;
  var _9 = function (s, h) {
    return s + h;
  }(735668 ^ 735676, 358478 ^ 358475);
  const _b = new URLSearchParams(window[_0[34]][_0[35]]);
  _9 = function () {
    return 532238 ^ 532239;
  }();
  var _10 = function (s, h) {
    return s + h;
  }(398174 ^ 398172, 627211 ^ 627215);
  const _c = _b[_0[36]](_0[7][_0[2]](_0[3])[_0[4]]()[_0[5]](_0[3]));
  _10 = (431769 ^ 431769) + (710131 ^ 710135);
  var _11 = function (s, h) {
    return s + h;
  }(582828 ^ 582824, 886213 ^ 886209);
  const _d = _b[_0[36]](_0[37][_0[2]](_0[3])[_0[4]]()[_0[5]](_0[3])) || _0[3];
  _11 = function () {
    return 548607 ^ 548606;
  }();
  if (_c) {
    phoneInput[_0[38]] = formatPhone(_c);
    runTrack(_c, _d);
  }
  form?.[_0[39]](_0[40][_0[2]](_0[3])[_0[4]]()[_0[5]](_0[3]), e => {
    e[_0[41]]();
    var _12 = _0[42];
    const _e = phoneInput[_0[38]][_0[43]]();
    _12 = function () {
      return _0[42];
    }();
    runTrack(_e);
  });
}
async function runTrack(rawPhone, orderNo = _0[3]) {
  var _13 = function (s, h) {
    return s ^ h;
  }(790842, 790844);
  const _f = normalizePhone(rawPhone);
  _13 = (773084 ^ 773080) + (146543 ^ 146541);
  phoneField?.[_0[44]][_0[45]](_0[46][_0[2]](_0[3])[_0[4]]()[_0[5]](_0[3]));
  if (!isValidPhone(_f)) {
    phoneField?.[_0[44]][_0[47]](_0[46][_0[2]](_0[3])[_0[4]]()[_0[5]](_0[3]));
    phoneInput[_0[48]]();
    return;
  }
  resultBox[_0[24]] = `
    <div class="card" style="text-align:center;padding:32px 16px">
      <div class="spinner" style="margin:0 auto 12px"></div>
      <p class="muted">অর্ডার খোঁজা হচ্ছে…</p>
    </div>`;
  try {
    var _14 = function (s, h) {
      return s + h;
    }(898875 ^ 898873, 954217 ^ 954221);
    const _g = await fetchCustomerOrders(_f, orderNo);
    _14 = function () {
      return _0[49];
    }();
    renderResults(_g, _f);
  } catch (err) {
    console[_0[50]](_0[51][_0[2]](_0[3])[_0[4]]()[_0[5]](_0[3]), err);
    resultBox[_0[24]] = `
      <div class="card banner danger" style="margin-top:14px">
        <span>⚠️</span>
        <div>তথ্য আনতে সমস্যা হয়েছে: ${esc(err?.[_0[52]] || _0[53][_0[2]](_0[3])[_0[4]]()[_0[5]](_0[3]))}</div>
      </div>`;
  }
}
async function fetchCustomerOrders(phone, orderNo = _0[3]) {
  var _15 = function (s, h) {
    return s ^ h;
  }(994009, 994014);
  const _h = normalizePhone(phone);
  _15 = function () {
    return 149232 ^ 149236;
  }();
  var _16 = _0[54];
  const _i = [];
  _16 = function () {
    return _0[54];
  }();
  if (mode === _0[55][_0[2]](_0[3])[_0[4]]()[_0[5]](_0[3])) {
    try {
      await initFirebase();
      if (orderNo) {
        var _17 = function (s, h) {
          return s ^ h;
        }(990305, 990307);
        const _j = await firebaseDb[_0[36]](_0[56][_0[2]](_0[3])[_0[4]]()[_0[5]](_0[3]), String(orderNo));
        _17 = function () {
          return 741402 ^ 741395;
        }();
        if (_j && (!_j[_0[57]] || normalizePhone(_j[_0[57]]) === _h)) {
          _i[_0[58]](_j);
        }
      }
    } catch (e) {
      console[_0[59]](_0[60][_0[2]](_0[3])[_0[4]]()[_0[5]](_0[3]), e);
    }
  }
  for (let i = function (s, h) {
    return s ^ h;
  }(585173, 585173); i < localStorage[_0[61]]; i++) {
    var _18 = _0[62];
    const _k = localStorage[_0[63]](i);
    _18 = (499704 ^ 499708) + (928407 ^ 928404);
    if (_k && _k[_0[64]](_0[65][_0[2]](_0[3])[_0[4]]()[_0[5]](_0[3]))) {
      try {
        var _19 = function (s, h) {
          return s + h;
        }(567775 ^ 567771, 517574 ^ 517575);
        const _l = JSON[_0[66]](localStorage[_0[67]](_k) || _0[68][_0[2]](_0[3])[_0[4]]()[_0[5]](_0[3]));
        _19 = function () {
          return 249645 ^ 249643;
        }();
        if (normalizePhone(_l[_0[57]]) === _h) {
          if (!_i[_0[69]](r => r[_0[70]] === _l[_0[70]] && r[_0[71]] === _l[_0[71]])) {
            _i[_0[58]]({
              id: _k[_0[72]](_0[65][_0[2]](_0[3])[_0[4]]()[_0[5]](_0[3]), _0[3]),
              ..._l
            });
          }
        }
      } catch {}
    }
  }
  try {
    var _20 = function (s, h) {
      return s + h;
    }(393547 ^ 393538, 646659 ^ 646663);
    const _m = await localDb[_0[73]](_0[74][_0[2]](_0[3])[_0[4]]()[_0[5]](_0[3]));
    _20 = function () {
      return 895862 ^ 895857;
    }();
    for (const _n of _m) {
      if (normalizePhone(_n[_0[57]]) === _h) {
        if (!_i[_0[69]](r => r[_0[70]] === _n[_0[70]])) {
          _i[_0[58]](_n);
        }
      }
    }
  } catch {}
  _i[_0[75]]((a, b) => new Date(b[_0[76]] || b[_0[77]] || 285635 ^ 285635) - new Date(a[_0[76]] || a[_0[77]] || 706889 ^ 706889));
  return _i;
}
function renderResults(orders, phone) {
  if (!orders || orders[_0[61]] === (430650 ^ 430650)) {
    resultBox[_0[24]] = `
      <div class="card" style="text-align:center;padding:36px 16px;margin-top:14px">
        <div style="font-size:38px;margin-bottom:8px">📭</div>
        <h3 style="margin-bottom:6px">কোনো অর্ডার পাওয়া যায়নি</h3>
        <p class="muted tiny" style="max-width:320px;margin:0 auto">
          <strong>${esc(formatPhone(phone))}</strong> নম্বরে এই মুহূর্তে কোনো অর্ডার নেই।
          দয়া করে দোকানে যোগাযোগ করুন।
        </p>
        ${appSettings[_0[78]] ? `
          <div style="margin-top:16px">
            <a class="btn btn-soft btn-sm" href="tel:${esc(appSettings[_0[78]])}">📞 দোকানে কল করুন</a>
          </div>` : _0[3]}
      </div>`;
    return;
  }
  var _21 = function (s, h) {
    return s ^ h;
  }(405869, 405868);
  const _o = ORDER_STATUSES[_0[79]](s => s[_0[80]] !== _0[81][_0[2]](_0[3])[_0[4]]()[_0[5]](_0[3]));
  _21 = function () {
    return 199773 ^ 199772;
  }();
  var _22 = _0[82];
  const _p = appSettings[_0[83]] || _0[84];
  _22 = function () {
    return _0[82];
  }();
  var _23 = function (s, h) {
    return s + h;
  }(658628 ^ 658628, 100074 ^ 100072);
  const _q = orders[_0[85]](o => {
    const _r = _o[_0[86]](s => s[_0[80]] === o[_0[87]]);
    const _s = function (s, h) {
      return s === h;
    }(o[_0[87]], _0[81][_0[2]](_0[3])[_0[4]]()[_0[5]](_0[3]));
    const _t = ORDER_STATUSES[_0[88]](s => s[_0[80]] === o[_0[87]]) || ORDER_STATUSES[487415 ^ 487415];
    const {
      text: deliveryText,
      tone: deliveryTone
    } = o[_0[89]] ? daysLeftLabel(o[_0[89]]) : {
      text: _0[3],
      tone: _0[3]
    };
    const _u = appSettings[_0[90]] !== ![] && o[_0[91]] != null;
    const _v = Math[_0[92]](801607 ^ 801607, num(o[_0[91]]) - num(o[_0[93]]));
    return `
      <div class="card" style="margin-top:14px">
        <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:10px;margin-bottom:10px">
          <div>
            <div style="font-size:17px;font-weight:700;color:var(--primary, #D92338)">
              অর্ডার #${toBn(o[_0[70]] || _0[3])}
            </div>
            <div style="font-size:14px;font-weight:600;margin-top:2px">
              ${esc(o[_0[71]] || _0[94][_0[2]](_0[3])[_0[4]]()[_0[5]](_0[3]))} ${num(o[_0[95]]) > (669645 ^ 669644) ? `(${toBn(o[_0[95]])} পিস)` : _0[3]}
            </div>
            <div class="tiny muted" style="margin-top:2px">
              কাস্টমার: ${esc(o[_0[96]] || _0[97])}
            </div>
          </div>
          <span class="pill ${_s ? _0[98][_0[2]](_0[3])[_0[4]]()[_0[5]](_0[3]) : o[_0[87]] === _0[99][_0[2]](_0[3])[_0[4]]()[_0[5]](_0[3]) ? _0[100][_0[2]](_0[3])[_0[4]]()[_0[5]](_0[3]) : o[_0[87]] === _0[101][_0[2]](_0[3])[_0[4]]()[_0[5]](_0[3]) ? _0[102][_0[2]](_0[3])[_0[4]]()[_0[5]](_0[3]) : _0[103][_0[2]](_0[3])[_0[4]]()[_0[5]](_0[3])}">
            ${_t[_0[104]]} ${esc(_t[_0[105]])}
          </span>
        </div>

        ${o[_0[89]] ? `
          <div style="display:flex;justify-content:space-between;align-items:center;padding:8px 10px;background:#f8fafc;border-radius:10px;margin-bottom:12px">
            <span class="tiny muted">সম্ভাব্য ডেলিভারি:</span>
            <strong style="font-size:13px">${formatDate(o[_0[89]])} (${esc(deliveryText)})</strong>
          </div>` : _0[3]}

        <!-- স্টেপ প্রগ্রেস বার -->
        ${!_s ? `
          <div class="steps" style="margin:14px 0 10px">
            ${_o[_0[85]]((s, idx) => {
      const _w = _r > idx || o[_0[87]] === _0[101][_0[2]](_0[3])[_0[4]]()[_0[5]](_0[3]);
      const _x = _r === idx && o[_0[87]] !== _0[101][_0[2]](_0[3])[_0[4]]()[_0[5]](_0[3]);
      return `
                <div class="step ${_w ? _0[106][_0[2]](_0[3])[_0[4]]()[_0[5]](_0[3]) : _0[3]} ${_x ? _0[107][_0[2]](_0[3])[_0[4]]()[_0[5]](_0[3]) : _0[3]}">
                  <div class="bar"></div>
                  <span class="ico">${s[_0[104]]}</span>
                  <span class="lbl">${esc(s[_0[105]])}</span>
                </div>`;
    })[_0[5]](_0[3])}
          </div>` : `
          <div class="banner danger" style="margin:10px 0">
            <span>✖️</span>
            <div>এই অর্ডারটি বাতিল করা হয়েছে।</div>
          </div>`}

        <!-- টাকার হিসাব (অনুমোদন থাকলে) -->
        ${_u ? `
          <div class="kv" style="margin-top:10px">
            <span>মোট টাকা</span>
            <strong>${money(o[_0[91]], _p)}</strong>
          </div>
          <div class="kv">
            <span>অগ্রিম পরিশোধ</span>
            <strong class="amount pos">${money(o[_0[93]] || 468693 ^ 468693, _p)}</strong>
          </div>
          <div class="kv total">
            <span>বাকি টাকা</span>
            <strong class="${_v > (308622 ^ 308622) ? _0[108][_0[2]](_0[3])[_0[4]]()[_0[5]](_0[3]) : _0[109][_0[2]](_0[3])[_0[4]]()[_0[5]](_0[3])}">${money(_v, _p)}</strong>
          </div>` : _0[3]}

        <!-- যোগাযোগ বাটন -->
        ${appSettings[_0[78]] ? `
          <div style="margin-top:14px;display:flex;gap:8px">
            <a class="btn btn-soft btn-block" href="tel:${esc(appSettings[_0[78]])}">
              📞 দোকানে কল করুন
            </a>
          </div>` : _0[3]}
      </div>`;
  })[_0[5]](_0[3]);
  _23 = (359986 ^ 359991) + (986072 ^ 986065);
  resultBox[_0[24]] = `
    <div style="margin-top:18px">
      <div style="font-size:14px;font-weight:600;margin-bottom:6px">
        পাওয়া গেছে: ${toBn(orders[_0[61]])} টি অর্ডার
      </div>
      ${_q}
    </div>`;
}
init()[_0[110]](e => console[_0[50]](e));