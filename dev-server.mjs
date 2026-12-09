// Local dev server: serves public/ and the API with an in-memory store.
import http from "node:http";
import { readFile } from "node:fs/promises";
import { extname, join } from "node:path";
import { handle } from "./netlify/functions/lib/handler.mjs";

let saved = null, etag = 0;
const store = {
  async load() { return saved ? { state: structuredClone(saved), etag } : null; },
  async save(state, e) { if ((saved ? etag : null) !== e) return false; saved = structuredClone(state); etag++; return true; },
};
const types = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".svg": "image/svg+xml", ".png": "image/png", ".webmanifest": "application/manifest+json", ".json": "application/json", ".md": "text/plain", ".txt": "text/plain" };
http.createServer(async (req, res) => {
  const url = new URL(req.url, "http://localhost");
  if (url.pathname.startsWith("/api/")) {
    const body = req.method === "POST" ? await new Promise((r) => { let d = ""; req.on("data", (c) => (d += c)); req.on("end", () => r(d)); }) : undefined;
    const r = await handle(new Request(url, { method: req.method, headers: req.headers, body }), store, process.env.TOWN_CODE || "test");
    res.writeHead(r.status, Object.fromEntries(r.headers)); res.end(await r.text()); return;
  }
  const path = decodeURIComponent(url.pathname === "/" ? "/index.html" : url.pathname);
  try { const f = await readFile(join("public", path)); res.writeHead(200, { "content-type": types[extname(path)] || "application/octet-stream" }); res.end(f); }
  catch { res.writeHead(404); res.end("not found"); }
}).listen(process.env.PORT || 8888, () => console.log("dev on", process.env.PORT || 8888));
