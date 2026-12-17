#!/usr/bin/env node
/**
 * Local Node 18+ HTTP Server Adapter for SolGecko Sentinel Cloudflare Worker (`src/index.js`).
 * Allows running `npm start` or `node src/dev-server.mjs` locally without Cloudflare login.
 */

import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import worker from "./index.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = path.resolve(__dirname, "..");

function loadDotEnvIfPresent() {
  const envPath = path.join(ROOT_DIR, ".env");
  if (!fs.existsSync(envPath)) return;
  const content = fs.readFileSync(envPath, "utf8");
  for (const line of content.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const eq = trimmed.indexOf("=");
    if (eq <= 0) continue;
    const k = trimmed.slice(0, eq).trim();
    const v = trimmed.slice(eq + 1).trim().replace(/^['"]|['"]$/g, "");
    if (!(k in process.env)) {
      process.env[k] = v;
    }
  }
}

export function createNodeServer(envOverrides = {}) {
  loadDotEnvIfPresent();
  const env = { ...process.env, ...envOverrides };

  return http.createServer(async (req, res) => {
    try {
      const host = req.headers.host || "127.0.0.1:8787";
      const fullUrl = `http://${host}${req.url || "/"}`;
      const headers = new Headers();
      for (const [k, v] of Object.entries(req.headers)) {
        if (Array.isArray(v)) headers.set(k, v.join(", "));
        else if (v !== undefined) headers.set(k, String(v));
      }

      const chunks = [];
      for await (const chunk of req) chunks.push(chunk);
      const bodyBuf = chunks.length > 0 ? Buffer.concat(chunks) : undefined;

      const webReq = new Request(fullUrl, {
        method: req.method || "GET",
        headers,
        body: req.method === "GET" || req.method === "HEAD" ? undefined : bodyBuf
      });

      const webRes = await worker.fetch(webReq, env, {});
      res.statusCode = webRes.status;
      webRes.headers.forEach((val, key) => {
        res.setHeader(key, val);
      });
      const arrayBuf = await webRes.arrayBuffer();
      res.end(Buffer.from(arrayBuf));
    } catch (err) {
      res.statusCode = 500;
      res.setHeader("content-type", "application/json; charset=utf-8");
      res.end(JSON.stringify({ ok: false, error: err.message }));
    }
  });
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const port = Number(process.env.PORT || 8787);
  const host = process.env.HOST || "127.0.0.1";
  const server = createNodeServer();
  server.listen(port, host, () => {
    const mode = process.env.SOLGECKO_OFFLINE === "1" ? "DEMO_SNAPSHOT (OFFLINE)" : "LIVE + FALLBACK";
    console.log(`[SolGecko Sentinel] Quantitative Terminal & API listening on http://${host}:${port} (${mode})`);
  });
}
