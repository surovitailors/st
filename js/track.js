var _0 = ["getElementById", "mroFkcart", "split", "", "reverse", "join", "_", "enohp", "tluseRkcart", "emaNpohs", "dleiFenohp", "_5", "shopName", "textContent", "_7", "querySelector", "ogol. daeHkcart#", "shopLogo", "style", "background", "ffffff#", "padding", "xp3", "innerHTML", "\u09CB\u0997\u09CB\u09B2", "themeColor", "test", "documentElement", "setProperty", "yramirp--", "_8", "daeHkcart", "title", "\u09AA\u09B6 \u09B8\u09CD\u09B0\u09BE\u09B2\u0987\u09C7\u099F", "location", "search", "_10", "get", "value", "addEventListener", "timbus", "preventDefault", "trim", "_11", "classList", "remove", "rorre-sah", "add", "focus", "error", ":rorre gnikcarT", "message", "\u09C7\u099B\u09C7\u09BC\u09AF\u09B9 \u09B2\u09C1\u09AD \u09C1\u099B\u09BF\u0995", "_14", "_15", "esaberif", "_16", "list", "gnikcarTcilbup", "customerPhone", "push", "warn", ":rorre hctef gnikcarTcilbup erotseriF", "length", "key", "startsWith", ".gnikcart.roliat", "parse", "getItem", "}{", "some", "orderNo", "items", "replace", "sredro", "_19", "sort", "orderDate", "createdAt", "shopPhone", "_20", "filter", "id", "dellecnac", "currency", "\u09F3", "_22", "map", "findIndex", "status", "find", "deliveryDate", "trackShowAmount", "total", "max", "advance", "\u0995\u09BE\u09B6\u09CB\u09AA", "quantity", "customerName", "\u2014", "regnad-llip", "ydaer", "ko-llip", "dereviled", "laet-llip", "nraw-llip", "icon", "label", "enod", "tnerruc", "gen tnuoma", "sop tnuoma", "catch"];
import { loadSettings, mode } from '\u002e\u002f\u0073\u0074\u006f\u0072\u0065\u002e\u006a\u0073';
import { localDb } from '\u002e\u002f\u0064\u0062\u002d\u006c\u006f\u0063\u0061\u006c\u002e\u006a\u0073';
import { firebaseDb, initFirebase } from '\u002e\u002f\u0064\u0062\u002d\u0066\u0069\u0072\u0065\u0062\u0061\u0073\u0065\u002e\u006a\u0073';
import { ORDER_STATUSES } from '\u002e\u002f\u0063\u006f\u006e\u0066\u0069\u0067\u002e\u006a\u0073';
import { toBn, esc, money, formatDate, formatTime, normalizePhone, isValidPhone, formatPhone, daysLeftLabel, num } from '\u002e\u002f\u0075\u0074\u0069\u006c\u0073\u002e\u006a\u0073';
import { toast } from '\u002e\u002f\u0075\u0069\u002e\u006a\u0073';
var _ = function (s, h) {
  return s ^ h;
}(634897, 634902);
const form = document[_0[0]](_0[1][_0[2]](_0[3])[_0[4]]()[_0[5]](_0[3]));
_ = function () {
  return _0[6];
}();
var _2 = function (s, h) {
  return s ^ h;
}(992451, 992449);
const phoneInput = document[_0[0]](_0[7][_0[2]](_0[3])[_0[4]]()[_0[5]](_0[3]));
_2 = function () {
  return 446481 ^ 446487;
}();
var _3 = function (s, h) {
  return s + h;
}(556120 ^ 556122, 818827 ^ 818824);
const resultBox = document[_0[0]](_0[8][_0[2]](_0[3])[_0[4]]()[_0[5]](_0[3]));
_3 = function () {
  return 516161 ^ 516167;
}();
var _4 = function (s, h) {
  return s + h;
}(718670 ^ 718664, 435348 ^ 435356);
const shopNameEl = document[_0[0]](_0[9][_0[2]](_0[3])[_0[4]]()[_0[5]](_0[3]));
_4 = function () {
  return 249884 ^ 249884;
}();
var _5 = function (s, h) {
  return s ^ h;
}(612450, 612451);
const phoneField = document[_0[0]](_0[10][_0[2]](_0[3])[_0[4]]()[_0[5]](_0[3]));
_5 = function () {
  return _0[11];
}();
var _6 = function (s, h) {
  return s ^ h;
}(436546, 436551);
let appSettings = null;
_6 = (670838 ^ 670835) + (887437 ^ 887438);
async function init() {
  appSettings = await loadSettings();
  if (shopNameEl && appSettings[_0[12]]) {
    shopNameEl[_0[13]] = appSettings[_0[12]];
  }
  var _7 = _0[14];
  const _1 = document[_0[15]](_0[16][_0[2]](_0[3])[_0[4]]()[_0[5]](_0[3]));
  _7 = function () {
    return 300541 ^ 300541;
  }();
  if (_1 && appSettings[_0[17]]) {
    _1[_0[18]][_0[19]] = _0[20][_0[2]](_0[3])[_0[4]]()[_0[5]](_0[3]);
    _1[_0[18]][_0[21]] = _0[22][_0[2]](_0[3])[_0[4]]()[_0[5]](_0[3]);
    _1[_0[23]] = `<img src="${esc(appSettings[_0[17]])}" alt="${esc(appSettings[_0[12]] || _0[24][_0[2]](_0[3])[_0[4]]()[_0[5]](_0[3]))}" style="width:100%;height:100%;object-fit:cover;border-radius:13px;display:block" />`;
  }
  if (appSettings[_0[25]] && /^#[0-9a-fA-F]{6}$/[_0[26]](appSettings[_0[25]])) {
    document[_0[27]][_0[18]][_0[28]](_0[29][_0[2]](_0[3])[_0[4]]()[_0[5]](_0[3]), appSettings[_0[25]]);
    var _8 = _0[30];
    const _a = document[_0[0]](_0[31][_0[2]](_0[3])[_0[4]]()[_0[5]](_0[3]));
    _8 = function () {
      return _0[30];
    }();
    if (_a) {
      _a[_0[18]][_0[19]] = `linear-gradient(135deg, ${appSettings[_0[25]]}, color-mix(in srgb, ${appSettings[_0[25]]} 72%, #000))`;
    }
  }
  document[_0[32]] = `অর্ডার ট্র্যাকিং — ${appSettings[_0[12]] || _0[33][_0[2]](_0[3])[_0[4]]()[_0[5]](_0[3])}`;
  var _9 = function (s, h) {
    return s + h;
  }(487598 ^ 487598, 984528 ^ 984531);
  const _b = new URLSearchParams(window[_0[34]][_0[35]]);
  _9 = function () {
    return 912089 ^ 912094;
  }();
  var _10 = _0[36];
  const _c = _b[_0[37]](_0[7][_0[2]](_0[3])[_0[4]]()[_0[5]](_0[3]));
  _10 = (185217 ^ 185218) + (117888 ^ 117888);
  if (_c) {
    phoneInput[_0[38]] = formatPhone(_c);
    runTrack(_c);
  }
  form?.[_0[39]](_0[40][_0[2]](_0[3])[_0[4]]()[_0[5]](_0[3]), e => {
    e[_0[41]]();
    var _11 = function (s, h) {
      return s + h;
    }(900396 ^ 900388, 842507 ^ 842510);
    const _d = phoneInput[_0[38]][_0[42]]();
    _11 = function () {
      return _0[43];
    }();
    runTrack(_d);
  });
}
async function runTrack(rawPhone) {
  var _12 = function (s, h) {
    return s ^ h;
  }(400766, 400766);
  const _e = normalizePhone(rawPhone);
  _12 = function () {
    return 841419 ^ 841417;
  }();
  phoneField?.[_0[44]][_0[45]](_0[46][_0[2]](_0[3])[_0[4]]()[_0[5]](_0[3]));
  if (!isValidPhone(_e)) {
    phoneField?.[_0[44]][_0[47]](_0[46][_0[2]](_0[3])[_0[4]]()[_0[5]](_0[3]));
    phoneInput[_0[48]]();
    return;
  }
  resultBox[_0[23]] = `
    <div class="card" style="text-align:center;padding:32px 16px">
      <div class="spinner" style="margin:0 auto 12px"></div>
      <p class="muted">অর্ডার খোঁজা হচ্ছে…</p>
    </div>`;
  try {
    var _13 = function (s, h) {
      return s + h;
    }(198581 ^ 198578, 511737 ^ 511738);
    const _f = await fetchCustomerOrders(_e);
    _13 = function () {
      return 807086 ^ 807081;
    }();
    renderResults(_f, _e);
  } catch (err) {
    console[_0[49]](_0[50][_0[2]](_0[3])[_0[4]]()[_0[5]](_0[3]), err);
    resultBox[_0[23]] = `
      <div class="card banner danger" style="margin-top:14px">
        <span>⚠️</span>
        <div>তথ্য আনতে সমস্যা হয়েছে: ${esc(err?.[_0[51]] || _0[52][_0[2]](_0[3])[_0[4]]()[_0[5]](_0[3]))}</div>
      </div>`;
  }
}
async function fetchCustomerOrders(phone) {
  var _14 = _0[53];
  const _g = normalizePhone(phone);
  _14 = function () {
    return _0[53];
  }();
  var _15 = _0[54];
  const _h = [];
  _15 = function () {
    return 323521 ^ 323520;
  }();
  if (mode === _0[55][_0[2]](_0[3])[_0[4]]()[_0[5]](_0[3])) {
    try {
      await initFirebase();
      var _16 = _0[56];
      const _i = await firebaseDb[_0[57]](_0[58][_0[2]](_0[3])[_0[4]]()[_0[5]](_0[3]));
      _16 = function () {
        return 540756 ^ 540755;
      }();
      for (const _j of _i) {
        if (normalizePhone(_j[_0[59]]) === _g) {
          _h[_0[60]](_j);
        }
      }
    } catch (e) {
      console[_0[61]](_0[62][_0[2]](_0[3])[_0[4]]()[_0[5]](_0[3]), e);
    }
  }
  for (let i = function (s, h) {
    return s ^ h;
  }(148559, 148559); i < localStorage[_0[63]]; i++) {
    var _17 = function (s, h) {
      return s ^ h;
    }(259487, 259486);
    const _k = localStorage[_0[64]](i);
    _17 = function () {
      return 275987 ^ 275994;
    }();
    if (_k && _k[_0[65]](_0[66][_0[2]](_0[3])[_0[4]]()[_0[5]](_0[3]))) {
      try {
        var _18 = function (s, h) {
          return s ^ h;
        }(242166, 242160);
        const _l = JSON[_0[67]](localStorage[_0[68]](_k) || _0[69][_0[2]](_0[3])[_0[4]]()[_0[5]](_0[3]));
        _18 = function () {
          return 188467 ^ 188469;
        }();
        if (normalizePhone(_l[_0[59]]) === _g) {
          if (!_h[_0[70]](r => r[_0[71]] === _l[_0[71]] && r[_0[72]] === _l[_0[72]])) {
            _h[_0[60]]({
              id: _k[_0[73]](_0[66][_0[2]](_0[3])[_0[4]]()[_0[5]](_0[3]), _0[3]),
              ..._l
            });
          }
        }
      } catch {}
    }
  }
  try {
    var _19 = function (s, h) {
      return s ^ h;
    }(640307, 640315);
    const _m = await localDb[_0[57]](_0[74][_0[2]](_0[3])[_0[4]]()[_0[5]](_0[3]));
    _19 = function () {
      return _0[75];
    }();
    for (const _n of _m) {
      if (normalizePhone(_n[_0[59]]) === _g) {
        if (!_h[_0[70]](r => r[_0[71]] === _n[_0[71]])) {
          _h[_0[60]](_n);
        }
      }
    }
  } catch {}
  _h[_0[76]]((a, b) => new Date(b[_0[77]] || b[_0[78]] || 637678 ^ 637678) - new Date(a[_0[77]] || a[_0[78]] || 519936 ^ 519936));
  return _h;
}
function renderResults(orders, phone) {
  if (!orders || orders[_0[63]] === (146484 ^ 146484)) {
    resultBox[_0[23]] = `
      <div class="card" style="text-align:center;padding:36px 16px;margin-top:14px">
        <div style="font-size:38px;margin-bottom:8px">📭</div>
        <h3 style="margin-bottom:6px">কোনো অর্ডার পাওয়া যায়নি</h3>
        <p class="muted tiny" style="max-width:320px;margin:0 auto">
          <strong>${esc(formatPhone(phone))}</strong> নম্বরে এই মুহূর্তে কোনো অর্ডার নেই।
          দয়া করে দোকানে যোগাযোগ করুন।
        </p>
        ${appSettings[_0[79]] ? `
          <div style="margin-top:16px">
            <a class="btn btn-soft btn-sm" href="tel:${esc(appSettings[_0[79]])}">📞 দোকানে কল করুন</a>
          </div>` : _0[3]}
      </div>`;
    return;
  }
  var _20 = _0[80];
  const _o = ORDER_STATUSES[_0[81]](s => s[_0[82]] !== _0[83][_0[2]](_0[3])[_0[4]]()[_0[5]](_0[3]));
  _20 = (475991 ^ 475989) + (689485 ^ 689484);
  var _21 = function (s, h) {
    return s ^ h;
  }(860289, 860296);
  const _p = appSettings[_0[84]] || _0[85];
  _21 = (579268 ^ 579270) + (738861 ^ 738860);
  var _22 = _0[86];
  const _q = orders[_0[87]](o => {
    const _r = _o[_0[88]](s => s[_0[82]] === o[_0[89]]);
    const _s = function (s, h) {
      return s === h;
    }(o[_0[89]], _0[83][_0[2]](_0[3])[_0[4]]()[_0[5]](_0[3]));
    const _t = ORDER_STATUSES[_0[90]](s => s[_0[82]] === o[_0[89]]) || ORDER_STATUSES[429446 ^ 429446];
    const {
      text: deliveryText,
      tone: deliveryTone
    } = o[_0[91]] ? daysLeftLabel(o[_0[91]]) : {
      text: _0[3],
      tone: _0[3]
    };
    const _u = appSettings[_0[92]] !== ![] && o[_0[93]] != null;
    const _v = Math[_0[94]](624957 ^ 624957, num(o[_0[93]]) - num(o[_0[95]]));
    return `
      <div class="card" style="margin-top:14px">
        <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:10px;margin-bottom:10px">
          <div>
            <div style="font-size:17px;font-weight:700;color:var(--primary, #D92338)">
              অর্ডার #${toBn(o[_0[71]] || _0[3])}
            </div>
            <div style="font-size:14px;font-weight:600;margin-top:2px">
              ${esc(o[_0[72]] || _0[96][_0[2]](_0[3])[_0[4]]()[_0[5]](_0[3]))} ${num(o[_0[97]]) > (187966 ^ 187967) ? `(${toBn(o[_0[97]])} পিস)` : _0[3]}
            </div>
            <div class="tiny muted" style="margin-top:2px">
              কাস্টমার: ${esc(o[_0[98]] || _0[99])}
            </div>
          </div>
          <span class="pill ${_s ? _0[100][_0[2]](_0[3])[_0[4]]()[_0[5]](_0[3]) : o[_0[89]] === _0[101][_0[2]](_0[3])[_0[4]]()[_0[5]](_0[3]) ? _0[102][_0[2]](_0[3])[_0[4]]()[_0[5]](_0[3]) : o[_0[89]] === _0[103][_0[2]](_0[3])[_0[4]]()[_0[5]](_0[3]) ? _0[104][_0[2]](_0[3])[_0[4]]()[_0[5]](_0[3]) : _0[105][_0[2]](_0[3])[_0[4]]()[_0[5]](_0[3])}">
            ${_t[_0[106]]} ${esc(_t[_0[107]])}
          </span>
        </div>

        ${o[_0[91]] ? `
          <div style="display:flex;justify-content:space-between;align-items:center;padding:8px 10px;background:#f8fafc;border-radius:10px;margin-bottom:12px">
            <span class="tiny muted">সম্ভাব্য ডেলিভারি:</span>
            <strong style="font-size:13px">${formatDate(o[_0[91]])} (${esc(deliveryText)})</strong>
          </div>` : _0[3]}

        <!-- স্টেপ প্রগ্রেস বার -->
        ${!_s ? `
          <div class="steps" style="margin:14px 0 10px">
            ${_o[_0[87]]((s, idx) => {
      const _w = _r > idx || o[_0[89]] === _0[103][_0[2]](_0[3])[_0[4]]()[_0[5]](_0[3]);
      const _x = _r === idx && o[_0[89]] !== _0[103][_0[2]](_0[3])[_0[4]]()[_0[5]](_0[3]);
      return `
                <div class="step ${_w ? _0[108][_0[2]](_0[3])[_0[4]]()[_0[5]](_0[3]) : _0[3]} ${_x ? _0[109][_0[2]](_0[3])[_0[4]]()[_0[5]](_0[3]) : _0[3]}">
                  <div class="bar"></div>
                  <span class="ico">${s[_0[106]]}</span>
                  <span class="lbl">${esc(s[_0[107]])}</span>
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
            <strong>${money(o[_0[93]], _p)}</strong>
          </div>
          <div class="kv">
            <span>অগ্রিম পরিশোধ</span>
            <strong class="amount pos">${money(o[_0[95]] || 858729 ^ 858729, _p)}</strong>
          </div>
          <div class="kv total">
            <span>বাকি টাকা</span>
            <strong class="${_v > (598689 ^ 598689) ? _0[110][_0[2]](_0[3])[_0[4]]()[_0[5]](_0[3]) : _0[111][_0[2]](_0[3])[_0[4]]()[_0[5]](_0[3])}">${money(_v, _p)}</strong>
          </div>` : _0[3]}

        <!-- যোগাযোগ বাটন -->
        ${appSettings[_0[79]] ? `
          <div style="margin-top:14px;display:flex;gap:8px">
            <a class="btn btn-soft btn-block" href="tel:${esc(appSettings[_0[79]])}">
              📞 দোকানে কল করুন
            </a>
          </div>` : _0[3]}
      </div>`;
  })[_0[5]](_0[3]);
  _22 = function () {
    return 542763 ^ 542763;
  }();
  resultBox[_0[23]] = `
    <div style="margin-top:18px">
      <div style="font-size:14px;font-weight:600;margin-bottom:6px">
        পাওয়া গেছে: ${toBn(orders[_0[63]])} টি অর্ডার
      </div>
      ${_q}
    </div>`;
}
init()[_0[112]](e => console[_0[49]](e));
