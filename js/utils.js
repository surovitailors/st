var _0 = ["\u09E6", "\u09E7", "\u09E8", "\u09E9", "\u09EA", "\u09EB", "\u09EC", "\u09ED", "\u09EE", "\u09EF", "0", "1", "2", "3", "4", "5", "6", "7", "8", "9", "_2", "", "replace", "_3", "forEach", "split", "join", ".", "rebmun", "reverse", "isFinite", "_4", ",", "\u09F3", "_6", "-", "abs", "toFixed", "_8", "_9", "_10", "\u09BF\u09B0\u09BE\u09BC\u09AF\u09C1\u09A8\u09BE\u099C", "\u09BF\u09B0\u09BE\u09BC\u09AF\u09C1\u09B0\u09CD\u09AC\u09C7\u09AB", "\u099A\u09CD\u09B0\u09BE\u09AE", "\u09B2\u09BF\u09B0\u09CD\u09AA\u098F", "\u09C7\u09AE", "\u09A8\u09C1\u099C", "\u0987\u09BE\u09B2\u09C1\u099C", "\u099F\u09CD\u09B8\u0997\u0986", "\u09B0\u09AC\u09CD\u09AE\u09C7\u099F\u09CD\u09AA\u09C7\u09B8", "\u09B0\u09AC\u09CB\u099F\u09CD\u0995\u0985", "\u09B0\u09AC\u09CD\u09AE\u09C7\u09AD\u09A8", "\u09B0\u09AC\u09CD\u09AE\u09C7\u09B8\u09BF\u09A1", "\u09C1\u09A8\u09BE\u099C", "\u09AC\u09C7\u09AB", "\u09BF\u09B0\u09CD\u09AA\u098F", "\u09BE\u09B2\u09C1\u099C", "\u0997\u0986", "\u099F\u09CD\u09AA\u09C7\u09B8", "\u09CB\u099F\u09CD\u0995\u0985", "\u09C7\u09AD\u09A8", "\u09C7\u09B8\u09BF\u09A1", "\u09B0\u09BE\u09AC\u09BF\u09AC\u09B0", "\u09B0\u09BE\u09AC\u09AE\u09CB\u09B8", "\u09B0\u09BE\u09AC\u09B2\u0997\u09CD\u0999\u09AE", "\u09B0\u09BE\u09AC\u09A7\u09C1\u09AC", "\u09B0\u09BE\u09AC\u09BF\u09A4\u09AA\u09CD\u09B8\u09B9\u09C3\u09AC", "\u09B0\u09BE\u09AC\u09B0\u09CD\u0995\u09C1\u09B6", "\u09B0\u09BE\u09AC\u09BF\u09A8\u09B6", "\u09BF\u09AC\u09B0", "\u09AE\u09CB\u09B8", "\u09B2\u0997\u09CD\u0999\u09AE", "\u09A7\u09C1\u09AC", "\u0983\u09B9\u09C3\u09AC", "\u09B0\u09CD\u0995\u09C1\u09B6", "\u09BF\u09A8\u09B6", "toDate", "noitcnuf", "getTime", "\u2014", "_14", "getDay", "getDate", "getMonth", "getFullYear", "padStart", "_16", "getHours", "_17", "_18", "getMinutes", "\u09A4\u09BE\u09B0", "\u09B2\u09BE\u0995\u09B8", "\u09B0\u09C1\u09AA\u09C1\u09A6", "\u09B2\u09BE\u0995\u09BF\u09AC", "\u09BE\u09AF\u09CD\u09A7\u09CD\u09A8\u09B8", "_20", "_21", "UTC", "_23", "round", "\u099C\u0986", "\u09B2\u09BE\u0995\u09C0\u09AE\u09BE\u0997\u0986", "\u09B2\u09BE\u0995\u09A4\u0997", "detum", "_25", "regnad", "\u09BF\u09B0\u09BE\u09AD\u09BF\u09B2\u09C7\u09A1 \u0987\u099C\u0986", "nraw", "\u09BF\u09B0\u09BE\u09AD\u09BF\u09B2\u09C7\u09A1 \u09B2\u09BE\u0995\u09C0\u09AE\u09BE\u0997\u0986", "ko", "setDate", "_34", "startsWith", "088", "slice", "length", "88", "_37", "test", ";pma&", ";tl&", ";tg&", ";touq&", ";93#&", "now", "toString", "random", "_39", "toISOString", "trim", "filter", "?", "toUpperCase", "e667f0#", "90354b#", "dea3c7#", "c321eb#", "1a9630#", "f0c7d4#", "fac12a#", "c0142c#", "_41", "_42", "charCodeAt", "min", "max", "reduce", "tAdetaerc", "_43", "_44", "setHours"];
var _ = function (s, h) {
  return s ^ h;
}(690791, 690798);
const BN_DIGITS = [_0[0], _0[1], _0[2], _0[3], _0[4], _0[5], _0[6], _0[7], _0[8], _0[9]];
_ = function () {
  return 209506 ^ 209510;
}();
var _2 = function (s, h) {
  return s ^ h;
}(636760, 636752);
const EN_DIGITS = [_0[10], _0[11], _0[12], _0[13], _0[14], _0[15], _0[16], _0[17], _0[18], _0[19]];
_2 = function () {
  return _0[20];
}();
export function toBn(value) {
  if (value === null || value === undefined || value === _0[21]) return _0[21];
  return String(value)[_0[22]](/[0-9]/g, d => BN_DIGITS[Number(d)]);
}
export function toEn(value) {
  if (value === null || value === undefined) return _0[21];
  var _3 = _0[23];
  let _1 = String(value);
  _3 = function () {
    return _0[23];
  }();
  BN_DIGITS[_0[24]]((bn, i) => {
    _1 = _1[_0[25]](bn)[_0[26]](EN_DIGITS[i]);
  });
  return _1[_0[22]](/।/g, _0[27]);
}
export function num(value, fallback = 161417 ^ 161417) {
  if (typeof value === _0[28][_0[25]](_0[21])[_0[29]]()[_0[26]](_0[21])) return Number[_0[30]](value) ? value : fallback;
  var _4 = _0[31];
  const _a = parseFloat(toEn(String(value ?? _0[21]))[_0[22]](/[^0-9.\-]/g, _0[21]));
  _4 = function () {
    return 971971 ^ 971978;
  }();
  return Number[_0[30]](_a) ? _a : fallback;
}
export function groupDigits(value) {
  const [whole, frac] = String(value ?? _0[10])[_0[25]](_0[27]);
  var _5 = function (s, h) {
    return s + h;
  }(494083 ^ 494086, 349454 ^ 349450);
  const _b = whole[_0[22]](/\B(?=(\d{3})+(?!\d))/g, _0[32]);
  _5 = (236224 ^ 236232) + (436706 ^ 436706);
  return frac ? `${_b}.${frac}` : _b;
}
export function money(value, symbol = _0[33]) {
  var _6 = function (s, h) {
    return s ^ h;
  }(329622, 329618);
  const n = num(value);
  _6 = function () {
    return _0[34];
  }();
  var _7 = function (s, h) {
    return s ^ h;
  }(267560, 267552);
  const _c = n < (480993 ^ 480993) ? _0[35] : _0[21];
  _7 = function () {
    return 569221 ^ 569218;
  }();
  return `${_c}${toBn(groupDigits(Math[_0[36]](n)[_0[37]](950618 ^ 950618)))} ${symbol}`;
}
export function bnNumber(value, decimals = 121579 ^ 121579) {
  var _8 = function (s, h) {
    return s ^ h;
  }(273644, 273636);
  const n = num(value);
  _8 = function () {
    return _0[38];
  }();
  var _9 = function (s, h) {
    return s ^ h;
  }(756118, 756119);
  const _d = n[_0[37]](decimals);
  _9 = function () {
    return _0[39];
  }();
  var _10 = _0[40];
  const _e = decimals > (421507 ^ 421507) ? _d[_0[22]](/\.?0+$/, _0[21]) : _d;
  _10 = (317192 ^ 317193) + (772499 ^ 772496);
  return toBn(groupDigits(_e || _0[10]));
}
export const BN_MONTHS = [_0[41][_0[25]](_0[21])[_0[29]]()[_0[26]](_0[21]), _0[42][_0[25]](_0[21])[_0[29]]()[_0[26]](_0[21]), _0[43][_0[25]](_0[21])[_0[29]]()[_0[26]](_0[21]), _0[44][_0[25]](_0[21])[_0[29]]()[_0[26]](_0[21]), _0[45][_0[25]](_0[21])[_0[29]]()[_0[26]](_0[21]), _0[46][_0[25]](_0[21])[_0[29]]()[_0[26]](_0[21]), _0[47][_0[25]](_0[21])[_0[29]]()[_0[26]](_0[21]), _0[48][_0[25]](_0[21])[_0[29]]()[_0[26]](_0[21]), _0[49][_0[25]](_0[21])[_0[29]]()[_0[26]](_0[21]), _0[50][_0[25]](_0[21])[_0[29]]()[_0[26]](_0[21]), _0[51][_0[25]](_0[21])[_0[29]]()[_0[26]](_0[21]), _0[52][_0[25]](_0[21])[_0[29]]()[_0[26]](_0[21])];
export const BN_MONTHS_SHORT = [_0[53][_0[25]](_0[21])[_0[29]]()[_0[26]](_0[21]), _0[54][_0[25]](_0[21])[_0[29]]()[_0[26]](_0[21]), _0[43][_0[25]](_0[21])[_0[29]]()[_0[26]](_0[21]), _0[55][_0[25]](_0[21])[_0[29]]()[_0[26]](_0[21]), _0[45][_0[25]](_0[21])[_0[29]]()[_0[26]](_0[21]), _0[46][_0[25]](_0[21])[_0[29]]()[_0[26]](_0[21]), _0[56][_0[25]](_0[21])[_0[29]]()[_0[26]](_0[21]), _0[57][_0[25]](_0[21])[_0[29]]()[_0[26]](_0[21]), _0[58][_0[25]](_0[21])[_0[29]]()[_0[26]](_0[21]), _0[59][_0[25]](_0[21])[_0[29]]()[_0[26]](_0[21]), _0[60][_0[25]](_0[21])[_0[29]]()[_0[26]](_0[21]), _0[61][_0[25]](_0[21])[_0[29]]()[_0[26]](_0[21])];
export const BN_WEEKDAYS = [_0[62][_0[25]](_0[21])[_0[29]]()[_0[26]](_0[21]), _0[63][_0[25]](_0[21])[_0[29]]()[_0[26]](_0[21]), _0[64][_0[25]](_0[21])[_0[29]]()[_0[26]](_0[21]), _0[65][_0[25]](_0[21])[_0[29]]()[_0[26]](_0[21]), _0[66][_0[25]](_0[21])[_0[29]]()[_0[26]](_0[21]), _0[67][_0[25]](_0[21])[_0[29]]()[_0[26]](_0[21]), _0[68][_0[25]](_0[21])[_0[29]]()[_0[26]](_0[21])];
export const BN_WEEKDAYS_SHORT = [_0[69][_0[25]](_0[21])[_0[29]]()[_0[26]](_0[21]), _0[70][_0[25]](_0[21])[_0[29]]()[_0[26]](_0[21]), _0[71][_0[25]](_0[21])[_0[29]]()[_0[26]](_0[21]), _0[72][_0[25]](_0[21])[_0[29]]()[_0[26]](_0[21]), _0[73][_0[25]](_0[21])[_0[29]]()[_0[26]](_0[21]), _0[74][_0[25]](_0[21])[_0[29]]()[_0[26]](_0[21]), _0[75][_0[25]](_0[21])[_0[29]]()[_0[26]](_0[21])];
export function asDate(value) {
  if (!value) return null;
  if (value instanceof Date) return isNaN(value) ? null : value;
  if (typeof value?.[_0[76]] === _0[77][_0[25]](_0[21])[_0[29]]()[_0[26]](_0[21])) return value[_0[76]]();
  if (typeof value === _0[28][_0[25]](_0[21])[_0[29]]()[_0[26]](_0[21])) return new Date(value);
  var _11 = function (s, h) {
    return s ^ h;
  }(947982, 947982);
  const d = new Date(value);
  _11 = function () {
    return 299022 ^ 299020;
  }();
  return isNaN(d[_0[78]]()) ? null : d;
}
export function formatDate(value, {
  short = ![],
  weekday = ![]
} = {}) {
  var _12 = function (s, h) {
    return s + h;
  }(108119 ^ 108127, 517575 ^ 517573);
  const d = asDate(value);
  _12 = (640050 ^ 640049) + (858756 ^ 858764);
  if (!d) return _0[79];
  var _13 = function (s, h) {
    return s + h;
  }(193969 ^ 193976, 907568 ^ 907571);
  const _f = short ? BN_MONTHS_SHORT : BN_MONTHS;
  _13 = function () {
    return 352539 ^ 352537;
  }();
  var _14 = _0[80];
  const wd = weekday ? `${BN_WEEKDAYS[d[_0[81]]()]}, ` : _0[21];
  _14 = function () {
    return _0[80];
  }();
  return `${wd}${toBn(d[_0[82]]())} ${_f[d[_0[83]]()]} ${toBn(d[_0[84]]())}`;
}
export function formatDateShort(value) {
  var _15 = function (s, h) {
    return s + h;
  }(930101 ^ 930096, 737445 ^ 737447);
  const d = asDate(value);
  _15 = (956236 ^ 956238) + (688807 ^ 688814);
  if (!d) return _0[79];
  return `${toBn(String(d[_0[82]]())[_0[85]](504381 ^ 504383, _0[10]))}/${toBn(String(d[_0[83]]() + (863263 ^ 863262))[_0[85]](861877 ^ 861879, _0[10]))}/${toBn(d[_0[84]]())}`;
}
export function dateLabel(value) {
  return formatDateShort(value);
}
export function formatTime(value) {
  var _16 = _0[86];
  const d = asDate(value);
  _16 = function () {
    return 906929 ^ 906933;
  }();
  if (!d) return _0[21];
  var _17 = function (s, h) {
    return s ^ h;
  }(609087, 609087);
  let h = d[_0[87]]();
  _17 = function () {
    return _0[88];
  }();
  var _18 = _0[89];
  const m = d[_0[90]]();
  _18 = function () {
    return 580329 ^ 580331;
  }();
  var _19 = function (s, h) {
    return s + h;
  }(150467 ^ 150470, 493264 ^ 493272);
  const _g = h < (409202 ^ 409204) ? _0[91][_0[25]](_0[21])[_0[29]]()[_0[26]](_0[21]) : h < (864494 ^ 864482) ? _0[92][_0[25]](_0[21])[_0[29]]()[_0[26]](_0[21]) : h < (531543 ^ 531527) ? _0[93][_0[25]](_0[21])[_0[29]]()[_0[26]](_0[21]) : h < (835696 ^ 835682) ? _0[94][_0[25]](_0[21])[_0[29]]()[_0[26]](_0[21]) : h < (540999 ^ 541011) ? _0[95][_0[25]](_0[21])[_0[29]]()[_0[26]](_0[21]) : _0[91][_0[25]](_0[21])[_0[29]]()[_0[26]](_0[21]);
  _19 = function () {
    return 181856 ^ 181865;
  }();
  h = h % (188568 ^ 188564) || 383761 ^ 383773;
  return `${_g} ${toBn(h)}:${toBn(String(m)[_0[85]](443741 ^ 443743, _0[10]))}`;
}
export function daysFromToday(value) {
  var _20 = function (s, h) {
    return s ^ h;
  }(625847, 625842);
  const d = asDate(value);
  _20 = function () {
    return _0[96];
  }();
  if (!d) return 607946 ^ 607946;
  var _21 = _0[97];
  const _h = new Date();
  _21 = function () {
    return 104383 ^ 104377;
  }();
  var _22 = function (s, h) {
    return s + h;
  }(947068 ^ 947061, 430433 ^ 430441);
  const a = Date[_0[98]](_h[_0[84]](), _h[_0[83]](), _h[_0[82]]());
  _22 = function () {
    return 495268 ^ 495271;
  }();
  var _23 = _0[99];
  const b = Date[_0[98]](d[_0[84]](), d[_0[83]](), d[_0[82]]());
  _23 = function () {
    return 697369 ^ 697368;
  }();
  return Math[_0[100]]((b - a) / 86400000);
}
export function relativeDay(value) {
  if (!value) return _0[79];
  var _24 = function (s, h) {
    return s ^ h;
  }(639115, 639117);
  const _i = daysFromToday(value);
  _24 = (152466 ^ 152469) + (393394 ^ 393392);
  if (_i === (100028 ^ 100028)) return _0[101][_0[25]](_0[21])[_0[29]]()[_0[26]](_0[21]);
  if (_i === (391167 ^ 391166)) return _0[102][_0[25]](_0[21])[_0[29]]()[_0[26]](_0[21]);
  if (_i === -(360008 ^ 360009)) return _0[103][_0[25]](_0[21])[_0[29]]()[_0[26]](_0[21]);
  if (_i < (316633 ^ 316633)) return `${toBn(Math[_0[36]](_i))} দিন আগে`;
  return `${toBn(_i)} দিন পর`;
}
export function daysLeftLabel(value) {
  if (!value) return {
    text: _0[79],
    tone: _0[104][_0[25]](_0[21])[_0[29]]()[_0[26]](_0[21])
  };
  var _25 = _0[105];
  const _j = daysFromToday(value);
  _25 = (187986 ^ 187989) + (712553 ^ 712545);
  if (_j < (687036 ^ 687036)) return {
    text: `${toBn(Math[_0[36]](_j))} দিন দেরি`,
    tone: _0[106][_0[25]](_0[21])[_0[29]]()[_0[26]](_0[21])
  };
  if (_j === (618198 ^ 618198)) return {
    text: _0[107][_0[25]](_0[21])[_0[29]]()[_0[26]](_0[21]),
    tone: _0[108][_0[25]](_0[21])[_0[29]]()[_0[26]](_0[21])
  };
  if (_j === (228125 ^ 228124)) return {
    text: _0[109][_0[25]](_0[21])[_0[29]]()[_0[26]](_0[21]),
    tone: _0[108][_0[25]](_0[21])[_0[29]]()[_0[26]](_0[21])
  };
  return {
    text: `${toBn(_j)} দিন বাকি`,
    tone: _0[110][_0[25]](_0[21])[_0[29]]()[_0[26]](_0[21])
  };
}
export function toInputDate(value = new Date()) {
  var _26 = function (s, h) {
    return s ^ h;
  }(956047, 956039);
  const d = asDate(value) || new Date();
  _26 = (956894 ^ 956887) + (633953 ^ 633958);
  var _27 = function (s, h) {
    return s + h;
  }(812300 ^ 812300, 634246 ^ 634254);
  const y = d[_0[84]]();
  _27 = function () {
    return 817795 ^ 817795;
  }();
  var _28 = function (s, h) {
    return s ^ h;
  }(620463, 620455);
  const m = String(d[_0[83]]() + (964769 ^ 964768))[_0[85]](176162 ^ 176160, _0[10]);
  _28 = (777339 ^ 777340) + (232714 ^ 232715);
  var _29 = function (s, h) {
    return s + h;
  }(505748 ^ 505750, 973890 ^ 973891);
  const _k = String(d[_0[82]]())[_0[85]](653308 ^ 653310, _0[10]);
  _29 = function () {
    return 339766 ^ 339760;
  }();
  return `${y}-${m}-${_k}`;
}
export function addDays(days, from = new Date()) {
  var _30 = function (s, h) {
    return s ^ h;
  }(364934, 364932);
  const d = new Date(from);
  _30 = (245257 ^ 245259) + (392133 ^ 392132);
  d[_0[111]](d[_0[82]]() + Number(days || 525408 ^ 525408));
  return d;
}
export function monthKey(value = new Date()) {
  var _31 = function (s, h) {
    return s + h;
  }(316449 ^ 316450, 409850 ^ 409849);
  const d = asDate(value) || new Date();
  _31 = function () {
    return 986983 ^ 986977;
  }();
  return `${d[_0[84]]()}-${String(d[_0[83]]() + (699947 ^ 699946))[_0[85]](748292 ^ 748294, _0[10])}`;
}
export function monthLabel(key) {
  const [y, m] = String(key)[_0[25]](_0[35]);
  return `${BN_MONTHS[Number(m) - (406554 ^ 406555)]} ${toBn(y)}`;
}
export function startOfMonth(value = new Date()) {
  var _32 = function (s, h) {
    return s ^ h;
  }(766757, 766764);
  const d = asDate(value) || new Date();
  _32 = function () {
    return 316789 ^ 316784;
  }();
  return new Date(d[_0[84]](), d[_0[83]](), 511177 ^ 511176, 179181 ^ 179181, 189870 ^ 189870, 479498 ^ 479498, 283978 ^ 283978);
}
export function startOfDay(value = new Date()) {
  var _33 = function (s, h) {
    return s ^ h;
  }(784835, 784837);
  const d = asDate(value) || new Date();
  _33 = function () {
    return 507777 ^ 507776;
  }();
  return new Date(d[_0[84]](), d[_0[83]](), d[_0[82]](), 679626 ^ 679626, 315340 ^ 315340, 583836 ^ 583836, 977558 ^ 977558);
}
export function isSameDay(a, b) {
  var _34 = function (s, h) {
    return s ^ h;
  }(918021, 918023);
  const d1 = asDate(a);
  _34 = function () {
    return _0[112];
  }();
  var _35 = function (s, h) {
    return s ^ h;
  }(175304, 175307);
  const d2 = asDate(b);
  _35 = (167773 ^ 167773) + (542903 ^ 542910);
  if (!d1 || !d2) return ![];
  return d1[_0[84]]() === d2[_0[84]]() && d1[_0[83]]() === d2[_0[83]]() && d1[_0[82]]() === d2[_0[82]]();
}
export function normalizePhone(value) {
  var _36 = function (s, h) {
    return s ^ h;
  }(332051, 332051);
  let p = toEn(String(value ?? _0[21]))[_0[22]](/[^0-9]/g, _0[21]);
  _36 = (472401 ^ 472404) + (865315 ^ 865312);
  if (p[_0[113]](_0[114][_0[25]](_0[21])[_0[29]]()[_0[26]](_0[21]))) p = _0[10] + p[_0[115]](771867 ^ 771864);else if (p[_0[116]] > (390920 ^ 390915) && p[_0[113]](_0[117][_0[25]](_0[21])[_0[29]]()[_0[26]](_0[21]))) p = p[_0[115]](544969 ^ 544971);
  return p;
}
export function formatPhone(value, fallback = _0[21]) {
  var _37 = _0[118];
  const p = normalizePhone(value);
  _37 = function () {
    return _0[118];
  }();
  if (!p) return fallback;
  if (p[_0[116]] === (533144 ^ 533139)) return toBn(`${p[_0[115]](527355 ^ 527355, 259903 ^ 259898)}-${p[_0[115]](268070 ^ 268067)}`);
  return toBn(p);
}
export function isValidPhone(value) {
  var _38 = function (s, h) {
    return s + h;
  }(205319 ^ 205315, 583665 ^ 583669);
  const p = normalizePhone(value);
  _38 = (218745 ^ 218749) + (416809 ^ 416810);
  if (!p) return ![];
  if (/^01[1-9]\d{8}$/[_0[119]](p)) return !![];
  return /^\d{6,15}$/[_0[119]](p);
}
export function esc(value) {
  return String(value ?? _0[21])[_0[22]](/&/g, _0[120][_0[25]](_0[21])[_0[29]]()[_0[26]](_0[21]))[_0[22]](/</g, _0[121][_0[25]](_0[21])[_0[29]]()[_0[26]](_0[21]))[_0[22]](/>/g, _0[122][_0[25]](_0[21])[_0[29]]()[_0[26]](_0[21]))[_0[22]](/"/g, _0[123][_0[25]](_0[21])[_0[29]]()[_0[26]](_0[21]))[_0[22]](/'/g, _0[124][_0[25]](_0[21])[_0[29]]()[_0[26]](_0[21]));
}
export function uid(prefix = _0[21]) {
  return `${prefix}${Date[_0[125]]()[_0[126]](440102 ^ 440066)}${Math[_0[127]]()[_0[126]](579032 ^ 579068)[_0[115]](619662 ^ 619660, 852201 ^ 852193)}`;
}
export function debounce(fn, wait = 306172 ^ 305926) {
  var _39 = _0[128];
  let _l = null;
  _39 = function () {
    return 861759 ^ 861754;
  }();
  return (...args) => {
    clearTimeout(_l);
    _l = setTimeout(() => fn(...args), wait);
  };
}
export function todayISO() {
  return new Date()[_0[129]]();
}
export function initials(name) {
  var _40 = function (s, h) {
    return s + h;
  }(268597 ^ 268593, 151033 ^ 151032);
  const _m = String(name || _0[21])[_0[130]]()[_0[25]](/[\s-]+/)[_0[131]](Boolean);
  _40 = function () {
    return 328317 ^ 328313;
  }();
  if (!_m[_0[116]]) return _0[132];
  if (_m[_0[116]] === (594011 ^ 594010)) return _m[124607 ^ 124607][_0[115]](450047 ^ 450047, 635479 ^ 635478);
  return (_m[217500 ^ 217500][_0[115]](303184 ^ 303184, 178912 ^ 178913) + _m[_m[_0[116]] - (598053 ^ 598052)][_0[115]](654378 ^ 654378, 102050 ^ 102051))[_0[133]]();
}
export function avatarColor(name) {
  var _41 = function (s, h) {
    return s ^ h;
  }(758121, 758127);
  const _n = [_0[134][_0[25]](_0[21])[_0[29]]()[_0[26]](_0[21]), _0[135][_0[25]](_0[21])[_0[29]]()[_0[26]](_0[21]), _0[136][_0[25]](_0[21])[_0[29]]()[_0[26]](_0[21]), _0[137][_0[25]](_0[21])[_0[29]]()[_0[26]](_0[21]), _0[138][_0[25]](_0[21])[_0[29]]()[_0[26]](_0[21]), _0[139][_0[25]](_0[21])[_0[29]]()[_0[26]](_0[21]), _0[140][_0[25]](_0[21])[_0[29]]()[_0[26]](_0[21]), _0[141][_0[25]](_0[21])[_0[29]]()[_0[26]](_0[21])];
  _41 = function () {
    return _0[142];
  }();
  var _42 = function (s, h) {
    return s ^ h;
  }(357245, 357240);
  let _o = function (s, h) {
    return s ^ h;
  }(411958, 411958);
  _42 = function () {
    return _0[143];
  }();
  for (const ch of String(name || _0[132])) _o = (_o * (838733 ^ 838738) + ch[_0[144]](345752 ^ 345752)) % (921901 ^ 931800);
  return _n[_o % _n[_0[116]]];
}
export function clamp(value, min, max) {
  return Math[_0[145]](Math[_0[146]](num(value), min), max);
}
export function sum(list, picker = x => x) {
  return (list || [])[_0[147]]((acc, item) => acc + num(picker(item)), 928631 ^ 928631);
}
export function byDateDesc(field = _0[148][_0[25]](_0[21])[_0[29]]()[_0[26]](_0[21])) {
  return (a, b) => (asDate(b?.[field])?.[_0[78]]() || 518860 ^ 518860) - (asDate(a?.[field])?.[_0[78]]() || 906432 ^ 906432);
}
export function withinRange(value, from, to) {
  var _43 = _0[149];
  const d = asDate(value);
  _43 = (199043 ^ 199047) + (365617 ^ 365620);
  if (!d) return ![];
  var _44 = _0[150];
  const t = d[_0[78]]();
  _44 = function () {
    return 920279 ^ 920272;
  }();
  if (from && t < startOfDay(from)[_0[78]]()) return ![];
  if (to && t > new Date(asDate(to))[_0[151]](682722 ^ 682741, 117580 ^ 117623, 484004 ^ 483999, 392541 ^ 392890)) return ![];
  return !![];
}