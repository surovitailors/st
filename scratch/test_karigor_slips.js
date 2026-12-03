import { printKarigorSlips } from "../js/views/karigor-slip.js";

// Mock localStorage and window
const storage = new Map();
globalThis.localStorage = {
  getItem: (key) => storage.get(key) || null,
  setItem: (key, val) => storage.set(key, String(val)),
  removeItem: (key) => storage.delete(key),
  clear: () => storage.clear()
};

let openedHtml = "";
globalThis.window = {
  open: () => ({
    document: {
      open: () => {},
      write: (html) => { openedHtml += html; },
      close: () => {}
    },
    focus: () => {}
  })
};

async function testSlips() {
  console.log("=== 1. Testing Order with itemsList (Kamiz + Pajama) ===");
  const sample3PieceOrder = {
    id: "ord_test_3p",
    orderNo: 1089,
    customerName: "সুলতানা জাহান",
    orderDate: "2026-11-21",
    deliveryDate: "2026-11-28",
    items: "থ্রি-পিস (কামিজ, পায়জামা, ওড়না)",
    pieceType: "৩ পিস",
    quantity: 1,
    karigorName: "মোবারক",
    itemsList: [
      {
        name: "থ্রি-পিস (কামিজ, পায়জামা, ওড়না)",
        type: "kamiz",
        pieceType: "৩ পিস",
        isCombo: true,
        quantity: 1,
        options: { orna: "ওড়না আছে", ornaPiping: true, piping: ["গলায়", "হাতায়"] },
        measurements: {
          length: 44,
          chest: 38,
          waist: 34,
          shoulder: 14,
          sleeve: 18,
          bottom: 10,
          frontNeck: "৬",
          backNeck: "৫",
          hip: 40,
          gher: 52,
          slit: 21
        }
      },
      {
        name: "পায়জামা",
        type: "pajama",
        isComboPart: true,
        quantity: 1,
        options: { cutStyle: "প্লাজো", fita: true, rabar: true },
        measurements: {
          length: 39,
          hip: 42,
          high: 14.5,
          thigh: 26,
          bottom: 14
        }
      }
    ]
  };

  openedHtml = "";
  await printKarigorSlips(sample3PieceOrder);

  if (!openedHtml.includes("কামিজ") || !openedHtml.includes("পায়জামা (Pajama)")) {
    throw new Error("Test 1 Failed: Kamiz and Pajama both not present");
  }
  console.log("Test 1 Passed: Both Kamiz and Pajama slips generated!");

  console.log("\n=== 2. Testing Legacy Order without itemsList (items: 'থ্রি-পিস') ===");
  const legacyOrder = {
    id: "ord_legacy",
    orderNo: 1090,
    customerName: "ফাতেমা",
    items: "থ্রি-পিস (কামিজ, পায়জামা, ওড়না)",
    pieceType: "৩ পিস",
    measurements: { length: 42, chest: 36, waist: 32 }
  };

  openedHtml = "";
  await printKarigorSlips(legacyOrder);

  if (!openedHtml.includes("কামিজ") || !openedHtml.includes("পায়জামা (Pajama)")) {
    throw new Error("Test 2 Failed: Legacy order combo did not synthesize Pajama slip");
  }
  console.log("Test 2 Passed: Legacy combo successfully synthesized both Kamiz and Pajama slips!");

  console.log("\n>>> ALL TESTS PASSED SUCCESSFULLY! <<<");
}

testSlips().catch(err => {
  console.error("Test failed:", err);
  process.exit(1);
});
