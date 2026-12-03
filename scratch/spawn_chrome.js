import { spawn } from "child_process";

const p = spawn("C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe", [
  "--headless=new",
  "--remote-debugging-port=9222",
  "--user-data-dir=C:\\Users\\Administrator\\AppData\\Local\\Temp\\chrome_cdp",
  "http://localhost:3000"
], { detached: true, stdio: "ignore" });
p.unref();
console.log("Spawned Chrome with PID:", p.pid);
