import { spawn } from "child_process";

async function main() {
  const chromeProcess = spawn(
    "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe",
    [
      "--headless=new",
      "--remote-debugging-port=9222",
      "--no-first-run",
      "--no-default-browser-check",
      "--user-data-dir=C:\\Users\\Administrator\\AppData\\Local\\Temp\\chrome_debug_profile_" + Date.now(),
      "http://localhost:3000"
    ],
    { stdio: "ignore" }
  );

  let pages = null;
  for (let i = 0; i < 20; i++) {
    await new Promise((r) => setTimeout(r, 500));
    try {
      const res = await fetch("http://127.0.0.1:9222/json/list");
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
      console.log("[BROWSER CONSOLE]", data.params.type, ...data.params.args.map((a) => a.value !== undefined ? a.value : a.description));
    } else if (data.method === "Runtime.exceptionThrown") {
      console.error("[BROWSER EXCEPTION]", data.params.exceptionDetails.text, data.params.exceptionDetails.exception?.description);
    } else if (data.id && pending.has(data.id)) {
      const { resolve, reject } = pending.get(data.id);
      pending.delete(data.id);
      if (data.error) reject(data.error);
      else resolve(data.result);
    }
  };

  await new Promise((r) => (ws.onopen = r));
  await send("Runtime.enable");
  await send("Page.enable");

  await new Promise((r) => setTimeout(r, 1500));

  console.log("Testing Complete Lifecycle: Create New Order -> Edit Order in browser...");
  const evalResult = await send("Runtime.evaluate", {
    expression: `(async () => {
      try {
        // 1. Create order
        const newOrderBtn = document.querySelector("[data-new-order]") || Array.from(document.querySelectorAll("button")).find(b => b.textContent.includes("নতুন অর্ডার"));
        newOrderBtn.click();
        await new Promise(r => setTimeout(r, 800));

        let form = document.querySelector("#orderForm");
        form.querySelector("#customerName").value = "করিম সাহেব";
        form.querySelector("#customerPhone").value = "01722334455";
        const rateInp = form.querySelector("#orderRate");
        rateInp.value = "300";
        rateInp.dispatchEvent(new Event("input", { bubbles: true }));

        document.querySelector("#btnSubmitOrder").click();
        await new Promise(r => setTimeout(r, 1200));

        // Dismiss print dialog if present
        document.querySelector(".dialog [data-cancel]")?.click();
        await new Promise(r => setTimeout(r, 500));

        // 2. Go to orders list
        window.location.hash = "#orders";
        await new Promise(r => setTimeout(r, 800));

        // Click on order row or edit button
        const editBtn = document.querySelector("[data-action='edit']") || Array.from(document.querySelectorAll("button, a")).find(b => b.textContent.includes("এডিট") || b.title?.includes("এডিট") || b.dataset.action === "edit");
        if (!editBtn) return "Error: Edit button not found in orders list";
        console.log("Found edit button:", editBtn.outerHTML);
        editBtn.click();
        await new Promise(r => setTimeout(r, 800));

        form = document.querySelector("#orderForm");
        if (!form) return "Error: orderForm not found in edit modal";
        console.log("Edit modal open. OrderNo:", form.querySelector("#orderNo")?.value);

        form.querySelector("#customerName").value = "করিম সাহেব (সংশোধিত)";
        const saveEditBtn = document.querySelector("#btnSubmitOrder");
        console.log("Clicking save edit button:", saveEditBtn.textContent.trim());
        saveEditBtn.click();
        await new Promise(r => setTimeout(r, 1200));

        const orders = JSON.parse(localStorage.getItem("tailor.db.orders") || "[]");
        return {
          success: true,
          ordersCount: orders.length,
          lastOrderName: orders[orders.length - 1]?.customerName
        };
      } catch (err) {
        return "Err: " + err.message + " stack: " + err.stack;
      }
    })()`,
    awaitPromise: true,
    returnByValue: true
  });

  console.log("Lifecycle Test Result:", JSON.stringify(evalResult, null, 2));

  ws.close();
  chromeProcess.kill();
}

main().catch(console.error);
