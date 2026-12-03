import { spawn } from "child_process";

async function run() {
  const chromeProcess = spawn(
    "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe",
    [
      "--headless=new",
      "--remote-debugging-port=9223",
      "--no-first-run",
      "--no-default-browser-check",
      "--user-data-dir=C:\\Users\\Administrator\\AppData\\Local\\Temp\\chrome_test_rates_" + Date.now(),
      "http://localhost:3000"
    ],
    { stdio: "ignore" }
  );

  let pages = null;
  for (let i = 0; i < 20; i++) {
    await new Promise((r) => setTimeout(r, 500));
    try {
      const res = await fetch("http://127.0.0.1:9223/json/list");
      pages = await res.json();
      if (pages && pages.length > 0) break;
    } catch (e) {}
  }

  const page = pages.find((p) => p.type === "page" && p.url.includes("localhost:3000")) || pages[0];
  const ws = new WebSocket(page.webSocketDebuggerUrl);
  let id = 1;
  const pending = new Map();

  function send(method, params = {}) {
    return new Promise((resolve, reject) => {
      const msgId = id++;
      pending.set(msgId, { resolve, reject });
      ws.send(JSON.stringify({ id: msgId, method, params }));
    });
  }

  ws.onmessage = (event) => {
    const data = JSON.parse(event.data);
    if (data.method === "Runtime.consoleAPICalled") {
      console.log("[CONSOLE]", data.params.type, ...data.params.args.map((a) => a.value !== undefined ? a.value : a.description));
    }
    if (data.id && pending.has(data.id)) {
      const { resolve, reject } = pending.get(data.id);
      pending.delete(data.id);
      if (data.error) reject(data.error);
      else resolve(data.result);
    }
  };

  await new Promise((r) => (ws.onopen = r));
  await send("Runtime.enable");
  await send("Page.enable");
  await new Promise((r) => setTimeout(r, 1200));

  const result = await send("Runtime.evaluate", {
    awaitPromise: true,
    returnByValue: true,
    expression: `(async () => {
      try {
        const newOrderBtn = document.querySelector("[data-new-order]") || Array.from(document.querySelectorAll("button")).find(b => b.textContent.includes("নতুন অর্ডার"));
        newOrderBtn.click();
        await new Promise(r => setTimeout(r, 800));

        const form = document.querySelector("#orderForm");
        if (!form) return { error: "orderForm not found" };

        form.querySelector("#customerName").value = "হাসান মাহমুদ";
        form.querySelector("#customerPhone").value = "01811223344";

        // Activate Shirt chip as well
        const shirtChip = form.querySelector(".chip[data-dress='shirt']");
        shirtChip.click();
        await new Promise(r => setTimeout(r, 300));

        // Check Kamiz inputs
        const kQty = form.querySelector("#k_quantity");
        const kRate = form.querySelector("#k_rate");
        if (!kQty || !kRate) return { error: "Kamiz qty or rate input missing" };

        // Check Shirt inputs
        const sQty = form.querySelector("#s_qty");
        const sRate = form.querySelector("#s_rate");
        if (!sQty || !sRate) return { error: "Shirt qty or rate input missing" };

        // Set Kamiz: 2 pcs @ 450
        kQty.value = "২";
        kQty.dispatchEvent(new Event("input", { bubbles: true }));
        kRate.value = "৪৫০";
        kRate.dispatchEvent(new Event("input", { bubbles: true }));

        // Set Shirt: 1 pc @ 350
        sQty.value = "১";
        sQty.dispatchEvent(new Event("input", { bubbles: true }));
        sRate.value = "৩৫০";
        sRate.dispatchEvent(new Event("input", { bubbles: true }));

        await new Promise(r => setTimeout(r, 300));

        const totalVal = form.querySelector("#total").value;
        const qtyVal = form.querySelector("#orderQty").value;

        // Submit form
        document.querySelector("#btnSubmitOrder").click();
        await new Promise(r => setTimeout(r, 1200));

        // Dismiss print dialog
        document.querySelector(".dialog [data-cancel]")?.click();
        await new Promise(r => setTimeout(r, 600));

        // Check store for the created order via dynamic import
        const store = await import("./js/store.js");
        const orders = await store.listOrders();
        const savedOrder = orders.find(o => o.customerPhone === "01811223344" || o.customerName === "হাসান মাহমুদ");

        // Now test Edit mode
        window.location.hash = "#orders";
        await new Promise(r => setTimeout(r, 800));

        const editBtn = document.querySelector("[data-action='edit']") || Array.from(document.querySelectorAll("button, a")).find(b => b.textContent.includes("এডিট") || b.title?.includes("এডিট") || b.dataset.action === "edit");
        if (editBtn) editBtn.click();
        await new Promise(r => setTimeout(r, 800));

        const editForm = document.querySelector("#orderForm");
        const editKQty = editForm?.querySelector("#k_quantity")?.value;
        const editKRate = editForm?.querySelector("#k_rate")?.value;
        const editSQty = editForm?.querySelector("#s_qty")?.value;
        const editSRate = editForm?.querySelector("#s_rate")?.value;

        // Change Kamiz rate to 500
        const kRateInp = editForm?.querySelector("#k_rate");
        if (kRateInp) {
          kRateInp.value = "৫০০";
          kRateInp.dispatchEvent(new Event("input", { bubbles: true }));
        }
        await new Promise(r => setTimeout(r, 300));

        const updatedTotal = editForm?.querySelector("#total")?.value;

        // Save edit
        document.querySelector("#btnSubmitOrder")?.click();
        await new Promise(r => setTimeout(r, 1000));

        const reloadedOrders = await store.listOrders();
        const updatedSavedOrder = reloadedOrders.find(o => o.customerPhone === "01811223344");

        return {
          calculatedTotal: totalVal,
          calculatedQty: qtyVal,
          savedOrder: savedOrder ? {
            orderNo: savedOrder.orderNo,
            total: savedOrder.total,
            quantity: savedOrder.quantity,
            itemsList: savedOrder.itemsList?.map(it => ({
              name: it.name,
              quantity: it.quantity,
              rate: it.rate,
              total: it.total
            }))
          } : null,
          editLoaded: {
            kQty: editKQty,
            kRate: editKRate,
            sQty: editSQty,
            sRate: editSRate,
            updatedTotal: updatedTotal
          },
          updatedOrderInStore: updatedSavedOrder ? {
            total: updatedSavedOrder.total,
            itemsList: updatedSavedOrder.itemsList?.map(it => ({
              name: it.name,
              quantity: it.quantity,
              rate: it.rate,
              total: it.total
            }))
          } : null
        };
      } catch (err) {
        return { error: err.stack || err.message };
      }
    })()`
  });

  console.log("TEST RESULT:", JSON.stringify(result?.result?.value || result, null, 2));

  try { chromeProcess.kill(); } catch (e) {}
  process.exit(0);
}

run().catch((e) => {
  console.error(e);
  process.exit(1);
});
