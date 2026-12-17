#!/usr/bin/env node
/**
 * SolGecko Sentinel — 100% Offline Headless Chromium CDP Screenshot Harvester (`capture_screenshots.mjs`)
 * Renders the Cloudflare Worker (`worker.fetch('GET /')` with `SOLGECKO_OFFLINE=1`, zero external network calls!)
 * inside headless Chromium at `1280x800`, verifies zero JS runtime exceptions, zero horizontal overflow,
 * and official CoinGecko attribution visibility on every view, and writes 4 crisp PNGs into `screenshots/`.
 */

import fs from "node:fs";
import http from "node:http";
import os from "node:os";
import path from "node:path";
import { spawn } from "node:child_process";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
import worker from "./src/index.js";
import { createNodeServer } from "./src/dev-server.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const OUT_DIR = path.join(__dirname, "screenshots");

function loadWebSocketClass() {
  if (typeof globalThis.WebSocket === "function") {
    return globalThis.WebSocket;
  }
  const sysReq = createRequire("/usr/share/nodejs/");
  return sysReq("ws");
}

function listenEphemeral(server) {
  return new Promise((resolve, reject) => {
    server.listen(0, "127.0.0.1", () => resolve(server.address().port));
    server.on("error", reject);
  });
}

function findFreeTcpPort() {
  return new Promise((resolve, reject) => {
    const srv = http.createServer();
    srv.listen(0, "127.0.0.1", () => {
      const { port } = srv.address();
      srv.close(() => resolve(port));
    });
    srv.on("error", reject);
  });
}

function httpGetJson(url) {
  return new Promise((resolve, reject) => {
    const req = http.get(url, { timeout: 1500 }, (res) => {
      let raw = "";
      res.setEncoding("utf8");
      res.on("data", (chunk) => (raw += chunk));
      res.on("end", () => {
        try {
          resolve(JSON.parse(raw));
        } catch (e) {
          reject(e);
        }
      });
    });
    req.on("error", reject);
    req.on("timeout", () => req.destroy(new Error("timeout")));
  });
}

async function waitForCdpTarget(cdpPort, retries = 45) {
  for (let i = 0; i < retries; i++) {
    try {
      const targets = await httpGetJson(`http://127.0.0.1:${cdpPort}/json`);
      const page = targets.find((t) => t.type === "page" && t.webSocketDebuggerUrl);
      if (page) return page.webSocketDebuggerUrl;
    } catch {
      // wait for Chromium CDP listener
    }
    await new Promise((r) => setTimeout(r, 150));
  }
  throw new Error(`Timed out waiting for headless Chromium CDP port ${cdpPort}`);
}

class CdpClient {
  constructor(wsUrl, WebSocketImpl) {
    this.ws = new WebSocketImpl(wsUrl);
    this.seq = 0;
    this.pending = new Map();
    this.exceptions = [];
  }

  async connect() {
    await new Promise((resolve, reject) => {
      const onOpen = () => resolve();
      const onErr = (err) => reject(err);
      if (typeof this.ws.on === "function") {
        this.ws.once("open", onOpen);
        this.ws.once("error", onErr);
        this.ws.on("message", (data) => this._handleMessage(String(data)));
      } else {
        this.ws.addEventListener("open", onOpen, { once: true });
        this.ws.addEventListener("error", onErr, { once: true });
        this.ws.addEventListener("message", (ev) => this._handleMessage(String(ev.data)));
      }
    });
  }

  _handleMessage(raw) {
    const msg = JSON.parse(raw);
    if (msg.method === "Runtime.exceptionThrown") {
      this.exceptions.push(msg.params);
    }
    if (msg.id && this.pending.has(msg.id)) {
      const { resolve, reject } = this.pending.get(msg.id);
      this.pending.delete(msg.id);
      if (msg.error) reject(new Error(JSON.stringify(msg.error)));
      else resolve(msg.result || {});
    }
  }

  send(method, params = {}) {
    const id = ++this.seq;
    return new Promise((resolve, reject) => {
      this.pending.set(id, { resolve, reject });
      this.ws.send(JSON.stringify({ id, method, params }));
    });
  }

  async evaluate(expression) {
    const res = await this.send("Runtime.evaluate", {
      expression,
      returnByValue: true,
      awaitPromise: true
    });
    if (res.exceptionDetails) {
      throw new Error(`Browser JS exception: ${JSON.stringify(res.exceptionDetails)}`);
    }
    return res.result ? res.result.value : undefined;
  }

  close() {
    try {
      this.ws.close();
    } catch {
      // ignore
    }
  }
}

function readPngDimensions(buf) {
  if (buf.length < 24 || buf[0] !== 0x89 || buf[1] !== 0x50) {
    throw new Error("Invalid PNG header");
  }
  return {
    width: buf.readUInt32BE(16),
    height: buf.readUInt32BE(20)
  };
}

async function main() {
  fs.mkdirSync(OUT_DIR, { recursive: true });
  const WebSocketImpl = loadWebSocketClass();

  const appServer = createNodeServer({ SOLGECKO_OFFLINE: "1" });
  const appPort = await listenEphemeral(appServer);
  const cdpPort = await findFreeTcpPort();
  const tmpHtmlPath = path.join(os.tmpdir(), `solgecko_sentinel_render_${process.pid}.html`);

  const chromiumBin = fs.existsSync("/usr/bin/chromium")
    ? "/usr/bin/chromium"
    : "/usr/bin/google-chrome";

  const chromeProc = spawn(
    chromiumBin,
    [
      "--headless=new",
      "--no-sandbox",
      "--no-zygote",
      "--disable-gpu",
      "--disable-dev-shm-usage",
      "--no-proxy-server",
      "--allow-file-access-from-files",
      "--hide-scrollbars",
      "--window-size=1280,800",
      `--remote-debugging-port=${cdpPort}`,
      "about:blank"
    ],
    { stdio: "ignore" }
  );

  let cdp = null;
  try {
    const wsUrl = await waitForCdpTarget(cdpPort);
    cdp = new CdpClient(wsUrl, WebSocketImpl);
    await cdp.connect();

    await cdp.send("Page.enable");
    await cdp.send("Runtime.enable");
    await cdp.send("Emulation.setDeviceMetricsOverride", {
      width: 1280,
      height: 800,
      deviceScaleFactor: 1,
      mobile: false
    });

    // Try localhost Worker HTTP server first; fall back to file:// snapshot if container URLBlocklist blocks http://
    await cdp.send("Page.navigate", { url: `http://127.0.0.1:${appPort}/` });
    await new Promise((r) => setTimeout(r, 400));
    let appReady = await cdp.evaluate("Boolean(window.__SENTINEL_APP__)");

    if (!appReady) {
      const workerResp = await worker.fetch(
        new Request("http://127.0.0.1:8787/"),
        { SOLGECKO_OFFLINE: "1" }
      );
      const html = await workerResp.text();
      fs.writeFileSync(tmpHtmlPath, html, "utf8");
      await cdp.send("Page.navigate", { url: `file://${tmpHtmlPath}` });
      for (let i = 0; i < 30; i++) {
        appReady = await cdp.evaluate("Boolean(window.__SENTINEL_APP__)");
        if (appReady) break;
        await new Promise((r) => setTimeout(r, 120));
      }
    }

    if (!appReady) {
      throw new Error("Terminal UI failed to initialize window.__SENTINEL_APP__");
    }

    const shots = [
      {
        file: "01-execution-slippage-auditor.png",
        action: "window.__SENTINEL_APP__.closeWalletModal(); window.__SENTINEL_APP__.switchTab('execution');"
      },
      {
        file: "02-lp-fee-vs-il-backtester.png",
        action: "window.__SENTINEL_APP__.closeWalletModal(); window.__SENTINEL_APP__.switchTab('lp');"
      },
      {
        file: "03-rwa-perp-basis-monitor.png",
        action: "window.__SENTINEL_APP__.closeWalletModal(); window.__SENTINEL_APP__.switchTab('rwa');"
      },
      {
        file: "04-wallet-connect-api-inspector.png",
        action: "window.__SENTINEL_APP__.switchTab('api'); window.__SENTINEL_APP__.openWalletModal();"
      }
    ];

    for (const shot of shots) {
      await cdp.evaluate(shot.action);
      await new Promise((r) => setTimeout(r, 250));

      const audit = await cdp.evaluate(`(() => {
        const topAttr = document.getElementById('cg-attribution-top');
        const footAttr = document.getElementById('cg-attribution-footer');
        const doc = document.documentElement;
        return {
          vw: window.innerWidth,
          vh: window.innerHeight,
          scrollW: doc.scrollWidth,
          scrollH: doc.scrollHeight,
          hasTopAttribution: Boolean(topAttr && topAttr.textContent.includes('Data powered by CoinGecko API')),
          hasFooterAttribution: Boolean(footAttr && footAttr.textContent.includes('Data powered by CoinGecko API')),
          state: window.__SENTINEL_APP__.getState()
        };
      })()`);

      if (audit.scrollW > 1280) {
        throw new Error(`Horizontal overflow detected in ${shot.file}: scrollW=${audit.scrollW}`);
      }
      if (!audit.hasTopAttribution || !audit.hasFooterAttribution) {
        throw new Error(`Missing CoinGecko attribution link in ${shot.file}`);
      }

      const captured = await cdp.send("Page.captureScreenshot", {
        format: "png",
        captureBeyondViewport: false
      });
      const pngBuf = Buffer.from(captured.data, "base64");
      const dims = readPngDimensions(pngBuf);
      if (dims.width !== 1280 || dims.height !== 800) {
        throw new Error(`Expected 1280x800 PNG for ${shot.file}, got ${dims.width}x${dims.height}`);
      }
      fs.writeFileSync(path.join(OUT_DIR, shot.file), pngBuf);
      console.log(
        `  ✔ Captured ${shot.file} (${dims.width}x${dims.height}, ${(pngBuf.length / 1024).toFixed(1)} KiB) | scroll=${audit.scrollW}x${audit.scrollH} | attribution=OK`
      );
    }

    if (cdp.exceptions.length > 0) {
      throw new Error(`Runtime JS exceptions captured: ${JSON.stringify(cdp.exceptions)}`);
    }
    console.log("  ✔ All 4 1280x800 screenshots verified with zero JS exceptions and zero horizontal overflow.");
  } finally {
    if (cdp) cdp.close();
    chromeProc.kill("SIGTERM");
    appServer.close();
    if (fs.existsSync(tmpHtmlPath)) fs.unlinkSync(tmpHtmlPath);
  }
}

main().catch((err) => {
  console.error("Screenshot capture failed:", err);
  process.exit(1);
});
