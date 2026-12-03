// Screenshot capture: serves game/, drives headless Chromium over CDP,
// waits for each staged scene's __shotReady flag and captures JPEGs at
// 1280x720. Also smoke-tests normal play (title -> race -> driving).
// Run: node tools/shoot.mjs

import { spawn } from "node:child_process";
import { createServer } from "node:http";
import { readFileSync, writeFileSync, mkdirSync, existsSync } from "node:fs";
import { join, extname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(fileURLToPath(new URL("..", import.meta.url)));
const gameDir = join(root, "game");
const shots = JSON.parse(readFileSync(join(root, "shots.json"), "utf8"));
const MAX_BYTES = 262144;

const MIME = {
  ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8", ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
};

function serveGame() {
  return new Promise((resolveServer) => {
    const server = createServer((req, res) => {
      const url = new URL(req.url || "/", "http://localhost");
      let path = decodeURIComponent(url.pathname);
      if (path.endsWith("/")) path += "index.html";
      const file = join(gameDir, path);
      try {
        const data = readFileSync(file);
        res.writeHead(200, { "content-type": MIME[extname(file).toLowerCase()] || "application/octet-stream", "cache-control": "no-store" });
        res.end(data);
      } catch {
        res.writeHead(404).end("not found");
      }
    });
    server.listen(0, "127.0.0.1", () => resolveServer({ server, port: server.address().port }));
  });
}

function findChrome() {
  const candidates = [
    join(process.env.HOME || "", ".cache/ms-playwright/chromium_headless_shell-1255/chrome-headless-shell-linux64/chrome-headless-shell"),
    process.env.CHROME_BIN,
    "/opt/meta-chromium/chrome",
  ];
  for (const candidate of candidates) {
    if (candidate && existsSync(candidate)) return candidate;
  }
  throw new Error("no Chromium binary found");
}

async function waitForJson(url, timeoutMs) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const res = await fetch(url);
      if (res.ok) return await res.json();
    } catch { /* retry */ }
    await new Promise((r) => setTimeout(r, 150));
  }
  throw new Error("timed out waiting for " + url);
}

class Cdp {
  constructor(ws) {
    this.ws = ws;
    this.nextId = 1;
    this.pending = new Map();
    this.listeners = [];
    ws.addEventListener("message", (event) => {
      const msg = JSON.parse(event.data);
      if (msg.id && this.pending.has(msg.id)) {
        const { resolve, reject } = this.pending.get(msg.id);
        this.pending.delete(msg.id);
        if (msg.error) reject(new Error(msg.error.message));
        else resolve(msg.result);
      } else if (msg.method) {
        for (const listener of this.listeners) listener(msg);
      }
    });
  }
  send(method, params = {}, sessionId) {
    const id = this.nextId++;
    return new Promise((resolve, reject) => {
      this.pending.set(id, { resolve, reject });
      this.ws.send(JSON.stringify({ id, method, params, ...(sessionId ? { sessionId } : {}) }));
    });
  }
  on(listener) { this.listeners.push(listener); }
}

async function evaluate(cdp, sessionId, expression) {
  const result = await cdp.send("Runtime.evaluate", { expression, returnByValue: true }, sessionId);
  if (result.exceptionDetails) throw new Error("page exception: " + (result.exceptionDetails.text || "unknown"));
  return result.result.value;
}

async function waitReady(cdp, sessionId, timeoutMs) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    const ready = await evaluate(cdp, sessionId, "window.__shotReady === true");
    if (ready) return;
    await new Promise((r) => setTimeout(r, 120));
  }
  throw new Error("shot scene never became ready");
}

async function capture(cdp, sessionId, quality) {
  const result = await cdp.send("Page.captureScreenshot", {
    format: "jpeg", quality, captureBeyondViewport: false,
    clip: { x: 0, y: 0, width: 1280, height: 720, scale: 1 },
  }, sessionId);
  return Buffer.from(result.data, "base64");
}

async function main() {
  const { server, port } = await serveGame();
  const chrome = findChrome();
  const debugPort = 19332;
  const profileDir = "/tmp/apex-v3-shoot-profile";
  mkdirSync(profileDir, { recursive: true });
  const proc = spawn(chrome, [
    "--headless", "--disable-gpu", "--no-sandbox", "--hide-scrollbars",
    "--window-size=1280,720",
    "--remote-debugging-port=" + debugPort,
    "--user-data-dir=" + profileDir,
    "about:blank",
  ], { stdio: ["ignore", "ignore", "pipe"] });
  let chromeLog = "";
  proc.stderr.on("data", (chunk) => { chromeLog += chunk.toString(); });

  try {
    const version = await waitForJson("http://127.0.0.1:" + debugPort + "/json/version", 60000);
    const ws = new WebSocket(version.webSocketDebuggerUrl);
    await new Promise((resolveOpen, rejectOpen) => {
      ws.addEventListener("open", resolveOpen, { once: true });
      ws.addEventListener("error", rejectOpen, { once: true });
    });
    const cdp = new Cdp(ws);
    const pageErrors = [];
    cdp.on((msg) => {
      if (msg.method === "Runtime.exceptionThrown") pageErrors.push("exception: " + (msg.params.exceptionDetails?.text || ""));
      if (msg.method === "Runtime.consoleAPICalled" && msg.params.type === "error") pageErrors.push("console: " + msg.params.args.map((a) => a.value || a.description || "").join(" "));
      if (msg.method === "Log.entryAdded" && msg.params.entry.level === "error") pageErrors.push("log: " + msg.params.entry.text);
    });
    const { targetId } = await cdp.send("Target.createTarget", { url: "about:blank" });
    const { sessionId } = await cdp.send("Target.attachToTarget", { targetId, flatten: true });
    await cdp.send("Page.enable", {}, sessionId);
    await cdp.send("Runtime.enable", {}, sessionId);
    await cdp.send("Log.enable", {}, sessionId);
    await cdp.send("Emulation.setDeviceMetricsOverride", { width: 1280, height: 720, deviceScaleFactor: 1, mobile: false }, sessionId);

    mkdirSync(join(root, "screenshots"), { recursive: true });
    for (const shot of shots) {
      const url = "http://127.0.0.1:" + port + "/" + shot.query;
      await cdp.send("Page.navigate", { url }, sessionId);
      await waitReady(cdp, sessionId, 30000);
      await new Promise((r) => setTimeout(r, 250));
      let image = await capture(cdp, sessionId, 84);
      let quality = 84;
      while (image.length > MAX_BYTES && quality > 40) {
        quality -= 8;
        image = await capture(cdp, sessionId, quality);
      }
      writeFileSync(join(root, "screenshots", shot.name), image);
      console.log(shot.name + ": " + image.length + " bytes (q" + quality + ")" + (image.length > MAX_BYTES ? " OVER CAP" : ""));
    }

    // Normal-play smoke test: title, start a race, drive, confirm pixels.
    await cdp.send("Page.navigate", { url: "http://127.0.0.1:" + port + "/" }, sessionId);
    await new Promise((r) => setTimeout(r, 1200));
    const key = async (code, type) => cdp.send("Input.dispatchKeyEvent", { type, code, key: code, windowsVirtualKeyCode: 13 }, sessionId);
    await key("Enter", "keyDown");
    await key("Enter", "keyUp");
    await new Promise((r) => setTimeout(r, 4200)); // five lights + hold
    await cdp.send("Input.dispatchKeyEvent", { type: "keyDown", code: "ArrowUp", key: "ArrowUp", windowsVirtualKeyCode: 38 }, sessionId);
    await new Promise((r) => setTimeout(r, 2600));
    const smoke = await capture(cdp, sessionId, 70);
    writeFileSync("/tmp/apex-v3-smoke.jpg", smoke);
    const status = await evaluate(cdp, sessionId, "document.getElementById('status').textContent");
    console.log("smoke: " + smoke.length + " bytes, status: " + JSON.stringify(status));
    if (smoke.length < 15000) throw new Error("smoke frame looks blank");
    if (!/position|Lap/i.test(status || "")) throw new Error("smoke race did not report progress");

    if (pageErrors.length > 0) {
      console.log("PAGE ERRORS:\n" + pageErrors.join("\n"));
      process.exitCode = 1;
    } else {
      console.log("zero page errors");
    }
    ws.close();
  } finally {
    proc.kill("SIGKILL");
    server.close();
    if (chromeLog && process.exitCode) console.log(chromeLog.slice(-1200));
  }
}

main().catch((err) => {
  console.error("shoot failed: " + err.message);
  process.exit(1);
});
