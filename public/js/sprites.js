// Paper-doll compositor for LPC layers with palette recoloring.
import { layersFor } from "./looks.js";

const BASE = "/assets/lpc/";
let manifest = null;
const imgCache = new Map();
const sheetCache = new Map();
export const FRAME = 64;
export const ROWS = { up: 0, left: 1, down: 2, right: 3 };

export async function loadManifest() {
  if (!manifest) manifest = await (await fetch(BASE + "manifest.json")).json();
  return manifest;
}
function loadImg(src) {
  if (!imgCache.has(src)) imgCache.set(src, new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = () => rej(new Error(src)); i.src = src; }));
  return imgCache.get(src);
}
// Extra ramps the LPC palettes lack (dark -> light, same length as the base ramps).
const EXTRA_PALETTES = {
  body: {
    red: ["#140405", "#3d0808", "#7a1410", "#b3261a", "#d9502e", "#f08a52"],
    garnet: ["#12040a", "#360a1c", "#661430", "#8f2244", "#b84462", "#d9788e"],
    wine: ["#10040a", "#2e0a1a", "#561632", "#7a2648", "#9e4466", "#c47490"],
    plum: ["#0e0612", "#2a1238", "#4a2260", "#6a3684", "#8c56a6", "#b688c8"],
    cerise: ["#14040c", "#420c26", "#82184a", "#b8306c", "#de5890", "#f494b8"],
    silver: ["#121418", "#3a3e46", "#6a707a", "#9aa0aa", "#c6cad2", "#eceef2"],
    white: ["#1a1a1e", "#5a5a62", "#9a9aa2", "#c8c8ce", "#e6e6ea", "#fafafc"],
    ash: ["#08080e", "#181824", "#2a2a3c", "#3e3e56", "#585874", "#7c7c98"],
  },
};
function findPalette(material, name) {
  if (EXTRA_PALETTES[material]?.[name]) return EXTRA_PALETTES[material][name];
  const P = manifest.palettes;
  const pools = [P[material], P.all].filter(Boolean);
  for (const pool of pools) for (const set of Object.values(pool.sets)) if (set[name]) return set[name];
  return null;
}
function basePalette(material, base) {
  const P = manifest.palettes[material];
  if (!P) return null;
  if (!base) base = P.base;
  if (base.includes(".")) { const [set, name] = base.split("."); return P.sets[set]?.[name] || findPalette(material, name); }
  return findPalette(material, base);
}
const hex = (h) => parseInt(h.replace("#", ""), 16);

// "auto" recolor: a pre-colored sheet with a few flat shades. Its shades, darkest to lightest,
// become the matching steps of the target ramp (skipping the ramp's near-black outline step).
function shadesOf(x, w, h, n) {
  const a = x.getImageData(0, 0, w, h).data, seen = new Set();
  for (let i = 0; i < a.length; i += 4) if (a[i + 3]) seen.add((a[i] << 16) | (a[i + 1] << 8) | a[i + 2]);
  if (seen.size > 8) return null;
  const lum = (v) => 0.3 * (v >> 16) + 0.59 * ((v >> 8) & 255) + 0.11 * (v & 255);
  const cols = [...seen].sort((p, q) => lum(p) - lum(q));
  // each shade's step on the target ramp, spread over steps 1..n-1
  return { auto: cols.map((v, k) => [v, cols.length === 1 ? n - 2 : Math.round(1 + (k * (n - 2)) / (cols.length - 1))]) };
}
function recolor(img, specs, colors) {
  const c = document.createElement("canvas"); c.width = img.width; c.height = img.height;
  const x = c.getContext("2d"); x.drawImage(img, 0, 0);
  const map = new Map();
  for (const s of specs) {
    const target = colors[s.material] ?? (s.material === "cloth" ? colors.cloth : null);
    if (!target) continue;
    const to = findPalette(s.material, target);
    if (!to) continue;
    const from = s.base === "auto" ? shadesOf(x, c.width, c.height, to.length) : basePalette(s.material, s.base);
    if (!from || !to) continue;
    if (from.auto) { for (const [v, idx] of from.auto) map.set(v, hex(to[Math.min(idx, to.length - 1)])); continue; }
    from.forEach((f, i) => { const t = to[Math.min(i, to.length - 1)]; map.set(hex(f), hex(t)); });
  }
  if (!map.size) return c;
  const d = x.getImageData(0, 0, c.width, c.height), a = d.data;
  for (let i = 0; i < a.length; i += 4) {
    if (!a[i + 3]) continue;
    const t = map.get((a[i] << 16) | (a[i + 1] << 8) | a[i + 2]);
    if (t !== undefined) { a[i] = t >> 16; a[i + 1] = (t >> 8) & 255; a[i + 2] = t & 255; }
  }
  x.putImageData(d, 0, 0);
  return c;
}

// Returns {canvas (full walk sheet 576x256), scale}
export function buildSheet(look) {
  const { layers, scale } = layersFor(look);
  return buildSpec({ layers, scale, build: look.build });
}
// Composite any layer list: {layers:[{id, colors}], scale, build}
export async function buildSpec(spec) {
  await loadManifest();
  const key = JSON.stringify(spec);
  if (sheetCache.has(key)) return sheetCache.get(key);
  const p = (async () => {
    const { layers, scale = 1 } = spec;
    const build = spec.build === "female" ? "female" : "male";
    const parts = [];
    for (const l of layers) {
      const def = manifest.layers[l.id]; if (!def) continue;
      for (const sub of def.layers) {
        const f = sub.files[build]; if (!f) continue;
        parts.push({ z: sub.z, src: BASE + f, recolor: def.recolor, colors: l.colors || {} });
      }
    }
    parts.sort((a, b) => a.z - b.z);
    const imgs = await Promise.all(parts.map((p) => loadImg(p.src).catch(() => null)));
    const c = document.createElement("canvas"); c.width = 576; c.height = 256;
    const x = c.getContext("2d");
    imgs.forEach((img, i) => { if (!img) return; const p = parts[i]; x.drawImage(p.recolor ? recolor(img, p.recolor, p.colors) : img, 0, 0); });
    return { canvas: c, scale };
  })();
  sheetCache.set(key, p);
  return p;
}

// Draw one frame. (dx,dy) is the feet position.
export function drawFrame(ctx, sheet, dir, frame, dx, dy, zoom = 1) {
  const s = sheet.scale * zoom;
  const sx = frame * FRAME, sy = ROWS[dir] * FRAME;
  const w = FRAME * s, h = FRAME * s;
  ctx.drawImage(sheet.canvas, sx, sy, FRAME, FRAME, Math.round(dx - w / 2), Math.round(dy - h + 2 * s), Math.round(w), Math.round(h));
}

// A small <canvas> portrait for UI use.
// face: a head-and-shoulders crop, for small round badges.
export async function portrait(look, size = 96, dir = "down", face = false) {
  const sheet = await buildSheet(look);
  const c = document.createElement("canvas"); c.width = size; c.height = size; c.className = "portrait";
  const x = c.getContext("2d"); x.imageSmoothingEnabled = false;
  if (face) drawFrame(x, sheet, dir, 0, size / 2, size * 1.55, (size / FRAME) * 1.8);
  else drawFrame(x, sheet, dir, 0, size / 2, size - 4, size / FRAME / 1.15);
  return c;
}

// A representative CSS color for a palette swatch (call after loadManifest()).
export function swatch(material, name) {
  const p = findPalette(material, name);
  return p ? p[Math.min(p.length - 1, Math.floor(p.length / 2))] : "#888";
}
