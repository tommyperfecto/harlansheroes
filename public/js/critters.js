// Hand-drawn (in code) sprites for companions LPC has no art for: an owlbear and a gelatinous cube.
// Each returns a sheet in the same shape as sprites.js: {canvas 576x256 (9 frames x [up,left,down,right]), scale}.
// The cube is drawn at 32x32 per frame and doubled; the owlbear is drawn at full 64x64 for detail.
const DIRS = ["up", "left", "down", "right"];
const cache = new Map();

function sheetFrom(drawLow, scale, native = false) {
  if (native) {
    const c = document.createElement("canvas"); c.width = 576; c.height = 256;
    const x = c.getContext("2d");
    DIRS.forEach((dir, row) => { for (let f = 0; f < 9; f++) { x.save(); x.translate(f * 64, row * 64); x.beginPath(); x.rect(0, 0, 64, 64); x.clip(); drawLow(x, dir, f); x.restore(); } });
    outline(x, c.width, c.height);
    return { canvas: c, scale };
  }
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
// A 1px dark outline around the sprite, like the LPC art has. Soft edges are snapped to solid first.
function outline(x, w, h, color = [26, 16, 18]) {
  const d = x.getImageData(0, 0, w, h), a = d.data, solid = new Uint8Array(w * h);
  for (let i = 0; i < w * h; i++) { if (a[i * 4 + 3] >= 110) { solid[i] = 1; a[i * 4 + 3] = 255; } else a[i * 4 + 3] = 0; }
  for (let y = 0; y < h; y++) for (let X = 0; X < w; X++) {
    const i = y * w + X; if (solid[i]) continue;
    const cx = X % 64, cy = y % 64; // never bleed across frame cells
    if ((cx > 0 && solid[i - 1]) || (cx < 63 && solid[i + 1]) || (cy > 0 && solid[i - w]) || (cy < 63 && solid[i + w])) {
      a[i * 4] = color[0]; a[i * 4 + 1] = color[1]; a[i * 4 + 2] = color[2]; a[i * 4 + 3] = 255;
    }
  }
  x.putImageData(d, 0, 0);
}
const px = (x, c, X, Y, W = 1, H = 1) => { x.fillStyle = c; x.fillRect(X, Y, W, H); };
function ell(x, c, cx, cy, rx, ry) { x.fillStyle = c; x.beginPath(); x.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2); x.fill(); }

// ---- Karna the owlbear: a round, hunched, very fluffy bear on all fours with an owl's face.
// Drawn at full 64px. Big amber eyes, cream heart-shaped face disc, dark beak, purple-brown back,
// tan feathered front, white-tipped fluff along the top edge.
const OWL = { back: "#4a2f3a", fur: "#7a4a2c", mid: "#9a6438", tan: "#c99a62", cream: "#ecdcbc", rim: "#b0804e",
  dark: "#2e1c1c", eye: "#d89a2a", eyeHi: "#f4c85a", beak: "#34343c", tip: "#f4efe6" };
// Little "v" feather marks inside an ellipse, in a fixed pattern so they don't shimmer between frames.
function feathers(x, cx, cy, rx, ry, color, step = 6) {
  x.save(); x.strokeStyle = color; x.lineWidth = 1.1; x.globalAlpha = 0.65;
  for (let j = -ry; j <= ry; j += step) for (let i = -rx; i <= rx; i += step) {
    const ox = i + ((j / step) % 2 ? step / 2 : 0);
    if ((ox * ox) / (rx * rx) + (j * j) / (ry * ry) > 0.8) continue;
    const w = 1.6 + ((i * 7 + j * 13) & 3) * 0.3;
    x.beginPath(); x.moveTo(cx + ox - w, cy + j - 1); x.lineTo(cx + ox, cy + j + 1.2); x.lineTo(cx + ox + w, cy + j - 1); x.stroke();
  }
  x.restore();
}
function fluffRim(x, cx, cy, rx, ry, a0, a1, n = 9) {
  // a soft white edge with a few wispy tufts, like light catching the fur
  x.save(); x.strokeStyle = OWL.tip; x.globalAlpha = 0.85; x.lineWidth = 1.6;
  x.beginPath(); x.ellipse(cx, cy, rx - 0.5, ry - 0.5, 0, a0, a1); x.stroke();
  x.globalAlpha = 0.7; x.lineWidth = 1.1;
  for (let k = 1; k < n; k += 2) {
    const a = a0 + ((a1 - a0) * k) / n, px_ = cx + Math.cos(a) * rx, py = cy + Math.sin(a) * ry;
    x.beginPath(); x.moveTo(px_, py); x.quadraticCurveTo(px_ + Math.cos(a) * 2.5 + 1, py + Math.sin(a) * 2.5, px_ + Math.cos(a) * 2 + 2, py + Math.sin(a) * 2 - 1); x.stroke();
  }
  x.restore();
}
function claws(x, cx, y) { x.fillStyle = OWL.dark; for (let k = -1; k <= 1; k++) { x.beginPath(); x.moveTo(cx + k * 3 - 1, y - 2); x.lineTo(cx + k * 3 + 1, y - 2); x.lineTo(cx + k * 3.6, y + 1.5); x.fill(); } }
function owlEye(x, cx, cy, r) {
  ell(x, OWL.dark, cx, cy, r + 1, r + 1); ell(x, OWL.eye, cx, cy, r, r); ell(x, OWL.eyeHi, cx, cy + 0.6, r * 0.7, r * 0.7);
  ell(x, "#140c08", cx, cy, r * 0.45, r * 0.45); ell(x, "#fff", cx - r * 0.35, cy - r * 0.4, r * 0.28, r * 0.28);
}
function owlFace(x, cx, cy, s = 1) {
  // heart-shaped disc: two lobes and a point toward the beak
  ell(x, OWL.rim, cx - 6 * s, cy - 1, 8 * s, 8.5); ell(x, OWL.rim, cx + 6 * s, cy - 1, 8 * s, 8.5);
  ell(x, OWL.cream, cx - 6 * s, cy - 0.5, 7 * s, 7.5); ell(x, OWL.cream, cx + 6 * s, cy - 0.5, 7 * s, 7.5);
  x.fillStyle = OWL.cream; x.beginPath(); x.moveTo(cx - 11 * s, cy + 2); x.lineTo(cx, cy + 11); x.lineTo(cx + 11 * s, cy + 2); x.fill();
  owlEye(x, cx - 5.5 * s, cy - 1, 4.2); owlEye(x, cx + 5.5 * s, cy - 1, 4.2);
  x.fillStyle = OWL.beak; x.beginPath(); x.moveTo(cx - 2.6, cy + 3); x.lineTo(cx + 2.6, cy + 3); x.lineTo(cx, cy + 9); x.fill();
  x.fillStyle = "#6a6a74"; x.fillRect(cx - 1.5, cy + 3.5, 1, 3);
}
function owlbear(x, dir, f) {
  const ph = f === 0 ? 0 : (f / 8) * Math.PI * 2, step = Math.sin(ph), bob = f === 0 ? 0 : Math.abs(Math.cos(ph)) * -1.5;
  if (dir === "left") { x.translate(64, 0); x.scale(-1, 1); }
  if (dir === "down" || dir === "up") {
    const a = step * 2.5, b = -a;
    // back legs peeking out, then the round body
    ell(x, OWL.back, 20, 54 + Math.min(0, b), 6, 8); ell(x, OWL.back, 44, 54 + Math.min(0, a), 6, 8);
    x.translate(0, bob);
    ell(x, OWL.back, 32, 38, 23, 19);
    if (dir === "down") { ell(x, OWL.fur, 32, 41, 20, 16); ell(x, OWL.mid, 32, 44, 14, 11); feathers(x, 32, 43, 18, 12, OWL.tan); }
    else { ell(x, "#5a3a40", 32, 36, 19, 15); feathers(x, 32, 38, 18, 14, "#6e4a52", 7); }
    fluffRim(x, 32, 38, 23, 19, Math.PI * 1.05, Math.PI * 1.95, 10);
    x.translate(0, -bob);
    // front legs, stepping
    for (const [lx, o] of [[17, a], [47, b]]) {
      const ly = 46 + Math.min(0, o);
      x.fillStyle = dir === "up" ? OWL.back : OWL.fur; x.beginPath(); x.roundRect(lx - 6, ly, 12, 16 + Math.max(0, o) * 0.3, 5); x.fill();
      if (dir === "down") feathers(x, lx, ly + 6, 4, 5, OWL.tan, 5);
      if (dir === "down") claws(x, lx, 62 + Math.min(0, o));
    }
    x.translate(0, bob);
    if (dir === "down") {
      // ear tufts, head, face
      x.fillStyle = OWL.fur; x.beginPath(); x.moveTo(17, 22); x.lineTo(19, 9); x.lineTo(26, 18); x.fill();
      x.beginPath(); x.moveTo(47, 22); x.lineTo(45, 9); x.lineTo(38, 18); x.fill();
      ell(x, OWL.fur, 32, 26, 15, 13);
      fluffRim(x, 32, 26, 15, 13, Math.PI * 1.15, Math.PI * 1.85, 6);
      owlFace(x, 32, 27);
    } else {
      x.fillStyle = OWL.back; x.beginPath(); x.moveTo(18, 24); x.lineTo(20, 11); x.lineTo(27, 20); x.fill();
      x.beginPath(); x.moveTo(46, 24); x.lineTo(44, 11); x.lineTo(37, 20); x.fill();
      ell(x, OWL.back, 32, 27, 14, 12); feathers(x, 32, 27, 11, 9, "#6e4a52", 6);
      fluffRim(x, 32, 27, 14, 12, Math.PI * 1.15, Math.PI * 1.85, 6);
    }
    x.translate(0, -bob);
  } else {
    // side view, walking to the right on four legs
    const legs = [[16, step], [24, -step], [40, -step], [48, step]];
    for (const [lx, o] of legs.slice(0, 2).concat(legs.slice(2))) {
      const far = lx === 24 || lx === 48;
      x.fillStyle = far ? OWL.back : OWL.fur;
      x.save(); x.translate(lx, 46); x.rotate(o * 0.35);
      x.beginPath(); x.roundRect(-4.5, 0, 9, 15, 4); x.fill();
      if (!far) { x.fillStyle = OWL.dark; x.fillRect(1, 13, 5, 2); }
      x.restore();
    }
    x.translate(0, bob);
    ell(x, OWL.back, 30, 39, 24, 16); ell(x, OWL.fur, 31, 42, 21, 12); feathers(x, 30, 42, 18, 9, OWL.tan);
    fluffRim(x, 30, 39, 24, 16, Math.PI * 1.1, Math.PI * 1.9, 10);
    // head out front, tufts, face in three-quarter profile
    x.fillStyle = OWL.fur; x.beginPath(); x.moveTo(41, 22); x.lineTo(42, 10); x.lineTo(48, 18); x.fill();
    ell(x, OWL.fur, 47, 28, 12, 12); fluffRim(x, 47, 28, 12, 12, Math.PI * 1.2, Math.PI * 1.8, 5);
    ell(x, OWL.rim, 51, 28, 8, 9); ell(x, OWL.cream, 51.5, 28.5, 7, 8);
    owlEye(x, 51, 27, 4);
    x.fillStyle = OWL.beak; x.beginPath(); x.moveTo(56, 29); x.lineTo(56, 34); x.lineTo(61, 33); x.fill();
    x.translate(0, -bob);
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

const ART = { owlbear: [owlbear, 1.0, true], cube: [cube, 1.1] };
export function critterSheet(kind) {
  if (!cache.has(kind)) { const [fn, scale, native] = ART[kind]; cache.set(kind, Promise.resolve(sheetFrom(fn, scale, native))); }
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
