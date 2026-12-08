var _0 = ["url", "dirname", "env", "PORT", "_", "on", "atad", "split", "", "reverse", "join", "length", "egral oot daolyaP", "destroy", "push", "dne", "concat", "toString", "8ftu", "_6", "parse", "NOSJ dilavnI", "rorre", "writeHead", "8-FTU=tesrahc ;nosj/noitacilppa", "erots-on", "*", "SNOITPO,TSOP,TEG", "noitazirohtuA,epyT-tnetnoC", "end", "stringify", "TSOP", "_7", "\u0964\u09A8\u09BF\u09A6 LRU \u09C7\u09DF\u0993\u099F\u09C7\u0997 \u0995\u09BF\u09A0\u09B8", "protocol", ":ptth", ":sptth", "\u0964\u09A4\u09BF\u09A6\u09CB\u09AE\u09C1\u09A8\u0985 LRU \u09C7\u09DF\u0993\u099F\u09C7\u0997 sptth \u09BE\u09AC ptth \u09C1\u09A7\u09C1\u09B6", "_8", "toUpperCase", "gnirts", "TEG", "epyT-tnetnoC", "epyt-tnetnoc", "htgneL-tnetnoC", "byteLength", "_11", "_12", "request", "statusCode", "tuoemit", ")tuoemiT( \u09C7\u099B\u09B0\u0995 \u09BF\u09B0\u09C7\u09A6 \u09C7\u09A4\u09BF\u09A6 \u09BE\u09DC\u09BE\u09B8 \u09C7\u09DF\u0993\u099F\u09C7\u0997 \u09A8\u09CB\u09AB", "write", "_13", "8-FTU=tesrahc ;lmth/txet", "8-FTU=tesrahc ;tpircsavaj/noitacilppa", "8-FTU=tesrahc ;ssc/txet", "gnp/egami", "gepj/egami", "fig/egami", "lmx+gvs/egami", "noci-x/egami", "8-FTU=tesrahc ;nosj+tsefinam/noitacilppa", "_14", "createServer", "?", "#", "method", "SNOITPO", "startsWith", "/ipa/", "dnes-sms/ipa/", "\u0964\u09BF\u09A8\u09DF\u09B9 \u09BE\u09DF\u0993\u09C7\u09A6 LRU \u09C7\u09DF\u0993\u099F\u09C7\u0997", "message", "\u0964\u09C7\u099B\u09C7\u09DF\u09B9 \u09A5\u09CD\u09B0\u09AF\u09CD\u09AC \u0997\u09CB\u09AF\u0982\u09B8 \u09C7\u09DF\u0993\u099F\u09C7\u0997", "gnidnep-sms/ipa/", "eueuq-sms/ipa/", "phone", "id", "now", "random", "slice", "recipientName", "category", "lareneg", "simSlot", "toISOString", "findIndex", "unshift", "deriuqer egassem dna enohp", "tseuqer dilavnI", "kca-sms/ipa/", "splice", "/", "lmth.xedni/", "neddibroF 304", "stat", "isFile", "8-FTU=tesrahc ;nialp/txet", " :dnuoF toN 404", "extname", "toLowerCase", "maerts-tetco/noitacilppa", "ehcac-on", "createReadStream", "pipe", "listen", "log"];
import http from '\u006e\u006f\u0064\u0065\u003a\u0068\u0074\u0074\u0070';
import https from '\u006e\u006f\u0064\u0065\u003a\u0068\u0074\u0074\u0070\u0073';
import fs from '\u006e\u006f\u0064\u0065\u003a\u0066\u0073';
import path from '\u006e\u006f\u0064\u0065\u003a\u0070\u0061\u0074\u0068';
import { fileURLToPath } from '\u006e\u006f\u0064\u0065\u003a\u0075\u0072\u006c';
const __filename = fileURLToPath(import.meta[_0[0]]);
const __dirname = path[_0[1]](__filename);
var _ = function (s, h) {
  return s + h;
}(690566 ^ 690563, 199346 ^ 199349);
const PORT = process[_0[2]][_0[3]] || 104517 ^ 103421;
_ = function () {
  return _0[4];
}();
var _2 = function (s, h) {
  return s + h;
}(171010 ^ 171011, 494575 ^ 494566);
const ROOT = __dirname;
_2 = (519894 ^ 519888) + (504729 ^ 504730);
var _3 = function (s, h) {
  return s ^ h;
}(200722, 200726);
const smsPendingQueue = [];
_3 = function () {
  return 151700 ^ 151696;
}();
function readJsonBody(req, limitBytes = (268414 ^ 268670) * (690767 ^ 691791)) {
  return new Promise((resolve, reject) => {
    var _4 = function (s, h) {
      return s ^ h;
    }(800979, 800980);
    const _1 = [];
    _4 = (139107 ^ 139108) + (982137 ^ 982142);
    var _5 = function (s, h) {
      return s + h;
    }(885804 ^ 885807, 118664 ^ 118668);
    let _a = function (s, h) {
      return s ^ h;
    }(770666, 770666);
    _5 = (875369 ^ 875374) + (130309 ^ 130310);
    req[_0[5]](_0[6][_0[7]](_0[8])[_0[9]]()[_0[10]](_0[8]), chunk => {
      _a += chunk[_0[11]];
      if (_a > limitBytes) {
        reject(new Error(_0[12][_0[7]](_0[8])[_0[9]]()[_0[10]](_0[8])));
        req[_0[13]]();
        return;
      }
      _1[_0[14]](chunk);
    });
    req[_0[5]](_0[15][_0[7]](_0[8])[_0[9]]()[_0[10]](_0[8]), () => {
      var _6 = function (s, h) {
        return s ^ h;
      }(890635, 890627);
      const _b = Buffer[_0[16]](_1)[_0[17]](_0[18][_0[7]](_0[8])[_0[9]]()[_0[10]](_0[8]));
      _6 = function () {
        return _0[19];
      }();
      if (!_b) return resolve({});
      try {
        resolve(JSON[_0[20]](_b));
      } catch {
        reject(new Error(_0[21][_0[7]](_0[8])[_0[9]]()[_0[10]](_0[8])));
      }
    });
    req[_0[5]](_0[22][_0[7]](_0[8])[_0[9]]()[_0[10]](_0[8]), reject);
  });
}
function sendJson(res, status, data) {
  res[_0[23]](status, {
    '\u0043\u006f\u006e\u0074\u0065\u006e\u0074\u002d\u0054\u0079\u0070\u0065': _0[24][_0[7]](_0[8])[_0[9]]()[_0[10]](_0[8]),
    '\u0043\u0061\u0063\u0068\u0065\u002d\u0043\u006f\u006e\u0074\u0072\u006f\u006c': _0[25][_0[7]](_0[8])[_0[9]]()[_0[10]](_0[8]),
    '\u0041\u0063\u0063\u0065\u0073\u0073\u002d\u0043\u006f\u006e\u0074\u0072\u006f\u006c\u002d\u0041\u006c\u006c\u006f\u0077\u002d\u004f\u0072\u0069\u0067\u0069\u006e': _0[26],
    '\u0041\u0063\u0063\u0065\u0073\u0073\u002d\u0043\u006f\u006e\u0074\u0072\u006f\u006c\u002d\u0041\u006c\u006c\u006f\u0077\u002d\u004d\u0065\u0074\u0068\u006f\u0064\u0073': _0[27][_0[7]](_0[8])[_0[9]]()[_0[10]](_0[8]),
    '\u0041\u0063\u0063\u0065\u0073\u0073\u002d\u0043\u006f\u006e\u0074\u0072\u006f\u006c\u002d\u0041\u006c\u006c\u006f\u0077\u002d\u0048\u0065\u0061\u0064\u0065\u0072\u0073': _0[28][_0[7]](_0[8])[_0[9]]()[_0[10]](_0[8])
  });
  res[_0[29]](JSON[_0[30]](data));
}
function forwardGatewayRequest({
  url,
  method = _0[31][_0[7]](_0[8])[_0[9]]()[_0[10]](_0[8]),
  headers = {},
  body = null
}) {
  return new Promise((resolve, reject) => {
    var _7 = _0[32];
    let _c;
    _7 = (396708 ^ 396716) + (885291 ^ 885292);
    try {
      _c = new URL(url);
    } catch {
      return reject(new Error(_0[33][_0[7]](_0[8])[_0[9]]()[_0[10]](_0[8])));
    }
    if (_c[_0[34]] !== _0[35][_0[7]](_0[8])[_0[9]]()[_0[10]](_0[8]) && _c[_0[34]] !== _0[36][_0[7]](_0[8])[_0[9]]()[_0[10]](_0[8])) {
      return reject(new Error(_0[37][_0[7]](_0[8])[_0[9]]()[_0[10]](_0[8])));
    }
    var _8 = _0[38];
    const _d = String(method || _0[31][_0[7]](_0[8])[_0[9]]()[_0[10]](_0[8]))[_0[39]]();
    _8 = (835926 ^ 835935) + (239336 ^ 239329);
    var _9 = function (s, h) {
      return s + h;
    }(478021 ^ 478022, 308499 ^ 308503);
    const _e = body == null ? _0[8] : typeof body === _0[40][_0[7]](_0[8])[_0[9]]()[_0[10]](_0[8]) ? body : JSON[_0[30]](body);
    _9 = (342575 ^ 342567) + (179566 ^ 179562);
    var _10 = function (s, h) {
      return s ^ h;
    }(276659, 276660);
    const _f = {
      ...headers
    };
    _10 = function () {
      return 783589 ^ 783587;
    }();
    if (_e && _d !== _0[41][_0[7]](_0[8])[_0[9]]()[_0[10]](_0[8])) {
      if (!_f[_0[42][_0[7]](_0[8])[_0[9]]()[_0[10]](_0[8])] && !_f[_0[43][_0[7]](_0[8])[_0[9]]()[_0[10]](_0[8])]) {
        _f[_0[42][_0[7]](_0[8])[_0[9]]()[_0[10]](_0[8])] = _0[24][_0[7]](_0[8])[_0[9]]()[_0[10]](_0[8]);
      }
      _f[_0[44][_0[7]](_0[8])[_0[9]]()[_0[10]](_0[8])] = Buffer[_0[45]](_e);
    }
    var _11 = function (s, h) {
      return s + h;
    }(759511 ^ 759504, 448622 ^ 448623);
    const _g = _c[_0[34]] === _0[36][_0[7]](_0[8])[_0[9]]()[_0[10]](_0[8]) ? https : http;
    _11 = function () {
      return _0[46];
    }();
    var _12 = _0[47];
    const _h = _g[_0[48]](_c, {
      method: _d,
      headers: _f,
      timeout: 361705 ^ 369657
    }, upRes => {
      const _i = [];
      upRes[_0[5]](_0[6][_0[7]](_0[8])[_0[9]]()[_0[10]](_0[8]), c => _i[_0[14]](c));
      upRes[_0[5]](_0[15][_0[7]](_0[8])[_0[9]]()[_0[10]](_0[8]), () => {
        const _j = Buffer[_0[16]](_i)[_0[17]](_0[18][_0[7]](_0[8])[_0[9]]()[_0[10]](_0[8]));
        resolve({
          status: upRes[_0[49]] || 662680 ^ 662608,
          ok: (upRes[_0[49]] || 186148 ^ 186064) >= (891889 ^ 891705) && (upRes[_0[49]] || 666446 ^ 666298) < (831813 ^ 831593),
          body: _j
        });
      });
    });
    _12 = (950601 ^ 950600) + (215518 ^ 215515);
    _h[_0[5]](_0[50][_0[7]](_0[8])[_0[9]]()[_0[10]](_0[8]), () => {
      _h[_0[13]](new Error(_0[51][_0[7]](_0[8])[_0[9]]()[_0[10]](_0[8])));
    });
    _h[_0[5]](_0[22][_0[7]](_0[8])[_0[9]]()[_0[10]](_0[8]), reject);
    if (_e && _d !== _0[41][_0[7]](_0[8])[_0[9]]()[_0[10]](_0[8])) _h[_0[52]](_e);
    _h[_0[29]]();
  });
}
var _13 = _0[53];
const MIME_TYPES = {
  '\u002e\u0068\u0074\u006d\u006c': _0[54][_0[7]](_0[8])[_0[9]]()[_0[10]](_0[8]),
  '\u002e\u006a\u0073': _0[55][_0[7]](_0[8])[_0[9]]()[_0[10]](_0[8]),
  '\u002e\u0063\u0073\u0073': _0[56][_0[7]](_0[8])[_0[9]]()[_0[10]](_0[8]),
  '\u002e\u006a\u0073\u006f\u006e': _0[24][_0[7]](_0[8])[_0[9]]()[_0[10]](_0[8]),
  '\u002e\u0070\u006e\u0067': _0[57][_0[7]](_0[8])[_0[9]]()[_0[10]](_0[8]),
  '\u002e\u006a\u0070\u0067': _0[58][_0[7]](_0[8])[_0[9]]()[_0[10]](_0[8]),
  '\u002e\u006a\u0070\u0065\u0067': _0[58][_0[7]](_0[8])[_0[9]]()[_0[10]](_0[8]),
  '\u002e\u0067\u0069\u0066': _0[59][_0[7]](_0[8])[_0[9]]()[_0[10]](_0[8]),
  '\u002e\u0073\u0076\u0067': _0[60][_0[7]](_0[8])[_0[9]]()[_0[10]](_0[8]),
  '\u002e\u0069\u0063\u006f': _0[61][_0[7]](_0[8])[_0[9]]()[_0[10]](_0[8]),
  '\u002e\u0077\u0065\u0062\u006d\u0061\u006e\u0069\u0066\u0065\u0073\u0074': _0[62][_0[7]](_0[8])[_0[9]]()[_0[10]](_0[8])
};
_13 = function () {
  return 820678 ^ 820672;
}();
var _14 = _0[63];
const server = http[_0[64]](async (req, res) => {
  let _k = req[_0[0]][_0[7]](_0[65])[934229 ^ 934229][_0[7]](_0[66])[455400 ^ 455400];
  if (req[_0[67]] === _0[68][_0[7]](_0[8])[_0[9]]()[_0[10]](_0[8]) && _k[_0[69]](_0[70][_0[7]](_0[8])[_0[9]]()[_0[10]](_0[8]))) {
    return sendJson(res, 832765 ^ 832561, {});
  }
  if (_k === _0[71][_0[7]](_0[8])[_0[9]]()[_0[10]](_0[8]) && req[_0[67]] === _0[31][_0[7]](_0[8])[_0[9]]()[_0[10]](_0[8])) {
    try {
      const _l = await readJsonBody(req);
      if (!_l?.[_0[0]]) return sendJson(res, 203186 ^ 202786, {
        ok: ![],
        error: _0[72][_0[7]](_0[8])[_0[9]]()[_0[10]](_0[8])
      });
      const _m = await forwardGatewayRequest(_l);
      return sendJson(res, 819976 ^ 820160, _m);
    } catch (err) {
      return sendJson(res, 405172 ^ 405314, {
        ok: ![],
        error: err?.[_0[73]] || _0[74][_0[7]](_0[8])[_0[9]]()[_0[10]](_0[8])
      });
    }
  }
  if (_k === _0[75][_0[7]](_0[8])[_0[9]]()[_0[10]](_0[8]) && req[_0[67]] === _0[41][_0[7]](_0[8])[_0[9]]()[_0[10]](_0[8])) {
    return sendJson(res, 877382 ^ 877454, {
      ok: !![],
      items: smsPendingQueue
    });
  }
  if (_k === _0[76][_0[7]](_0[8])[_0[9]]()[_0[10]](_0[8]) && req[_0[67]] === _0[31][_0[7]](_0[8])[_0[9]]()[_0[10]](_0[8])) {
    try {
      const _n = await readJsonBody(req);
      if (_n?.[_0[77]] && _n?.[_0[73]]) {
        const _o = {
          id: _n[_0[78]] || `smsq_${Date[_0[79]]()}_${Math[_0[80]]()[_0[17]](593897 ^ 593869)[_0[81]](421770 ^ 421768, 477585 ^ 477591)}`,
          phone: String(_n[_0[77]]),
          message: String(_n[_0[73]]),
          recipientName: String(_n[_0[82]] || _0[8]),
          category: String(_n[_0[83]] || _0[84][_0[7]](_0[8])[_0[9]]()[_0[10]](_0[8])),
          simSlot: Number(_n[_0[85]]) || 219322 ^ 219323,
          createdAt: new Date()[_0[86]]()
        };
        const _p = smsPendingQueue[_0[87]](x => x[_0[78]] === _o[_0[78]]);
        if (_p >= (766659 ^ 766659)) smsPendingQueue[_p] = _o;else smsPendingQueue[_0[88]](_o);
        if (smsPendingQueue[_0[11]] > (525006 ^ 524806)) smsPendingQueue[_0[11]] = function () {
          return 104606 ^ 104534;
        }();
        return sendJson(res, 660723 ^ 660539, {
          ok: !![],
          item: _o
        });
      }
      return sendJson(res, 689765 ^ 690165, {
        ok: ![],
        error: _0[89][_0[7]](_0[8])[_0[9]]()[_0[10]](_0[8])
      });
    } catch (err) {
      return sendJson(res, 565606 ^ 565494, {
        ok: ![],
        error: err?.[_0[73]] || _0[90][_0[7]](_0[8])[_0[9]]()[_0[10]](_0[8])
      });
    }
  }
  if (_k === _0[91][_0[7]](_0[8])[_0[9]]()[_0[10]](_0[8]) && req[_0[67]] === _0[31][_0[7]](_0[8])[_0[9]]()[_0[10]](_0[8])) {
    try {
      const {
        id
      } = await readJsonBody(req);
      if (id) {
        const _q = smsPendingQueue[_0[87]](x => x[_0[78]] === id);
        if (_q >= (127730 ^ 127730)) smsPendingQueue[_0[92]](_q, 567267 ^ 567266);
      }
      return sendJson(res, 328606 ^ 328534, {
        ok: !![],
        remaining: smsPendingQueue[_0[11]]
      });
    } catch (err) {
      return sendJson(res, 619827 ^ 619683, {
        ok: ![],
        error: err?.[_0[73]] || _0[90][_0[7]](_0[8])[_0[9]]()[_0[10]](_0[8])
      });
    }
  }
  if (_k === _0[93]) _k = _0[94][_0[7]](_0[8])[_0[9]]()[_0[10]](_0[8]);
  const _r = path[_0[10]](ROOT, decodeURIComponent(_k));
  if (!_r[_0[69]](ROOT)) {
    res[_0[23]](373060 ^ 372951);
    res[_0[29]](_0[95][_0[7]](_0[8])[_0[9]]()[_0[10]](_0[8]));
    return;
  }
  fs[_0[96]](_r, (err, stats) => {
    if (err || !stats[_0[97]]()) {
      res[_0[23]](259846 ^ 259730, {
        '\u0043\u006f\u006e\u0074\u0065\u006e\u0074\u002d\u0054\u0079\u0070\u0065': _0[98][_0[7]](_0[8])[_0[9]]()[_0[10]](_0[8])
      });
      res[_0[29]](_0[99][_0[7]](_0[8])[_0[9]]()[_0[10]](_0[8]) + _k);
      return;
    }
    const _s = path[_0[100]](_r)[_0[101]]();
    const _t = MIME_TYPES[_s] || _0[102][_0[7]](_0[8])[_0[9]]()[_0[10]](_0[8]);
    res[_0[23]](568595 ^ 568795, {
      '\u0043\u006f\u006e\u0074\u0065\u006e\u0074\u002d\u0054\u0079\u0070\u0065': _t,
      '\u0043\u0061\u0063\u0068\u0065\u002d\u0043\u006f\u006e\u0074\u0072\u006f\u006c': _0[103][_0[7]](_0[8])[_0[9]]()[_0[10]](_0[8])
    });
    const _u = fs[_0[104]](_r);
    _u[_0[105]](res);
  });
});
_14 = function () {
  return 988658 ^ 988656;
}();
server[_0[106]](PORT, () => {
  console[_0[107]](`\n======================================================`);
  console[_0[107]](`🧵 টেইলার্স শপ ম্যানেজমেন্ট অ্যাপ চালু হয়েছে!`);
  console[_0[107]](`👉 ব্রাউজারে এই লিংকটি খুলুন: http://localhost:${PORT}`);
  console[_0[107]](`📱 ট্র্যাকিং পেজ: http://localhost:${PORT}/track.html`);
  console[_0[107]](`======================================================\n`);
});