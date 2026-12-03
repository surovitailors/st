import http from "node:http";
import https from "node:https";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = process.env.PORT || 3000;
const ROOT = __dirname;
const smsPendingQueue = [];

function readJsonBody(req, limitBytes = 256 * 1024) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let total = 0;
    req.on("data", (chunk) => {
      total += chunk.length;
      if (total > limitBytes) {
        reject(new Error("Payload too large"));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on("end", () => {
      const text = Buffer.concat(chunks).toString("utf8");
      if (!text) return resolve({});
      try { resolve(JSON.parse(text)); } catch { reject(new Error("Invalid JSON")); }
    });
    req.on("error", reject);
  });
}

function sendJson(res, status, data) {
  res.writeHead(status, {
    "Content-Type": "application/json; charset=UTF-8",
    "Cache-Control": "no-store",
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Methods": "GET,POST,OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type,Authorization"
  });
  res.end(JSON.stringify(data));
}

function forwardGatewayRequest({ url, method = "POST", headers = {}, body = null }) {
  return new Promise((resolve, reject) => {
    let parsed;
    try {
      parsed = new URL(url);
    } catch {
      return reject(new Error("সঠিক গেটওয়ে URL দিন।"));
    }
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
      return reject(new Error("শুধু http বা https গেটওয়ে URL অনুমোদিত।"));
    }

    const upperMethod = String(method || "POST").toUpperCase();
    const payloadStr = body == null ? "" : (typeof body === "string" ? body : JSON.stringify(body));
    const reqHeaders = { ...headers };
    if (payloadStr && upperMethod !== "GET") {
      if (!reqHeaders["Content-Type"] && !reqHeaders["content-type"]) {
        reqHeaders["Content-Type"] = "application/json; charset=UTF-8";
      }
      reqHeaders["Content-Length"] = Buffer.byteLength(payloadStr);
    }

    const mod = parsed.protocol === "https:" ? https : http;
    const clientReq = mod.request(parsed, { method: upperMethod, headers: reqHeaders, timeout: 10000 }, (upRes) => {
      const chunks = [];
      upRes.on("data", (c) => chunks.push(c));
      upRes.on("end", () => {
        const text = Buffer.concat(chunks).toString("utf8");
        resolve({ status: upRes.statusCode || 200, ok: (upRes.statusCode || 500) >= 200 && (upRes.statusCode || 500) < 300, body: text });
      });
    });

    clientReq.on("timeout", () => {
      clientReq.destroy(new Error("ফোন গেটওয়ে সাড়া দিতে দেরি করছে (Timeout)"));
    });
    clientReq.on("error", reject);
    if (payloadStr && upperMethod !== "GET") clientReq.write(payloadStr);
    clientReq.end();
  });
}

const MIME_TYPES = {
  ".html": "text/html; charset=UTF-8",
  ".js": "application/javascript; charset=UTF-8",
  ".css": "text/css; charset=UTF-8",
  ".json": "application/json; charset=UTF-8",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".gif": "image/gif",
  ".svg": "image/svg+xml",
  ".ico": "image/x-icon",
  ".webmanifest": "application/manifest+json; charset=UTF-8"
};

const server = http.createServer(async (req, res) => {
  let cleanUrl = req.url.split("?")[0].split("#")[0];

  if (req.method === "OPTIONS" && cleanUrl.startsWith("/api/")) {
    return sendJson(res, 204, {});
  }

  // ফোনের Android SMS Gateway-তে CORS-মুক্ত SMS ফরওয়ার্ড রিলে
  if (cleanUrl === "/api/sms-send" && req.method === "POST") {
    try {
      const payload = await readJsonBody(req);
      if (!payload?.url) return sendJson(res, 400, { ok: false, error: "গেটওয়ে URL দেওয়া হয়নি।" });
      const result = await forwardGatewayRequest(payload);
      return sendJson(res, 200, result);
    } catch (err) {
      return sendJson(res, 502, { ok: false, error: err?.message || "গেটওয়ে সংযোগ ব্যর্থ হয়েছে।" });
    }
  }

  // Android MacroDroid/Automate বা ফোন অ্যাপের জন্য লাইভ পেন্ডিং SMS কিউ
  if (cleanUrl === "/api/sms-pending" && req.method === "GET") {
    return sendJson(res, 200, { ok: true, items: smsPendingQueue });
  }

  if (cleanUrl === "/api/sms-queue" && req.method === "POST") {
    try {
      const item = await readJsonBody(req);
      if (item?.phone && item?.message) {
        const entry = {
          id: item.id || `smsq_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
          phone: String(item.phone),
          message: String(item.message),
          recipientName: String(item.recipientName || ""),
          category: String(item.category || "general"),
          simSlot: Number(item.simSlot) || 1,
          createdAt: new Date().toISOString()
        };
        const idx = smsPendingQueue.findIndex((x) => x.id === entry.id);
        if (idx >= 0) smsPendingQueue[idx] = entry;
        else smsPendingQueue.unshift(entry);
        if (smsPendingQueue.length > 200) smsPendingQueue.length = 200;
        return sendJson(res, 200, { ok: true, item: entry });
      }
      return sendJson(res, 400, { ok: false, error: "phone and message required" });
    } catch (err) {
      return sendJson(res, 400, { ok: false, error: err?.message || "Invalid request" });
    }
  }

  if (cleanUrl === "/api/sms-ack" && req.method === "POST") {
    try {
      const { id } = await readJsonBody(req);
      if (id) {
        const idx = smsPendingQueue.findIndex((x) => x.id === id);
        if (idx >= 0) smsPendingQueue.splice(idx, 1);
      }
      return sendJson(res, 200, { ok: true, remaining: smsPendingQueue.length });
    } catch (err) {
      return sendJson(res, 400, { ok: false, error: err?.message || "Invalid request" });
    }
  }

  if (cleanUrl === "/") cleanUrl = "/index.html";

  const filePath = path.join(ROOT, decodeURIComponent(cleanUrl));

  // Security: prevent path traversal
  if (!filePath.startsWith(ROOT)) {
    res.writeHead(403);
    res.end("403 Forbidden");
    return;
  }

  fs.stat(filePath, (err, stats) => {
    if (err || !stats.isFile()) {
      res.writeHead(404, { "Content-Type": "text/plain; charset=UTF-8" });
      res.end("404 Not Found: " + cleanUrl);
      return;
    }

    const ext = path.extname(filePath).toLowerCase();
    const contentType = MIME_TYPES[ext] || "application/octet-stream";

    res.writeHead(200, {
      "Content-Type": contentType,
      "Cache-Control": "no-cache"
    });

    const stream = fs.createReadStream(filePath);
    stream.pipe(res);
  });
});

server.listen(PORT, () => {
  console.log(`\n======================================================`);
  console.log(`🧵 টেইলার্স শপ ম্যানেজমেন্ট অ্যাপ চালু হয়েছে!`);
  console.log(`👉 ব্রাউজারে এই লিংকটি খুলুন: http://localhost:${PORT}`);
  console.log(`📱 ট্র্যাকিং পেজ: http://localhost:${PORT}/track.html`);
  console.log(`======================================================\n`);
});
