const storage = new Map();
globalThis.localStorage = {
  getItem: (key) => storage.get(key) || null,
  setItem: (key, val) => storage.set(key, String(val)),
  removeItem: (key) => storage.delete(key),
  clear: () => storage.clear()
};

const { saveOrder, listOrders, getNextOrderNo, orderDue } = await import("../js/store.js");
const { num, toBn } = await import("../js/utils.js");

async function runPipeline() {
  console.log("=== Testing Full Order Pipeline ===");

  // 1. New Combo Order (৩ পিস, quantity = 3, rate = 450, total = 1350)
  const comboOrderPayload = {
    orderNo: 0, // Should auto-generate next order number
    customerName: "রোকেয়া বেগম",
    customerPhone: "01812345678",
    items: "থ্রি-পিস (কামিজ, পায়জামা, ওড়না)",
    pieceType: "৩ পিস",
    quantity: 3,
    rate: 450,
    total: 1350,
    advance: 500,
    discount: 50,
    itemsList: [
      {
        name: "থ্রি-পিস (কামিজ, পায়জামা, ওড়না)",
        type: "kamiz",
        pieceType: "৩ পিস",
        isCombo: true,
        quantity: 3,
        rate: 450,
        total: 1350,
        fabric: "জর্জেট",
        options: { orna: "ওড়না আছে", ornaPiping: true },
        measurements: { length: 44, chest: 38, waist: 34 }
      },
      {
        name: "পায়জামা",
        type: "pajama",
        isComboPart: true,
        quantity: 3,
        measurements: { length: 39, bottom: 13 }
      }
    ],
    status: "pending",
    orderDate: new Date().toISOString(),
    deliveryDate: "2026-11-30"
  };

  const newCombo = await saveOrder(comboOrderPayload);
  console.log(`[PASS] New Combo Order created: #${newCombo.orderNo}, ID: ${newCombo.id}, Items: ${newCombo.items}, Total: ${newCombo.total}, Due: ${orderDue(newCombo)}`);
  if (newCombo.orderNo < 1000) throw new Error("Order number not properly generated");
  if (newCombo.total !== 1350) throw new Error("Total amount mismatch");
  if (orderDue(newCombo) !== 800) throw new Error(`Due mismatch: expected 800, got ${orderDue(newCombo)}`);

  // 2. Edit existing order
  const editPayload = {
    ...newCombo,
    customerName: "রোকেয়া বেগম (সংশোধিত)",
    advance: 800, // advance increased to 800
    quantity: 3,
    rate: 450,
    total: 1350
  };

  const editedOrder = await saveOrder(editPayload);
  console.log(`[PASS] Order edited: #${editedOrder.orderNo}, Name: ${editedOrder.customerName}, Adv: ${editedOrder.advance}, Due: ${orderDue(editedOrder)}`);
  if (editedOrder.customerName !== "রোকেয়া বেগম (সংশোধিত)") throw new Error("Customer name not updated");
  if (editedOrder.advance !== 800) throw new Error("Advance not updated");
  if (orderDue(editedOrder) !== 500) throw new Error(`Due mismatch after edit: expected 500, got ${orderDue(editedOrder)}`);

  console.log("=== All pipeline tests passed successfully! ===");
}

runPipeline().catch((err) => {
  console.error("Pipeline test failed:", err);
  process.exit(1);
});
