const storage = new Map();
globalThis.localStorage = {
  getItem: (key) => storage.get(key) || null,
  setItem: (key, val) => storage.set(key, String(val)),
  removeItem: (key) => storage.delete(key),
  clear: () => storage.clear()
};

const { saveOrder, listOrders, getNextOrderNo } = await import("../js/store.js");
const { num, toBn } = await import("../js/utils.js");

async function test() {
  console.log("Next order no:", await getNextOrderNo());

  // Test creating a new order
  const newOrderPayload = {
    orderNo: 10861,
    customerName: "পরীক্ষা কাস্টমার",
    customerPhone: "01711122233",
    items: "থ্রি-পিস (কামিজ, পায়জামা, ওড়না)",
    itemsList: [
      {
        name: "থ্রি-পিস (কামিজ, পায়জামা, ওড়না)",
        type: "kamiz",
        pieceType: "৩ পিস",
        isCombo: true,
        quantity: 1,
        rate: 500,
        total: 500,
        fabric: "সুতি",
        options: { orna: "ওড়না আছে", ornaPiping: true },
        measurements: { length: 42, chest: 36, waist: 32 }
      },
      {
        name: "পায়জামা",
        type: "pajama",
        isComboPart: true,
        quantity: 1,
        measurements: { length: 38, bottom: 14 }
      }
    ],
    quantity: 1,
    rate: 500,
    total: 500,
    advance: 200,
    discount: 0,
    status: "pending",
    orderDate: new Date().toISOString(),
    deliveryDate: "2026-11-25"
  };

  const saved = await saveOrder(newOrderPayload);
  console.log("Saved order successfully! ID:", saved.id, "OrderNo:", saved.orderNo);

  // Test editing this order
  const editPayload = {
    ...newOrderPayload,
    id: saved.id,
    orderNo: saved.orderNo,
    customerName: "পরীক্ষা কাস্টমার (এডিটেড)",
    advance: 300
  };

  const edited = await saveOrder(editPayload);
  console.log("Edited order successfully! ID:", edited.id, "Customer:", edited.customerName, "Advance:", edited.advance);
}

test().catch(console.error);
