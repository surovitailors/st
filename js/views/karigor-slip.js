/* =============================================================
   কারিগরের কাজের স্লিপ (Karigor Cutting & Stitching Slip)
   নমুনা ফটোর (Sample) হুবহু ফরম্যাটে তৈরি:
   - A4 সাইজের ঠিক ৪ ভাগের ১ ভাগ (1/4 A4 বা A6 সাইজ, ২×২ গ্রিড)
   - প্রতিটি পোশাকের সুনির্দিষ্ট পরিমাপ টেবিল
   - সমস্ত কাটিং ও সেলাই অপশন (পাইপিন, কর্ড পাইপিন, চেন, প্লেট, পকেট, ফিতা, রাবার, বোম্বে কাটিং, হুক ইত্যাদি) স্পষ্ট বক্সে দৃশ্যমান
   - ডান পাশে টেকনিক্যাল ভেক্টর স্কেচ এবং বাম পাশে কাপড়ের স্যাম্পল লাগানো ও কলমে স্পেশাল নোট লেখার ফাঁকা জায়গা
   - কোনো কাস্টমার নাম বা ফোন নম্বর থাকবে না
   ============================================================= */

import { esc, toBn, formatDateShort, num } from "../utils.js";
import { getSettings, listKarigorTasks } from "../store.js";

/**
 * পোশাকের ধরন অনুযায়ী নমুনা ফটোর হুবহু SVG টেকনিক্যাল স্কেচ তৈরি
 */
function getGarmentSvg(itemType, meas = {}, item = null) {
  const norm = String(item?.name || itemType || "").toLowerCase();
  const type = String(item?.type || "").toLowerCase();

  // ১. কামিজ / বোরখা / কুর্তি / থ্রি-পিস / টু-পিস (নমুনা ২ ও ৪ ফটোর হুবহু)
  if (type === "kamiz" || norm.includes("কামিজ") || norm.includes("কুর্তি") || norm.includes("বোরখা") || norm.includes("বোরকা") || norm.includes("থ্রি-পিস") || norm.includes("থ্রি পিস") || norm.includes("টু-পিস") || norm.includes("টু পিস") || norm.includes("৩ পিস") || norm.includes("২ পিস")) {
    const hipVal = meas.hip ? toBn(meas.hip) : "";
    const hipLabel = hipVal ? `হিপ (${hipVal})` : "হিপ";
    const faraVal = meas.slit ? toBn(meas.slit) : "";
    const faraLabel = faraVal ? `ফাড়া (${faraVal})` : "ফাড়া";
    const gherVal = meas.gher ? toBn(meas.gher) : "";
    const gherLabel = gherVal ? `ঘের (${gherVal})` : "ঘের";

    return `
      <div class="sample-diagram-right">
        <svg viewBox="0 0 250 195" class="sample-svg" width="100%" height="100%" preserveAspectRatio="xMidYMid meet">
          <!-- কামিজ মূল বডি আউটলাইন -->
          <!-- গলা (V-নেক স্লিট) -->
          <path d="M 112 16 C 118 25 132 25 138 16 L 125 34 Z" fill="none" stroke="#000" stroke-width="1.8"/>
          <!-- কাঁধ থেকে হাতা ও সাইড -->
          <path d="M 112 16 L 92 22 L 76 72 L 92 80 L 104 56 L 110 106 Q 106 122 100 134 L 88 176 Q 125 180 162 176 L 150 134 Q 144 122 140 106 L 146 56 L 158 80 L 174 72 L 158 22 L 138 16" 
                fill="none" stroke="#000" stroke-width="2" stroke-linejoin="round"/>
          
          <!-- সাইড ফাড়া কাট দাগ (ডানপাশে ফাড়া দেখানো) -->
          <line x1="150" y1="134" x2="155" y2="175" stroke="#000" stroke-width="2"/>
          <path d="M 150 134 Q 153 154 157 175" fill="none" stroke="#000" stroke-width="1.6"/>

          <!-- হিপ অ্যারো (কোমর রেখা বরাবর) -->
          <ellipse cx="125" cy="128" rx="30" ry="5.5" fill="none" stroke="#444" stroke-width="1.3" stroke-dasharray="3,2"/>
          <line x1="102" y1="128" x2="148" y2="128" stroke="#000" stroke-width="1.6"/>
          <polygon points="107,125 100,128 107,131" fill="#000"/>
          <polygon points="143,125 150,128 143,131" fill="#000"/>
          <text x="60" y="132" font-size="12" font-weight="800" text-anchor="middle" fill="#000">${hipLabel}</text>

          <!-- ফাড়া অ্যারো (ডানপাশে ফাড়া নির্দেশক) -->
          <line x1="162" y1="136" x2="172" y2="173" stroke="#000" stroke-width="1.6"/>
          <polygon points="159,143 163,134 166,143" fill="#000"/>
          <polygon points="169,166 173,175 176,166" fill="#000"/>
          <text x="212" y="157" font-size="12" font-weight="800" text-anchor="middle" fill="#000">${faraLabel}</text>

          <!-- ঘের অ্যারো (নিচে ঘের নির্দেশক) -->
          <line x1="86" y1="185" x2="164" y2="185" stroke="#000" stroke-width="1.6"/>
          <polygon points="93,182 84,185 93,188" fill="#000"/>
          <polygon points="157,182 166,185 157,188" fill="#000"/>
          <text x="125" y="195" font-size="12" font-weight="800" text-anchor="middle" fill="#000">${gherLabel}</text>
        </svg>
      </div>
    `;
  }

  // ২. পায়জামা / পাজামা / সালোয়ার (নমুনা ৩ ও ৫ ফটোর হুবহু)
  if (type === "pajama" || norm.includes("পায়জামা") || norm.includes("পাজামা") || norm.includes("সালোয়ার") || norm.includes("প্লাজো")) {
    const lenVal = meas.length ? toBn(meas.length) : "";
    const lenLbl = lenVal ? `লম্বা (${lenVal})` : "লম্বা";
    const hipVal = meas.hip ? toBn(meas.hip) : "";
    const hipLbl = hipVal ? `হিপ (${hipVal})` : "হিপ";
    const highVal = meas.high ? toBn(meas.high) : "";
    const highLbl = highVal ? `হাই (${highVal})` : "হাই";
    const mukhVal = meas.bottom ? toBn(meas.bottom) : "";
    const mukhLbl = mukhVal ? `মুখ (${mukhVal})` : "মুখ";

    return `
      <div class="sample-diagram-right">
        <svg viewBox="0 0 240 190" class="sample-svg" width="100%" height="100%" preserveAspectRatio="xMidYMid meet">
          <!-- পায়জামা আউটলাইন -->
          <path d="M 86 14 L 154 14 L 154 22 L 86 22 Z" fill="none" stroke="#000" stroke-width="1.8"/>
          <path d="M 88 22 L 78 168 L 112 170 L 120 74 L 128 170 L 162 168 L 152 22" 
                fill="none" stroke="#000" stroke-width="2" stroke-linejoin="round"/>
          <line x1="78" y1="164" x2="112" y2="166" stroke="#000" stroke-width="1.2" stroke-dasharray="2,2"/>
          <line x1="128" y1="166" x2="162" y2="164" stroke="#000" stroke-width="1.2" stroke-dasharray="2,2"/>
          <line x1="120" y1="22" x2="120" y2="74" stroke="#000" stroke-width="1.8"/>

          <!-- বামে লম্বা অ্যারো -->
          <line x1="68" y1="16" x2="68" y2="168" stroke="#000" stroke-width="1.6"/>
          <polygon points="65,24 68,14 71,24" fill="#000"/>
          <polygon points="65,160 68,170 71,160" fill="#000"/>
          <text x="64" y="94" font-size="12" font-weight="800" text-anchor="end" fill="#000">${lenLbl}</text>

          <!-- মাঝে হাই অ্যারো -->
          <line x1="116" y1="24" x2="116" y2="74" stroke="#000" stroke-width="1.6"/>
          <polygon points="113,32 116,22 119,32" fill="#000"/>
          <polygon points="113,66 116,76 119,66" fill="#000"/>
          <text x="112" y="52" font-size="12" font-weight="800" text-anchor="end" fill="#000">${highLbl}</text>

          <!-- হিপ অ্যারো -->
          <line x1="82" y1="56" x2="158" y2="56" stroke="#000" stroke-width="1.6"/>
          <polygon points="88,53 80,56 88,59" fill="#000"/>
          <polygon points="152,53 160,56 152,59" fill="#000"/>
          <text x="164" y="60" font-size="12" font-weight="800" text-anchor="start" fill="#000">${hipLbl}</text>

          <!-- নিচে মুখ অ্যারো -->
          <line x1="128" y1="180" x2="162" y2="178" stroke="#000" stroke-width="1.6"/>
          <polygon points="134,177 126,180 134,183" fill="#000"/>
          <polygon points="156,175 164,178 156,181" fill="#000"/>
          <text x="145" y="190" font-size="12" font-weight="800" text-anchor="middle" fill="#000">${mukhLbl}</text>
        </svg>
      </div>
    `;
  }

  // ২. প্যান্ট / ট্রাউজার
  if (norm.includes("প্যান্ট") || norm.includes("ট্রাউজার")) {
    const lenVal = meas.length ? toBn(meas.length) : "";
    const lenLbl = lenVal ? `লম্বা (${lenVal})` : "লম্বা";
    const waistVal = meas.waist ? toBn(meas.waist) : "";
    const waistLbl = waistVal ? `কোমর (${waistVal})` : "কোমর";
    const bottomVal = meas.bottom ? toBn(meas.bottom) : "";
    const bottomLbl = bottomVal ? `মুখ (${bottomVal})` : "মুখ";

    return `
      <div class="sample-diagram-right">
        <svg viewBox="0 0 240 190" class="sample-svg" width="100%" height="100%" preserveAspectRatio="xMidYMid meet">
          <rect x="80" y="14" width="76" height="11" fill="none" stroke="#000" stroke-width="1.8"/>
          <path d="M 80 25 L 72 168 L 108 168 L 118 76 L 128 168 L 164 168 L 156 25" fill="none" stroke="#000" stroke-width="2" stroke-linejoin="round"/>
          <line x1="80" y1="35" x2="96" y2="58" stroke="#000" stroke-width="1.5"/>
          <line x1="156" y1="35" x2="140" y2="58" stroke="#000" stroke-width="1.5"/>
          <!-- লম্বা -->
          <line x1="62" y1="16" x2="62" y2="168" stroke="#000" stroke-width="1.6"/>
          <polygon points="59,24 62,14 65,24" fill="#000"/>
          <polygon points="59,160 62,170 65,160" fill="#000"/>
          <text x="60" y="94" font-size="12" font-weight="800" text-anchor="end" fill="#000">${lenLbl}</text>
          <!-- কোমর -->
          <line x1="80" y1="7" x2="156" y2="7" stroke="#000" stroke-width="1.6"/>
          <polygon points="86,4 78,7 86,10" fill="#000"/>
          <polygon points="150,4 158,7 150,10" fill="#000"/>
          <text x="118" y="5" font-size="11" font-weight="800" text-anchor="middle" fill="#000">${waistLbl}</text>
          <!-- মুখ -->
          <line x1="128" y1="180" x2="164" y2="180" stroke="#000" stroke-width="1.6"/>
          <polygon points="134,177 126,180 134,183" fill="#000"/>
          <polygon points="158,177 166,180 158,183" fill="#000"/>
          <text x="146" y="190" font-size="11" font-weight="800" text-anchor="middle" fill="#000">${bottomLbl}</text>
        </svg>
      </div>
    `;
  }

  // ৩. ব্লাউজ
  if (norm.includes("ব্লাউজ")) {
    const lenVal = meas.length ? toBn(meas.length) : "";
    const lenLbl = lenVal ? `লম্বা (${lenVal})` : "লম্বা";
    const bodyVal = meas.chest ? toBn(meas.chest) : "";
    const bodyLbl = bodyVal ? `বডি (${bodyVal})` : "বডি";
    const waistVal = meas.waist ? toBn(meas.waist) : "";
    const waistLbl = waistVal ? `কোমর (${waistVal})` : "কোমর";

    return `
      <div class="sample-diagram-right">
        <svg viewBox="0 0 240 190" class="sample-svg" width="100%" height="100%" preserveAspectRatio="xMidYMid meet">
          <path d="M 94 20 Q 118 48 142 20 L 160 44 L 140 54 L 134 136 L 102 136 L 96 54 L 76 44 Z" fill="none" stroke="#000" stroke-width="2" stroke-linejoin="round"/>
          <path d="M 94 20 L 58 56 L 70 68 L 96 54" fill="none" stroke="#000" stroke-width="1.8"/>
          <path d="M 142 20 L 178 56 L 166 68 L 140 54" fill="none" stroke="#000" stroke-width="1.8"/>
          <path d="M 102 136 Q 112 96 118 94 Q 124 96 134 136" fill="none" stroke="#000" stroke-width="1.5" stroke-dasharray="3,2"/>
          <!-- লম্বা -->
          <line x1="50" y1="22" x2="50" y2="136" stroke="#000" stroke-width="1.6"/>
          <polygon points="47,30 50,20 53,30" fill="#000"/>
          <polygon points="47,128 50,138 53,128" fill="#000"/>
          <text x="46" y="80" font-size="12" font-weight="800" text-anchor="end" fill="#000">${lenLbl}</text>
          <!-- বডি -->
          <line x1="94" y1="80" x2="142" y2="80" stroke="#000" stroke-width="1.6"/>
          <polygon points="100,77 92,80 100,83" fill="#000"/>
          <polygon points="136,77 144,80 136,83" fill="#000"/>
          <text x="118" y="75" font-size="12" font-weight="800" text-anchor="middle" fill="#000">${bodyLbl}</text>
          <!-- কোমর -->
          <line x1="102" y1="146" x2="134" y2="146" stroke="#000" stroke-width="1.6"/>
          <polygon points="108,143 100,146 108,149" fill="#000"/>
          <polygon points="128,143 136,146 128,149" fill="#000"/>
          <text x="118" y="158" font-size="12" font-weight="800" text-anchor="middle" fill="#000">${waistLbl}</text>
        </svg>
      </div>
    `;
  }

  // ৪. শার্ট
  if (norm.includes("শার্ট")) {
    const lenVal = meas.length ? toBn(meas.length) : "";
    const lenLbl = lenVal ? `লম্বা (${lenVal})` : "লম্বা";
    const bodyVal = meas.chest ? toBn(meas.chest) : "";
    const bodyLbl = bodyVal ? `বডি (${bodyVal})` : "বডি";

    return `
      <div class="sample-diagram-right">
        <svg viewBox="0 0 240 190" class="sample-svg" width="100%" height="100%" preserveAspectRatio="xMidYMid meet">
          <path d="M 86 22 L 150 22 L 144 168 Q 118 176 92 168 Z" fill="none" stroke="#000" stroke-width="2" stroke-linejoin="round"/>
          <path d="M 102 22 L 110 36 L 118 24 L 126 36 L 134 22 Z" fill="none" stroke="#000" stroke-width="1.8"/>
          <line x1="118" y1="36" x2="118" y2="170" stroke="#000" stroke-width="1.6"/>
          <path d="M 86 22 L 52 72 L 68 80 L 86 50" fill="none" stroke="#000" stroke-width="1.8"/>
          <path d="M 150 22 L 184 72 L 168 80 L 150 50" fill="none" stroke="#000" stroke-width="1.8"/>
          <rect x="94" y="58" width="16" height="20" rx="2" fill="none" stroke="#000" stroke-width="1.4"/>
          <!-- লম্বা -->
          <line x1="42" y1="24" x2="42" y2="168" stroke="#000" stroke-width="1.6"/>
          <polygon points="39,32 42,22 45,32" fill="#000"/>
          <polygon points="39,160 42,170 45,160" fill="#000"/>
          <text x="38" y="98" font-size="12" font-weight="800" text-anchor="end" fill="#000">${lenLbl}</text>
          <!-- বডি -->
          <line x1="86" y1="68" x2="150" y2="68" stroke="#000" stroke-width="1.6"/>
          <polygon points="92,65 84,68 92,71" fill="#000"/>
          <polygon points="144,65 152,68 144,71" fill="#000"/>
          <text x="162" y="72" font-size="12" font-weight="800" fill="#000">${bodyLbl}</text>
        </svg>
      </div>
    `;
  }

  // ৫. পাঞ্জাবি / অন্যান্য
  return `
    <div class="sample-diagram-right">
      <svg viewBox="0 0 240 190" class="sample-svg" width="100%" height="100%" preserveAspectRatio="xMidYMid meet">
        <path d="M 80 18 L 152 18 L 145 168 L 87 168 Z" fill="none" stroke="#000" stroke-width="2" stroke-linejoin="round"/>
        <path d="M 106 18 L 116 32 L 126 18" fill="none" stroke="#000" stroke-width="1.8"/>
        <path d="M 80 18 L 54 72 L 70 80 L 90 44" fill="none" stroke="#000" stroke-width="1.8" stroke-linejoin="round"/>
        <path d="M 152 18 L 178 72 L 162 80 L 142 44" fill="none" stroke="#000" stroke-width="1.8" stroke-linejoin="round"/>
        <line x1="116" y1="32" x2="116" y2="90" stroke="#000" stroke-width="1.6"/>
        <line x1="145" y1="126" x2="145" y2="168" stroke="#000" stroke-width="2"/>
        <line x1="87" y1="126" x2="87" y2="168" stroke="#000" stroke-width="2"/>
      </svg>
    </div>
  `;
}

/**
 * পোশাকের ধরন অনুযায়ী সমস্ত সিলেক্টেড অপশন ব্যাজ আকারে বের করা
 */
function extractGarmentOptionsBadges(item, order, slipKarigorName = "") {
  const norm = String(item?.name || order?.items || "").toLowerCase();
  const opts = item?.options || order?.options || {};
  const badges = [];

  // নোট: কারিগরের নাম স্লিপের হেডারে সুনির্দিষ্টভাবে একবারই প্রদর্শিত হয়, অপশনে দ্বিতীয়বার ডুপ্লিকেট না করার জন্য বাদ রাখা হলো।

  const type = String(item?.type || "").toLowerCase();
  const isKamiz = type === "kamiz" || norm.includes("কামিজ") || norm.includes("কুর্তি") || norm.includes("বোরখা") || norm.includes("বোরকা") || norm.includes("থ্রি-পিস") || norm.includes("থ্রি পিস") || norm.includes("টু-পিস") || norm.includes("টু পিস") || norm.includes("৩ পিস") || norm.includes("২ পিস");
  const isPajama = type === "pajama" || (!isKamiz && (norm.includes("পায়জামা") || norm.includes("পাজামা") || norm.includes("সালোয়ার") || norm.includes("প্লাজো")));
  const isPant = type === "pant" || (!isKamiz && !isPajama && (norm.includes("প্যান্ট") || norm.includes("ট্রাউজার")));
  const isShirt = type === "shirt" || (!isKamiz && !isPajama && norm.includes("শার্ট"));
  const isBlouse = type === "blouse" || (!isKamiz && !isPajama && norm.includes("ব্লাউজ"));

  // কামিজ / বোরখা
  if (isKamiz) {
    const isDouble = opts.falseType === "ডবল" || opts.isDouble ||
      (item?.pieceType && item.pieceType.includes("ডবল")) ||
      (order?.pieceType && order.pieceType.includes("ডবল")) ||
      (item?.name && item.name.includes("ডবল")) ||
      (order?.items && order.items.includes("ডবল"));

    let pType = item?.pieceType || order?.pieceType;
    if (!pType) {
      const hasPajama = (order?.itemsList && order.itemsList.some(i => (i.name || "").includes("পায়জামা") || (i.name || "").includes("পাজামা") || (i.name || "").includes("সালোয়ার"))) || (String(order?.items || "").includes("পায়জামা") || String(order?.items || "").includes("পাজামা"));
      if (hasPajama) {
        pType = opts.orna === "ওড়না নেই" ? (isDouble ? "ডবল ২পিস" : "২ পিস") : (isDouble ? "ডবল ৩পিস" : "৩ পিস");
      } else {
        pType = isDouble ? "ডবল ১পিস" : "১ পিস";
      }
    }
    if (pType) {
      badges.push(`সেট: ${pType}`);
    }
    if (isDouble) {
      badges.push("ফলস্: ডবল [✓]");
    }
    if (opts.orna) {
      badges.push(`ওড়না: ${opts.orna}`);
    }
    if (opts.ornaPiping) {
      badges.push("ওড়নায় পিকো [✓]");
    }
    if (Array.isArray(opts.piping) && opts.piping.length) {
      badges.push(`পাইপিন: ${opts.piping.join(", ")}`);
    }
    if (opts.cordPiping) {
      badges.push("কর্ড পাইপিন [✓]");
    }
    if (opts.zipper && opts.zipper !== "নেই") {
      badges.push(`চেন: ${opts.zipper}`);
    }
    if (opts.sleeveStyle && opts.sleeveStyle !== "সাধারণ") {
      badges.push(`হাতা: ${opts.sleeveStyle}`);
    }
  }

  // পায়জামা
  if (isPajama) {
    if (opts.cutStyle && opts.cutStyle !== "সাধারণ") {
      badges.push(`কাটিং: ${opts.cutStyle}`);
    }
    const hasFita = item?.waistType === "fita" || item?.waistType === "rabar_fita" || opts.fita !== false;
    const hasRabar = item?.waistType === "rabar" || item?.waistType === "rabar_fita" || opts.rabar !== false;
    if (hasFita && hasRabar) badges.push("ফিতা ও রাবার");
    else if (hasFita) badges.push("ফিতা");
    else if (hasRabar) badges.push("রাবার");
  }

  // প্যান্ট
  if (isPant) {
    if (opts.pocket) badges.push(`পকেট: ${opts.pocket}`);
    if (opts.backPocket && opts.backPocket !== "নেই") badges.push(`ব্যাক পকেট: ${opts.backPocket}`);
    if (opts.folding) badges.push(`বটম: ${opts.folding}`);
  }

  // শার্ট
  if (isShirt) {
    if (opts.plate && opts.plate !== "সাধারণ") badges.push(`প্লেট: ${opts.plate}`);
    if (opts.sleeveType) badges.push(`হাতা: ${opts.sleeveType}`);
    if (opts.type && opts.type !== "সাধারণ শার্ট") badges.push(`ধরন: ${opts.type}`);
  }

  // ব্লাউজ
  if (isBlouse) {
    if (opts.fasten) badges.push(`আটকাতে: ${opts.fasten}`);
    if (opts.cutting) badges.push(`কাটিং: ${opts.cutting}`);
    if (opts.layer) badges.push(`লেয়ার: ${opts.layer}`);
    if (opts.falseFabric === "কেনা লাগছে") badges.push("ফলস কাপড়: কেনা লাগছে");
    if (Array.isArray(opts.strings) && opts.strings.length) badges.push(`ফিতা: ${opts.strings.join(", ")}`);
    if (Array.isArray(opts.piping) && opts.piping.length) badges.push(`পাইপিন: ${opts.piping.join(", ")}`);
  }

  // পাঞ্জাবি
  if (norm.includes("পাঞ্জাবি")) {
    if (opts.collarStyle) badges.push(`কলার: ${opts.collarStyle}`);
    if (opts.plate) badges.push(`প্লেট: ${opts.plate}`);
    if (opts.pocket) badges.push(`পকেট: ${opts.pocket}`);
    if (opts.sleeveType) badges.push(`হাতা কাফ: ${opts.sleeveType}`);
    if (opts.slit) badges.push(`ফাড়া: ${opts.slit}`);
    if (Array.isArray(opts.piping) && opts.piping.length) badges.push(`পাইপিন: ${opts.piping.join(", ")}`);
    if (opts.embroidery) badges.push("এমব্রয়ডারি / কাজ [✓]");
  }

  // ম্যাক্সি / নাইটি
  if (norm.includes("ম্যাক্সি") || norm.includes("নাইটি")) {
    if (opts.neckStyle) badges.push(`গলা: ${opts.neckStyle}`);
    if (opts.pleat) badges.push(`কুঁচি: ${opts.pleat}`);
    if (opts.fasten && opts.fasten !== "নেই") badges.push(`চেন/বোতাম: ${opts.fasten}`);
    if (opts.pocket && opts.pocket !== "নেই") badges.push(`পকেট: ${opts.pocket}`);
    if (opts.piping) badges.push("পাইপিন [✓]");
  }

  // কোটি / ওয়াস্কোট
  if (norm.includes("কোটি") || norm.includes("ওয়াস্কোট")) {
    if (opts.collar) badges.push(`কলার: ${opts.collar}`);
    if (opts.button) badges.push(`বোতাম: ${opts.button}`);
    if (opts.pocket && opts.pocket !== "নেই") badges.push(`পকেট: ${opts.pocket}`);
    if (opts.cut) badges.push(`কাটিং: ${opts.cut}`);
  }

  // ফ্রক
  if (norm.includes("ফ্রক")) {
    if (opts.belt) badges.push(`বেল্ট: ${opts.belt}`);
    if (opts.pleat) badges.push(`কুঁচি: ${opts.pleat}`);
    if (opts.fasten && opts.fasten !== "নেই") badges.push(`চেন/বোতাম: ${opts.fasten}`);
    if (opts.lace) badges.push("পাইপিন / লেস [✓]");
  }

  // গাউন
  if (norm.includes("গাউন")) {
    if (opts.cut) badges.push(`ঘের কাটিং: ${opts.cut}`);
    if (opts.zipper && opts.zipper !== "নেই") badges.push(`চেন: ${opts.zipper}`);
    if (opts.inner !== false) badges.push("ইনার/ফলস [✓]");
  }

  // লেহেঙ্গা
  if (norm.includes("লেহেঙ্গা")) {
    if (opts.cut) badges.push(`কুঁচি ধরন: ${opts.cut}`);
    if (opts.fasten) badges.push(`কোমর: ${opts.fasten}`);
    if (opts.cancan) badges.push("ক্যান-ক্যান লাগানো [✓]");
  }

  return badges;
}

/**
 * একটি অর্ডারের নির্দিষ্ট পোশাক আইটেমের জন্য নমুনা ফটোর আদলে কারিগর স্লিপ তৈরি
 */
function buildSingleSlipCard(order, item = null, settings = {}) {
  const garmentName = item?.name || order.items || "পোশাক";
  const norm = String(garmentName).toLowerCase();
  const meas = item?.measurements || order.measurements || {};
  const opts = item?.options || order.options || {};
  const orderDateStr = order.orderDate || order.createdAt ? formatDateShort(order.orderDate || order.createdAt) : "—";
  const deliveryDateStr = order.deliveryDate ? formatDateShort(order.deliveryDate) : "—";
  const garmentQty = num(item?.quantity) || num(order.quantity) || 1;

  // এই নির্দিষ্ট আইটেম বা অর্ডারের জন্য কারিগরের নাম নির্ধারণ
  let slipKarigorName = item?.karigorName || "";
  if (!slipKarigorName && Array.isArray(order.assignedKarigors) && order.assignedKarigors.length) {
    const match = order.assignedKarigors.find((ak) => ak.itemName && (garmentName || "").includes(ak.itemName));
    if (match) slipKarigorName = match.karigorName;
    else if (order.assignedKarigors.length === 1) slipKarigorName = order.assignedKarigors[0].karigorName;
  }
  if (!slipKarigorName && order.karigorName) {
    slipKarigorName = order.karigorName;
  }

  const itemType = String(item?.type || "").toLowerCase();
  const isKamiz = itemType === "kamiz" || norm.includes("কামিজ") || norm.includes("কুর্তি") || norm.includes("বোরখা") || norm.includes("বোরকা") || norm.includes("থ্রি-পিস") || norm.includes("থ্রি পিস") || norm.includes("টু-পিস") || norm.includes("টু পিস") || norm.includes("৩ পিস") || norm.includes("২ পিস");
  const isPajama = itemType === "pajama" || (!isKamiz && (norm.includes("পায়জামা") || norm.includes("পাজামা") || norm.includes("সালোয়ার") || norm.includes("প্লাজো")));
  const isPant = itemType === "pant" || (!isKamiz && !isPajama && (norm.includes("প্যান্ট") || norm.includes("ট্রাউজার")));
  const isShirt = itemType === "shirt" || (!isKamiz && !isPajama && norm.includes("শার্ট"));
  const isBlouse = itemType === "blouse" || (!isKamiz && !isPajama && norm.includes("ব্লাউজ"));

  // ইংরেজি নাম ট্যাগ
  const engName = isKamiz ? (norm.includes("বোরখা") || norm.includes("বোরকা") ? "Borkha" : "Kamiz")
    : isPajama ? "Pajama"
      : isPant ? "Pant"
        : isShirt ? "Shirt"
          : isBlouse ? "Blouse"
            : norm.includes("পাঞ্জাবি") ? "Panjabi"
              : "Kamiz";

  let headerHtml = "";
  let tableHtml = "";

  // সার্বজনীন হেডার মেটা রো (কামিজ, শার্ট, প্যান্ট, ব্লাউজ, পাঞ্জাবি ইত্যাদির জন্য)
  // নির্দেশনামতে: অর্ডার তাং বামে এবং ডেলিভারি তাং ডান কোণে থাকবে
  const metaRowHtml = `
    <div class="sample-kamiz-meta-row">
      <div class="meta-left">অর্ডার নং: ${toBn(order.orderNo || "")} (${order.orderNo || ""})</div>
      ${slipKarigorName ? `<div class="meta-right" style="font-size:12px;font-weight:800;color:#b91c1c;border:1px solid #b91c1c;background:#fff1f2;padding:1px 6px;border-radius:4px">✂️ কারিগর: ${esc(slipKarigorName)}</div>` : ""}
    </div>
    <div class="sample-date-row">
      <div class="meta-left">অর্ডার তাং: ${orderDateStr}</div>
      <div class="meta-right meta-del-date">ডেলিভারি তাং: ${deliveryDateStr}</div>
    </div>
  `;

  // ফিতা বা রাবার সংক্রান্ত স্বয়ংক্রিয় নোট ফিল্টার (যাতে অপশন বক্সের বাইরে অযথা নোট না আসে)
  const isWaistOnlyNote = (str) => {
    if (!str) return true;
    const stripped = str.replace(/নোট|ফিতা|রাবার|কোমর|এবং|বা|ও|[\s\:\,\.\-\/\+\(\)]/g, "").trim();
    return stripped.length === 0;
  };

  // ১. কামিজ / বোরখা / কুর্তি (নমুনা ২ ও ৪ ফটোর হুবহু কাঠামো)
  if (isKamiz) {
    const isDouble = opts.falseType === "ডবল" || opts.isDouble ||
      (item?.pieceType && item.pieceType.includes("ডবল")) ||
      (order?.pieceType && order.pieceType.includes("ডবল")) ||
      (item?.name && item.name.includes("ডবল")) ||
      (order?.items && order.items.includes("ডবল"));

    let pieceLabel = "";
    const pType = item?.pieceType || order?.pieceType;
    if (pType) {
      pieceLabel = ` — ${pType}`;
    } else {
      const hasPajama = (order?.itemsList && order.itemsList.some(i => (i.name || "").includes("পায়জামা") || (i.name || "").includes("পাজামা") || (i.name || "").includes("সালোয়ার"))) || (String(order?.items || "").includes("পায়জামা") || String(order?.items || "").includes("পাজামা"));
      if (hasPajama) {
        pieceLabel = opts.orna === "ওড়না নেই" ? (isDouble ? " — ডবল ২পিস" : " — ২ পিস") : (isDouble ? " — ডবল ৩পিস" : " — ৩ পিস");
      } else {
        pieceLabel = isDouble ? " — ডবল ১পিস" : " — ১ পিস";
      }
    }

    let titleText = `কামিজ${esc(pieceLabel)}`;
    if (isDouble) {
      if (pieceLabel.includes("৩পিস") || pieceLabel.includes("৩ পিস") || String(item?.name).includes("৩পিস")) {
        titleText = "ডবল ৩পিস (কামিজ পায়জামা ওরনা)";
      } else if (pieceLabel.includes("২পিস") || pieceLabel.includes("২ পিস") || String(item?.name).includes("২পিস")) {
        titleText = "ডবল ২পিস (কামিজ পায়জামা)";
      } else {
        titleText = "ডবল ১পিস (কামিজ)";
      }
    }

    headerHtml = `
      <div class="sample-shop-name">${esc(settings.shopName || "Surovi Tailors")}</div>
      ${metaRowHtml}
      <div class="sample-item-header">
        <span class="garment-title">${titleText} (${engName})${garmentQty > 1 ? ` — [${toBn(garmentQty)}টি]` : ""}</span>
        <span class="spes-badge">Spes</span>
      </div>
    `;

    const kCols = [
      { label: "লম্বা", val: meas.length },
      { label: "বডি", val: meas.chest },
      { label: "কোমর", val: meas.waist },
      { label: "কাঁধ", val: meas.shoulder },
      { label: "হাতা", val: meas.sleeve },
      { label: "মুখ", val: meas.bottom }
    ];

    // গলার মাপ প্রস্তুতকরণ
    let galaDisplay = "—";
    if (meas.frontNeck || meas.backNeck) {
      const parts = [];
      if (meas.frontNeck) parts.push(`সামনে ${toBn(meas.frontNeck)}`);
      if (meas.backNeck) parts.push(`পিছনে ${toBn(meas.backNeck)}`);
      galaDisplay = parts.join(" — ");
    } else if (meas.neck) {
      galaDisplay = toBn(meas.neck);
    }

    const hipVal = meas.hip ? toBn(meas.hip) : "—";
    const gherVal = meas.gher ? toBn(meas.gher) : "—";
    const slitVal = meas.slit ? toBn(meas.slit) : "—";

    tableHtml = `
      <table class="sample-meas-table">
        <thead>
          <tr>${kCols.map((c) => `<th>${c.label}</th>`).join("")}</tr>
        </thead>
        <tbody>
          <tr>${kCols.map((c) => `<td>${c.val ? toBn(c.val) : "—"}</td>`).join("")}</tr>
          <!-- ৩য় সারি: গলা (পুরো ৬ কলাম জুড়ে) -->
          <tr>
            <td colspan="6" class="cell-gala-row">
              গলা: ${galaDisplay}
            </td>
          </tr>
          <!-- ৪র্থ সারি: হিপ, ঘের, ফাড়া, মহড়া -->
          <tr class="cell-bottom-meas-row">
            <td colspan="${meas.armhole ? '2' : '2'}">হিপ: ${hipVal}</td>
            <td colspan="${meas.armhole ? '1' : '2'}">ঘের: ${gherVal}</td>
            <td colspan="${meas.armhole ? '1' : '2'}">ফাড়া: ${slitVal}</td>
            ${meas.armhole ? `<td colspan="2">মহড়া: ${toBn(meas.armhole)}</td>` : ""}
          </tr>
        </tbody>
      </table>
    `;
  }
  // ২. পায়জামা স্লিপ (নমুনা ৩ ও ৫ ফটোর হুবহু কাঠামো)
  else if (isPajama) {
    const hasFita = item?.waistType === "fita" || item?.waistType === "rabar_fita" || opts.fita !== false;
    const hasRabar = item?.waistType === "rabar" || item?.waistType === "rabar_fita" || opts.rabar !== false;

    headerHtml = `
      <div class="sample-shop-name">${esc(settings.shopName || "Surovi Tailors")}</div>
      <div class="sample-pajama-order-row">
        <div>অর্ডার নং: ${toBn(order.orderNo || "")} (${order.orderNo || ""})</div>
        ${slipKarigorName ? `<div style="font-size:12px;font-weight:800;color:#b91c1c;border:1px solid #b91c1c;background:#fff1f2;padding:1px 6px;border-radius:4px">✂️ কারিগর: ${esc(slipKarigorName)}</div>` : ""}
      </div>
      <div class="sample-date-option-row">
        <div class="sample-date">অর্ডার তাং: ${orderDateStr}</div>
        <div class="sample-options">
          <span>ফিতা <span class="box-check">${hasFita ? "✓" : ""}</span></span>
          <span>রাবার <span class="box-check">${hasRabar ? "✓" : ""}</span></span>
        </div>
        <div class="sample-delivery-date meta-del-date">ডেলিভারি তাং: ${deliveryDateStr}</div>
      </div>
      <div class="sample-item-header">
        <span class="garment-title">পায়জামা (Pajama)${garmentQty > 1 ? ` — [${toBn(garmentQty)}টি]` : ""}</span>
        <span class="spes-badge">Spes</span>
      </div>
    `;

    const pLength = meas.length ? toBn(meas.length) : "—";
    const pHip = meas.hip ? toBn(meas.hip) : "—";
    const pHigh = meas.high ? toBn(meas.high) : (meas.waist ? toBn(meas.waist) : "—");
    const pThigh = meas.thigh ? toBn(meas.thigh) : "—";
    const pBottom = meas.bottom ? toBn(meas.bottom) : "—";
    const rawPNote = (item?.styleNote || "").trim();
    const pNote = (rawPNote && !isWaistOnlyNote(rawPNote)) ? esc(rawPNote) : "—";

    tableHtml = `
      <table class="sample-meas-table">
        <thead>
          <tr>
            <th>লম্বা:</th>
            <th>হিপ:</th>
            <th>হাই:</th>
            <th>থাই:</th>
            <th>মুখ:</th>
            <th>নোট:</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <td>${pLength}</td>
            <td>${pHip}</td>
            <td>${pHigh}</td>
            <td>${pThigh}</td>
            <td>${pBottom}</td>
            <td class="note-cell">${pNote}</td>
          </tr>
        </tbody>
      </table>
    `;
  }
  // ৩. শার্ট
  else if (isShirt) {
    headerHtml = `
      <div class="sample-shop-name">${esc(settings.shopName || "Surovi Tailors")}</div>
      ${metaRowHtml}
      <div class="sample-item-header">
        <span class="garment-title">শার্ট (Shirt)</span>
        <span class="spes-badge">Spes</span>
      </div>
    `;

    const sCols = [
      { label: "লম্বা", val: meas.length },
      { label: "বডি", val: meas.chest },
      { label: "কোমর", val: meas.waist },
      { label: "পুট", val: meas.shoulder },
      { label: "হাতা", val: meas.sleeve },
      { label: "কলার", val: meas.collar || meas.neck }
    ];

    tableHtml = `
      <table class="sample-meas-table">
        <thead>
          <tr>${sCols.map((c) => `<th>${c.label}</th>`).join("")}</tr>
        </thead>
        <tbody>
          <tr>${sCols.map((c) => `<td>${c.val ? toBn(c.val) : "—"}</td>`).join("")}</tr>
        </tbody>
      </table>
    `;
  }
  // ৪. প্যান্ট
  else if (isPant) {
    headerHtml = `
      <div class="sample-shop-name">${esc(settings.shopName || "Surovi Tailors")}</div>
      ${metaRowHtml}
      <div class="sample-item-header">
        <span class="garment-title">প্যান্ট (Pant)</span>
        <span class="spes-badge">Spes</span>
      </div>
    `;

    const pnCols = [
      { label: "লম্বা:", val: meas.length },
      { label: "কোমর:", val: meas.waist },
      { label: "হিপ:", val: meas.hip },
      { label: "হাই:", val: meas.high },
      { label: "মুখ:", val: meas.bottom },
      { label: "নোট:", val: item?.styleNote || "—" }
    ];

    tableHtml = `
      <table class="sample-meas-table">
        <thead>
          <tr>${pnCols.map((c) => `<th>${c.label}</th>`).join("")}</tr>
        </thead>
        <tbody>
          <tr>${pnCols.map((c, i) => i === 5 ? `<td class="note-cell">${esc(c.val)}</td>` : `<td>${c.val ? toBn(c.val) : "—"}</td>`).join("")}</tr>
        </tbody>
      </table>
    `;
  }
  // ৫. ব্লাউজ
  else if (isBlouse) {
    headerHtml = `
      <div class="sample-shop-name">${esc(settings.shopName || "Surovi Tailors")}</div>
      ${metaRowHtml}
      <div class="sample-item-header">
        <span class="garment-title">ব্লাউজ (Blouse)</span>
        <span class="spes-badge">Spes</span>
      </div>
    `;

    const bCols = [
      { label: "লম্বা", val: meas.length },
      { label: "বডি", val: meas.chest },
      { label: "কোমর", val: meas.waist },
      { label: "পুট", val: meas.shoulder },
      { label: "হাতা", val: meas.sleeve },
      { label: "মুখ", val: meas.bottom }
    ];

    const fnStr = meas.frontNeck ? `সামনে ${toBn(meas.frontNeck)}` : "";
    const bnStr = meas.backNeck ? `পিছনে ${toBn(meas.backNeck)}` : "";
    const galaStr = [fnStr, bnStr].filter(Boolean).join(" — ") || "—";

    tableHtml = `
      <table class="sample-meas-table">
        <thead>
          <tr>${bCols.map((c) => `<th>${c.label}</th>`).join("")}</tr>
        </thead>
        <tbody>
          <tr>${bCols.map((c) => `<td>${c.val ? toBn(c.val) : "—"}</td>`).join("")}</tr>
          <tr>
            <td colspan="6" class="cell-gala-row">
              গলা: ${galaStr}${meas.armhole ? ` · মহড়া: ${toBn(meas.armhole)}` : ""}
            </td>
          </tr>
        </tbody>
      </table>
    `;
  }
  // ৬. পাঞ্জাবি
  else if (norm.includes("পাঞ্জাবি")) {
    headerHtml = `
      <div class="sample-shop-name">${esc(settings.shopName || "Surovi Tailors")}</div>
      ${metaRowHtml}
      <div class="sample-item-header">
        <span class="garment-title">পাঞ্জাবি (Panjabi)</span>
        <span class="spes-badge">Spes</span>
      </div>
    `;

    const pjCols = [
      { label: "লম্বা", val: meas.length },
      { label: "বডি", val: meas.chest },
      { label: "কোমর", val: meas.waist },
      { label: "পুট", val: meas.shoulder },
      { label: "হাতা", val: meas.sleeve },
      { label: "কলার", val: meas.collar || meas.neck }
    ];

    const mukhVal = meas.bottom ? toBn(meas.bottom) : "—";
    const gherVal = meas.gher ? toBn(meas.gher) : "—";

    tableHtml = `
      <table class="sample-meas-table">
        <thead>
          <tr>${pjCols.map((c) => `<th>${c.label}</th>`).join("")}</tr>
        </thead>
        <tbody>
          <tr>${pjCols.map((c) => `<td>${c.val ? toBn(c.val) : "—"}</td>`).join("")}</tr>
          <tr class="cell-bottom-meas-row">
            <td colspan="3">মুখ: ${mukhVal}</td>
            <td colspan="3">ঘের: ${gherVal}</td>
          </tr>
        </tbody>
      </table>
    `;
  }
  // ৭. লেহেঙ্গা
  else if (norm.includes("লেহেঙ্গা")) {
    headerHtml = `
      <div class="sample-shop-name">${esc(settings.shopName || "Surovi Tailors")}</div>
      ${metaRowHtml}
      <div class="sample-item-header">
        <span class="garment-title">লেহেঙ্গা (Lehenga)</span>
        <span class="spes-badge">Spes</span>
      </div>
    `;

    tableHtml = `
      <table class="sample-meas-table">
        <thead>
          <tr>
            <th>ব্লা: লম্বা</th>
            <th>বডি</th>
            <th>ব্লা: কোমর</th>
            <th>পুট</th>
            ${meas.armhole ? "<th>মহড়া</th>" : ""}
            <th>স্কার্ট লম্বা</th>
            <th>স্কার্ট কোমর</th>
            <th>স্কার্ট ঘের</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <td>${meas.bLength ? toBn(meas.bLength) : "—"}</td>
            <td>${meas.chest ? toBn(meas.chest) : "—"}</td>
            <td>${meas.bWaist ? toBn(meas.bWaist) : "—"}</td>
            <td>${meas.shoulder ? toBn(meas.shoulder) : "—"}</td>
            ${meas.armhole ? `<td>${toBn(meas.armhole)}</td>` : ""}
            <td>${meas.skLength ? toBn(meas.skLength) : "—"}</td>
            <td>${meas.skWaist ? toBn(meas.skWaist) : "—"}</td>
            <td>${meas.skGher ? toBn(meas.skGher) : "—"}</td>
          </tr>
        </tbody>
      </table>
    `;
  }
  // ৮. অন্যান্য / ম্যাক্সি / কোটি / ফ্রক / গাউন
  else {
    headerHtml = `
      <div class="sample-shop-name">${esc(settings.shopName || "Surovi Tailors")}</div>
      ${metaRowHtml}
      <div class="sample-item-header">
        <span class="garment-title">${esc(garmentName)}</span>
        <span class="spes-badge">Spes</span>
      </div>
    `;

    const oCols = [
      { label: "লম্বা", val: meas.length },
      { label: "বডি", val: meas.chest },
      { label: "কোমর", val: meas.waist },
      { label: "কাঁধ/পুট", val: meas.shoulder },
      { label: "হাতা", val: meas.sleeve },
      { label: "ঘের", val: meas.gher || meas.bottom }
    ];

    tableHtml = `
      <table class="sample-meas-table">
        <thead>
          <tr>${oCols.map((c) => `<th>${c.label}</th>`).join("")}</tr>
        </thead>
        <tbody>
          <tr>${oCols.map((c) => `<td>${c.val ? toBn(c.val) : "—"}</td>`).join("")}</tr>
          ${(meas.neck || meas.armhole || meas.halfBody || (meas.gher && meas.bottom)) ? `
            <tr class="cell-bottom-meas-row">
              ${meas.neck ? `<td colspan="2">গলা: ${toBn(meas.neck)}</td>` : ""}
              ${meas.armhole ? `<td colspan="2">মহড়া: ${toBn(meas.armhole)}</td>` : ""}
              ${meas.halfBody ? `<td colspan="2">হাফ বডি: ${toBn(meas.halfBody)}</td>` : ""}
              ${meas.bottom && meas.gher ? `<td colspan="2">মুখ: ${toBn(meas.bottom)}</td>` : ""}
            </tr>
          ` : ""}
        </tbody>
      </table>
    `;
  }

  // সব কাটিং ও সেলাই অপশন বের করা (কারিগর নামসহ)
  const badges = extractGarmentOptionsBadges(item, order, slipKarigorName);
  // শুধুমাত্র নির্দিষ্ট আইটেমের নিজস্ব স্বতন্ত্র নোট থাকলে সেটি আসবে; অন্য পোশাকের নোট আসবে না
  let itemNote = (item && typeof item.styleNote === "string") ? item.styleNote.trim() : "";
  // পুরনো একক অর্ডারে itemsList না থাকলে তবেই order.styleNote নেওয়া যেতে পারে
  if (!itemNote && (!order.itemsList || !order.itemsList.length) && order.styleNote) {
    itemNote = String(order.styleNote).trim();
  }
  // কোনো অবস্থাতেই "রাবার", "ফিতা", "ফিতা ও রাবার" ইত্যাদি নোট হিসেবে অপশন বক্সে প্রদর্শিত হবে না
  if (isWaistOnlyNote(itemNote)) {
    itemNote = "";
  } else if (!isPajama && (itemNote.includes("রাবার") || itemNote.includes("ফিতা"))) {
    itemNote = itemNote.replace(/রাবার|ফিতা/g, "").replace(/^[\s\:\,\.\-\/]+|[\s\:\,\.\-\/]+$/g, "").trim();
  }

  const optionsBlockHtml = (badges.length || itemNote) ? `
    <div class="karigor-spec-box">
      <div class="spec-head">✂️ কাটিং ও সেলাই অপশন / Spes:</div>
      <div class="spec-items-grid">
        ${badges.map((b) => `<div class="spec-item"><span class="check-mark">✔</span> <b>${esc(b)}</b></div>`).join("")}
      </div>
      ${itemNote ? `<div class="spec-note-row"><b>নোট:</b> ${esc(itemNote)}</div>` : ""}
    </div>
  ` : "";

  return `
    <div class="sample-slip-card">
      <div class="sample-slip-border">
        <!-- ১. হেডার সেকশন (দোকানের নাম, অর্ডার নং, তারিখ ও Spes) -->
        ${headerHtml}

        <!-- ২. মাপের টেবিল (নমুনা ফটোর নিখুঁত গ্রিড) -->
        <div class="sample-table-container">
          ${tableHtml}
        </div>

        <!-- ৩. কাটিং ও সেলাই অপশন বক্স (যা দেখে কারিগর কাজ করবেন) -->
        ${optionsBlockHtml}

        <!-- ৪. নিচের সেকশন: স্যাম্পল/নোট এবং ডানে টেকনিক্যাল ভেক্টর ডায়াগ্রাম -->
        <div class="slip-bottom-grid">
          <div class="sample-empty-box">
            ${itemNote ? `<div class="sample-note-inner"><strong>স্পেশাল নোট:</strong> ${esc(itemNote)}</div>` : `<div class="sample-placeholder-text">কাপড়ের স্যাম্পল / বিশেষ নির্দেশ</div>`}
          </div>

          <!-- ডান পাশে: ফুল বক্স সাইজে পোশাকের টেকনিক্যাল ভেক্টর ডায়াগ্রাম -->
          <div class="sample-diagram-container">
            ${getGarmentSvg(garmentName, meas, item)}
          </div>
        </div>
      </div>
    </div>
  `;
}

/**
 * প্রতি পাতায় ৪টি করে স্লিপ সাজানো (2x2 A4 Grid)
 */
function chunkIntoFours(arr) {
  const chunks = [];
  for (let i = 0; i < arr.length; i += 4) {
    chunks.push(arr.slice(i, i + 4));
  }
  return chunks;
}

/**
 * কারিগর স্লিপ প্রিন্ট উইন্ডো ওপেন করে (A4 পাতায় ৪টি করে স্লিপ)
 * প্রতিটি নির্বাচিত পোশাকের জন্য আলাদা স্লিপ বের হবে
 */
export async function printKarigorSlips(orders) {
  const rawList = Array.isArray(orders) ? orders : [orders];
  if (!rawList.length) return;

  const settings = getSettings();
  const allTasks = await listKarigorTasks().catch(() => []);

  // প্রতি অর্ডারে কারিগর তথ্য নিশ্চিত করা (যদি অর্ডারে সরাসরি না থাকে তবে tasks থেকে ব্যাকফিল)
  const list = rawList.map((ord) => {
    const o = { ...ord };
    const tasksForOrder = allTasks.filter((t) => t.orderId === o.id || (t.orderNo && o.orderNo && Number(t.orderNo) === Number(o.orderNo)));
    if (tasksForOrder.length > 0) {
      if (!o.karigorName) o.karigorName = tasksForOrder[0].karigorName;
      if (!o.assignedKarigors || !o.assignedKarigors.length) {
        o.assignedKarigors = tasksForOrder.map((t) => ({
          karigorId: t.karigorId,
          karigorName: t.karigorName,
          itemName: t.itemName,
          workType: t.workType
        }));
      }
      // itemsList-এও ব্যাকফিল
      if (Array.isArray(o.itemsList)) {
        o.itemsList = o.itemsList.map((it) => {
          const matchTask = tasksForOrder.find((t) => t.itemName && (it.name || "").includes(t.itemName));
          if (matchTask && !it.karigorName) {
            return { ...it, karigorName: matchTask.karigorName, workType: matchTask.workType };
          }
          return it;
        });
      }
    }
    return o;
  });

  // প্রতিটি অর্ডারের প্রতিটি পণ্যের জন্য আলাদা স্লিপ ইউনিট তৈরি
  const allSlipUnits = [];
  list.forEach((order) => {
    let rawItems = Array.isArray(order.itemsList) && order.itemsList.length
      ? [...order.itemsList]
      : [{
        name: order.items || "পোশাক",
        quantity: order.quantity || 1,
        fabric: (order.fabric === "কাপড় ছাড়া শুধু সেলাই" ? "শুধু সেলাই" : order.fabric) || "",
        styleNote: order.styleNote || "",
        waistType: order.waistType || "",
        options: order.options || {},
        measurements: order.measurements || {},
        karigorName: order.karigorName || ""
      }];

    // যদি কোনো আইটেমে type না থাকে (যেমন পুরনো অর্ডার), নাম থেকে টাইপ নির্ধারণ
    rawItems.forEach((it) => {
      if (!it.type) {
        const n = String(it.name || "").toLowerCase();
        if (n.includes("কামিজ") || n.includes("থ্রি-পিস") || n.includes("থ্রি পিস") || n.includes("টু-পিস") || n.includes("টু পিস") || n.includes("৩ পিস") || n.includes("২ পিস") || n.includes("বোরখা")) {
          it.type = "kamiz";
        } else if (n.includes("পায়জামা") || n.includes("পাজামা") || n.includes("সালোয়ার") || n.includes("প্লাজো")) {
          it.type = "pajama";
        }
      }
    });

    // যদি থ্রি-পিস বা টু-পিস কম্বো হয় অথচ আলাদা পায়জামা আইটেম না থাকে (যেমন পুরনো অর্ডার)
    const hasPajamaItem = rawItems.some((it) => it.type === "pajama");
    const isCombo = (order.pieceType && (order.pieceType.includes("৩") || order.pieceType.includes("২"))) ||
      String(order.items || "").includes("থ্রি-পিস") || String(order.items || "").includes("টু-পিস") ||
      String(order.items || "").includes("৩ পিস") || String(order.items || "").includes("২ পিস") ||
      rawItems.some((it) => it.isCombo || (it.pieceType && (it.pieceType.includes("৩") || it.pieceType.includes("২"))));

    if (isCombo && !hasPajamaItem) {
      const kamizIt = rawItems.find((it) => it.type === "kamiz") || rawItems[0];
      const pMeas = order.pajamaMeasurements || order.measurements || {};
      rawItems.push({
        name: "পায়জামা",
        type: "pajama",
        isComboPart: true,
        quantity: kamizIt?.quantity || order.quantity || 1,
        fabric: kamizIt?.fabric || order.fabric || "",
        waistType: order.waistType || "rabar_fita",
        options: { cutStyle: "সাধারণ", fita: true, rabar: true },
        styleNote: "",
        measurements: pMeas,
        karigorName: order.karigorName || ""
      });
    }

    rawItems.forEach((item) => {
      allSlipUnits.push({ order, item });
    });
  });

  const pages = chunkIntoFours(allSlipUnits);

  const pagesHtml = pages.map((group) => `
    <div class="a4-print-page">
      ${group.map(({ order, item }) => buildSingleSlipCard(order, item, settings)).join("")}
      ${group.length < 4 ? Array.from({ length: 4 - group.length }, () => `<div class="sample-slip-card empty"></div>`).join("") : ""}
    </div>
  `).join("");

  const fullDoc = `<!DOCTYPE html>
<html lang="bn-BD" dir="ltr">
<head>
  <meta charset="UTF-8"/>
  <meta name="viewport" content="width=device-width, initial-scale=1"/>
  <title>কারিগরের কাজের স্লিপ (${toBn(allSlipUnits.length)}টি)</title>
  <link href="https://fonts.googleapis.com/css2?family=Noto+Sans+Bengali:wght@500;600;700;800&family=Hind+Siliguri:wght@500;600;700;800&display=swap" rel="stylesheet"/>
  <style>
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body {
      font-family: "Noto Sans Bengali", "Hind Siliguri", "SolaimanLipi", Arial, sans-serif;
      font-size: 13px;
      color: #000;
      background: #f1f5f9;
      -webkit-print-color-adjust: exact;
      print-color-adjust: exact;
    }

    .toolbar {
      position: sticky;
      top: 0;
      background: #b91c1c;
      color: #fff;
      padding: 10px 18px;
      display: flex;
      justify-content: space-between;
      align-items: center;
      box-shadow: 0 2px 10px rgba(0,0,0,0.2);
      z-index: 100;
    }
    .toolbar h2 { font-size: 16px; font-weight: 600; }
    .toolbar button {
      font-family: inherit;
      font-size: 14px;
      font-weight: 600;
      padding: 8px 18px;
      border: 0;
      border-radius: 8px;
      cursor: pointer;
      margin-left: 8px;
    }
    .btn-print { background: #fff; color: #b91c1c; }
    .btn-close { background: rgba(255,255,255,0.22); color: #fff; }

    .print-wrapper {
      padding: 16px 8px;
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 16px;
    }

    /* A4 পেজ: ঠিক ২×২ গ্রিডে ৪টি চতুর্থাংশ স্লিপ */
    .a4-print-page {
      width: 210mm;
      height: 297mm;
      max-height: 297mm;
      background: #fff;
      box-shadow: 0 4px 18px rgba(0,0,0,0.1);
      padding: 4mm;
      display: grid;
      grid-template-columns: 1fr 1fr;
      grid-template-rows: 1fr 1fr;
      gap: 3mm;
      page-break-after: always;
      break-after: page;
      overflow: hidden;
      box-sizing: border-box;
    }
    .a4-print-page:last-child {
      page-break-after: auto;
      break-after: auto;
    }

    /* ১/৪ A4 আকারের কার্ড */
    .sample-slip-card {
      width: 100%;
      height: 100%;
      display: flex;
      flex-direction: column;
      overflow: hidden;
      background: #fff;
    }
    .sample-slip-card.empty {
      background: transparent;
      border: 0;
      visibility: hidden;
    }

    .sample-slip-border {
      border: 2.2px solid #000;
      width: 100%;
      height: 100%;
      padding: 5px 6px;
      display: flex;
      flex-direction: column;
      justify-content: space-between;
      box-sizing: border-box;
    }

    /* ১. শিরোনাম (দোকানের নাম) */
    .sample-shop-name {
      text-align: center;
      font-size: 22px;
      font-weight: 800;
      line-height: 1.15;
      letter-spacing: -0.5px;
      color: #b91c1c;
      border-bottom: 2px solid #000;
      padding-bottom: 1px;
      margin-bottom: 2px;
    }

    /* ২. কামিজ মেটা রো: অর্ডার নং (বামে) ও কারিগর (ডানে) */
    .sample-kamiz-meta-row {
      display: flex;
      justify-content: space-between;
      align-items: center;
      font-size: 13px;
      font-weight: 800;
      padding: 1px 2px 2px;
      margin-bottom: 2px;
      color: #000;
    }

    /* অর্ডার তারিখ (বামে) এবং ডেলিভারি তারিখ (ডান কোণে) */
    .sample-date-row {
      display: flex;
      justify-content: space-between;
      align-items: center;
      font-size: 12.5px;
      font-weight: 800;
      border-bottom: 2px solid #000;
      padding: 1px 2px 2px;
      margin-bottom: 3px;
      color: #000;
    }

    .meta-del-date {
      color: #b91c1c !important;
      font-weight: 800;
    }

    /* পায়জামা মেটা ফরম্যাট */
    .sample-pajama-order-row {
      display: flex;
      justify-content: space-between;
      align-items: center;
      font-size: 13.5px;
      font-weight: 800;
      color: #000;
      margin: 1px 0;
      padding: 0 2px;
    }

    /* পায়জামা তারিখ ও অপশন বার */
    .sample-date-option-row {
      display: flex;
      justify-content: space-between;
      align-items: center;
      font-size: 12.5px;
      font-weight: 800;
      padding: 1px 2px;
      border-bottom: 2px solid #000;
      margin-bottom: 2px;
      color: #000;
    }
    .sample-options {
      display: flex;
      gap: 8px;
      align-items: center;
      font-size: 13px;
    }
    .box-check {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      width: 15px;
      height: 15px;
      border: 1.8px solid #000;
      color: #000;
      font-size: 11px;
      font-weight: 800;
      line-height: 1;
      vertical-align: middle;
      margin-left: 2px;
    }

    /* পোশাকের নাম ও Spes */
    .sample-item-header {
      display: flex;
      align-items: baseline;
      padding: 1px 2px;
      border-bottom: 2px solid #000;
      margin-bottom: 2px;
    }
    .garment-title {
      font-size: 16px;
      font-weight: 800;
      color: #b91c1c;
    }
    .spes-badge {
      font-size: 11.5px;
      font-weight: 800;
      margin-left: 6px;
      position: relative;
      top: -2px;
    }

    /* মাপের টেবিল */
    .sample-table-container {
      margin: 1px 0 2px;
    }
    .sample-meas-table {
      width: 100%;
      border-collapse: collapse;
      text-align: center;
      border: 2px solid #000;
    }
    .sample-meas-table th,
    .sample-meas-table td {
      border: 1.6px solid #000;
      padding: 1px 1px;
      color: #000;
    }
    .sample-meas-table th {
      font-size: 13.5px;
      font-weight: 800;
      background: #fff1f2;
      color: #991b1b;
      line-height: 1.2;
    }
    .sample-meas-table td {
      font-size: 16.5px;
      font-weight: 800;
      height: 23px;
      background: #fff;
      line-height: 1.2;
    }
    .note-cell {
      font-size: 12px !important;
      font-weight: 800 !important;
      line-height: 1.15;
    }

    /* ৩য় ও ৪র্থ সারি (গলা, হিপ, ঘের, ফাড়া) */
    .cell-gala-row {
      text-align: left !important;
      padding: 1px 5px !important;
      font-size: 13.5px !important;
      font-weight: 800 !important;
      background: #fff;
    }
    .cell-bottom-meas-row td {
      font-size: 14px !important;
      font-weight: 800 !important;
      padding: 1px 2px !important;
      background: #fff;
    }

    /* কাটিং ও সেলাই অপশন বক্স */
    .karigor-spec-box {
      border: 1.6px solid #000;
      background: #fff;
      padding: 2px 4px;
      margin: 1px 0 2px;
      box-sizing: border-box;
    }
    .spec-head {
      font-size: 11px;
      font-weight: 800;
      color: #b91c1c;
      border-bottom: 1.2px solid #000;
      padding-bottom: 1px;
      margin-bottom: 2px;
    }
    .spec-items-grid {
      display: flex;
      flex-wrap: wrap;
      gap: 2px 4px;
    }
    .spec-item {
      display: inline-flex;
      align-items: center;
      font-size: 11px;
      font-weight: 800;
      color: #000;
      background: #fff;
      border: 1.2px solid #000;
      border-radius: 2px;
      padding: 0 4px;
      line-height: 1.2;
    }
    .check-mark {
      font-weight: 900;
      margin-right: 3px;
      color: #000;
    }
    .spec-note-row {
      font-size: 10.5px;
      font-weight: 700;
      color: #000;
      margin-top: 1px;
      padding-top: 1px;
      border-top: 1px dashed #000;
    }

    /* নিচের ২-কলাম লেআউট: বামে স্যাম্পল/নোট বক্স, ডানে ফুল বক্স সাইজে ছবি */
    .slip-bottom-grid {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 4px;
      flex: 1;
      align-items: stretch;
      margin-top: 2px;
      min-height: 80px;
    }

    /* বামের স্যাম্পল / স্পেশাল নোট বক্স */
    .sample-empty-box {
      border: 1.5px solid #000;
      background: #fff;
      box-sizing: border-box;
      width: 100%;
      height: 100%;
      min-height: 80px;
      padding: 4px;
      display: flex;
      flex-direction: column;
      justify-content: center;
    }

    .sample-placeholder-text {
      font-size: 8px;
      color: #64748b;
      text-align: center;
      line-height: 1.2;
    }

    .sample-note-inner {
      font-size: 9px;
      color: #000;
      line-height: 1.25;
    }

    /* ডানের ফুল বক্স সাইজ টেকনিক্যাল ভেক্টর ডায়াগ্রাম */
    .sample-diagram-container {
      display: flex;
      align-items: center;
      justify-content: center;
      border: 1.5px solid #000;
      background: #fff;
      padding: 3px;
      box-sizing: border-box;
      width: 100%;
      height: 100%;
      min-height: 80px;
      overflow: hidden;
    }
    .sample-diagram-right {
      display: flex;
      align-items: center;
      justify-content: center;
      width: 100%;
      height: 100%;
    }
    .sample-svg {
      display: block;
      margin: 0 auto;
      width: 100%;
      height: 100%;
      max-width: 100%;
      max-height: 100%;
    }

    @media screen and (max-width: 820px) {
      .toolbar {
        flex-wrap: wrap;
        gap: 8px;
        padding: 8px 12px;
      }
      .toolbar h2 {
        font-size: 13.5px;
      }
      .toolbar button {
        font-size: 12.5px;
        padding: 6px 12px;
        margin-left: 4px;
      }
      .print-wrapper {
        padding: 8px 6px;
        align-items: flex-start;
        overflow-x: auto;
        -webkit-overflow-scrolling: touch;
      }
      .a4-print-page {
        zoom: 0.72;
        margin: 0 auto;
      }
    }
    @media screen and (max-width: 600px) {
      .a4-print-page { zoom: 0.54; }
    }
    @media screen and (max-width: 440px) {
      .a4-print-page { zoom: 0.43; }
    }
    @media screen and (max-width: 375px) {
      .a4-print-page { zoom: 0.39; }
    }

    @media print {
      body { background: #fff; }
      .toolbar { display: none !important; }
      .print-wrapper { padding: 0; gap: 0; }
      .a4-print-page {
        zoom: 1 !important;
        box-shadow: none;
        margin: 0;
        width: 100%;
        height: 100vh;
        max-height: 100vh;
        padding: 4mm;
        page-break-after: always;
        break-after: page;
      }
      .a4-print-page:last-child {
        page-break-after: auto;
        break-after: auto;
      }
      .sample-slip-card.empty {
        visibility: hidden !important;
        display: block !important;
      }
      @page {
        size: A4 portrait;
        margin: 0;
      }
    }
  </style>
</head>
<body>
  <div class="toolbar">
    <h2>✂️ কারিগরের কাজের স্লিপ (${toBn(allSlipUnits.length)}টি স্লিপ — A4 সাইজে ৪টি করে)</h2>
    <div>
      <button class="btn-print" onclick="window.print()">🖨️ প্রিন্ট করুন</button>
      <button class="btn-close" onclick="window.close()">✕ বন্ধ করুন</button>
    </div>
  </div>

  <div class="print-wrapper">
    ${pagesHtml}
  </div>
  <script>
    window.addEventListener("load", function() {
      setTimeout(function() {
        try { window.print(); } catch(e) {}
      }, 400);
    });
  </script>
</body>
</html>`;

  const printWindow = window.open("", "_blank");
  if (printWindow) {
    printWindow.document.open();
    printWindow.document.write(fullDoc);
    printWindow.document.close();
  } else {
    // ব্রাউজারে পপআপ ব্লক থাকলে আইফ্রেম দিয়ে সরাসরি প্রিন্ট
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