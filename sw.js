/* =============================================================
   সার্ভিস ওয়ার্কার (sw.js) — দ্রুত অফলাইন ক্যাশ (Stale-While-Revalidate)
   -------------------------------------------------------------
   - HTML, JS, CSS ও সব ভিউ ফাইল তাৎক্ষণিকভাবে অফলাইন ক্যাশ থেকে লোড হবে
     (লোডিং স্পিড ~০ms) এবং ব্যাকগ্রাউন্ডে নতুন ভার্সন আপডেট করে রাখবে।
   - Firebase SDK CDN ও গুগল ফন্ট Cache-First।
   - Firestore / Auth API সরাসরি নেটওয়ার্কে যাবে (Firestore এর নিজস্ব IndexedDB ক্যাশ আছে)।
   ============================================================= */

const CACHE_NAME = "tailor-shop-shell-v53";

const PRECACHE_ASSETS = [
  "./",
  "./index.html",
  "./track.html",
  "./manifest.webmanifest",
  "./css/style.css",
  "./icons/icon-192.png",
  "./icons/icon-512.png",
  "./icons/icon-maskable-512.png",
  "./js/app.js",
  "./js/config.js",
  "./js/store.js",
  "./js/sms.js",
  "./js/ui.js",
  "./js/utils.js",
  "./js/db-local.js",
  "./js/db-firebase.js",
  "./js/tailor-options.js",
  "./js/vendor/qrcode.min.js",
  "./js/track.js",
  "./js/views/cash.js",
  "./js/views/customers.js",
  "./js/views/dashboard.js",
  "./js/views/delivery-modal.js",
  "./js/views/karigor-slip.js",
  "./js/views/karigor.js",
  "./js/views/order-form.js",
  "./js/views/order-sheet.js",
  "./js/views/orders-list.js",
  "./js/views/payment-form.js",
  "./js/views/print-receipt.js",
  "./js/views/reports.js",
  "./js/views/settings.js",
  "./js/views/sms-center.js",
  "./js/views/tally.js"
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) =>
      Promise.allSettled(
        PRECACHE_ASSETS.map((url) =>
          cache.add(new Request(url, { cache: "reload" })).catch(() => null)
        )
      )
    ).then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys
          .filter((key) => key !== CACHE_NAME)
          .map((key) => caches.delete(key))
      )
    ).then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;

  let url;
  try {
    url = new URL(req.url);
  } catch {
    return;
  }

  // Firebase Auth / Firestore ডেটাবেজ API কল সরাসরি নেটওয়ার্কে যাবে
  if (
    url.hostname.includes("firestore.googleapis.com") ||
    url.hostname.includes("identitytoolkit.googleapis.com") ||
    url.hostname.includes("securetoken.googleapis.com") ||
    url.hostname.includes("firebase")
  ) {
    return;
  }

  // গুগল ফন্ট ও Firebase SDK CDN: Cache-First + ব্যাকগ্রাউন্ড আপডেট
  if (
    url.hostname === "fonts.googleapis.com" ||
    url.hostname === "fonts.gstatic.com" ||
    url.hostname === "www.gstatic.com"
  ) {
    event.respondWith(
      caches.match(req).then((cached) => {
        const fetchPromise = fetch(req)
          .then((res) => {
            if (res && res.ok) {
              const copy = res.clone();
              caches.open(CACHE_NAME).then((c) => c.put(req, copy));
            }
            return res;
          })
          .catch(() => cached);
        return cached || fetchPromise;
      })
    );
    return;
  }

  // শুধুমাত্র একই অরিজিন (আমাদের অ্যাপের নিজস্ব ফাইলসমূহ)
  if (url.origin !== self.location.origin) return;

  // ইমেজ/আইকন: Cache-First
  if (/\.(png|jpg|jpeg|svg|ico|webp)$/i.test(url.pathname)) {
    event.respondWith(
      caches.match(req).then((cached) =>
        cached ||
        fetch(req).then((res) => {
          if (res && res.ok) {
            const copy = res.clone();
            caches.open(CACHE_NAME).then((c) => c.put(req, copy));
          }
          return res;
        })
      )
    );
    return;
  }

  // HTML, JS, CSS: দ্রুত নেটওয়ার্ক-ফার্স্ট (২৫০০ms টাইমআউট / localhost-এ তাৎক্ষণিক) + অফলাইনে ক্যাশ ফলব্যাক
  event.respondWith(
    caches.match(req, { ignoreSearch: true }).then((cached) => {
      const isLocal = url.hostname === "localhost" || url.hostname === "127.0.0.1";
      const networkFetch = fetch(req, { cache: "no-store" })
        .then((res) => {
          if (res && res.ok) {
            const copy = res.clone();
            caches.open(CACHE_NAME).then((c) => c.put(req, copy));
          }
          return res;
        })
        .catch(() => null);

      event.waitUntil(networkFetch);

      if (cached && !isLocal) {
        return new Promise((resolve) => {
          let settled = false;
          const timer = setTimeout(() => {
            if (!settled) {
              settled = true;
              resolve(cached);
            }
          }, 2500);
          networkFetch.then((res) => {
            if (!settled) {
              settled = true;
              clearTimeout(timer);
              resolve(res || cached);
            }
          });
        });
      }

      return networkFetch.then(async (res) => {
        if (res) return res;
        if (cached) return cached;
        if (req.mode === "navigate") {
          const fallback = await caches.match("./index.html");
          if (fallback) return fallback;
        }
        return new Response("অফলাইন — এই রিসোর্সটি ক্যাশে নেই।", {
          status: 503,
          headers: { "Content-Type": "text/plain; charset=UTF-8" }
        });
      });
    })
  );
});
