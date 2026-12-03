/* =============================================================
   টেইলার্স শপ ম্যানেজমেন্ট — অর্ডারের ইনপুট অপশন কনফিগারেশন
   ============================================================= */

export const DEFAULT_TAILOR_OPTIONS = {
  fabric: [
    "শুধু সেলাই",
    "কাস্টমারের কাপড়",
    "দোকানের কাপড়"
  ],
  kamizPiping: [
    "সাইডে",
    "হাতায়",
    "নিচে",
    "গলায়",
    "শুধু সামনে"
  ],
  kamizSleeve: [
    "সাধারণ",
    "মাইক",
    "পাকিস্তানি",
    "অন্যান্য"
  ],
  pajamaCut: [
    "সাধারণ",
    "কাবলী",
    "প্লাজো",
    "প্যান্ট পায়জামা",
    "চুরি",
    "চুজ",
    "পাকিস্তানি"
  ],
  panjabiCollar: [
    "ব্যান্ড কলার (চাইনিজ)",
    "শার্ট কলার",
    "শেরওয়ানি কলার",
    "গোল গলা"
  ],
  panjabiPlate: [
    "সাধারণ প্লেট",
    "গোপন বোতাম",
    "কুর্তা প্লেট",
    "লুপ বোতাম"
  ],
  panjabiPocket: [
    "২ সাইড পকেট",
    "১ সাইড পকেট",
    "সাইড + বুক পকেট",
    "সামনে বুক পকেট",
    "পকেট নেই"
  ],
  panjabiSleeve: [
    "সাধারণ মুখ",
    "শার্ট কাফ (বোতাম)",
    "মাইক হাতা"
  ],
  panjabiPiping: [
    "কলারে",
    "প্লেটে",
    "হাতায়"
  ],
  shirtPlate: [
    "সাধারণ",
    "বক্স প্লেট",
    "ফলস্ প্লেট"
  ],
  shirtSleeve: [
    "ফুল হাতা",
    "হাফ হাতা"
  ],
  shirtType: [
    "সাধারণ শার্ট",
    "চাইনিজ শার্ট",
    "টি-শার্ট"
  ],
  pantPocket: [
    "সাইডে পকেট",
    "ক্রস পকেট"
  ],
  pantBackPocket: [
    "১টা",
    "২টা",
    "নেই"
  ],
  pantFolding: [
    "ফোল্ডিং",
    "নরমাল"
  ],
  blouseFasten: [
    "হুক",
    "বোতাম",
    "টিপ"
  ],
  blouseCutting: [
    "বোম্বে কাটিং",
    "নরমাল কাটিং"
  ],
  blouseLayer: [
    "সিঙ্গেল ব্লাউজ",
    "ডবল ব্লাউজ"
  ],
  blousePiping: [
    "গলা",
    "হাতা",
    "কোমর",
    "মোহরা"
  ],
  maxiNeck: [
    "গোল গলা",
    "ভি গলা",
    "স্কয়ার গলা",
    "কলার"
  ],
  maxiPleat: [
    "বুকে কুঁচি",
    "কুঁচি নেই",
    "অল-ওভার কুঁচি"
  ],
  kotiCollar: [
    "চাইনিজ কলার",
    "ভি গলা",
    "সাধারণ গোল"
  ],
  frockPleat: [
    "বক্স কুঁচি",
    "সাধারণ কুঁচি",
    "গ্যাদারিং"
  ],
  gownCut: [
    "আমব্রেলা কাটিং",
    "কলিদার",
    "সাধারণ কুঁচি"
  ],
  lehengaCut: [
    "কলিদার",
    "বক্স কুঁচি",
    "ছাতা ঘের"
  ]
};

export const OPTION_CATEGORIES = [
  { key: "fabric", label: "কাপড়ের তালিকা (Fabric)", group: "সাধারণ" },
  { key: "kamizPiping", label: "কামিজ: পাইপিন অপশন", group: "কামিজ" },
  { key: "kamizSleeve", label: "কামিজ: হাতা স্টাইল", group: "কামিজ" },
  { key: "pajamaCut", label: "পায়জামা: কাটিং স্টাইল", group: "পায়জামা" },
  { key: "panjabiCollar", label: "পাঞ্জাবি: কলার স্টাইল", group: "পাঞ্জাবি" },
  { key: "panjabiPlate", label: "পাঞ্জাবি: প্লেট স্টাইল", group: "পাঞ্জাবি" },
  { key: "panjabiPocket", label: "পাঞ্জাবি: পকেট স্টাইল", group: "পাঞ্জাবি" },
  { key: "panjabiSleeve", label: "পাঞ্জাবি: হাতা কাফ", group: "পাঞ্জাবি" },
  { key: "panjabiPiping", label: "পাঞ্জাবি: পাইপিন", group: "পাঞ্জাবি" },
  { key: "shirtPlate", label: "শার্ট: প্লেট", group: "শার্ট" },
  { key: "shirtSleeve", label: "শার্ট: হাতা", group: "শার্ট" },
  { key: "shirtType", label: "শার্ট: ধরন", group: "শার্ট" },
  { key: "pantPocket", label: "প্যান্ট: পকেট", group: "প্যান্ট" },
  { key: "pantBackPocket", label: "প্যান্ট: ব্যাক পকেট", group: "প্যান্ট" },
  { key: "pantFolding", label: "প্যান্ট: বটম ফোল্ডিং", group: "প্যান্ট" },
  { key: "blouseFasten", label: "ব্লাউজ: আটকাতে (হুক/বোতাম)", group: "ব্লাউজ" },
  { key: "blouseCutting", label: "ব্লাউজ: কাটিং", group: "ব্লাউজ" },
  { key: "blouseLayer", label: "ব্লাউজ: লেয়ার", group: "ব্লাউজ" },
  { key: "blousePiping", label: "ব্লাউজ: পাইপিন", group: "ব্লাউজ" },
  { key: "maxiNeck", label: "ম্যাক্সি: গলার ধরন", group: "ম্যাক্সি" },
  { key: "maxiPleat", label: "ম্যাক্সি: কুঁচি", group: "ম্যাক্সি" },
  { key: "kotiCollar", label: "কোটি: কলার", group: "কোটি" },
  { key: "frockPleat", label: "ফ্রক: কুঁচি", group: "ফ্রক" },
  { key: "gownCut", label: "গাউন: ঘের কাটিং", group: "গাউন" },
  { key: "lehengaCut", label: "লেহেঙ্গা: কুঁচি ধরন", group: "লেহেঙ্গা" }
];

/**
 * সেটিংস থেকে কাস্টমাইজড অপশন রিটার্ন করে, না থাকলে ডিফল্ট দেয়
 */
export function getTailorOptions(settings = {}) {
  const custom = settings?.tailorOptions || {};
  const merged = {};
  for (const key of Object.keys(DEFAULT_TAILOR_OPTIONS)) {
    if (Array.isArray(custom[key]) && custom[key].length > 0) {
      merged[key] = [...custom[key]];
    } else {
      merged[key] = [...DEFAULT_TAILOR_OPTIONS[key]];
    }
  }
  // পুরাতন "কাপড় ছাড়া শুধু সেলাই" থাকলে "শুধু সেলাই"-এ রূপান্তর
  if (Array.isArray(merged.fabric)) {
    merged.fabric = merged.fabric.map((f) => (f === "কাপড় ছাড়া শুধু সেলাই" ? "শুধু সেলাই" : f));
  }
  return merged;
}
