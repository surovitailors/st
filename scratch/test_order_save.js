const storage = new Map();
globalThis.localStorage = {
  getItem: (key) => storage.get(key) || null,
  setItem: (key, val) => storage.set(key, String(val)),
  removeItem: (key) => storage.delete(key),
  clear: () => storage.clear()
};

async function testOrderSave() {
  const { saveOrder, listOrders, getOrder } = await import("../js/store.js");
  const { normalizePhone, isValidPhone } = await import("../js/utils.js");

  console.log("--- Testing Phone Normalization ---");
  const p1 = normalizePhone("+8801712345678");
  console.log("+8801712345678 ->", p1, "isValid:", isValidPhone(p1));
  if (p1 !== "01712345678" || !isValidPhone(p1)) throw new Error("Normalization failed for +880");

  const p2 = normalizePhone("01712345678");
  console.log("01712345678 ->", p2, "isValid:", isValidPhone(p2));
  if (p2 !== "01712345678" || !isValidPhone(p2)) throw new Error("Normalization failed for 017");

  const p3 = normalizePhone("০১৭৯৯৮৮৭৭৬৬");
  console.log("০১৭৯৯৮৮৭৭৬৬ ->", p3, "isValid:", isValidPhone(p3));
  if (p3 !== "01799887766" || !isValidPhone(p3)) throw new Error("Normalization failed for Bengali digits");

  console.log("\n--- Testing Order Creation: 1. With +880 Phone ---");
  const order1 = await saveOrder({
    customerName: "শামীমা সুলতানা",
    customerPhone: "+8801712345678",
    items: "থ্রি-পিস (কামিজ, পায়জামা, ওড়না)",
    quantity: 1,
    rate: 500,
    total: 500,
    advance: 200
  });
  console.log("Order 1 saved:", order1.orderNo, order1.customerName, order1.customerPhone);
  if (!order1.id || order1.customerPhone !== "01712345678") throw new Error("Order 1 save error");

  console.log("\n--- Testing Order Creation: 2. Without Phone ---");
  const order2 = await saveOrder({
    customerName: "ফারহানা",
    customerPhone: "",
    items: "বোরখা",
    quantity: 1,
    total: 400,
    advance: 0
  });
  console.log("Order 2 saved:", order2.orderNo, order2.customerName, order2.customerPhone);
  if (!order2.id) throw new Error("Order 2 without phone failed");

  console.log("\n--- Testing Order Editing: 3. Edit Order 1 ---");
  const updatedOrder1 = await saveOrder({
    id: order1.id,
    orderNo: order1.orderNo,
    customerName: "শামীমা সুলতানা (আপডেট)",
    customerPhone: order1.customerPhone,
    items: order1.items,
    quantity: 2,
    rate: 500,
    total: 1000,
    advance: 500
  });
  console.log("Order 1 updated:", updatedOrder1.id, updatedOrder1.customerName, "Total:", updatedOrder1.total);
  if (updatedOrder1.total !== 1000 || updatedOrder1.customerName !== "শামীমা সুলতানা (আপডেট)") {
    throw new Error("Order 1 edit failed");
  }

  const allOrders = await listOrders();
  console.log("\nTotal orders in store:", allOrders.length);
  if (allOrders.length !== 2) throw new Error("Orders count mismatch: expected 2, got " + allOrders.length);

  console.log("\n>>> ALL TESTS PASSED SUCCESSFULLY! <<<");
}

testOrderSave().catch(err => {
  console.error("Test failed:", err);
  process.exit(1);
});
