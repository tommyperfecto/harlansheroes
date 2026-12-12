// Hand-drawn (in code) sprites for companions LPC has no art for: an owlbear and a gelatinous cube.
// Each returns a sheet in the same shape as sprites.js: {canvas 576x256 (9 frames x [up,left,down,right]), scale}.
// Both are drawn at full 64x64 per frame, then given a 1px dark outline like the LPC art.
const DIRS = ["up", "left", "down", "right"];
const cache = new Map();

function sheetFrom(drawLow, scale, native = false, line) {
  if (native) {
    const c = document.createElement("canvas"); c.width = 576; c.height = 256;
    const x = c.getContext("2d");
    DIRS.forEach((dir, row) => { for (let f = 0; f < 9; f++) { x.save(); x.translate(f * 64, row * 64); x.beginPath(); x.rect(0, 0, 64, 64); x.clip(); drawLow(x, dir, f); x.restore(); } });
    outline(x, c.width, c.height, line?.color, line?.snap ?? true);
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
function outline(x, w, h, color = [26, 16, 18], snap = true) {
  const d = x.getImageData(0, 0, w, h), a = d.data, solid = new Uint8Array(w * h);
  for (let i = 0; i < w * h; i++) { if (a[i * 4 + 3] >= (snap ? 110 : 40)) { solid[i] = 1; if (snap) a[i * 4 + 3] = 255; } else a[i * 4 + 3] = 0; }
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

// ---- Glabbagool: a wobbling translucent green cube in 3/4 view (front, top and side faces),
// with a few undigested souvenirs floating inside. Drawn at full 64px.
function poly(x, pts, fill, stroke) {
  x.beginPath(); pts.forEach(([a, b], i) => (i ? x.lineTo(a, b) : x.moveTo(a, b))); x.closePath();
  if (fill) { x.fillStyle = fill; x.fill(); }
  if (stroke) { x.strokeStyle = stroke; x.lineWidth = 1; x.stroke(); }
}
function cube(x, dir, f) {
  const w = f === 0 ? 0 : Math.round(Math.sin((f / 8) * Math.PI * 2) * 1.5);
  // side face goes on the right when facing right/down, on the left when facing left
  const flip = dir === "left";
  if (flip) { x.translate(64, 0); x.scale(-1, 1); }
  const L = 9 - w, R = 45 + w, B = 61, T = 25 + w, D = 9; // front face box and depth of the top/side faces
  const back = [L + D, T - D], backR = [R + D, T - D];
  // back edges first, faintly, so the cube reads as see-through
  x.save(); x.globalAlpha = 0.5;
  poly(x, [[L + D, T - D], [L + D, B - D], [R + D, B - D]], null, "#2f7a3e");
  x.restore();
  poly(x, [[R, T], backR, [R + D, B - D], [R, B]], "rgba(46,140,70,0.78)");           // side
  poly(x, [[L, T], back, backR, [R, T]], "rgba(170,240,170,0.82)");                    // top
  poly(x, [[L, T], [R, T], [R, B], [L, B]], "rgba(86,196,104,0.62)");                  // front
  // souvenirs inside (drawn over the front face, slightly faded)
  const d = Math.round(w * 0.7);
  x.save(); x.globalAlpha = 0.8;
  ell(x, "#efe8d2", 19 + d, 44, 5, 4.5); x.fillStyle = "#efe8d2"; x.fillRect(16 + d, 47, 6, 3);
  x.fillStyle = "#2a3a2a"; x.fillRect(17 + d, 43, 2, 2); x.fillRect(21 + d, 43, 2, 2); x.fillRect(18 + d, 49, 1, 1); x.fillRect(20 + d, 49, 1, 1);
  x.save(); x.translate(35 - d, 46); x.rotate(0.5); x.fillStyle = "#c8d0da"; x.fillRect(-1, -12, 2, 18); x.fillStyle = "#8a5a2a"; x.fillRect(-3, 5, 6, 2); x.fillRect(-1, 7, 2, 4); x.restore();
  x.fillStyle = "#f2c94a"; x.fillRect(13, 57, 3, 2); x.fillRect(27 + d, 56, 3, 2); x.fillRect(39, 57 - d, 3, 2);
  x.restore();
  // a friendly face on the front
  if (dir !== "up") {
    const fx = dir === "down" ? 0 : 3;
    x.fillStyle = "#16481f";
    x.fillRect(20 + fx, T + 8, 3, 4); x.fillRect(31 + fx, T + 8, 3, 4);
    x.fillRect(23 + fx, T + 16, 8, 1.5); x.fillRect(22 + fx, T + 15, 1, 1.5); x.fillRect(31 + fx, T + 15, 1, 1.5);
  }
  // crisp edges: light along the top edges, darker down the corners
  x.lineWidth = 1.2;
  x.strokeStyle = "rgba(230,255,230,0.95)";
  x.beginPath(); x.moveTo(L, T); x.lineTo(R, T); x.lineTo(...backR); x.lineTo(...back); x.closePath(); x.stroke();
  x.strokeStyle = "rgba(30,100,50,0.95)";
  x.beginPath(); x.moveTo(R, T); x.lineTo(R, B); x.moveTo(...backR); x.lineTo(R + D, B - D); x.lineTo(R, B); x.stroke();
  // shine
  x.fillStyle = "rgba(255,255,255,0.7)"; x.fillRect(L + 3, T + 4, 2, 9); x.fillRect(L + 3, T + 15, 2, 2);
}

// ---- Scorchgullet the Red: a four-legged dragon. Bat wings that flap as it walks, horns, back spikes,
// pale belly plates, a spade-tipped tail. Drawn at 64px; the game scales it up as a boss.
const DR = { body: "#b0261a", dark: "#6e1210", deep: "#4a0c0c", belly: "#e8a058", plate: "#c9823e", wing: "#7e1a14", wingLit: "#a83224",
  horn: "#efe2c4", eye: "#ffd23a", claw: "#2a1414" };
function wing(x, rootX, rootY, tipX, tipY, flap, mirror = 1) {
  // a bat wing: arm bone out to the tip, membrane scalloped back to the body
  const ty = tipY + flap, mx = (rootX + tipX) / 2;
  x.fillStyle = DR.wing;
  x.beginPath(); x.moveTo(rootX, rootY); x.lineTo(tipX, ty);
  x.quadraticCurveTo(tipX - 3 * mirror, ty + 9, mx + 2 * mirror, rootY + 2);
  x.quadraticCurveTo(mx - 3 * mirror, rootY + 6, rootX - 4 * mirror, rootY + 5); x.closePath(); x.fill();
  x.strokeStyle = DR.deep; x.lineWidth = 1.4;
  x.beginPath(); x.moveTo(rootX, rootY); x.lineTo(tipX, ty); x.stroke();
  x.strokeStyle = DR.wingLit; x.lineWidth = 1;
  for (const k of [0.45, 0.75]) { x.beginPath(); x.moveTo(rootX + (tipX - rootX) * k, rootY + (ty - rootY) * k); x.lineTo(mx + (tipX - mx) * (k - 0.3), rootY + 4 + k * 3); x.stroke(); }
}
function spikes(x, pts) { x.fillStyle = DR.dark; for (const [a, b, s = 3] of pts) { x.beginPath(); x.moveTo(a - s, b + 1); x.lineTo(a, b - s - 1); x.lineTo(a + s, b + 1); x.fill(); } }
function drLeg(x, lx, top, o, far) {
  x.save(); x.translate(lx, top); x.rotate(o * 0.4);
  x.fillStyle = far ? DR.dark : DR.body; x.beginPath(); x.roundRect(-3.5, 0, 7, 13, 3); x.fill();
  x.fillStyle = DR.claw; x.fillRect(-1, 12, 6, 2.5);
  x.restore();
}
function dragon(x, dir, f) {
  const ph = f === 0 ? 0 : (f / 8) * Math.PI * 2, step = Math.sin(ph), flap = f === 0 ? 0 : Math.sin(ph * 0.5 + 1) * 5;
  const bob = f === 0 ? 0 : -Math.abs(Math.cos(ph)) * 1.2;
  if (dir === "left") { x.translate(64, 0); x.scale(-1, 1); }
  if (dir === "left" || dir === "right") {
    // far wing behind everything, far legs, tail
    wing(x, 30, 34, 44, 6, flap, -1);
    drLeg(x, 18, 45, -step, true); drLeg(x, 40, 45, step, true);
    x.strokeStyle = DR.body; x.lineWidth = 6; x.lineCap = "round";
    x.beginPath(); x.moveTo(16, 42); x.quadraticCurveTo(6, 44, 4, 34); x.stroke();
    x.lineWidth = 3; x.beginPath(); x.moveTo(4, 34); x.lineTo(3, 27); x.stroke(); x.lineCap = "butt";
    x.fillStyle = DR.dark; x.beginPath(); x.moveTo(3, 22); x.lineTo(7, 28); x.lineTo(3, 30); x.lineTo(-1, 28); x.closePath(); x.fill();
    x.translate(0, bob);
    // body, belly, back spikes
    ell(x, DR.body, 29, 41, 16, 9);
    x.fillStyle = DR.belly; x.beginPath(); x.ellipse(30, 45, 12, 4.5, 0, 0, Math.PI); x.fill();
    x.strokeStyle = DR.plate; x.lineWidth = 1; for (let k = 21; k <= 39; k += 4) { x.beginPath(); x.moveTo(k, 45); x.lineTo(k, 49); x.stroke(); }
    spikes(x, [[17, 34, 2.5], [23, 32], [29, 32], [35, 33]]);
    // neck and head, snout pointing right
    x.strokeStyle = DR.body; x.lineWidth = 7; x.lineCap = "round";
    x.beginPath(); x.moveTo(40, 38); x.quadraticCurveTo(47, 34, 49, 25); x.stroke(); x.lineCap = "butt";
    x.strokeStyle = DR.belly; x.lineWidth = 2.5; x.beginPath(); x.moveTo(42, 42); x.quadraticCurveTo(50, 37, 52, 28); x.stroke();
    spikes(x, [[42, 33, 2], [45, 29, 2]]);
    ell(x, DR.body, 51, 22, 6.5, 5);
    x.fillStyle = DR.body; x.beginPath(); x.moveTo(53, 18.5); x.lineTo(62, 21); x.lineTo(62, 24.5); x.lineTo(53, 26.5); x.closePath(); x.fill();
    x.fillStyle = DR.dark; x.fillRect(54, 24.5, 8, 1.2); x.fillRect(60, 20.5, 1.5, 1.5);
    x.fillStyle = DR.horn; x.beginPath(); x.moveTo(47, 19); x.lineTo(40, 13); x.lineTo(49, 17); x.fill();
    x.beginPath(); x.moveTo(50, 17.5); x.lineTo(46, 11); x.lineTo(52, 16.5); x.fill();
    x.fillStyle = DR.eye; x.fillRect(52, 20, 3, 2); x.fillStyle = "#000"; x.fillRect(53.5, 20, 1, 2);
    x.translate(0, -bob);
    // near legs, then near wing on top
    drLeg(x, 22, 45, step, false); drLeg(x, 37, 45, -step, false);
    x.translate(0, bob); wing(x, 28, 35, 14, 6, flap, 1); x.translate(0, -bob);
  } else {
    const front = dir === "down";
    // low and wide: a crouching quadruped seen head-on (or from behind)
    x.translate(0, bob);
    wing(x, 24, 40, 2, 20, flap, 1); wing(x, 40, 40, 62, 20, flap, -1);
    x.translate(0, -bob);
    if (!front) { // tail toward the viewer
      x.strokeStyle = DR.body; x.lineWidth = 6; x.lineCap = "round"; x.beginPath(); x.moveTo(32, 52); x.quadraticCurveTo(33, 59, 41, 60); x.stroke(); x.lineCap = "butt";
      x.fillStyle = DR.dark; x.beginPath(); x.moveTo(40, 57); x.lineTo(47, 60); x.lineTo(40, 63); x.closePath(); x.fill();
    }
    drLeg(x, 19, 49, step * 0.3, true); drLeg(x, 45, 49, -step * 0.3, true);
    x.translate(0, bob);
    ell(x, DR.body, 32, 47, 17, 8.5);
    if (front) {
      ell(x, DR.belly, 32, 50, 6, 4);
      x.strokeStyle = DR.plate; x.lineWidth = 1; for (const k of [48.5, 51]) { x.beginPath(); x.moveTo(27.5, k); x.lineTo(36.5, k); x.stroke(); }
      // head low and forward, horns swept back
      x.fillStyle = DR.body; x.fillRect(28, 37, 8, 7);
      ell(x, DR.body, 32, 36, 7.5, 6);
      x.fillStyle = DR.horn;
      x.beginPath(); x.moveTo(26.5, 33); x.lineTo(20, 26); x.lineTo(28.5, 31); x.fill();
      x.beginPath(); x.moveTo(37.5, 33); x.lineTo(44, 26); x.lineTo(35.5, 31); x.fill();
      ell(x, DR.body, 32, 41, 5, 3.5);
      x.fillStyle = DR.dark; x.fillRect(30, 41, 1.5, 1.5); x.fillRect(33, 41, 1.5, 1.5); x.fillRect(29, 43.5, 7, 1);
      x.fillStyle = DR.eye; x.fillRect(27.5, 34, 3, 2.5); x.fillRect(34.5, 34, 3, 2.5);
      x.fillStyle = "#000"; x.fillRect(28.5, 34, 1, 2.5); x.fillRect(35.5, 34, 1, 2.5);
    } else {
      spikes(x, [[25, 42, 2.5], [32, 40], [39, 42, 2.5]]);
      // back of the head, past the shoulders
      x.fillStyle = DR.body; x.fillRect(29, 34, 6, 6);
      ell(x, DR.body, 32, 33, 6, 5);
      x.fillStyle = DR.horn;
      x.beginPath(); x.moveTo(27.5, 32); x.lineTo(22, 26); x.lineTo(29.5, 30); x.fill();
      x.beginPath(); x.moveTo(36.5, 32); x.lineTo(42, 26); x.lineTo(34.5, 30); x.fill();
      spikes(x, [[32, 30, 2]]);
    }
    x.translate(0, -bob);
    drLeg(x, 23, 50, step, false); drLeg(x, 41, 50, -step, false);
  }
}

const ART = { owlbear: [owlbear, 1.0, true], cube: [cube, 1.0, true, { color: [14, 52, 24], snap: false }], dragon: [dragon, 2.3, true] };
export function critterSheet(kind) {
  if (!cache.has(kind)) { const [fn, scale, native, line] = ART[kind]; cache.set(kind, Promise.resolve(sheetFrom(fn, scale, native, line))); }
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
