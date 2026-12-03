/* =============================================================
   লোকাল ডেটাবেস — localStorage ভিত্তিক
   ফায়ারবেস কনফিগার না থাকলে বা ইন্টারনেট না থাকলে এটাই ব্যবহার হয়।
   API ঠিক ফায়ারবেস লেয়ারের মতোই, তাই পরে সহজে বদলানো যায়।
   ============================================================= */

const PREFIX = "tailor.db.";
const listeners = new Set();

function readAll(collection) {
  try {
    const raw = localStorage.getItem(PREFIX + collection);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch (err) {
    console.error("লোকাল ডেটা পড়তে সমস্যা:", err);
    return [];
  }
}

function writeAll(collection, rows) {
  localStorage.setItem(PREFIX + collection, JSON.stringify(rows));
  emit(collection);
}

function emit(collection) {
  listeners.forEach((fn) => {
    try {
      fn({ collection, mode: "local" });
    } catch (err) {
      console.error(err);
    }
  });
}

/** অন্য ট্যাব/উইন্ডোতে বদল হলে জানানো */
if (typeof window !== "undefined") {
  window.addEventListener("storage", (e) => {
    if (e.key && e.key.startsWith(PREFIX)) {
      emit(e.key.slice(PREFIX.length));
    }
  });
}

export const localDb = {
  mode: "local",

  async list(collection) {
    return readAll(collection).map((row) => ({ ...row }));
  },

  async get(collection, id) {
    const row = readAll(collection).find((r) => r.id === id);
    return row ? { ...row } : null;
  },

  async add(collection, data) {
    const rows = readAll(collection);
    const row = { ...data, id: data.id || uidFor(collection), createdAt: data.createdAt || new Date().toISOString() };
    rows.push(row);
    writeAll(collection, rows);
    return row;
  },

  async set(collection, id, data) {
    const rows = readAll(collection);
    const index = rows.findIndex((r) => r.id === id);
    const row = {
      ...(index >= 0 ? rows[index] : {}),
      ...data,
      id,
      createdAt: index >= 0 ? rows[index].createdAt : data.createdAt || new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };
    if (index >= 0) rows[index] = row;
    else rows.push(row);
    writeAll(collection, rows);
    return row;
  },

  async update(collection, id, patch) {
    const rows = readAll(collection);
    const index = rows.findIndex((r) => r.id === id);
    if (index < 0) return null;
    rows[index] = { ...rows[index], ...patch, id, updatedAt: new Date().toISOString() };
    writeAll(collection, rows);
    return { ...rows[index] };
  },

  async remove(collection, id) {
    const rows = readAll(collection).filter((r) => r.id !== id);
    writeAll(collection, rows);
    return true;
  },

  async clear(collection) {
    writeAll(collection, []);
  },

  /** কাউন্টার বাড়ানো (অর্ডার নম্বরের জন্য) */
  async nextCounter(name) {
    const key = PREFIX + "counters";
    let counters = {};
    try {
      counters = JSON.parse(localStorage.getItem(key) || "{}");
    } catch {
      counters = {};
    }
    counters[name] = (Number(counters[name]) || 0) + 1;
    localStorage.setItem(key, JSON.stringify(counters));
    return counters[name];
  },

  async peekCounter(name) {
    try {
      const counters = JSON.parse(localStorage.getItem(PREFIX + "counters") || "{}");
      return Number(counters[name]) || 0;
    } catch {
      return 0;
    }
  },

  /** সব ডেটা এক ফাইলে (ব্যাকআপ) */
  async exportAll(collections) {
    const dump = {};
    collections.forEach((c) => {
      dump[c] = readAll(c);
    });
    return dump;
  },

  async importAll(dump) {
    Object.entries(dump || {}).forEach(([collection, rows]) => {
      if (Array.isArray(rows)) writeAll(collection, rows);
    });
  },

  /** সব লোকাল ডেটা মুছে ফেলা */
  async wipe() {
    Object.keys(localStorage)
      .filter((k) => k.startsWith(PREFIX))
      .forEach((k) => localStorage.removeItem(k));
    listeners.forEach((fn) => fn({ collection: "*", mode: "local" }));
  },

  /** ডেটা বদলালে জানানো */
  subscribe(callback) {
    listeners.add(callback);
    return () => listeners.delete(callback);
  }
};

function uidFor(collection) {
  return `${collection.slice(0, 3)}_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`;
}
