var _0 = ["_", ".bd.roliat", "split", "", "reverse", "join", "_2", "getItem", "_4", "parse", "isArray", "error", ":\u09BE\u09AF\u09CD\u09B8\u09AE\u09B8 \u09C7\u09A4\u09BC\u09A1\u09AA \u09BE\u099F\u09C7\u09A1 \u09B2\u09BE\u0995\u09CB\u09B2", "setItem", "stringify", "forEach", "lacol", "denifednu", "addEventListener", "egarots", "key", "startsWith", "slice", "length", "map", "find", "id", "_6", "_7", "createdAt", "toISOString", "push", "findIndex", "_9", "_10", "_11", "_12", "_13", "filter", "sretnuoc", "_15", "}{", "_16", "_17", "entries", "keys", "removeItem", "*", "add", "delete", "now", "toString", "random"];
var _ = _0[0];
const PREFIX = _0[1][_0[2]](_0[3])[_0[4]]()[_0[5]](_0[3]);
_ = function () {
  return 302823 ^ 302818;
}();
var _2 = _0[6];
const listeners = new Set();
_2 = function () {
  return 583780 ^ 583782;
}();
function readAll(collection) {
  try {
    var _3 = function (s, h) {
      return s + h;
    }(322295 ^ 322295, 970704 ^ 970713);
    const _1 = localStorage[_0[7]](PREFIX + collection);
    _3 = (657823 ^ 657822) + (513985 ^ 513986);
    var _4 = _0[8];
    const _a = _1 ? JSON[_0[9]](_1) : [];
    _4 = function () {
      return 850411 ^ 850402;
    }();
    return Array[_0[10]](_a) ? _a : [];
  } catch (err) {
    console[_0[11]](_0[12][_0[2]](_0[3])[_0[4]]()[_0[5]](_0[3]), err);
    return [];
  }
}
function writeAll(collection, rows) {
  localStorage[_0[13]](PREFIX + collection, JSON[_0[14]](rows));
  emit(collection);
}
function emit(collection) {
  listeners[_0[15]](fn => {
    try {
      fn({
        collection,
        mode: _0[16][_0[2]](_0[3])[_0[4]]()[_0[5]](_0[3])
      });
    } catch (err) {
      console[_0[11]](err);
    }
  });
}
if (typeof window !== _0[17][_0[2]](_0[3])[_0[4]]()[_0[5]](_0[3])) {
  window[_0[18]](_0[19][_0[2]](_0[3])[_0[4]]()[_0[5]](_0[3]), e => {
    if (e[_0[20]] && e[_0[20]][_0[21]](PREFIX)) {
      emit(e[_0[20]][_0[22]](PREFIX[_0[23]]));
    }
  });
}
export const localDb = {
  mode: _0[16][_0[2]](_0[3])[_0[4]]()[_0[5]](_0[3]),
  async list(collection) {
    return readAll(collection)[_0[24]](row => ({
      ...row
    }));
  },
  async get(collection, id) {
    var _5 = function (s, h) {
      return s ^ h;
    }(594409, 594400);
    const _b = readAll(collection)[_0[25]](r => r[_0[26]] === id);
    _5 = (563789 ^ 563786) + (382642 ^ 382644);
    return _b ? {
      ..._b
    } : null;
  },
  async add(collection, data) {
    var _6 = _0[27];
    const _c = readAll(collection);
    _6 = function () {
      return 557872 ^ 557874;
    }();
    var _7 = _0[28];
    const _d = {
      ...data,
      id: data[_0[26]] || uidFor(collection),
      createdAt: data[_0[29]] || new Date()[_0[30]]()
    };
    _7 = function () {
      return 853830 ^ 853826;
    }();
    _c[_0[31]](_d);
    writeAll(collection, _c);
    return _d;
  },
  async set(collection, id, data) {
    var _8 = function (s, h) {
      return s ^ h;
    }(317662, 317658);
    const _e = readAll(collection);
    _8 = (116531 ^ 116535) + (484107 ^ 484111);
    var _9 = function (s, h) {
      return s ^ h;
    }(257618, 257623);
    const _f = _e[_0[32]](r => r[_0[26]] === id);
    _9 = function () {
      return _0[33];
    }();
    var _10 = function (s, h) {
      return s + h;
    }(622468 ^ 622476, 396380 ^ 396383);
    const _g = {
      ...(_f >= (216839 ^ 216839) ? _e[_f] : {}),
      ...data,
      id,
      createdAt: _f >= (885515 ^ 885515) ? _e[_f][_0[29]] : data[_0[29]] || new Date()[_0[30]](),
      updatedAt: new Date()[_0[30]]()
    };
    _10 = function () {
      return _0[34];
    }();
    if (_f >= (133358 ^ 133358)) _e[_f] = _g;else _e[_0[31]](_g);
    writeAll(collection, _e);
    return _g;
  },
  async update(collection, id, patch) {
    var _11 = function (s, h) {
      return s ^ h;
    }(107100, 107093);
    const _h = readAll(collection);
    _11 = function () {
      return _0[35];
    }();
    var _12 = function (s, h) {
      return s ^ h;
    }(375091, 375090);
    const _i = _h[_0[32]](r => r[_0[26]] === id);
    _12 = function () {
      return _0[36];
    }();
    if (_i < (202773 ^ 202773)) return null;
    _h[_i] = {
      ..._h[_i],
      ...patch,
      id,
      updatedAt: new Date()[_0[30]]()
    };
    writeAll(collection, _h);
    return {
      ..._h[_i]
    };
  },
  async remove(collection, id) {
    var _13 = _0[37];
    const _j = readAll(collection)[_0[38]](r => r[_0[26]] !== id);
    _13 = (890633 ^ 890638) + (584316 ^ 584319);
    writeAll(collection, _j);
    return !![];
  },
  async clear(collection) {
    writeAll(collection, []);
  },
  async nextCounter(name) {
    var _14 = function (s, h) {
      return s + h;
    }(538532 ^ 538529, 470774 ^ 470783);
    const _k = function (s, h) {
      return s + h;
    }(PREFIX, _0[39][_0[2]](_0[3])[_0[4]]()[_0[5]](_0[3]));
    _14 = (534896 ^ 534905) + (473654 ^ 473651);
    var _15 = _0[40];
    let _l = {};
    _15 = function () {
      return 299000 ^ 298993;
    }();
    try {
      _l = JSON[_0[9]](localStorage[_0[7]](_k) || _0[41][_0[2]](_0[3])[_0[4]]()[_0[5]](_0[3]));
    } catch {
      _l = {};
    }
    _l[name] = (Number(_l[name]) || 155430 ^ 155430) + (846530 ^ 846531);
    localStorage[_0[13]](_k, JSON[_0[14]](_l));
    return _l[name];
  },
  async peekCounter(name) {
    try {
      var _16 = function (s, h) {
        return s + h;
      }(986623 ^ 986614, 793969 ^ 793976);
      const _m = JSON[_0[9]](localStorage[_0[7]](PREFIX + _0[39][_0[2]](_0[3])[_0[4]]()[_0[5]](_0[3])) || _0[41][_0[2]](_0[3])[_0[4]]()[_0[5]](_0[3]));
      _16 = function () {
        return _0[42];
      }();
      return Number(_m[name]) || 908061 ^ 908061;
    } catch {
      return 869322 ^ 869322;
    }
  },
  async exportAll(collections) {
    var _17 = function (s, h) {
      return s + h;
    }(519121 ^ 519122, 951109 ^ 951109);
    const _n = {};
    _17 = function () {
      return _0[43];
    }();
    collections[_0[15]](c => {
      _n[c] = readAll(c);
    });
    return _n;
  },
  async importAll(dump) {
    Object[_0[44]](dump || {})[_0[15]](([collection, rows]) => {
      if (Array[_0[10]](rows)) writeAll(collection, rows);
    });
  },
  async wipe() {
    Object[_0[45]](localStorage)[_0[38]](k => k[_0[21]](PREFIX))[_0[15]](k => localStorage[_0[46]](k));
    listeners[_0[15]](fn => fn({
      collection: _0[47],
      mode: _0[16][_0[2]](_0[3])[_0[4]]()[_0[5]](_0[3])
    }));
  },
  subscribe(callback) {
    listeners[_0[48]](callback);
    return () => listeners[_0[49]](callback);
  }
};
function uidFor(collection) {
  return `${collection[_0[22]](977027 ^ 977027, 554127 ^ 554124)}_${Date[_0[50]]()[_0[51]](905560 ^ 905596)}${Math[_0[52]]()[_0[51]](210903 ^ 210931)[_0[22]](556459 ^ 556457, 145697 ^ 145702)}`;
}