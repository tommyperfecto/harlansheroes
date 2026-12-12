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

// ---- Scorchgullet the Red: a crouching four-legged dragon after the family's reference art.
// Orange-red scales, big raised bat wings (dark membrane with ember patches), a long S-neck with a
// cream plated belly, swept-back cream horns, cream claws, a curling spiked tail. Drawn at 64px.
const DR = { body: "#c4461e", light: "#e8743a", hi: "#f6a05a", shade: "#8a2a12", deep: "#5a160c",
  mem: "#6e1a16", memLit: "#a83a22", patch: "#d8783a", cream: "#f0dcb0", creamSh: "#c8a878", horn: "#f2e6cc", eye: "#ffd23a" };
// A raised bat wing: arm bone from the shoulder up to the elbow, out to the tip, finger bones down to a scalloped edge.
function bigWing(x, root, elbow, tip, edge, flap, far) {
  const e = [elbow[0], elbow[1] + flap * 0.5], t = [tip[0], tip[1] + flap];
  x.fillStyle = far ? DR.deep : DR.mem;
  x.beginPath(); x.moveTo(...root); x.lineTo(...e); x.lineTo(...t);
  let prev = t;
  for (const p of edge) { const q = [p[0], p[1] + flap * 0.6]; x.quadraticCurveTo((prev[0] + q[0]) / 2, (prev[1] + q[1]) / 2 - 4, q[0], q[1]); prev = q; }
  x.quadraticCurveTo((prev[0] + root[0]) / 2, (prev[1] + root[1]) / 2 - 3, root[0], root[1]); x.closePath(); x.fill();
  if (!far) { // ember patches in the membrane, near the trailing edge
    x.save(); x.clip();
    for (const p of edge) { ell(x, DR.memLit, p[0] + (e[0] - p[0]) * 0.3, p[1] + flap * 0.6 + (e[1] - p[1]) * 0.3, 4, 6); ell(x, DR.patch, p[0] + (e[0] - p[0]) * 0.15, p[1] + flap * 0.6 - 3, 2.5, 3.5); }
    x.restore();
  }
  x.strokeStyle = far ? DR.shade : DR.body; x.lineWidth = 2.2; x.lineCap = "round";
  x.beginPath(); x.moveTo(...root); x.lineTo(...e); x.lineTo(...t); x.stroke();
  x.lineWidth = 1; x.strokeStyle = far ? DR.deep : DR.shade;
  for (const p of edge) { x.beginPath(); x.moveTo(...e); x.lineTo(p[0], p[1] + flap * 0.6); x.stroke(); }
  x.lineCap = "butt";
  x.fillStyle = DR.horn; x.beginPath(); x.moveTo(e[0] - 1.5, e[1]); x.lineTo(e[0], e[1] - 3.5); x.lineTo(e[0] + 1.5, e[1]); x.fill(); // wing claw
}
function dSpikes(x, pts) { x.fillStyle = DR.shade; for (const [a, b, s = 2.5] of pts) { x.beginPath(); x.moveTo(a - s, b + 1); x.lineTo(a, b - s - 1); x.lineTo(a + s, b + 1); x.fill(); } }
function dLeg(x, lx, top, o, far, len = 12) {
  x.save(); x.translate(lx, top); x.rotate(o * 0.35);
  x.fillStyle = far ? DR.shade : DR.body; x.beginPath(); x.roundRect(-3.5, 0, 7, len, 3); x.fill();
  if (!far) { x.fillStyle = DR.light; x.fillRect(-2.5, 1, 2, len - 4); }
  x.fillStyle = DR.horn; for (const k of [-2.5, 0, 2.5]) { x.beginPath(); x.moveTo(k - 1, len - 1); x.lineTo(k + 1, len - 1); x.lineTo(k + 0.5, len + 2.5); x.fill(); }
  x.restore();
}
function plates(x, pts, w) { // the cream belly band and its segment lines along a path
  x.strokeStyle = DR.cream; x.lineWidth = w; x.lineCap = "round";
  x.beginPath(); pts.forEach(([a, b], i) => (i ? x.lineTo(a, b) : x.moveTo(a, b))); x.stroke(); x.lineCap = "butt";
  x.strokeStyle = DR.creamSh; x.lineWidth = 0.8;
  for (let i = 0; i < pts.length - 1; i++) for (const k of [0.33, 0.66]) {
    const [a, b] = pts[i], [c, d] = pts[i + 1], px_ = a + (c - a) * k, py = b + (d - b) * k, ang = Math.atan2(d - b, c - a) + Math.PI / 2;
    x.beginPath(); x.moveTo(px_ - Math.cos(ang) * w / 2, py - Math.sin(ang) * w / 2); x.lineTo(px_ + Math.cos(ang) * w / 2, py + Math.sin(ang) * w / 2); x.stroke();
  }
}
function horns(x, list) { x.fillStyle = DR.horn; for (const [a, b, c, d, w = 1.6] of list) { const ang = Math.atan2(d - b, c - a) + Math.PI / 2; x.beginPath(); x.moveTo(a - Math.cos(ang) * w, b - Math.sin(ang) * w); x.lineTo(c, d); x.lineTo(a + Math.cos(ang) * w, b + Math.sin(ang) * w); x.fill(); } }
function dragon(x, dir, f) {
  const ph = f === 0 ? 0 : (f / 8) * Math.PI * 2, step = Math.sin(ph), flap = f === 0 ? 0 : Math.sin(ph * 0.5 + 1) * 3;
  const bob = f === 0 ? 0 : -Math.abs(Math.cos(ph)) * 1;
  if (dir === "left") { x.translate(64, 0); x.scale(-1, 1); }
  if (dir === "left" || dir === "right") {
    // wings raised up and back; the far one peeks out behind
    bigWing(x, [34, 36], [34, 6], [50, 3], [[46, 22], [40, 28], [36, 32]], flap, true);
    bigWing(x, [30, 37], [22, 5], [4, 8], [[2, 26], [9, 31], [16, 34], [23, 36]], flap, false);
    // tail along the ground, curling up at the tip
    x.strokeStyle = DR.body; x.lineCap = "round"; x.lineWidth = 6;
    x.beginPath(); x.moveTo(15, 52); x.quadraticCurveTo(4, 60, 3, 50); x.stroke();
    x.lineWidth = 3.5; x.beginPath(); x.moveTo(3, 50); x.quadraticCurveTo(3, 45, 6, 43); x.stroke(); x.lineCap = "butt";
    dSpikes(x, [[8, 57, 2], [4, 53, 2], [3, 48, 1.8]]);
    dLeg(x, 17, 50, -step, true, 11); dLeg(x, 35, 50, step, true, 11);
    x.translate(0, bob);
    // crouched body: big haunch, belly, shoulder, with highlights
    ell(x, DR.body, 29, 49, 14, 7); ell(x, DR.body, 20, 47, 10, 9); ell(x, DR.body, 38, 45, 8, 8);
    ell(x, DR.light, 19, 44, 5, 4); ell(x, DR.hi, 18, 42.5, 2, 1.5); ell(x, DR.light, 39, 42, 4, 3.5); ell(x, DR.hi, 38, 40.5, 1.6, 1.3);
    plates(x, [[24, 55], [34, 54], [42, 50]], 3.5);
    dSpikes(x, [[14, 39], [20, 37], [26, 39]]);
    // S-neck rising to a head held high, cream plates up the front of the neck
    x.strokeStyle = DR.body; x.lineWidth = 7; x.lineCap = "round";
    x.beginPath(); x.moveTo(38, 42); x.bezierCurveTo(46, 36, 40, 26, 47, 17); x.stroke(); x.lineCap = "butt";
    plates(x, [[43, 47], [46, 39], [44, 31], [48, 22]], 3);
    dSpikes(x, [[38, 33, 2], [40, 26, 2], [43, 20, 1.8]]);
    // head: skull, snout, open jaw, eye, three swept horns
    ell(x, DR.body, 49, 14, 6, 5);
    x.fillStyle = DR.body; x.beginPath(); x.moveTo(51, 10.5); x.lineTo(61, 14); x.lineTo(61, 17); x.lineTo(52, 18.5); x.closePath(); x.fill();
    x.fillStyle = DR.light; x.fillRect(52, 11.5, 6, 1.5);
    x.fillStyle = DR.shade; x.beginPath(); x.moveTo(51, 18); x.lineTo(60, 19.5); x.lineTo(59, 21.5); x.lineTo(50, 20.5); x.closePath(); x.fill(); // lower jaw
    x.fillStyle = DR.deep; x.fillRect(53, 17.4, 6, 1.4); x.fillStyle = DR.horn; x.fillRect(55, 17.2, 1, 1.2); x.fillRect(58, 17.4, 1, 1.2); // mouth and fangs
    x.fillStyle = DR.deep; x.fillRect(59.5, 14, 1.2, 1.2);
    x.fillStyle = DR.eye; x.fillRect(50, 12, 3, 2); x.fillStyle = "#200"; x.fillRect(51.5, 12, 1, 2);
    horns(x, [[46, 11, 37, 3, 1.8], [48, 10, 41, 1, 1.6], [45, 14, 37, 12, 1.4]]);
    x.translate(0, -bob);
    dLeg(x, 22, 51, step, false, 11); dLeg(x, 40, 50, -step, false, 12);
  } else {
    const front = dir === "down";
    // wings raised on both sides
    bigWing(x, [26, 38], [17, 9], [1, 17], [[2, 32], [8, 36], [15, 38], [21, 40]], flap, !front);
    x.save(); x.translate(64, 0); x.scale(-1, 1);
    bigWing(x, [26, 38], [17, 9], [1, 17], [[2, 32], [8, 36], [15, 38], [21, 40]], flap, !front);
    x.restore();
    // tail curling out to one side
    x.strokeStyle = DR.body; x.lineCap = "round"; x.lineWidth = 5;
    x.beginPath(); x.moveTo(40, 56); x.quadraticCurveTo(56, 62, 59, 53); x.stroke(); x.lineWidth = 3; x.beginPath(); x.moveTo(59, 53); x.lineTo(57, 48); x.stroke(); x.lineCap = "butt";
    dSpikes(x, [[50, 59, 1.8], [57, 56, 1.8]]);
    x.translate(0, bob);
    // haunches and chest
    ell(x, DR.body, 21, 52, 8, 8); ell(x, DR.body, 43, 52, 8, 8); ell(x, DR.body, 32, 47, 12, 11);
    ell(x, DR.light, 19, 49, 3.5, 3); ell(x, DR.light, 45, 49, 3.5, 3);
    if (front) {
      ell(x, DR.light, 25, 42, 4, 4); ell(x, DR.light, 39, 42, 4, 4); ell(x, DR.hi, 24, 40.5, 1.6, 1.4); ell(x, DR.hi, 40, 40.5, 1.6, 1.4);
      plates(x, [[32, 54], [32, 44], [32, 34], [32, 26]], 5);
    } else dSpikes(x, [[32, 42], [32, 48, 2], [32, 54, 2]]);
    // neck up to the head
    if (!front) { x.fillStyle = DR.body; x.fillRect(28.5, 22, 7, 22); dSpikes(x, [[32, 26, 2], [32, 32, 2], [32, 37, 2]]); }
    else { x.fillStyle = DR.body; x.fillRect(27, 22, 3, 22); x.fillRect(34, 22, 3, 22); }
    ell(x, DR.body, 32, 18, 6.5, 5.5);
    horns(x, [[27.5, 15, 19, 6, 1.8], [36.5, 15, 45, 6, 1.8], [29, 13, 25, 4, 1.4], [35, 13, 39, 4, 1.4]]);
    if (front) {
      ell(x, DR.body, 32, 23, 4.5, 3.5); x.fillStyle = DR.light; x.fillRect(30, 20, 4, 1.2);
      x.fillStyle = DR.shade; x.fillRect(29, 25, 6, 2); x.fillStyle = DR.deep; x.fillRect(30, 25.3, 4, 1);
      x.fillStyle = DR.horn; x.fillRect(30, 25.2, 1, 1); x.fillRect(33, 25.2, 1, 1);
      x.fillStyle = DR.deep; x.fillRect(30.5, 22, 1, 1); x.fillRect(32.5, 22, 1, 1);
      x.fillStyle = DR.eye; x.fillRect(27.5, 16, 3, 2); x.fillRect(33.5, 16, 3, 2);
      x.fillStyle = "#200"; x.fillRect(28.5, 16, 1, 2); x.fillRect(34.5, 16, 1, 2);
    }
    x.translate(0, -bob);
    dLeg(x, 26, 50, step, false, 11); dLeg(x, 38, 50, -step, false, 11);
  }
}

// ---- Beasts on four legs: a bear and a wolf, from one parameterized drawing. Native 64px.
const BEAR = { body: "#6b4426", belly: "#8f5f36", dark: "#3e2614", shade: "#553519", nose: "#1a1010", eye: "#120a06", bw: 19, bh: 12, leg: 12, lw: 8, head: 8.5, ears: "round", snout: 5.5, tail: 0 };
const WOLF = { body: "#7d8088", belly: "#c4c6cc", dark: "#44464e", shade: "#62656d", nose: "#141418", eye: "#e8c050", bw: 15, bh: 7.5, leg: 13, lw: 4.5, head: 6.5, ears: "point", snout: 6.5, tail: 1 };
function beast(P) {
  const legRect = (x, X, Y, len, w, a, c) => { x.save(); x.translate(X, Y); x.rotate(a); x.fillStyle = c; x.beginPath(); x.roundRect(-w / 2, 0, w, len, w / 2.2); x.fill(); x.restore(); };
  const ears = (x, hx, hy, r, c, inner) => {
    for (const s of [-1, 1]) {
      if (P.ears === "round") { ell(x, c, hx + s * r * 0.62, hy - r * 0.72, r * 0.34, r * 0.34); ell(x, inner, hx + s * r * 0.62, hy - r * 0.68, r * 0.17, r * 0.17); }
      else { x.fillStyle = c; x.beginPath(); x.moveTo(hx + s * r * 0.2, hy - r * 0.5); x.lineTo(hx + s * r * 0.55, hy - r * 1.55); x.lineTo(hx + s * r * 0.9, hy - r * 0.3); x.fill(); }
    }
  };
  return (x, dir, f) => {
    const ph = f === 0 ? 0 : (f / 8) * Math.PI * 2, step = Math.sin(ph), bob = f === 0 ? 0 : Math.abs(Math.cos(ph)) * -1.2;
    if (dir === "left") { x.translate(64, 0); x.scale(-1, 1); }
    const G = 61, by = G - P.leg - P.bh * 0.55;
    if (dir === "left" || dir === "right") {
      const cx = 29, back = cx - P.bw * 0.62, front = cx + P.bw * 0.58;
      legRect(x, back + 3, by + 2, P.leg + 1, P.lw, step * 0.4, P.dark); legRect(x, front + 3, by + 2, P.leg + 1, P.lw, -step * 0.4, P.dark);
      if (P.tail) { x.strokeStyle = P.body; x.lineCap = "round"; x.lineWidth = 5; x.beginPath(); x.moveTo(cx - P.bw + 2, by - 2 + bob); x.quadraticCurveTo(cx - P.bw - 8, by + 2, cx - P.bw - 10, by + 9 + step); x.stroke(); x.strokeStyle = P.belly; x.lineWidth = 2.5; x.beginPath(); x.moveTo(cx - P.bw - 9, by + 6); x.lineTo(cx - P.bw - 10, by + 9 + step); x.stroke(); x.lineCap = "butt"; }
      else ell(x, P.body, cx - P.bw + 1, by - P.bh * 0.3 + bob, 3, 3);
      x.translate(0, bob);
      ell(x, P.body, cx, by, P.bw, P.bh); ell(x, P.belly, cx + 1, by + P.bh * 0.45, P.bw * 0.8, P.bh * 0.45); ell(x, P.shade, cx - 2, by - P.bh * 0.45, P.bw * 0.8, P.bh * 0.35);
      if (P.ears === "round") ell(x, P.body, front - 1, by - P.bh * 0.55, P.bw * 0.45, P.bh * 0.75); // a bear's shoulder hump
      const hx = cx + P.bw + P.head * 0.15, hy = by - P.bh * 0.55 - P.head * 0.25;
      ears(x, hx - 2, hy, P.head, P.dark, P.belly);
      ell(x, P.body, hx, hy, P.head, P.head * 0.9);
      ell(x, P.belly, hx + P.head * 0.75, hy + P.head * 0.3, P.snout, P.head * 0.45);
      ell(x, P.nose, hx + P.head * 0.75 + P.snout - 1, hy + P.head * 0.12, 1.8, 1.5);
      x.fillStyle = P.eye; x.fillRect(hx + P.head * 0.2, hy - P.head * 0.35, 2, 2); x.fillStyle = "#fff"; x.fillRect(hx + P.head * 0.2, hy - P.head * 0.35, 1, 1);
      x.translate(0, -bob);
      legRect(x, back, by + 2, P.leg + 1, P.lw, -step * 0.4, P.body); legRect(x, front, by + 2, P.leg + 1, P.lw, step * 0.4, P.body);
      x.fillStyle = P.nose; x.fillRect(back + Math.sin(-step * 0.4) * -P.leg - 2, G - 1, P.lw * 0.8, 1.5); x.fillRect(front + Math.sin(step * 0.4) * -P.leg - 2, G - 1, P.lw * 0.8, 1.5);
    } else {
      const front = dir === "down", a = step * 2.2;
      // back legs peek out under the body, then body, then front legs and head
      legRect(x, 32 - P.bw * 0.45, by, P.leg - 2 + Math.min(0, -a), P.lw, 0, P.dark); legRect(x, 32 + P.bw * 0.45, by, P.leg - 2 + Math.min(0, a), P.lw, 0, P.dark);
      if (!front && P.tail) { x.strokeStyle = P.body; x.lineCap = "round"; x.lineWidth = 5; x.beginPath(); x.moveTo(32, by + 2); x.quadraticCurveTo(32 + step * 3, by + 10, 32 + step * 4, by + 14); x.stroke(); x.lineCap = "butt"; }
      x.translate(0, bob);
      ell(x, P.body, 32, by - 2, P.bw * 0.62, P.bh * 1.25);
      if (front) ell(x, P.belly, 32, by + 1, P.bw * 0.4, P.bh * 0.85); else ell(x, P.shade, 32, by - 4, P.bw * 0.45, P.bh * 0.9);
      x.translate(0, -bob);
      if (front) for (const [lx, o] of [[32 - P.bw * 0.35, a], [32 + P.bw * 0.35, -a]]) { legRect(x, lx, by + 1 + Math.min(0, o), P.leg + 1, P.lw, 0, P.body); x.fillStyle = P.nose; x.fillRect(lx - P.lw * 0.4, G - 1 + Math.min(0, o), P.lw * 0.8, 1.5); }
      x.translate(0, bob);
      const hy = front ? by - P.bh * 0.9 : by - P.bh * 1.35, hr = P.head;
      ears(x, 32, hy, hr * 1.05, P.dark, P.belly);
      ell(x, P.body, 32, hy, hr, hr * 0.92);
      if (front) {
        ell(x, P.belly, 32, hy + hr * 0.45, hr * 0.5, hr * 0.42);
        ell(x, P.nose, 32, hy + hr * 0.3, 2, 1.5);
        x.fillStyle = P.eye; x.fillRect(32 - hr * 0.45 - 1, hy - hr * 0.2, 2, 2); x.fillRect(32 + hr * 0.45 - 1, hy - hr * 0.2, 2, 2);
      } else ell(x, P.shade, 32, hy + 1, hr * 0.6, hr * 0.5);
      x.translate(0, -bob);
    }
  };
}
// Recolor a finished sheet pixel by pixel (canvas filters aren't reliable on every phone).
function remap(sheet, fn) {
  const c = document.createElement("canvas"); c.width = sheet.canvas.width; c.height = sheet.canvas.height;
  const x = c.getContext("2d"); x.drawImage(sheet.canvas, 0, 0);
  const d = x.getImageData(0, 0, c.width, c.height), a = d.data;
  for (let i = 0; i < a.length; i += 4) if (a[i + 3]) { const [r, g, b] = fn(a[i], a[i + 1], a[i + 2]); a[i] = r; a[i + 1] = g; a[i + 2] = b; }
  x.putImageData(d, 0, 0);
  return { canvas: c, scale: sheet.scale };
}
// The green dragon is the red one with its reds and greens swapped, a little darker.
const toGreen = (r, g, b) => [r * 0.22 + g * 0.3, r * 0.6 + g * 0.2, b * 0.4 + r * 0.14];

const ART = {
  owlbear: [owlbear, 1.0, true], cube: [cube, 1.0, true, { color: [14, 52, 24], snap: false }], dragon: [dragon, 2.3, true],
  dragon_green: [dragon, 2.2, true, null, toGreen], bear: [beast(BEAR), 1.0, true], wolf: [beast(WOLF), 0.9, true],
};
export function critterSheet(kind, scaleOver) {
  const key = kind + "|" + (scaleOver || "");
  if (!cache.has(key)) {
    const [fn, scale, native, line, recolor] = ART[kind];
    let sheet = sheetFrom(fn, scaleOver || scale, native, line);
    if (recolor) sheet = remap(sheet, recolor);
    cache.set(key, Promise.resolve(sheet));
  }
  return cache.get(key);
}
// Matches sprites.portrait(): a small canvas of the critter facing down.
export async function critterPortrait(kind, size = 64) {
  const sheet = await critterSheet(kind);
  const c = document.createElement("canvas"); c.width = size; c.height = size; c.className = "portrait";
  const x = c.getContext("2d"); x.imageSmoothingEnabled = false;
  x.drawImage(sheet.canvas, 0, 2 * 64, 64, 64, 0, 0, size, size);
  return c;
}
