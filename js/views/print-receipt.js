/* =============================================================
   প্রিন্ট রিসিপ্ট — কাস্টমার অর্ডার মানি রিসিপ্ট + QR ট্র্যাকিং
   স্ট্যান্ডার্ড: A6 Portrait (১০৫ মিমি × ১৪৮ মিমি)
   - গ্রাহকের মানি রসিদ: কোনো পরিমাপের তথ্য (Measurements) থাকবে না
   - ১টি অর্ডারের জন্য ঠিক ১টি A6 পেজ (নো ওভারফ্লো, নো এক্সট্রা পেজ)
   - পরিমাপ ছাড়া রসিদের প্রতিটি সেকশন সুষম ও খোলামেলাভাবে সাজানো
   - একাধিক অর্ডারে প্রতি অর্ডারে আলাদা ১টি করে A6 পেজ (৫ অর্ডার = ৫ পেজ)
   ============================================================= */

import { esc, money, toBn, formatDateShort, formatPhone, num } from "../utils.js";
import { ORDER_STATUSES } from "../config.js";
import { orderDue, getSettings } from "../store.js";

/* ---------- QR কোড জেনারেটর (মিনিমাল ইনলাইন SVG) ---------- */

function generateQRSvg(text, size = 56) {
  const modules = generateQRMatrix(text);
  if (!modules.length) return "";
  const n = modules.length;
  const quiet = 1;
  const total = n + quiet * 2;
  const cellSize = size / total;

  let rects = "";
  for (let y = 0; y < n; y++) {
    for (let x = 0; x < n; x++) {
      if (modules[y][x]) {
        rects += `<rect x="${(x + quiet) * cellSize}" y="${(y + quiet) * cellSize}" width="${cellSize + 0.3}" height="${cellSize + 0.3}"/>`;
      }
    }
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${size} ${size}" width="${size}" height="${size}" shape-rendering="crispEdges">
    <rect width="${size}" height="${size}" fill="#fff"/>
    <g fill="#1e293b">${rects}</g>
  </svg>`;
}

/* ---------- QR ম্যাট্রিক্স অ্যালগরিদম ---------- */

function generateQRMatrix(text) {
  const data = new TextEncoder().encode(text);
  const len = data.length;

  const capacities = [0, 17, 32, 53, 78, 106, 134];
  let version = 0;
  for (let v = 1; v <= 6; v++) {
    if (len <= capacities[v]) { version = v; break; }
  }
  if (!version) {
    const extCap = [0, 17, 32, 53, 78, 106, 134, 154, 192, 230, 271];
    for (let v = 7; v <= 10; v++) {
      if (len <= extCap[v]) { version = v; break; }
    }
    if (!version) return [];
  }

  const size = 17 + version * 4;
  const matrix = Array.from({ length: size }, () => new Uint8Array(size));
  const reserved = Array.from({ length: size }, () => new Uint8Array(size));

  function drawFinder(cx, cy) {
    for (let dy = -3; dy <= 3; dy++) {
      for (let dx = -3; dx <= 3; dx++) {
        const y = cy + dy, x = cx + dx;
        if (y < 0 || y >= size || x < 0 || x >= size) continue;
        const ring = Math.max(Math.abs(dx), Math.abs(dy));
        matrix[y][x] = ring !== 2 ? 1 : 0;
        reserved[y][x] = 1;
      }
    }
    for (let i = -4; i <= 4; i++) {
      for (const [dy, dx] of [[i, -4], [i, 4], [-4, i], [4, i]]) {
        const y = cy + dy, x = cx + dx;
        if (y >= 0 && y < size && x >= 0 && x < size) {
          matrix[y][x] = 0;
          reserved[y][x] = 1;
        }
      }
    }
  }
  drawFinder(3, 3);
  drawFinder(size - 4, 3);
  drawFinder(3, size - 4);

  for (let i = 8; i < size - 8; i++) {
    const val = (i % 2 === 0) ? 1 : 0;
    if (!reserved[6][i]) { matrix[6][i] = val; reserved[6][i] = 1; }
    if (!reserved[i][6]) { matrix[i][6] = val; reserved[i][6] = 1; }
  }
  matrix[size - 8][8] = 1;
  reserved[size - 8][8] = 1;

  for (let i = 0; i < 9; i++) {
    if (i < size) { reserved[8][i] = 1; reserved[i][8] = 1; }
  }
  for (let i = 0; i < 8; i++) {
    if (size - 1 - i >= 0) {
      reserved[8][size - 1 - i] = 1;
      reserved[size - 1 - i][8] = 1;
    }
  }

  const ecTable = [0, 7, 10, 15, 20, 26, 36, 40, 48, 60, 72];
  const totalCodewordsTable = [0, 26, 44, 70, 100, 134, 172, 196, 242, 292, 346];
  const totalCW = totalCodewordsTable[version];
  const ecCW = ecTable[version];
  const dataCW = totalCW - ecCW;

  const bits = [];
  function pushBits(val, count) {
    for (let i = count - 1; i >= 0; i--) bits.push((val >>> i) & 1);
  }
  pushBits(0b0100, 4);
  pushBits(len, 8);
  for (const b of data) pushBits(b, 8);

  const maxDataBits = dataCW * 8;
  const termLen = Math.min(4, maxDataBits - bits.length);
  pushBits(0, termLen);
  while (bits.length % 8 !== 0) bits.push(0);

  const padBytes = [0xEC, 0x11];
  let padIdx = 0;
  while (bits.length < maxDataBits) {
    pushBits(padBytes[padIdx % 2], 8);
    padIdx++;
  }

  const dataBytes = new Uint8Array(dataCW);
  for (let i = 0; i < dataCW; i++) {
    let byte = 0;
    for (let b = 0; b < 8; b++) byte = (byte << 1) | bits[i * 8 + b];
    dataBytes[i] = byte;
  }

  const ecBytes = rsEncode(dataBytes, ecCW);
  const allCodewords = new Uint8Array(totalCW);
  allCodewords.set(dataBytes, 0);
  allCodewords.set(ecBytes, dataCW);

  const codewordBits = [];
  for (const cw of allCodewords) {
    for (let b = 7; b >= 0; b--) codewordBits.push((cw >>> b) & 1);
  }

  let bitIdx = 0;
  let upward = true;
  for (let right = size - 1; right > 0; right -= 2) {
    if (right === 6) right--;
    const left = right - 1;
    const yRange = upward
      ? Array.from({ length: size }, (_, i) => size - 1 - i)
      : Array.from({ length: size }, (_, i) => i);

    for (const y of yRange) {
      for (const x of [right, left]) {
        if (!reserved[y][x]) {
          const bit = bitIdx < codewordBits.length ? codewordBits[bitIdx++] : 0;
          matrix[y][x] = bit;
        }
      }
    }
    upward = !upward;
  }

  const mask = 0;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      if (!reserved[y][x]) {
        if ((x + y) % 2 === 0) matrix[y][x] ^= 1;
      }
    }
  }

  const formatBits = getFormatBits(1, mask);
  const formatPattern = [];
  for (let i = 14; i >= 0; i--) formatPattern.push((formatBits >>> i) & 1);

  const fPos1 = [
    [8, 0], [8, 1], [8, 2], [8, 3], [8, 4], [8, 5], [8, 7], [8, 8],
    [7, 8], [5, 8], [4, 8], [3, 8], [2, 8], [1, 8], [0, 8]
  ];
  for (let i = 0; i < 15; i++) matrix[fPos1[i][0]][fPos1[i][1]] = formatPattern[i];

  const fPos2 = [
    [size - 1, 8], [size - 2, 8], [size - 3, 8], [size - 4, 8],
    [size - 5, 8], [size - 6, 8], [size - 7, 8],
    [8, size - 8], [8, size - 7], [8, size - 6], [8, size - 5],
    [8, size - 4], [8, size - 3], [8, size - 2], [8, size - 1]
  ];
  for (let i = 0; i < 15; i++) matrix[fPos2[i][0]][fPos2[i][1]] = formatPattern[i];

  return matrix;
}

function rsEncode(data, ecCount) {
  const GF_EXP = new Uint8Array(512);
  const GF_LOG = new Uint8Array(256);
  let x = 1;
  for (let i = 0; i < 255; i++) {
    GF_EXP[i] = x;
    GF_EXP[i + 255] = x;
    GF_LOG[x] = i;
    x <<= 1;
    if (x & 0x100) x ^= 0x11D;
  }
  const gfMul = (a, b) => (a === 0 || b === 0 ? 0 : GF_EXP[GF_LOG[a] + GF_LOG[b]]);

  let gen = [1];
  for (let i = 0; i < ecCount; i++) {
    const next = new Array(gen.length + 1).fill(0);
    const root = GF_EXP[i];
    for (let j = 0; j < gen.length; j++) {
      next[j] ^= gfMul(gen[j], root);
      next[j + 1] ^= gen[j];
    }
    gen = next;
  }

  const remainder = new Array(ecCount).fill(0);
  for (let i = 0; i < data.length; i++) {
    const factor = data[i] ^ remainder[0];
    for (let j = 0; j < ecCount - 1; j++) {
      remainder[j] = remainder[j + 1] ^ gfMul(gen[ecCount - 1 - j], factor);
    }
    remainder[ecCount - 1] = gfMul(gen[0], factor);
  }
  return new Uint8Array(remainder);
}

function getFormatBits(ecLevel, mask) {
  const table = [
    0b111011111000100, 0b111001011110011, 0b111110110101010, 0b111100010011101,
    0b110011000101111, 0b110001100011000, 0b110110001000001, 0b110100101110110
  ];
  return table[mask] || table[0];
}

function getTrackingUrl(order) {
  const base = window.location.origin + window.location.pathname.replace(/\/[^/]*$/, "");
  const phone = order.customerPhone || "";
  const orderNo = order.orderNo || "";
  return `${base}/track.html?phone=${encodeURIComponent(phone)}&order=${encodeURIComponent(orderNo)}`;
}

/**
 * পোশাকের পরিষ্কার ও আকর্ষণীয় তালিকা তৈরি (পরিমাপ ব্যতিরেকে)
 */
function buildGarmentsHTML(order) {
  const hasItemsList = Array.isArray(order.itemsList) && order.itemsList.length > 0;

  if (hasItemsList) {
    // কম্বো সেটের ক্ষেত্রে (যেমন থ্রি-পিস বা টু-পিস) যদি পায়জামার আলাদা রেট বা দর দেওয়া হয়, তবে পায়জামা রসিদে আলাদা লাইন হিসেবে শো করবে
    const pajamaItem = order.itemsList.find((it) => it.type === "pajama" || (it.name?.includes("পায়জামা") && it.type !== "kamiz" && !it.isCombo));
    const pajamaHasSeparateRate = Boolean(pajamaItem && (num(pajamaItem.rate) > 0 || (pajamaItem.total != null && num(pajamaItem.total) > 0)));
    const billable = order.itemsList.filter((it) => !it.isComboPart || (it.type === "pajama" && pajamaHasSeparateRate));
    const list = billable.length > 0 ? billable : order.itemsList;
    return list.map((it, idx) => {
      const q = toBn(it.quantity || order.quantity || 1);
      let displayName = it.name || "পোশাক";
      const isDouble = it.options?.falseType === "ডবল" || it.options?.isDouble ||
        (it.pieceType && it.pieceType.includes("ডবল")) ||
        (it.name && it.name.includes("ডবল")) ||
        (order.pieceType && order.pieceType.includes("ডবল")) ||
        (order.items && order.items.includes("ডবল"));

      if (isDouble && (it.type === "kamiz" || !it.type || displayName.includes("কামিজ") || displayName.includes("৩পিস") || displayName.includes("২পিস") || displayName.includes("১পিস") || displayName.includes("পিস") || displayName.includes("ডবল"))) {
        if (it.pieceType?.includes("৩") || displayName.includes("৩") || (!it.pieceType && !pajamaHasSeparateRate)) {
          displayName = "ডবল ৩পিস (কামিজ পায়জামা ওরনা)";
        } else if (it.pieceType?.includes("২") || displayName.includes("২")) {
          displayName = "ডবল ২পিস (কামিজ পায়জামা)";
        } else {
          displayName = "ডবল ১পিস (কামিজ)";
        }
      } else if (!pajamaHasSeparateRate) {
        if (it.pieceType === "৩ পিস" && !displayName.includes("থ্রি-পিস")) {
          displayName = "থ্রি-পিস (কামিজ, পায়জামা, ওড়না)";
        } else if (it.pieceType === "২ পিস" && !displayName.includes("টু-পিস")) {
          displayName = "টু-পিস (কামিজ, পায়জামা)";
        }
      } else {
        if (it.type === "kamiz") {
          if (it.pieceType === "৩ পিস") {
            displayName = "কামিজ ও ওড়না (থ্রি-পিস)";
          } else if (it.pieceType === "২ পিস") {
            displayName = "কামিজ (টু-পিস)";
          }
        }
      }
      const piece = it.pieceType && !displayName.includes(it.pieceType) ? ` <span class="rc-item-badge">${esc(it.pieceType)}</span>` : "";
      const rawFabric = it.fabric === "কাপড় ছাড়া শুধু সেলাই" ? "শুধু সেলাই" : it.fabric;
      const fabric = rawFabric ? `<div class="rc-item-sub">কাপড়: ${esc(rawFabric)}</div>` : "";
      const rateInfo = (it.rate > 0)
        ? `<div class="rc-item-sub">দর: ${toBn(it.rate)} ৳ ${it.quantity > 1 ? `× ${toBn(it.quantity)} = ${toBn(it.total || it.rate * it.quantity)} ৳` : ""}</div>`
        : "";
      const note = it.styleNote ? `<div class="rc-item-note">নোট: ${esc(it.styleNote)}</div>` : "";

      const unitText = (it.pieceType && !pajamaHasSeparateRate) ? "সেট" : "পিস";

      return `
        <div class="rc-item-card">
          <div class="rc-item-top">
            <span class="rc-item-title"><strong>${toBn(idx + 1)}. ${esc(displayName)}</strong>${piece}</span>
            <span class="rc-item-count">${q} ${unitText}</span>
          </div>
          ${rateInfo}
          ${fabric}
          ${note}
        </div>
      `;
    }).join("");
  }

  // লেগ্যাসি অর্ডার সমর্থন
  const itemName = esc(order.items || "পোশাক");
  const qty = toBn(order.quantity || 1);
  const piece = order.pieceType ? ` <span class="rc-item-badge">${esc(order.pieceType)}</span>` : "";
  const rawOrderFabric = order.fabric === "কাপড় ছাড়া শুধু সেলাই" ? "শুধু সেলাই" : order.fabric;
  const fabric = rawOrderFabric ? `<div class="rc-item-sub">কাপড়: ${esc(rawOrderFabric)}</div>` : "";
  const note = order.styleNote ? `<div class="rc-item-note">নোট: ${esc(order.styleNote)}</div>` : "";

  return `
    <div class="rc-item-card">
      <div class="rc-item-top">
        <span class="rc-item-title"><strong>১. ${itemName}</strong>${piece}</span>
        <span class="rc-item-count">${qty} পিস</span>
      </div>
      ${fabric}
      ${note}
    </div>
  `;
}

/**
 * একক অর্ডারের জন্য নিখুঁত A6 Portrait সাইজ রসিদ পেজ তৈরি (১০৫ মিমি × ১৪৮ মিমি)
 * কোনো পরিমাপের তথ্য থাকবে না।
 */
function buildSingleA6ReceiptPage(order, settings, payments = [], index = 0, totalCount = 1) {
  const cur = settings.currency || "৳";
  const discount = num(order.discount) || 0;
  // শুধুমাত্র এই অর্ডারের অর্ডারিং সময় নেওয়া অগ্রিম শো করবে, পূর্বের কোনো লেনদেন বা অন্যান্য অর্ডারের টাকা নয়
  const paid = num(order.advance) || 0;
  const due = Math.max(0, (num(order.total) || 0) - discount - paid);

  const trackUrl = getTrackingUrl(order);
  const qrSvg = generateQRSvg(trackUrl, 56);

  const statusInfo = ORDER_STATUSES.find((s) => s.id === order.status) || ORDER_STATUSES[0];
  const orderDateStr = order.orderDate || order.createdAt ? formatDateShort(order.orderDate || order.createdAt) : "—";
  const deliveryDateStr = order.deliveryDate ? formatDateShort(order.deliveryDate) : "—";

  const garmentsHtml = buildGarmentsHTML(order);

  // সেটিংস টগল ফ্ল্যাগ
  const showLogo = settings.receiptShowLogo !== false;
  const showContact = settings.receiptShowContact !== false;
  const showQR = settings.receiptShowQR !== false;
  const showSign = settings.receiptShowSignatures !== false;
  const footerMsg = settings.receiptFooterMsg || "";

  return `
    <div class="a6-receipt-page" data-page="${index + 1}">
      <div class="a6-receipt-container">
        <!-- ১. হেডার সেকশন -->
        <header class="rc-header">
          <div class="rc-brand-row">
            ${showLogo && settings.shopLogo
      ? `<img src="${settings.shopLogo}" alt="লোগো" class="rc-logo-img" />`
      : `<span class="rc-brand-icon">🧵</span>`}
            <div class="rc-brand-info">
              <h1 class="rc-shop-name">${esc(settings.shopName || "সুরভী টেইলার্স")}</h1>
              ${settings.shopType ? `<div class="rc-shop-type">${esc(settings.shopType)}</div>` : ""}
            </div>
          </div>
          ${showContact ? `
            <div class="rc-contact-bar">
              <span>📞 ${esc(formatPhone(settings.shopPhone || "০১৭২১৪৫৮৭৫১"))}</span>
              ${settings.shopAddress ? `<span> · 📍 ${esc(settings.shopAddress)}</span>` : ""}
            </div>
          ` : ""}
        </header>

        <!-- ২. রসিদ শিরোনাম ও মেটা স্ট্রিপ -->
        <div class="rc-meta-strip">
          <div class="rc-title-badge">অর্ডার রসিদ</div>
          <div class="rc-order-no">#${toBn(order.orderNo || "")}</div>
          <div class="rc-status-pill">${statusInfo.icon} ${esc(statusInfo.label)}</div>
        </div>

        <!-- তারিখ বার (ডেলিভারির তারিখ স্পষ্ট হাইলাইট) -->
        <div class="rc-dates-row">
          <div class="rc-order-date-box"><span class="rc-lbl">অর্ডারের তারিখ:</span> <strong>${orderDateStr}</strong></div>
          <div class="rc-del-highlight"><span class="rc-lbl">ডেলিভারি তারিখ:</span> <strong class="rc-del-val">${deliveryDateStr}</strong></div>
        </div>

        <!-- ৩. কাস্টমার তথ্য -->
        <div class="rc-cust-box">
          <div class="rc-cust-row">
            <span class="rc-cust-name">👤 <strong>${esc(order.customerName || "সম্মানিত গ্রাহক")}</strong></span>
            <span class="rc-cust-phone">📞 <strong>${formatPhone(order.customerPhone)}</strong></span>
          </div>
          ${order.deliverTo || order.customerAddress ? `
            <div class="rc-cust-addr">📍 ঠিকানা: ${esc(order.deliverTo || order.customerAddress)}</div>
          ` : ""}
        </div>

        <!-- ৪. পোশাকের বিবরণ -->
        <div class="rc-box rc-garments-box">
          <div class="rc-sec-title">পোশাক ও কাজের বিবরণ</div>
          <div class="rc-items-list">${garmentsHtml}</div>
        </div>

        <!-- ৫. পেমেন্ট সামারি (টাকার হিসাব) -->
        <div class="rc-payment-grid">
          <div class="rc-pay-cell">
            <span class="rc-pay-lbl">মোট বিল</span>
            <span class="rc-pay-val rc-val-total">${money(order.total, cur)}</span>
          </div>
          <div class="rc-pay-cell">
            <span class="rc-pay-lbl">জমা / অগ্রিম</span>
            <span class="rc-pay-val rc-val-paid">+${money(paid, cur)}</span>
          </div>
          <div class="rc-pay-cell rc-due-highlight">
            <span class="rc-pay-lbl">বাকি পাওনা</span>
            <span class="rc-pay-val rc-val-due">${money(due, cur)}</span>
          </div>
        </div>

        <!-- ৬. কিউআর কোড ট্র্যাকিং ও সৌজন্য বার্তা -->
        <div class="rc-qr-footer-row">
          ${showQR ? `
            <div class="rc-qr-code">${qrSvg}</div>
            <div class="rc-qr-msg">
              <div class="rc-qr-bold">📱 QR স্ক্যান করে সরাসরি অর্ডার ট্র্যাক করুন</div>
              <div class="rc-thanks-note">আমাদের সেবা গ্রহণের জন্য ধন্যবাদ! আপনার আস্থাই আমাদের অনুপ্রেরণা।</div>
            </div>
          ` : `
            <div class="rc-thanks-full">আমাদের সেবা গ্রহণের জন্য ধন্যবাদ! আপনার আস্থাই আমাদের অনুপ্রেরণা।</div>
          `}
        </div>

        ${footerMsg ? `<div class="rc-custom-notice">${esc(footerMsg)}</div>` : ""}

        <!-- ৭. স্বাক্ষর লাইন -->
        ${showSign ? `
          <div class="rc-signatures-row">
            <span class="rc-sign-line">গ্রাহকের স্বাক্ষর</span>
            <span class="rc-sign-line">গ্রহণে: ${esc(order.createdByStaffName || order.createdBy?.name || "ক্যাশিয়ার")}</span>
          </div>
        ` : ""}
      </div>
    </div>
  `;
}

/**
 * একক অর্ডারের জন্য মেমো ফরম্যাট (৭″ × ৩″ ল্যান্ডস্কেপ ভাউচার) রসিদ তৈরি
 * - লেআউট: ৭ ইঞ্চি চওড়া × ৩ ইঞ্চি উঁচু (১৭৭.৮ মিমি × ৭৬.২ মিমি)
 * - উপরে: লোগো ও দোকানের নাম এবং অর্ডার নং, অর্ডারের তারিখ, ডেলিভারির তারিখ
 * - ৩ কলাম বিশিষ্ট কাঠামো:
 *   ১. বাম কলাম: শর্তাবলীর বক্স (বিঃ দ্রঃ) + নিচে লাল ব্যাজ (২ ঘন্টায় থ্রি পিস ডেলিভারী দেওয়া হয়)
 *   ২. মাঝের কলাম: গ্রাহকের নাম, মোবাইল + বিবরণ/সংখ্যা/টাকা টেবিল + মোট বিল, অগ্রিম, বাকি + সাপ্তাহিক ছুটি, দোকান ফোন, স্বাক্ষর
 *   ৩. ডান কলাম: QR কোড ট্র্যাকিং কার্ড + 'আপনার অর্ডারের অবস্থা জানুন' + 'SCAN & TRACK'
 */
function buildSingleMemo7x3ReceiptPage(order, settings, payments = [], index = 0, totalCount = 1) {
  const cur = settings.currency || "৳";
  const discount = num(order.discount) || 0;
  // শুধুমাত্র এই অর্ডারের অর্ডারিং সময় নেওয়া অগ্রিম শো করবে, পূর্বের কোনো লেনদেন বা অন্যান্য অর্ডারের টাকা নয়
  const paid = num(order.advance) || 0;
  const due = Math.max(0, (num(order.total) || 0) - discount - paid);

  const trackUrl = getTrackingUrl(order);
  const qrSvg = generateQRSvg(trackUrl, 64);

  const orderDateStr = order.orderDate || order.createdAt ? formatDateShort(order.orderDate || order.createdAt) : "—";
  const deliveryDateStr = order.deliveryDate ? formatDateShort(order.deliveryDate) : "—";

  const showLogo = settings.receiptShowLogo !== false;
  const showContact = settings.receiptShowContact !== false;
  const showQR = settings.receiptShowQR !== false;
  const showSign = settings.receiptShowSignatures !== false;

  const noticeTitle = settings.memoNoticeTitle || "বিঃ দ্রঃ-";
  const notice1 = settings.memoNoticeLine1 || "রশিদ ছাড়া কাপড় দেওয়া হয় না।";
  const notice2 = settings.memoNoticeLine2 || "৪০ দিনের মধ্যে কাপড় না লইলে ক্ষতি সাধনে কর্তৃপক্ষ দায়ী নহে।";
  let notice3 = settings.memoNoticeLine3 || "কাপড় ধোয়ার পরে কোনো অভিযোগ গ্রহণযোগ্য হবে না।";
  if (notice3 === "যে কোন গোলযোগের কারণে ডেলিভারীর তারিখ পরিবর্তন হতে পারে।") {
    notice3 = "কাপড় ধোয়ার পরে কোনো অভিযোগ গ্রহণযোগ্য হবে না।";
  }
  const specialBadge = settings.memoSpecialBadge || "২ ঘন্টায় থ্রি পিস ডেলিভারী দেওয়া হয়";
  const weeklyHoliday = settings.memoWeeklyHoliday || "শুক্রবার বন্ধ";
  const shopPhone = settings.shopPhone || "০১৭৩৭৩৮০৯১৫, ০১৭৮০৮৬৩৭৭৬";
  const shopName = settings.shopName || "SUROVI TAILORS";
  const shopType = settings.shopType || "লেডিজ টেইলার্স & ফ্যাশন";

  // পোশাক ও কাজের বিবরণ তালিকা
  let items = [];
  if (Array.isArray(order.itemsList) && order.itemsList.length > 0) {
    // কম্বো সেটের ক্ষেত্রে (যেমন থ্রি-পিস বা টু-পিস) যদি পায়জামার আলাদা রেট বা দর থাকে, তবে পায়জামা আলাদা লাইন হিসেবে শো করবে
    const pajamaItem = order.itemsList.find((it) => it.type === "pajama" || (it.name?.includes("পায়জামা") && it.type !== "kamiz" && !it.isCombo));
    const pajamaHasSeparateRate = Boolean(pajamaItem && (num(pajamaItem.rate) > 0 || (pajamaItem.total != null && num(pajamaItem.total) > 0)));
    const billable = order.itemsList.filter((it) => !it.isComboPart || (it.type === "pajama" && pajamaHasSeparateRate));
    const sourceList = billable.length > 0 ? billable : order.itemsList;

    items = sourceList.map((it) => {
      const q = num(it.quantity) || num(order.quantity) || 1;
      const t = it.total != null ? num(it.total) : (it.price != null ? num(it.price) * q : (order.total != null ? num(order.total) : null));
      const r = it.rate != null && num(it.rate) > 0 ? num(it.rate) : (order.rate != null && num(order.rate) > 0 ? num(order.rate) : (t && q > 1 ? Math.round(t / q) : t));

      let displayName = it.name || "পোশাক";
      const isDouble = it.options?.falseType === "ডবল" || it.options?.isDouble ||
        (it.pieceType && it.pieceType.includes("ডবল")) ||
        (it.name && it.name.includes("ডবল")) ||
        (order.pieceType && order.pieceType.includes("ডবল")) ||
        (order.items && order.items.includes("ডবল"));

      if (isDouble && (it.type === "kamiz" || !it.type || displayName.includes("কামিজ") || displayName.includes("৩পিস") || displayName.includes("২পিস") || displayName.includes("১পিস") || displayName.includes("পিস") || displayName.includes("ডবল"))) {
        if (it.pieceType?.includes("৩") || displayName.includes("৩") || (!it.pieceType && !pajamaHasSeparateRate)) {
          displayName = "ডবল ৩পিস (কামিজ পায়জামা ওরনা)";
        } else if (it.pieceType?.includes("২") || displayName.includes("২")) {
          displayName = "ডবল ২পিস (কামিজ পায়জামা)";
        } else {
          displayName = "ডবল ১পিস (কামিজ)";
        }
      } else if (!pajamaHasSeparateRate) {
        if (it.pieceType === "৩ পিস" && !displayName.includes("থ্রি-পিস")) {
          displayName = "থ্রি-পিস (কামিজ, পায়জামা, ওড়না)";
        } else if (it.pieceType === "২ পিস" && !displayName.includes("টু-পিস")) {
          displayName = "টু-পিস (কামিজ, পায়জামা)";
        }
      } else {
        if (it.type === "kamiz") {
          if (it.pieceType === "৩ পিস") {
            displayName = "কামিজ ও ওড়না (থ্রি-পিস)";
          } else if (it.pieceType === "২ পিস") {
            displayName = "কামিজ (টু-পিস)";
          }
        }
      }

      return {
        name: displayName,
        piece: it.pieceType && !displayName.includes(it.pieceType) ? ` (${it.pieceType})` : "",
        fabric: it.fabric && it.fabric !== "কাপড় ছাড়া শুধু সেলাই" ? ` [${it.fabric}]` : "",
        qty: q,
        rate: r,
        total: t
      };
    });
  } else {
    const q = num(order.quantity) || 1;
    const t = num(order.total);
    const r = num(order.rate) || (t && q > 1 ? Math.round(t / q) : t);
    let displayName = order.items || "পোশাক";
    const isDouble = (order.pieceType && order.pieceType.includes("ডবল")) || (displayName.includes("ডবল"));
    if (isDouble) {
      if (order.pieceType?.includes("৩") || displayName.includes("৩")) {
        displayName = "ডবল ৩পিস (কামিজ পায়জামা ওরনা)";
      } else if (order.pieceType?.includes("২") || displayName.includes("২")) {
        displayName = "ডবল ২পিস (কামিজ পায়জামা)";
      } else {
        displayName = "ডবল ১পিস (কামিজ)";
      }
    } else if (order.pieceType === "৩ পিস" && !displayName.includes("থ্রি-পিস")) {
      displayName = "থ্রি-পিস (কামিজ, পায়জামা, ওড়না)";
    } else if (order.pieceType === "২ পিস" && !displayName.includes("টু-পিস")) {
      displayName = "টু-পিস (কামিজ, পায়জামা)";
    }
    items = [{
      name: displayName,
      piece: order.pieceType && !displayName.includes(order.pieceType) ? ` (${order.pieceType})` : "",
      fabric: order.fabric && order.fabric !== "কাপড় ছাড়া শুধু সেলাই" ? ` [${order.fabric}]` : "",
      qty: q,
      rate: r,
      total: t
    }];
  }

  // পোশাক ও বিবরণ তালিকা (একাধিক কোয়ান্টিটি হলে রেট × সংখ্যা = মোট বিল প্রদর্শন)
  let tableRowsHtml = items.map((it, i) => {
    const fullDesc = `${esc(it.name)}${esc(it.piece)}${esc(it.fabric)}`;
    let priceStr = "—";
    if (it.total != null) {
      if (it.qty > 1 && it.rate) {
        priceStr = `${toBn(it.rate)} × ${toBn(it.qty)} = ${toBn(it.total)}/-`;
      } else {
        priceStr = `${toBn(it.total)}/-`;
      }
    }
    return `
      <tr class="memo-item-tr">
        <td class="memo-td memo-td-desc">${toBn(i + 1)}. ${fullDesc}</td>
        <td class="memo-td memo-td-qty">${toBn(it.qty)}</td>
        <td class="memo-td memo-td-price">${priceStr}</td>
      </tr>
    `;
  }).join("");

  return `
    <div class="memo-receipt-page" data-page="${index + 1}">
      <div class="memo-receipt-frame">
        <!-- ১. মেমো শীর্ষ বার: লোগো ও দোকানের নাম + অর্ডার ও ডেলিভারি মেটা তথ্য -->
        <div class="memo-top-bar">
          <div class="memo-brand-block">
            ${showLogo && settings.shopLogo
      ? `<img src="${settings.shopLogo}" alt="লোগো" class="memo-logo-img" />`
      : `<div class="memo-logo-monogram">🧵</div>`}
            <div class="memo-brand-text">
              <h1 class="memo-shop-name">${esc(shopName)}</h1>
              ${shopType ? `<div class="memo-shop-sub">${esc(shopType)}</div>` : ""}
            </div>
          </div>

          <div class="memo-top-meta-fields">
            <div class="memo-meta-field">
              <span class="memo-field-lbl">অর্ডার নং-</span>
              <span class="memo-field-val memo-dotted-val">#${toBn(order.orderNo || "")}</span>
            </div>
            <div class="memo-meta-field">
              <span class="memo-field-lbl">অর্ডার তাং-</span>
              <span class="memo-field-val memo-dotted-val">${orderDateStr}</span>
            </div>
            <div class="memo-meta-field memo-del-field">
              <span class="memo-field-lbl">ডেলিভারী তাং-</span>
              <span class="memo-field-val memo-dotted-val memo-del-date">${deliveryDateStr}</span>
            </div>
          </div>
        </div>

        <!-- ২. তিন কলামের মূল বডি -->
        <div class="memo-body-grid">
          <!-- বাম কলাম: বিঃ দ্রঃ শর্তাবলী বক্স ও লাল অফার ব্যাজ -->
          <div class="memo-notice-card">
            <div class="memo-notice-header">${esc(noticeTitle)}</div>
            <div class="memo-notice-list">
              <div class="memo-notice-item">১. ${esc(notice1)}</div>
              <div class="memo-notice-item">২. ${esc(notice2)}</div>
              <div class="memo-notice-item">৩. ${esc(notice3)}</div>
            </div>
            <div class="memo-special-badge">${esc(specialBadge)}</div>
          </div>

          <!-- মাঝের কলাম: গ্রাহক তথ্য + হিসাব টেবিল + ফুটার -->
          <div class="memo-center-card">
            <div class="memo-customer-row">
              <div class="memo-meta-field" style="flex:1.2;min-width:0;">
                <span class="memo-field-lbl">গ্রাহকের নাম-</span>
                <span class="memo-field-val memo-dotted-val" style="font-weight:700;">${esc(order.customerName || "সম্মানিত গ্রাহক")}</span>
              </div>
              <div class="memo-meta-field" style="flex:1;min-width:0;">
                <span class="memo-field-lbl">মোবাইল-</span>
                <span class="memo-field-val memo-dotted-val">${formatPhone(order.customerPhone || "")}</span>
              </div>
            </div>

            <table class="memo-calc-table">
              <thead>
                <tr class="memo-th-tr">
                  <th class="memo-th memo-th-desc">বিবরণ</th>
                  <th class="memo-th memo-th-qty">সংখ্যা</th>
                  <th class="memo-th memo-th-price">টাকা</th>
                </tr>
              </thead>
              <tbody>
                ${tableRowsHtml}
                <tr class="memo-sum-tr">
                  <td class="memo-sum-lbl" colspan="2">মোট বিল:</td>
                  <td class="memo-sum-val">${toBn(order.total)}/-</td>
                </tr>
                ${discount > 0 ? `
                <tr class="memo-sum-tr">
                  <td class="memo-sum-lbl" colspan="2">ছাড়:</td>
                  <td class="memo-sum-val">${toBn(discount)}/-</td>
                </tr>` : ""}
                <tr class="memo-sum-tr">
                  <td class="memo-sum-lbl" colspan="2">অগ্রিম জমা:</td>
                  <td class="memo-sum-val memo-val-paid">${toBn(paid)}/-</td>
                </tr>
                <tr class="memo-sum-tr memo-due-tr">
                  <td class="memo-sum-lbl" colspan="2">বাকি টাকা:</td>
                  <td class="memo-sum-val memo-val-due">${toBn(due)}/-</td>
                </tr>
              </tbody>
            </table>

            <div class="memo-center-footer">
              <span class="memo-holiday">${esc(weeklyHoliday)}</span>
              ${showContact ? `<span class="memo-shop-phones">মোবাঃ ${esc(formatPhone(shopPhone))}</span>` : ""}
              ${showSign ? `<span class="memo-sign-line">অপারেটর: <b>${esc(order.createdByStaffName || order.createdBy?.name || "ক্যাশিয়ার")}</b> · স্বাক্ষর: <span class="memo-sign-dots"></span></span>` : ""}
            </div>
          </div>

          <!-- ডান কলাম: QR কোড ও ট্র্যাকিং কার্ড -->
          <div class="memo-qr-card">
            ${showQR ? `
              <div class="memo-qr-image">${qrSvg}</div>
              <div class="memo-qr-title">আপনার অর্ডারের অবস্থা জানুন</div>
              <div class="memo-qr-desc">QR কোডটি স্ক্যান করে অর্ডারের বর্তমান অবস্থা রিয়েল টাইমে দেখুন</div>
              <div class="memo-qr-tag">SCAN & TRACK</div>
            ` : `
              <div class="memo-qr-placeholder">
                <span style="font-size:24px;">🧵</span>
                <div style="font-size:8px;font-weight:700;color:var(--brand);margin-top:4px;">${esc(shopName)}</div>
                <div style="font-size:7px;color:#64748b;margin-top:2px;">আমাদের সাথে থাকার জন্য ধন্যবাদ!</div>
              </div>
            `}
          </div>
        </div>
      </div>
    </div>
  `;
}

/**
 * একাধিক ফ্যামিলি অর্ডারের জন্য ১ পেজে যৌথ ফ্যামিলি ক্যাশ মেমো (৭″ × ৩″ ল্যান্ডস্কেপ)
 */
function buildCombinedFamilyMemoPage(orders, settings) {
  const cur = settings.currency || "৳";
  const first = orders[0] || {};
  const totalBill = orders.reduce((sum, o) => sum + (num(o.total) || 0), 0);
  const totalDiscount = orders.reduce((sum, o) => sum + (num(o.discount) || 0), 0);
  const totalPaid = orders.reduce((sum, o) => sum + (num(o.advance) || 0), 0);
  const totalDue = Math.max(0, totalBill - totalDiscount - totalPaid);

  const trackUrl = getTrackingUrl(first);
  const qrSvg = generateQRSvg(trackUrl, 64);

  const orderDateStr = first.orderDate || first.createdAt ? formatDateShort(first.orderDate || first.createdAt) : "—";
  const deliveryDateStr = first.deliveryDate ? formatDateShort(first.deliveryDate) : "—";

  const showLogo = settings.receiptShowLogo !== false;
  const showContact = settings.receiptShowContact !== false;
  const showQR = settings.receiptShowQR !== false;
  const showSign = settings.receiptShowSignatures !== false;

  const noticeTitle = settings.memoNoticeTitle || "বিঃ দ্রঃ-";
  const notice1 = settings.memoNoticeLine1 || "রশিদ ছাড়া কাপড় দেওয়া হয় না।";
  const notice2 = settings.memoNoticeLine2 || "৪০ দিনের মধ্যে কাপড় না লইলে ক্ষতি সাধনে কর্তৃপক্ষ দায়ী নহে।";
  let notice3 = settings.memoNoticeLine3 || "কাপড় ধোয়ার পরে কোনো অভিযোগ গ্রহণযোগ্য হবে না।";
  const specialBadge = settings.memoSpecialBadge || "২ ঘন্টায় থ্রি পিস ডেলিভারী দেওয়া হয়";
  const weeklyHoliday = settings.memoWeeklyHoliday || "শুক্রবার বন্ধ";
  const shopPhone = settings.shopPhone || "০১৭৩৭৩৮০৯১৫, ০১৭৮০৮৬৩৭৭৬";
  const shopName = settings.shopName || "SUROVI TAILORS";
  const shopSub = settings.shopSubtitle || "লেডিস ও জেন্টস দর্জি";

  // পোশাক ও বিবরণ আইটেম তালিকা
  const combinedItems = [];
  orders.forEach((o) => {
    const memTag = (o.familyMember === "নিজের" || o.familyMember === "নিজের/মা" || o.familyMember === "মা") ? "স্ত্রী" : (o.familyMember || "");
    const orderNoBadge = `#${toBn(o.orderNo || "")}`;
    if (Array.isArray(o.itemsList) && o.itemsList.length > 0) {
      const pajamaItem = o.itemsList.find((it) => it.type === "pajama" || (it.name?.includes("পায়জামা") && it.type !== "kamiz" && !it.isCombo));
      const pajamaHasSeparateRate = Boolean(pajamaItem && (num(pajamaItem.rate) > 0 || (pajamaItem.total != null && num(pajamaItem.total) > 0)));
      const billable = o.itemsList.filter((it) => !it.isComboPart || (it.type === "pajama" && pajamaHasSeparateRate));
      const list = billable.length > 0 ? billable : o.itemsList;
      list.forEach((it) => {
        const q = num(it.quantity) || num(o.quantity) || 1;
        const t = it.total != null ? num(it.total) : (num(it.rate) > 0 ? num(it.rate) * q : (num(o.total) || 0));
        const r = it.rate != null && num(it.rate) > 0 ? num(it.rate) : (t && q > 1 ? Math.round(t / q) : t);
        combinedItems.push({
          orderNo: o.orderNo,
          orderNoBadge,
          memTag,
          name: it.name || "পোশাক",
          qty: q,
          rate: r,
          total: t
        });
      });
    } else {
      const q = num(o.quantity) || 1;
      const t = num(o.total) || 0;
      const r = num(o.rate) || (t && q > 1 ? Math.round(t / q) : t);
      combinedItems.push({
        orderNo: o.orderNo,
        orderNoBadge,
        memTag,
        name: o.items || "পোশাক",
        qty: q,
        rate: r,
        total: t
      });
    }
  });

  const tableRowsHtml = combinedItems.map((it, i) => {
    let priceStr = "—";
    if (it.total != null) {
      if (it.qty > 1 && it.rate) {
        priceStr = `${toBn(it.rate)} × ${toBn(it.qty)} = ${toBn(it.total)}/-`;
      } else {
        priceStr = `${toBn(it.total)}/-`;
      }
    }
    return `
      <tr class="memo-item-tr">
        <td class="memo-td memo-td-desc">${toBn(i + 1)}. <span style="font-weight:700;color:#1e293b">${esc(it.orderNoBadge)}</span> ${esc(it.name)}</td>
        <td class="memo-td memo-td-qty">${toBn(it.qty)}</td>
        <td class="memo-td memo-td-price">${priceStr}</td>
      </tr>
    `;
  }).join("");

  const orderNumbersStr = orders.map((o) => `#${toBn(o.orderNo || "")}`).join(", ");

  return `
    <div class="memo-receipt-page family-receipt-page" data-page="1">
      <div class="memo-receipt-frame">
        <!-- ১. শীর্ষ বার -->
        <div class="memo-top-bar">
          <div class="memo-brand-block">
            ${showLogo && settings.shopLogo
      ? `<img src="${settings.shopLogo}" alt="লোগো" class="memo-logo-img" />`
      : `<div class="memo-logo-monogram">✂️</div>`}
            <div class="memo-brand-text">
              <h1 class="memo-shop-name">${esc(shopName)}</h1>
              <div class="memo-shop-sub">${esc(shopSub)}</div>
            </div>
          </div>

          <div class="memo-top-meta-fields">
            <div class="memo-meta-field">
              <span class="memo-field-lbl">অর্ডারসমূহ-</span>
              <span class="memo-field-val memo-dotted-val" style="font-weight:700;color:var(--brand)">${orderNumbersStr}</span>
            </div>
            <div class="memo-meta-field">
              <span class="memo-field-lbl">ডেলিভারি তাং-</span>
              <span class="memo-field-val memo-dotted-val">${deliveryDateStr}</span>
            </div>
          </div>
        </div>

        <!-- ২. তিন কলামের মূল বডি -->
        <div class="memo-body-grid">
          <!-- বাম কলাম -->
          <div class="memo-notice-card">
            <div class="memo-notice-header">${esc(noticeTitle)}</div>
            <div class="memo-notice-list">
              <div class="memo-notice-item">১. ${esc(notice1)}</div>
              <div class="memo-notice-item">২. ${esc(notice2)}</div>
              <div class="memo-notice-item">৩. ${esc(notice3)}</div>
            </div>
            <div class="memo-special-badge">${esc(specialBadge)}</div>
          </div>

          <!-- মাঝের কলাম: গ্রাহক তথ্য + হিসাব টেবিল -->
          <div class="memo-center-card">
            <div class="memo-customer-row">
              <div class="memo-meta-field" style="flex:1.2;min-width:0;">
                <span class="memo-field-lbl">নাম-</span>
                <span class="memo-field-val memo-dotted-val" style="font-weight:700;">${esc(first.customerName || "সম্মানিত গ্রাহক")}</span>
              </div>
              <div class="memo-meta-field" style="flex:1;min-width:0;">
                <span class="memo-field-lbl">মোবাইল-</span>
                <span class="memo-field-val memo-dotted-val">${formatPhone(first.customerPhone || "")}</span>
              </div>
            </div>

            <table class="memo-calc-table">
              <thead>
                <tr class="memo-th-tr">
                  <th class="memo-th memo-th-desc">পোশাক ও বিবরণ</th>
                  <th class="memo-th memo-th-qty">সংখ্যা</th>
                  <th class="memo-th memo-th-price">টাকা</th>
                </tr>
              </thead>
              <tbody>
                ${tableRowsHtml}
                <tr class="memo-sum-tr">
                  <td class="memo-sum-lbl" colspan="2">সর্বমোট বিল:</td>
                  <td class="memo-sum-val">${toBn(totalBill)}/-</td>
                </tr>
                ${totalDiscount > 0 ? `
                <tr class="memo-sum-tr">
                  <td class="memo-sum-lbl" colspan="2">ছাড়:</td>
                  <td class="memo-sum-val">${toBn(totalDiscount)}/-</td>
                </tr>` : ""}
                <tr class="memo-sum-tr">
                  <td class="memo-sum-lbl" colspan="2">মোট অগ্রিম জমা:</td>
                  <td class="memo-sum-val memo-val-paid">${toBn(totalPaid)}/-</td>
                </tr>
                <tr class="memo-sum-tr memo-due-tr">
                  <td class="memo-sum-lbl" colspan="2">অবশিষ্ট মোট বাকি:</td>
                  <td class="memo-sum-val memo-val-due">${toBn(totalDue)}/-</td>
                </tr>
              </tbody>
            </table>

            <div class="memo-center-footer">
              <span class="memo-holiday">${esc(weeklyHoliday)}</span>
              ${showContact ? `<span class="memo-shop-phones">মোবাঃ ${esc(formatPhone(shopPhone))}</span>` : ""}
              ${showSign ? `<span class="memo-sign-line">অপারেটর: <b>${esc(first.createdByStaffName || first.createdBy?.name || "ক্যাশিয়ার")}</b> · স্বাক্ষর: <span class="memo-sign-dots"></span></span>` : ""}
            </div>
          </div>

          <!-- ডান কলাম: QR কোড -->
          <div class="memo-qr-card">
            ${showQR ? `
              <div class="memo-qr-image">${qrSvg}</div>
              <div class="memo-qr-desc">QR কোডটি স্ক্যান করে অর্ডারের বর্তমান অবস্থা রিয়েল টাইমে দেখুন</div>
            ` : `
              <div class="memo-qr-placeholder">
                <span style="font-size:24px;">✂️</span>
                <div style="font-size:8px;font-weight:700;color:var(--brand);margin-top:4px;">${esc(shopName)}</div>
                <div style="font-size:7px;color:#64748b;margin-top:2px;">আমাদের সাথে থাকার জন্য ধন্যবাদ!</div>
              </div>
            `}
          </div>
        </div>
      </div>
    </div>
  `;
}

/**
 * প্রধান এক্সপোর্ট: একক বা বাল্ক অর্ডার রসিদ প্রিন্ট প্রিভিউ উইন্ডো ওপেন করে
 * ডিফল্ট ফরম্যাট: মেমো ফরম্যাট (৭″ × ৩″ ল্যান্ডস্কেপ ভাউচার)
 * বিকল্প ফরম্যাট: A6 Portrait (১০৫ মিমি × ১৪৮ মিমি)
 * @param {object|array} orderOrOrders 
 * @param {array|object} paymentsOrSettings 
 * @param {object|null} maybeSettings
 */
export function printOrderReceipt(orderOrOrders, paymentsOrSettings = [], maybeSettings = null) {
  const list = Array.isArray(orderOrOrders) ? orderOrOrders : [orderOrOrders];
  if (!list.length) return;

  let payments = [];
  let explicitSettings = null;

  if (Array.isArray(paymentsOrSettings)) {
    payments = paymentsOrSettings;
    if (maybeSettings && typeof maybeSettings === "object") {
      explicitSettings = maybeSettings;
    }
  } else if (paymentsOrSettings && typeof paymentsOrSettings === "object") {
    explicitSettings = paymentsOrSettings;
  }

  const settings = explicitSettings || getSettings();
  const brandColor = "#D92338";

  // ডিফল্ট ফরম্যাট নির্বাচন (মেমো ৭″ × ৩″ ডিফল্ট)
  let savedFormat = null;
  try {
    savedFormat = localStorage.getItem("tailor_receipt_format");
  } catch (e) { }

  const isMulti = list.length > 1;
  const isFamilyRequested = Boolean(settings.isFamilyMode);
  const defaultFormat = isFamilyRequested ? "family_memo" : (savedFormat || settings.receiptFormat || "memo_7x3");

  // উভয় ফরম্যাটের জন্য পেজ তৈরি রাখা হয় যাতে প্রিভিউ টুলবার থেকে তাৎক্ষণিক টগল করা যায়
  const memoPagesHtml = list.map((order, idx) =>
    buildSingleMemo7x3ReceiptPage(order, settings, payments, idx, list.length)
  ).join("");

  const a6PagesHtml = list.map((order, idx) =>
    buildSingleA6ReceiptPage(order, settings, payments, idx, list.length)
  ).join("");

  const familyCombinedMemoHtml = buildCombinedFamilyMemoPage(list, settings);

  const initialPagesHtml = defaultFormat === "family_memo"
    ? familyCombinedMemoHtml
    : (defaultFormat === "a6_portrait" ? a6PagesHtml : memoPagesHtml);

  const fullDoc = `<!DOCTYPE html>
<html lang="bn-BD" dir="ltr">
<head>
  <meta charset="UTF-8"/>
  <meta name="viewport" content="width=device-width, initial-scale=1"/>
  <title>অর্ডার রসিদ — ${esc(settings.shopName || "সুরভী টেইলার্স")}</title>
  <link rel="preconnect" href="https://fonts.googleapis.com" />
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
  <link href="https://fonts.googleapis.com/css2?family=Hind+Siliguri:wght@400;500;600;700;800&family=Noto+Sans+Bengali:wght@400;500;600;700&display=swap" rel="stylesheet"/>
  
  <style id="dynamicPagePrintStyle">
    @page {
      ${defaultFormat === "a6_portrait" ? "size: A6 portrait; margin: 4mm;" : "size: 7in auto; margin: 0;"}
    }
  </style>

  <style>
    /* CSS ভ্যারিয়েবল ও ব্র্যান্ড কালার */
    :root {
      --brand: ${brandColor};
      --brand-dark: #991b1b;
      --brand-light: #fff1f2;
      --ink: #0f172a;
      --ink-dim: #475569;
      --line: #cbd5e1;
      --line-subtle: #e2e8f0;
      --success: #059669;
      --danger: #dc2626;
    }

    * { box-sizing: border-box; margin: 0; padding: 0; }
    html, body {
      font-family: "Noto Sans Bengali", "Hind Siliguri", system-ui, -apple-system, sans-serif;
      font-size: 11px;
      color: var(--ink);
      background: #e2e8f0;
      -webkit-print-color-adjust: exact;
      print-color-adjust: exact;
      line-height: 1.4;
    }

    /* ---------- প্রিভিউ টুলবার (স্ক্রিনে দৃশ্যমান, প্রিন্টে লুকায়িত) ---------- */
    .preview-toolbar {
      position: sticky;
      top: 0;
      background: #0f172a;
      color: #ffffff;
      padding: 10px 18px;
      display: flex;
      justify-content: space-between;
      align-items: center;
      box-shadow: 0 4px 14px rgba(0,0,0,0.25);
      z-index: 1000;
      flex-wrap: wrap;
      gap: 10px;
    }

    .toolbar-left {
      display: flex;
      align-items: center;
      gap: 12px;
      flex-wrap: wrap;
    }

    .toolbar-title {
      font-size: 14.5px;
      font-weight: 700;
      display: flex;
      align-items: center;
      gap: 6px;
    }

    .toolbar-badge {
      font-size: 11px;
      background: var(--brand);
      color: #ffffff;
      padding: 2px 8px;
      border-radius: 12px;
      font-weight: 700;
    }

    .toolbar-format-picker {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      background: rgba(255,255,255,0.08);
      padding: 2px 8px;
      border-radius: 6px;
    }

    .toolbar-select {
      font-family: inherit;
      font-size: 11.5px;
      font-weight: 700;
      padding: 4px 8px;
      border: 1px solid rgba(255,255,255,0.3);
      border-radius: 6px;
      background: #1e293b;
      color: #ffffff;
      cursor: pointer;
      outline: none;
    }

    .toolbar-select option {
      background: #0f172a;
      color: #ffffff;
    }

    .toolbar-nav {
      display: flex;
      align-items: center;
      gap: 6px;
      background: rgba(255,255,255,0.1);
      padding: 3px 8px;
      border-radius: 8px;
    }

    .toolbar-btn {
      font-family: inherit;
      font-size: 12px;
      font-weight: 600;
      padding: 4px 10px;
      border: 1px solid rgba(255,255,255,0.2);
      border-radius: 6px;
      background: rgba(255,255,255,0.15);
      color: #ffffff;
      cursor: pointer;
      transition: all 0.15s ease;
    }

    .toolbar-btn:hover {
      background: rgba(255,255,255,0.25);
    }

    .toolbar-right {
      display: flex;
      align-items: center;
      gap: 8px;
    }

    .btn-print-main {
      background: var(--brand);
      color: #ffffff;
      border: none;
      padding: 7px 16px;
      border-radius: 8px;
      font-size: 13.5px;
      font-weight: 700;
      cursor: pointer;
      display: inline-flex;
      align-items: center;
      gap: 6px;
      box-shadow: 0 2px 6px rgba(0,0,0,0.2);
    }

    .btn-print-main:hover {
      filter: brightness(1.1);
    }

    .btn-close-main {
      background: #334155;
      color: #ffffff;
      border: none;
      padding: 7px 14px;
      border-radius: 8px;
      font-size: 13px;
      cursor: pointer;
    }

    /* ---------- প্রিভিউ স্টেজ ও পেপার কন্টেইনার ---------- */
    .print-stage {
      padding: 12px 8px;
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 12px;
      transition: transform 0.2s ease;
      transform-origin: top center;
    }

    /* -------------------------------------------------------------
       ১. মেমো রসিদ স্পেসিফিকেশন (Memo 7" Landscape - স্লিম ও সুষম)
       অতিরিক্ত ফাঁকা জায়গা পরিহার করে নিখুঁত টাইট লেআউট
       ------------------------------------------------------------- */
    .memo-receipt-page {
      width: 7in;
      max-width: 7in;
      height: auto;
      min-height: auto;
      background: #ffffff;
      box-shadow: 0 4px 16px rgba(0,0,0,0.1), 0 1px 4px rgba(0,0,0,0.06);
      border-radius: 4px;
      padding: 0.06in 0.08in;
      box-sizing: border-box;
      overflow: hidden;
      position: relative;
      display: flex;
      flex-direction: column;
    }

    .memo-receipt-frame {
      width: 100%;
      border: 1.5px solid #b91c1c;
      border-radius: 3px;
      padding: 5px 7px;
      box-sizing: border-box;
      display: flex;
      flex-direction: column;
      gap: 4px;
      background: #ffffff;
      overflow: hidden;
    }

    .memo-top-bar {
      display: flex;
      justify-content: space-between;
      align-items: center;
      border-bottom: 1.5px solid var(--brand);
      padding-bottom: 2px;
      margin-bottom: 2px;
    }

    .memo-brand-block {
      display: flex;
      align-items: center;
      gap: 5px;
    }

    .memo-logo-monogram {
      width: 22px;
      height: 22px;
      border-radius: 50%;
      border: 1.5px solid var(--brand);
      display: flex;
      align-items: center;
      justify-content: center;
      font-size: 12px;
      color: var(--brand);
      background: #fff1f2;
      flex: none;
    }

    .memo-logo-img {
      max-height: 22px;
      max-width: 44px;
      object-fit: contain;
    }

    .memo-shop-name {
      font-size: 13px;
      font-weight: 800;
      color: #0f172a;
      line-height: 1.1;
      letter-spacing: 0.2px;
    }

    .memo-shop-sub {
      font-size: 7.5px;
      color: #64748b;
      line-height: 1;
      margin-top: 1px;
    }

    .memo-top-meta-fields {
      display: flex;
      align-items: center;
      gap: 10px;
      font-size: 8.5px;
      color: #334155;
    }

    .memo-meta-field {
      display: flex;
      align-items: baseline;
      gap: 2px;
    }

    .memo-field-lbl {
      font-weight: 700;
      color: #1e293b;
      white-space: nowrap;
    }

    .memo-dotted-val {
      border-bottom: 1px dotted #94a3b8;
      padding: 0 4px;
      font-weight: 700;
      color: #0f172a;
    }

    .memo-del-date {
      color: var(--brand);
      font-weight: 800;
    }

    .memo-body-grid {
      display: grid;
      grid-template-columns: 1.15fr 2.35fr 1.05fr;
      gap: 5px;
      align-items: stretch;
    }

    .memo-notice-card {
      border: 1px solid var(--brand);
      background: #fff8f8;
      border-radius: 4px;
      padding: 4px 5px;
      display: flex;
      flex-direction: column;
      justify-content: space-between;
      gap: 3px;
    }

    .memo-notice-header {
      color: var(--brand);
      font-weight: 800;
      font-size: 9px;
      margin-bottom: 1px;
    }

    .memo-notice-list {
      display: flex;
      flex-direction: column;
      gap: 2px;
    }

    .memo-notice-item {
      font-size: 7.5px;
      line-height: 1.25;
      color: #1e293b;
    }

    .memo-special-badge {
      background: var(--brand);
      color: #ffffff;
      font-size: 7px;
      font-weight: 700;
      text-align: center;
      padding: 2px 2px;
      border-radius: 3px;
      line-height: 1.15;
      margin-top: 3px;
      box-shadow: 0 1px 2px rgba(0,0,0,0.12);
    }

    .memo-center-card {
      display: flex;
      flex-direction: column;
      gap: 2.5px;
      min-width: 0;
    }

    .memo-customer-row {
      display: flex;
      align-items: center;
      gap: 8px;
      font-size: 8.5px;
      padding-bottom: 1.5px;
      border-bottom: 1px dotted #cbd5e1;
    }

    .memo-calc-table {
      width: 100%;
      border-collapse: collapse;
      font-size: 8.5px;
      line-height: 1.15;
    }

    .memo-th-tr {
      background: var(--brand);
      color: #ffffff;
    }

    .memo-th {
      padding: 1.5px 3px;
      font-weight: 700;
      border: 1px solid var(--brand-dark);
      text-align: left;
    }

    .memo-th-qty {
      width: 28px;
      text-align: center;
    }

    .memo-th-price {
      width: 78px;
      text-align: right;
    }

    .memo-item-tr {
      border-bottom: 1px solid #e2e8f0;
    }

    .memo-td {
      padding: 1.5px 3px;
      border: 1px solid #e2e8f0;
      vertical-align: middle;
    }

    .memo-td-desc {
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
      max-width: 120px;
    }

    .memo-td-qty {
      text-align: center;
    }

    .memo-td-price {
      text-align: right;
      font-weight: 700;
      white-space: nowrap;
      font-size: 8px;
    }

    .memo-sum-tr {
      border-top: 1px solid #cbd5e1;
    }

    .memo-sum-lbl {
      text-align: right;
      padding: 1px 4px;
      font-weight: 700;
      color: #334155;
      border: 1px solid #e2e8f0;
      font-size: 7.5px;
    }

    .memo-sum-val {
      text-align: right;
      padding: 1px 4px;
      font-weight: 700;
      color: #0f172a;
      border: 1px solid #e2e8f0;
      font-size: 7.5px;
    }

    .memo-val-paid {
      color: var(--success);
    }

    .memo-due-tr {
      background: #fef2f2;
    }

    .memo-due-tr .memo-sum-lbl {
      color: var(--brand);
      font-weight: 800;
      border: 1px solid #fecaca;
    }

    .memo-val-due {
      color: var(--brand);
      font-weight: 800;
      border: 1px solid #fecaca;
      font-size: 8px;
    }

    .memo-center-footer {
      display: flex;
      justify-content: space-between;
      align-items: center;
      font-size: 7px;
      color: #475569;
      border-top: 1px dotted #94a3b8;
      padding-top: 2px;
      margin-top: 1px;
    }

    .memo-holiday {
      color: var(--brand);
      font-weight: 700;
    }

    .memo-shop-phones {
      font-weight: 600;
    }

    .memo-sign-line {
      display: inline-flex;
      align-items: baseline;
      gap: 2px;
    }

    .memo-sign-dots {
      display: inline-block;
      width: 45px;
      border-bottom: 1px dotted #64748b;
    }

    .memo-qr-card {
      border: 1.5px dashed var(--brand);
      border-radius: 4px;
      padding: 3px 2px;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      gap: 2.5px;
      text-align: center;
      background: #ffffff;
    }

    .memo-qr-image {
      line-height: 1;
      display: flex;
      justify-content: center;
    }

    .memo-qr-title {
      color: var(--brand);
      font-size: 7.5px;
      font-weight: 800;
      line-height: 1.15;
    }

    .memo-qr-desc {
      font-size: 6.2px;
      color: #64748b;
      line-height: 1.1;
      max-width: 105px;
    }

    .memo-qr-tag {
      background: #0f172a;
      color: #ffffff;
      font-size: 6.5px;
      font-weight: 800;
      padding: 1.5px 6px;
      border-radius: 6px;
      letter-spacing: 0.4px;
    }

    .memo-qr-placeholder {
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      height: 100%;
    }

    /* -------------------------------------------------------------
       ২. A6 পোর্ট্রেট রসিদ স্পেসিফিকেশন (১০৫ মিমি × ১৪৮ মিমি)
       ------------------------------------------------------------- */
    .a6-receipt-page {
      width: 105mm;
      height: 148mm;
      min-height: 148mm;
      max-height: 148mm;
      background: #ffffff;
      box-shadow: 0 8px 24px rgba(0,0,0,0.12), 0 2px 6px rgba(0,0,0,0.06);
      border-radius: 6px;
      padding: 4mm 5mm;
      box-sizing: border-box;
      overflow: hidden;
      position: relative;
      display: flex;
      flex-direction: column;
    }

    .a6-receipt-container {
      width: 100%;
      height: 100%;
      display: flex;
      flex-direction: column;
      justify-content: space-between;
      border: 1.5px solid var(--line);
      border-radius: 6px;
      padding: 6px 8px;
      background: #ffffff;
      overflow: hidden;
    }

    /* A6 হেডার */
    .rc-header {
      text-align: center;
      border-bottom: 2px solid var(--brand);
      padding-bottom: 4px;
    }

    .rc-brand-row {
      display: flex;
      align-items: center;
      justify-content: center;
      gap: 6px;
    }

    .rc-brand-icon {
      font-size: 19px;
      line-height: 1;
    }

    .rc-logo-img {
      max-height: 28px;
      max-width: 56px;
      object-fit: contain;
    }

    .rc-shop-name {
      font-size: 16.5px;
      font-weight: 800;
      color: var(--brand);
      line-height: 1.15;
      letter-spacing: -0.2px;
    }

    .rc-shop-type {
      font-size: 9.5px;
      font-weight: 700;
      color: var(--ink-dim);
      line-height: 1.1;
      margin-top: 1px;
    }

    .rc-contact-bar {
      font-size: 9.5px;
      color: var(--ink-dim);
      margin-top: 2px;
      font-weight: 600;
    }

    /* A6 রসিদ শিরোনাম ও মেটা স্ট্রিপ */
    .rc-meta-strip {
      display: flex;
      justify-content: space-between;
      align-items: center;
      background: var(--brand-light);
      border: 1px solid var(--line-subtle);
      border-radius: 5px;
      padding: 3px 8px;
      margin: 3px 0 2px;
    }

    .rc-title-badge {
      font-size: 10px;
      font-weight: 800;
      color: var(--brand);
      text-transform: uppercase;
      letter-spacing: 0.3px;
    }

    .rc-order-no {
      font-size: 14px;
      font-weight: 800;
      color: var(--ink);
    }

    .rc-status-pill {
      font-size: 9px;
      font-weight: 700;
      background: #ffffff;
      border: 1px solid var(--line);
      padding: 1.5px 6px;
      border-radius: 12px;
      color: var(--ink-dim);
    }

    .rc-dates-row {
      display: flex;
      justify-content: space-between;
      align-items: center;
      font-size: 10px;
      padding: 2px 0;
    }

    .rc-lbl {
      color: var(--ink-dim);
      font-size: 9.5px;
    }

    .rc-order-date-box {
      font-size: 10px;
    }

    .rc-del-highlight {
      background: #fef2f2;
      border: 1px solid #fecaca;
      padding: 2px 7px;
      border-radius: 4px;
    }

    .rc-del-val {
      color: var(--danger);
      font-size: 10.5px;
      font-weight: 800;
    }

    .rc-cust-box {
      background: #f8fafc;
      border: 1px solid var(--line-subtle);
      border-radius: 5px;
      padding: 4px 8px;
      font-size: 10px;
      margin: 2px 0;
    }

    .rc-cust-row {
      display: flex;
      justify-content: space-between;
      align-items: center;
    }

    .rc-cust-name {
      color: var(--ink);
      font-size: 10.5px;
    }

    .rc-cust-phone {
      color: var(--ink-dim);
      font-size: 10px;
    }

    .rc-cust-addr {
      font-size: 9px;
      color: var(--ink-dim);
      margin-top: 2px;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }

    .rc-box {
      border: 1px solid var(--line-subtle);
      border-radius: 5px;
      padding: 4px 6px;
      margin: 2px 0;
      background: #ffffff;
    }

    .rc-sec-title {
      font-size: 9px;
      font-weight: 800;
      color: var(--brand);
      text-transform: uppercase;
      letter-spacing: 0.3px;
      border-bottom: 1px solid var(--line-subtle);
      padding-bottom: 2px;
      margin-bottom: 3px;
    }

    .rc-items-list {
      display: flex;
      flex-direction: column;
      gap: 3px;
    }

    .rc-item-card {
      padding: 2px 0;
      border-bottom: 1px dashed #f1f5f9;
    }

    .rc-item-card:last-child {
      border-bottom: none;
    }

    .rc-item-top {
      display: flex;
      justify-content: space-between;
      align-items: center;
      font-size: 10.5px;
    }

    .rc-item-title {
      color: var(--ink);
    }

    .rc-item-badge {
      font-size: 9px;
      background: #e0f2fe;
      color: #0369a1;
      padding: 1px 5px;
      border-radius: 4px;
      font-weight: 700;
      margin-left: 4px;
    }

    .rc-item-count {
      font-size: 9.5px;
      font-weight: 800;
      color: var(--ink);
      background: #f1f5f9;
      padding: 1px 6px;
      border-radius: 4px;
    }

    .rc-item-sub {
      font-size: 9px;
      color: var(--ink-dim);
      margin-top: 1px;
    }

    .rc-item-note {
      font-size: 8.5px;
      color: #b45309;
      margin-top: 1px;
      font-style: italic;
    }

    .rc-payment-grid {
      display: grid;
      grid-template-columns: 1fr 1fr 1.3fr;
      gap: 5px;
      margin: 3px 0;
    }

    .rc-pay-cell {
      border: 1px solid var(--line);
      border-radius: 5px;
      padding: 3px 4px;
      text-align: center;
      background: #f8fafc;
      display: flex;
      flex-direction: column;
      justify-content: center;
    }

    .rc-pay-lbl {
      font-size: 8.5px;
      color: var(--ink-dim);
      font-weight: 700;
      text-transform: uppercase;
    }

    .rc-pay-val {
      font-size: 12px;
      font-weight: 800;
      line-height: 1.1;
      margin-top: 1px;
    }

    .rc-val-total {
      color: var(--ink);
    }

    .rc-val-paid {
      color: var(--success);
    }

    .rc-due-highlight {
      background: #fef2f2;
      border: 1.5px solid #fecaca;
    }

    .rc-val-due {
      color: var(--danger);
      font-size: 13.5px;
    }

    .rc-qr-footer-row {
      display: flex;
      align-items: center;
      gap: 8px;
      border-top: 1px dashed var(--line);
      padding-top: 4px;
      margin-top: 2px;
    }

    .rc-qr-code {
      flex: none;
      line-height: 1;
      border: 1px solid var(--line);
      padding: 2px;
      border-radius: 4px;
      background: #ffffff;
    }

    .rc-qr-msg {
      flex: 1;
      min-width: 0;
    }

    .rc-qr-bold {
      font-size: 9.5px;
      font-weight: 700;
      color: var(--brand);
      line-height: 1.25;
    }

    .rc-thanks-note {
      font-size: 8px;
      color: var(--ink-dim);
      line-height: 1.25;
      margin-top: 2px;
    }

    .rc-thanks-full {
      width: 100%;
      text-align: center;
      font-size: 8.5px;
      color: var(--ink-dim);
    }

    .rc-custom-notice {
      font-size: 8px;
      color: #64748b;
      text-align: center;
      line-height: 1.2;
      margin-top: 2px;
      border-top: 1px dotted var(--line-subtle);
      padding-top: 2px;
    }

    .rc-signatures-row {
      display: flex;
      justify-content: space-between;
      margin-top: 6px;
      padding-top: 4px;
      border-top: 1px dotted #94a3b8;
      font-size: 8.5px;
      color: var(--ink-dim);
    }

    .rc-sign-line {
      display: inline-block;
      text-align: center;
      min-width: 80px;
    }

    /* ---------- প্রিন্ট ইঞ্জিনিয়ারিং (PRINT CSS) ---------- */
    @media print {
      html, body {
        background: #ffffff !important;
        margin: 0 !important;
        padding: 0 !important;
        width: 100% !important;
      }

      .preview-toolbar, .no-print {
        display: none !important;
      }

      .print-stage {
        padding: 0 !important;
        margin: 0 !important;
        background: transparent !important;
        gap: 0 !important;
        display: block !important;
        transform: none !important;
      }

      /* মেমো প্রিন্ট মোড: অতিরিক্ত কোনো ফাঁকা জায়গা ছাড়া ন্যাচারাল স্লিম সাইজ */
      body.format-memo_7x3 .memo-receipt-page,
      body.format-family_memo .memo-receipt-page {
        width: 7in !important;
        max-width: 7in !important;
        height: auto !important;
        min-height: auto !important;
        max-height: none !important;
        margin: 0 auto !important;
        padding: 0.05in 0.08in !important;
        box-shadow: none !important;
        border: none !important;
        border-radius: 0 !important;
        page-break-before: auto !important;
        page-break-after: always !important;
        break-after: page !important;
        page-break-inside: avoid !important;
        break-inside: avoid !important;
        overflow: hidden !important;
        display: flex !important;
      }

      body.format-memo_7x3 .memo-receipt-page:last-child,
      body.format-family_memo .memo-receipt-page:last-child {
        page-break-after: auto !important;
        break-after: auto !important;
      }

      /* A6 পোর্ট্রেট প্রিন্ট মোড */
      body.format-a6_portrait .a6-receipt-page {
        width: 97mm !important;
        max-width: 97mm !important;
        height: 140mm !important;
        max-height: 140mm !important;
        margin: 0 !important;
        padding: 0 !important;
        box-shadow: none !important;
        border: none !important;
        border-radius: 0 !important;
        page-break-before: auto !important;
        page-break-after: always !important;
        break-after: page !important;
        page-break-inside: avoid !important;
        break-inside: avoid !important;
        overflow: hidden !important;
        display: block !important;
      }

      body.format-a6_portrait .a6-receipt-page:last-child {
        page-break-after: auto !important;
        break-after: auto !important;
      }

      .a6-receipt-container {
        border: 1px solid #cbd5e1 !important;
        height: 100% !important;
        max-height: 140mm !important;
      }
    }
  </style>
</head>
<body class="format-${defaultFormat === 'family_memo' ? 'memo_7x3' : defaultFormat}">
  <!-- প্রিভিউ টুলবার -->
  <header class="preview-toolbar no-print">
    <div class="toolbar-left">
      <div class="toolbar-title">
        <span>🧾 অর্ডার রসিদ</span>
        <span class="toolbar-badge" id="formatBadge">${defaultFormat === "family_memo" ? "যৌথ ফ্যামিলি মেমো" : (defaultFormat === "a6_portrait" ? "A6 পোর্ট্রেট" : "৭″ × ৩″ মেমো")}</span>
      </div>

      <!-- ফরম্যাট সুইচার (মেমো ডিফল্ট, A6 পোর্ট্রেট বিকল্প, যৌথ ফ্যামিলি) -->
      <div class="toolbar-format-picker">
        <span style="font-size:11.5px;color:#cbd5e1">রসিদ ফরম্যাট:</span>
        <select id="receiptFormatSelect" class="toolbar-select">
          ${isMulti ? `<option value="family_memo" ${defaultFormat === "family_memo" ? "selected" : ""}>👨‍👩‍👧‍👦 ১ পেজে যৌথ ফ্যামিলি রসিদ (${toBn(list.length)}টি ড্রেস)</option>` : ""}
          <option value="memo_7x3" ${defaultFormat === "memo_7x3" ? "selected" : ""}>মেমো ফরম্যাট (৭″ × ৩″) [ডিফল্ট]</option>
          <option value="a6_portrait" ${defaultFormat === "a6_portrait" ? "selected" : ""}>এ-সিক্স (A6 Portrait)</option>
        </select>
      </div>

      ${list.length > 1 ? `
        <div class="toolbar-nav">
          <button class="toolbar-btn" id="btnFamilyModeToggle" style="background:#b91c1c;color:#fff;font-weight:700;margin-right:4px">👨‍👩‍👧‍👦 যৌথ ফ্যামিলি রসিদ</button>
          <button class="toolbar-btn" id="btnPrevPage">◀ আগেরটি</button>
          <span style="font-size:12px;font-weight:700;padding:0 4px" id="pageIndicator">১ / ${toBn(list.length)}</span>
          <button class="toolbar-btn" id="btnNextPage">পরেরটি ▶</button>
          <button class="toolbar-btn" id="btnToggleAll" style="margin-left:6px">সবগুলো একসাথে</button>
        </div>
      ` : `
        <span style="font-size:11.5px;color:#94a3b8" id="formatDimensionDesc">${defaultFormat === "a6_portrait" ? "১০৫ মিমি × ১৪৮ মিমি পোর্ট্রেট" : "৭ ইঞ্চি × ৩ ইঞ্চি ল্যান্ডস্কেপ ভাউচার"}</span>
      `}
    </div>

    <div class="toolbar-right">
      <div style="display:flex;align-items:center;gap:4px;margin-right:8px">
        <button class="toolbar-btn" id="btnZoomOut" title="ছোট করুন">🔍 -</button>
        <button class="toolbar-btn" id="btnZoomReset" title="স্বাভাবিক সাইজ">১০০%</button>
        <button class="toolbar-btn" id="btnZoomIn" title="বড় করুন">🔍 +</button>
      </div>

      <button class="btn-print-main" id="btnPrint">
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><polyline points="6 9 6 2 18 2 18 9"/><path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"/><rect width="12" height="8" x="6" y="14"/></svg>
        <span id="btnPrintLabel">${defaultFormat === "family_memo" ? "প্রিন্ট করুন (যৌথ ফ্যামিলি রসিদ)" : (defaultFormat === "a6_portrait" ? "প্রিন্ট করুন (A6)" : "প্রিন্ট করুন (৭″×৩″ মেমো)")}</span>
      </button>

      <button class="btn-close-main" onclick="window.close()">✕ বন্ধ করুন</button>
    </div>
  </header>

  <!-- প্রিভিউ স্টেজ -->
  <main class="print-stage" id="printStage">
    ${initialPagesHtml}
  </main>

  <script>
    (function() {
      const totalPages = ${list.length};
      let currentPage = 1;
      let isSingleView = false;
      let zoomLevel = 1.0;
      let activeFormat = "${defaultFormat}";

      const memoHtml = ${JSON.stringify(memoPagesHtml)};
      const a6Html = ${JSON.stringify(a6PagesHtml)};
      const familyHtml = ${JSON.stringify(familyCombinedMemoHtml)};

      const stage = document.getElementById("printStage");
      const pageIndicator = document.getElementById("pageIndicator");
      const btnPrev = document.getElementById("btnPrevPage");
      const btnNext = document.getElementById("btnNextPage");
      const btnToggle = document.getElementById("btnToggleAll");
      const btnFamToggle = document.getElementById("btnFamilyModeToggle");
      const formatSelect = document.getElementById("receiptFormatSelect");
      const formatBadge = document.getElementById("formatBadge");
      const printLabel = document.getElementById("btnPrintLabel");
      const dimDesc = document.getElementById("formatDimensionDesc");
      const dynamicStyle = document.getElementById("dynamicPagePrintStyle");

      function getPages() {
        return Array.from(document.querySelectorAll(activeFormat === "a6_portrait" ? ".a6-receipt-page" : ".memo-receipt-page"));
      }

      function updateView() {
        const pages = getPages();
        if (!pages.length) return;
        if (activeFormat === "family_memo") {
          pages.forEach((p) => p.style.display = "flex");
          if (pageIndicator) pageIndicator.textContent = "১ পেজে " + totalPages + "টি ড্রেস";
          return;
        }
        if (isSingleView) {
          pages.forEach((p, idx) => {
            p.style.display = (idx + 1 === currentPage) ? "flex" : "none";
          });
          if (pageIndicator) {
            pageIndicator.textContent = currentPage + " / " + totalPages;
          }
          if (btnToggle) btnToggle.textContent = "সবগুলো একসাথে";
        } else {
          pages.forEach((p) => p.style.display = "flex");
          if (pageIndicator) {
            pageIndicator.textContent = "মোট " + totalPages + "টি রসিদ";
          }
          if (btnToggle) btnToggle.textContent = "একটি করে দেখুন";
        }
      }

      function applyFormat(fmt) {
        activeFormat = fmt;
        document.body.className = "format-" + (activeFormat === "family_memo" ? "memo_7x3" : activeFormat);
        if (formatSelect) formatSelect.value = activeFormat;

        if (activeFormat === "family_memo") {
          stage.innerHTML = familyHtml;
          if (formatBadge) formatBadge.textContent = "যৌথ ফ্যামিলি মেমো";
          if (printLabel) printLabel.textContent = "প্রিন্ট করুন (যৌথ ফ্যামিলি রসিদ)";
          if (dimDesc) dimDesc.textContent = "১ পেজে সকল ফ্যামিলি সদস্যের সমন্বিত রসিদ";
          if (dynamicStyle) dynamicStyle.innerHTML = "@page { size: 7in auto; margin: 0; }";
        } else if (activeFormat === "a6_portrait") {
          stage.innerHTML = a6Html;
          if (formatBadge) formatBadge.textContent = "A6 পোর্ট্রেট";
          if (printLabel) printLabel.textContent = "প্রিন্ট করুন (A6)";
          if (dimDesc) dimDesc.textContent = "১০৫ মিমি × ১৪৮ মিমি পোর্ট্রেট";
          if (dynamicStyle) dynamicStyle.innerHTML = "@page { size: A6 portrait; margin: 4mm; }";
        } else {
          stage.innerHTML = memoHtml;
          if (formatBadge) formatBadge.textContent = "৭″ × ৩″ মেমো";
          if (printLabel) printLabel.textContent = "প্রিন্ট করুন (৭″×৩″ মেমো)";
          if (dimDesc) dimDesc.textContent = "৭ ইঞ্চি × ৩ ইঞ্চি ল্যান্ডস্কেপ ভাউচার";
          if (dynamicStyle) dynamicStyle.innerHTML = "@page { size: 7in auto; margin: 0; }";
        }

        currentPage = 1;
        updateView();
      }

      // ফরম্যাট সুইচার
      formatSelect?.addEventListener("change", (e) => {
        applyFormat(e.target.value);
        if (e.target.value !== "family_memo") {
          try { localStorage.setItem("tailor_receipt_format", e.target.value); } catch (err) {}
        }
      });

      btnFamToggle?.addEventListener("click", () => {
        if (activeFormat === "family_memo") {
          applyFormat("memo_7x3");
        } else {
          applyFormat("family_memo");
        }
      });

      btnPrev?.addEventListener("click", () => {
        if (!isSingleView) isSingleView = true;
        if (currentPage > 1) {
          currentPage--;
          updateView();
        }
      });

      btnNext?.addEventListener("click", () => {
        if (!isSingleView) isSingleView = true;
        if (currentPage < totalPages) {
          currentPage++;
          updateView();
        }
      });

      btnToggle?.addEventListener("click", () => {
        isSingleView = !isSingleView;
        updateView();
      });

      // জুম কন্ট্রোল
      document.getElementById("btnZoomIn")?.addEventListener("click", () => {
        zoomLevel = Math.min(1.8, zoomLevel + 0.15);
        stage.style.transform = "scale(" + zoomLevel + ")";
      });

      document.getElementById("btnZoomOut")?.addEventListener("click", () => {
        zoomLevel = Math.max(0.6, zoomLevel - 0.15);
        stage.style.transform = "scale(" + zoomLevel + ")";
      });

      document.getElementById("btnZoomReset")?.addEventListener("click", () => {
        zoomLevel = 1.0;
        stage.style.transform = "scale(1)";
      });

      // প্রিন্ট বাটন
      document.getElementById("btnPrint")?.addEventListener("click", () => {
        const pages = getPages();
        pages.forEach((p) => p.style.display = "flex");
        window.print();
      });

      // কিবোর্ড শর্টকাট
      window.addEventListener("keydown", (e) => {
        if (e.key === "Escape") window.close();
        if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "p") {
          e.preventDefault();
          const pages = getPages();
          pages.forEach((p) => p.style.display = "flex");
          window.print();
        }
        if (e.key === "ArrowLeft") btnPrev?.click();
        if (e.key === "ArrowRight") btnNext?.click();
      });
      // পেজ লোড হলে স্বয়ংক্রিয়ভাবে প্রিন্ট ডায়লগ ওপেন
      window.addEventListener("load", () => {
        setTimeout(() => {
          try {
            const pages = getPages();
            pages.forEach((p) => p.style.display = "flex");
            window.print();
          } catch (e) {}
        }, 450);
      });
    })();
  </script>
</body>
</html>`;

  // উইন্ডো ওপেন করে রসিদ রেন্ডার
  const printWin = window.open("", "_blank", "width=900,height=600");
  if (printWin) {
    printWin.document.open();
    printWin.document.write(fullDoc);
    printWin.document.close();
  } else {
    // পপআপ ব্লকার থাকলে আইফ্রেম দিয়ে সরাসরি প্রিন্ট
    const iframe = document.createElement("iframe");
    iframe.style.cssText = "position:fixed;right:0;bottom:0;width:10px;height:10px;opacity:0.01;border:0;";
    document.body.appendChild(iframe);
    iframe.contentDocument.open();
    iframe.contentDocument.write(fullDoc);
    iframe.contentDocument.close();
    setTimeout(() => {
      try {
        iframe.contentWindow.focus();
        iframe.contentWindow.print();
      } catch (err) { }
      setTimeout(() => iframe.remove(), 2500);
    }, 600);
  }
}

/**
 * একাধিক ফ্যামিলি অর্ডারের সমন্বিত যৌথ ক্যাশ মেমো প্রিন্ট
 * @param {Array} orders 
 * @param {Object|null} maybeSettings 
 */
export function printCombinedFamilyReceipt(orders, maybeSettings = null) {
  const list = Array.isArray(orders) ? orders : [orders];
  if (!list.length) return;
  const settings = maybeSettings || getSettings();
  printOrderReceipt(list, [], { ...settings, isFamilyMode: true });
}
