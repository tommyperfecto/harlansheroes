// Hand-drawn (in code) sprites for companions LPC has no art for: an owlbear and a gelatinous cube.
// Each returns a sheet in the same shape as sprites.js: {canvas 576x256 (9 frames x [up,left,down,right]), scale}.
// Art is drawn at 32x32 per frame, then doubled with no smoothing so it sits next to the LPC pixel art.
const DIRS = ["up", "left", "down", "right"];
const cache = new Map();

function sheetFrom(drawLow, scale) {
  const low = document.createElement("canvas"); low.width = 32 * 9; low.height = 32 * 4;
  const x = low.getContext("2d");
  DIRS.forEach((dir, row) => {
    for (let f = 0; f < 9; f++) { x.save(); x.translate(f * 32, row * 32); drawLow(x, dir, f); x.restore(); }
  });
  const c = document.createElement("canvas"); c.width = 576; c.height = 256;
  const y = c.getContext("2d"); y.imageSmoothingEnabled = false;
  y.drawImage(low, 0, 0, 576, 256);
  return { canvas: c, scale };
}
const px = (x, c, X, Y, W = 1, H = 1) => { x.fillStyle = c; x.fillRect(X, Y, W, H); };
function ell(x, c, cx, cy, rx, ry) { x.fillStyle = c; x.beginPath(); x.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2); x.fill(); }

// ---- Owlbear: brown bear body, owl face and beak, ear tufts. Feet at y=31 of the 32px cell.
function owlbear(x, dir, f) {
  const step = f === 0 ? 0 : Math.sin((f / 8) * Math.PI * 2), bob = f === 0 ? 0 : Math.abs(step) > 0.5 ? -1 : 0;
  const fur = "#6b4526", dark = "#3d2614", belly = "#a07a4e", face = "#e8dcc0", beak = "#e0a020";
  const side = dir === "left" || dir === "right";
  if (dir === "left") { x.translate(32, 0); x.scale(-1, 1); }
  // legs
  const l1 = Math.round(step * 2), l2 = -l1;
  px(x, dark, side ? 11 + l1 : 10, 26 + (side ? 0 : Math.max(0, l1)), 4, 5);
  px(x, dark, side ? 17 + l2 : 18, 26 + (side ? 0 : Math.max(0, l2)), 4, 5);
  // body
  x.translate(0, bob);
  ell(x, fur, 16, 20, side ? 10 : 9, 8);
  if (dir !== "up") ell(x, belly, side ? 17 : 16, 21, side ? 5 : 6, 6);
  // arms with claws
  if (!side) { ell(x, fur, 7, 19 + l1 * 0.5, 2.5, 4.5); ell(x, fur, 25, 19 + l2 * 0.5, 2.5, 4.5); px(x, "#ddd", 6, 23 + l1 * 0.5, 3, 1); px(x, "#ddd", 24, 23 + l2 * 0.5, 3, 1); }
  else { ell(x, dark, 15 + l2, 21, 2.5, 4); px(x, "#ddd", 15 + l2, 25, 3, 1); }
  // head
  const hx = side ? 19 : 16, hy = 9;
  ell(x, fur, hx, hy, 7, 6.5);
  // ear tufts
  px(x, dark, hx - 6, hy - 8, 2, 4); px(x, dark, hx + 4, hy - 8, 2, 4);
  if (dir === "down") {
    ell(x, face, hx - 2.5, hy, 3, 3); ell(x, face, hx + 2.5, hy, 3, 3);
    px(x, "#f2c200", hx - 4, hy - 1, 2, 2); px(x, "#f2c200", hx + 2, hy - 1, 2, 2);
    px(x, "#000", hx - 3, hy - 1, 1, 1); px(x, "#000", hx + 3, hy - 1, 1, 1);
    px(x, beak, hx - 1, hy + 1, 2, 3);
  } else if (side) {
    ell(x, face, hx + 2, hy, 3.5, 3.5);
    px(x, "#f2c200", hx + 2, hy - 1, 2, 2); px(x, "#000", hx + 3, hy - 1, 1, 1);
    px(x, beak, hx + 5, hy + 1, 3, 2); px(x, beak, hx + 7, hy + 2, 1, 2);
  } else {
    ell(x, dark, hx, hy + 1, 4, 3); // back of the head
  }
}

// ---- Glabbagool: a wobbling translucent green cube with a few undigested souvenirs inside.
function cube(x, dir, f) {
  const w = f === 0 ? 0 : Math.sin((f / 8) * Math.PI * 2);
  const W = 26 + Math.round(w), H = 22 - Math.round(w), X = 16 - W / 2, Y = 31 - H;
  x.fillStyle = "rgba(90,200,110,0.55)"; x.fillRect(X, Y, W, H);
  x.fillStyle = "rgba(150,240,160,0.6)"; x.fillRect(X, Y, W, 4); // top face
  x.fillStyle = "rgba(40,120,60,0.8)";
  x.fillRect(X, Y, W, 1); x.fillRect(X, Y + H - 1, W, 1); x.fillRect(X, Y, 1, H); x.fillRect(X + W - 1, Y, 1, H);
  // souvenirs: a skull, a sword, some coins. They drift a little.
  const d = Math.round(w);
  px(x, "rgba(240,235,215,0.85)", 10 + d, 18, 5, 4); px(x, "rgba(240,235,215,0.85)", 11 + d, 22, 3, 2);
  px(x, "rgba(30,50,30,0.9)", 11 + d, 19, 1, 1); px(x, "rgba(30,50,30,0.9)", 13 + d, 19, 1, 1);
  px(x, "rgba(200,210,220,0.85)", 19 - d, 14, 1, 11); px(x, "rgba(140,90,40,0.9)", 18 - d, 22, 3, 1);
  px(x, "rgba(250,210,60,0.9)", 21, 26 + d, 2, 1); px(x, "rgba(250,210,60,0.9)", 9, 27, 2, 1); px(x, "rgba(250,210,60,0.9)", 15 - d, 25, 2, 1);
  // a hint of a face, so you know it's friendly
  if (dir === "down" || dir === "left" || dir === "right") {
    const fx = dir === "left" ? -4 : dir === "right" ? 4 : 0;
    px(x, "rgba(20,70,30,0.9)", 13 + fx, Y + 7, 2, 2); px(x, "rgba(20,70,30,0.9)", 18 + fx, Y + 7, 2, 2);
    px(x, "rgba(20,70,30,0.9)", 14 + fx, Y + 11, 5, 1);
  }
  // shine
  px(x, "rgba(255,255,255,0.55)", X + 2, Y + 5, 1, 5);
}

const ART = { owlbear: [owlbear, 1.15], cube: [cube, 1.1] };
export function critterSheet(kind) {
  if (!cache.has(kind)) { const [fn, scale] = ART[kind]; cache.set(kind, Promise.resolve(sheetFrom(fn, scale))); }
  return cache.get(kind);
}
// Matches sprites.portrait(): a small canvas of the critter facing down.
export async function critterPortrait(kind, size = 64) {
  const sheet = await critterSheet(kind);
  const c = document.createElement("canvas"); c.width = size; c.height = size; c.className = "portrait";
  const x = c.getContext("2d"); x.imageSmoothingEnabled = false;
  x.drawImage(sheet.canvas, 0, 2 * 64, 64, 64, 0, 0, size, size);
  return c;
}
