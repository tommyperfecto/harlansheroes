// Hand-drawn (in code) sprites for companions LPC has no art for: an owlbear and a gelatinous cube.
// Each returns a sheet in the same shape as sprites.js: {canvas 576x256 (9 frames x [up,left,down,right]), scale}.
// Both are drawn at full 64x64 per frame, then given a 1px dark outline like the LPC art.
const DIRS = ["up", "left", "down", "right"];
const cache = new Map();

function sheetFrom(drawLow, scale, native = false, line) {
  if (native) {
    const c = document.createElement("canvas"); c.width = 576; c.height = 256;
    const x = c.getContext("2d", { willReadFrequently: true });
    const pal = line?.snap === false ? null : recordColors(x);
    DIRS.forEach((dir, row) => { for (let f = 0; f < 9; f++) { x.save(); x.translate(f * 64, row * 64); x.beginPath(); x.rect(0, 0, 64, 64); x.clip(); drawLow(x, dir, f); x.restore(); } });
    let foot = 0;
    if (pal) {
      // Finish like hand-made pixel art: flat colors from the drawn set only, feet on the
      // ground line, light from above, and outlines tinted by what they wrap.
      const d = x.getImageData(0, 0, 576, 256);
      snapColors(d.data, pal);
      if (!line?.float) ground(d.data);
      shade(d.data);
      x.putImageData(d, 0, 0);
      foot = footprint(d.data);
    }
    outline(x, c.width, c.height, line?.color, line?.snap ?? true, !line?.color && !!pal);
    return { canvas: c, scale, foot };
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
function outline(x, w, h, color = [26, 16, 18], snap = true, tinted = false) {
  const d = x.getImageData(0, 0, w, h), a = d.data, solid = new Uint8Array(w * h);
  for (let i = 0; i < w * h; i++) { if (a[i * 4 + 3] >= (snap ? 110 : 40)) { solid[i] = 1; if (snap) a[i * 4 + 3] = 255; } else a[i * 4 + 3] = 0; }
  for (let y = 0; y < h; y++) for (let X = 0; X < w; X++) {
    const i = y * w + X; if (solid[i]) continue;
    const cx = X % 64, cy = y % 64; // never bleed across frame cells
    const n = cx > 0 && solid[i - 1] ? i - 1 : cx < 63 && solid[i + 1] ? i + 1 : cy > 0 && solid[i - w] ? i - w : cy < 63 && solid[i + w] ? i + w : -1;
    if (n >= 0) {
      if (tinted) { // a very dark, slightly cool version of the color it borders
        a[i * 4] = a[n * 4] * 0.22 + 8; a[i * 4 + 1] = a[n * 4 + 1] * 0.2 + 6; a[i * 4 + 2] = a[n * 4 + 2] * 0.24 + 12;
      } else { a[i * 4] = color[0]; a[i * 4 + 1] = color[1]; a[i * 4 + 2] = color[2]; }
      a[i * 4 + 3] = 255;
    }
  }
  x.putImageData(d, 0, 0);
}
// Remember every solid color a drawing uses, so blended edge pixels can snap back to one.
function recordColors(x) {
  const pal = new Map(), proto = CanvasRenderingContext2D.prototype;
  for (const prop of ["fillStyle", "strokeStyle"]) {
    const dsc = Object.getOwnPropertyDescriptor(proto, prop);
    Object.defineProperty(x, prop, { configurable: true, get() { return dsc.get.call(this); }, set(v) {
      dsc.set.call(this, v); const c = dsc.get.call(this);
      if (typeof c === "string" && c[0] === "#") pal.set(c, [parseInt(c.slice(1, 3), 16), parseInt(c.slice(3, 5), 16), parseInt(c.slice(5, 7), 16)]);
    } });
  }
  return pal;
}
function snapColors(a, pal) {
  const P = [...pal.values()], memo = new Map();
  for (let i = 0; i < a.length; i += 4) {
    if (a[i + 3] < 110) { a[i + 3] = 0; continue; }
    a[i + 3] = 255;
    const key = (a[i] << 16) | (a[i + 1] << 8) | a[i + 2];
    let best = memo.get(key);
    if (!best) { let bd = 1e9; for (const p of P) { const d = (p[0] - a[i]) ** 2 * 3 + (p[1] - a[i + 1]) ** 2 * 4 + (p[2] - a[i + 2]) ** 2 * 2; if (d < bd) { bd = d; best = p; } } memo.set(key, best); }
    a[i] = best[0]; a[i + 1] = best[1]; a[i + 2] = best[2];
  }
}
// Drop each frame so its lowest pixel stands on the ground line (y=61), as LPC feet do.
function ground(a) {
  for (let fy = 0; fy < 4; fy++) for (let fx = 0; fx < 9; fx++) {
    let low = -1;
    for (let y = 63; y >= 0 && low < 0; y--) for (let X = 0; X < 64; X++) if (a[((fy * 64 + y) * 576 + fx * 64 + X) * 4 + 3]) { low = y; break; }
    const dy = low < 0 ? 0 : 61 - low; if (!dy) continue;
    const cell = new Uint8ClampedArray(64 * 64 * 4);
    for (let y = 0; y < 64; y++) { const ty = y + dy; if (ty < 0 || ty > 63) continue; for (let X = 0; X < 64; X++) { const si = ((fy * 64 + y) * 576 + fx * 64 + X) * 4, ti = (ty * 64 + X) * 4; for (let k = 0; k < 4; k++) cell[ti + k] = a[si + k]; } }
    for (let y = 0; y < 64; y++) for (let X = 0; X < 64; X++) { const ti = ((fy * 64 + y) * 576 + fx * 64 + X) * 4, si = (y * 64 + X) * 4; for (let k = 0; k < 4; k++) a[ti + k] = cell[si + k]; }
  }
}
// Light from above, a little from the left: each flat-colored shape gets a lit top edge and a
// shaded, cooler bottom edge, the way LPC art models forms.
function shade(a) {
  const W = 576, src = new Uint8ClampedArray(a);
  const same = (i, j) => src[j * 4 + 3] && src[i * 4] === src[j * 4] && src[i * 4 + 1] === src[j * 4 + 1] && src[i * 4 + 2] === src[j * 4 + 2];
  for (let y = 0; y < 256; y++) for (let X = 0; X < W; X++) {
    const i = y * W + X; if (!src[i * 4 + 3]) continue;
    const cx = X % 64, cy = y % 64, r = src[i * 4], g = src[i * 4 + 1], b = src[i * 4 + 2];
    const lum = 0.3 * r + 0.59 * g + 0.11 * b; if (lum < 28) continue; // leave near-blacks (pupils, mouths) alone
    // only forms at least 3px thick get modeled; thin marks, teeth and stripes stay flat
    const up1 = cy > 0 && same(i, i - W), up2 = cy > 1 && same(i, i - 2 * W), dn1 = cy < 63 && same(i, i + W), dn2 = cy < 62 && same(i, i + 2 * W);
    const lf = cx > 0 && same(i, i - 1), rt = cx < 63 && same(i, i + 1);
    let k = 0;
    if (!up1 && dn1 && dn2) k += 0.2; else if (up1 && !up2 && dn1 && dn2) k += 0.07;
    if (!dn1 && up1 && up2) k -= 0.24; else if (dn1 && !dn2 && up1 && up2) k -= 0.1;
    if (!lf && rt && (cx < 62 && same(i, i + 2))) k += 0.06;
    if (!rt && lf && (cx > 1 && same(i, i - 2))) k -= 0.07;
    if (!k) continue;
    if (k > 0) { a[i * 4] = r + (255 - r) * k * 1.05; a[i * 4 + 1] = g + (255 - g) * k; a[i * 4 + 2] = b + (255 - b) * k * 0.85; }
    else { a[i * 4] = r * (1 + k * 1.15); a[i * 4 + 1] = g * (1 + k * 1.05); a[i * 4 + 2] = b * (1 + k * 0.75); }
  }
}
// How wide the creature is at its feet (in native pixels), for sizing its ground shadow.
function footprint(a) {
  let best = 0;
  for (const fy of [1, 2]) { let l = 64, r = -1; for (let y = 50; y < 62; y++) for (let X = 0; X < 64; X++) if (a[((fy * 64 + y) * 576 + X) * 4 + 3]) { l = Math.min(l, X); r = Math.max(r, X); } best = Math.max(best, r - l + 1); }
  return best;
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

// ---- The brown bear, drawn like LPC pixel art: a 5-tone fur ramp lit from above, strand texture,
// a big shoulder hump, head carried low, heavy legs on wide clawed paws. Native 64px, feet on y=61.
const BR = { k: "#2a160c", d: "#4a2a16", s: "#66391e", b: "#86502a", l: "#a46a38", h: "#c08a50", muz: "#b48458", muzD: "#8a603c", nose: "#160c0a", claw: "#e8dcc4", mouth: "#4a0c0c", eye: "#120606" };
// fur strands: short slanted strokes in a fixed pattern inside a box, clipped by a test
function strands(x, c, x0, y0, w, h, inside, seed = 1, step = 6) {
  x.fillStyle = c;
  for (let j = 0; j < h; j += step) for (let i = (j / step) % 2 ? 2 : 0; i < w; i += step + 1) {
    const X = Math.round(x0 + i + ((seed * 7 + i * 3 + j * 5) % 3) - 1), Y = Math.round(y0 + j + ((seed + i + j) % 2));
    if (inside(X, Y)) { x.fillRect(X, Y, 1, 2); x.fillRect(X + 1, Y + 2, 1, 1); }
  }
}
function bearLeg(x, top, footX, lift, w, c, cl) {
  // a heavy tapered leg from the body down to a wide paw; lift raises the paw mid-stride
  const [tx, ty] = top, fy = 61 - lift;
  fillPoly(x, c, [[tx - w / 2, ty], [tx + w / 2, ty], [footX + w / 2 - 0.5, fy - 3], [footX - w / 2 + 0.5, fy - 3]]);
  fillPoly(x, c, [[footX - w / 2 - 1, fy - 4], [footX + w / 2 + 1.5, fy - 4], [footX + w / 2 + 2, fy], [footX - w / 2 - 1, fy]]);
  if (cl) { x.fillStyle = BR.claw; for (let k = 0; k < 3; k++) x.fillRect(Math.round(footX - w / 2 + 1 + k * (w / 3)), fy, 1, 1); }
}
function bear(x, dir, f) {
  const walk = f > 0, ph = walk ? (f / 8) * Math.PI * 2 : 0, s = Math.sin(ph), c2 = Math.cos(ph), bob = walk ? Math.round(-Math.abs(c2) * 1) : 0;
  if (dir === "left") { x.translate(64, 0); x.scale(-1, 1); }
  if (dir === "left" || dir === "right") {
    // legs: diagonal pairs move together (near-front with far-back)
    const sw = 4.5, lift = (v) => Math.max(0, v) * 2.5;
    bearLeg(x, [17, 44 + bob], 16 - s * sw, lift(-c2) * (walk ? 1 : 0), 8, BR.d, false);   // far hind
    bearLeg(x, [43, 44 + bob], 44 + s * sw, lift(c2) * (walk ? 1 : 0), 8, BR.d, false);    // far fore
    x.translate(0, bob);
    // body: rump, back rising to the shoulder hump, chest, belly
    fillPoly(x, BR.b, [[8, 44], [9, 36], [13, 31], [21, 29], [30, 29], [36, 25], [42, 24], [47, 27], [50, 33], [51, 42], [47, 50], [36, 52], [22, 52], [12, 50]]);
    fillPoly(x, BR.l, [[13, 31], [21, 29], [30, 29], [36, 25], [42, 24], [46, 26], [41, 28], [33, 31], [22, 32], [14, 34]]); // lit back
    fillPoly(x, BR.h, [[36, 25], [42, 24], [45, 25.5], [40, 26.5]]);
    fillPoly(x, BR.s, [[12, 46], [22, 49], [36, 49], [46, 47], [47, 50], [36, 52], [22, 52], [12, 50]]); // underside
    strands(x, BR.s, 10, 32, 40, 16, (X, Y) => Y > 33 && Y < 47 && X > 10 && X < 49, 3);
    strands(x, BR.h, 15, 27, 30, 5, (X, Y) => Y < 31 && Y > 25 && X > 15 && X < 44, 5, 5);
    // hackles: ragged fur along the hump
    x.fillStyle = BR.d; for (const [hx, hy] of [[33, 27], [37, 24], [41, 23], [45, 24.5]]) fillPoly(x, BR.d, [[hx - 1.5, hy + 1.5], [hx + 0.5, hy - 2], [hx + 2, hy + 1.5]]);
    x.fillStyle = BR.b; x.fillRect(8, 38, 2, 3); // stubby tail
    x.translate(0, -bob);
    bearLeg(x, [20, 44 + bob], 20 + s * sw, lift(c2) * (walk ? 1 : 0), 9, BR.b, true);    // near hind
    bearLeg(x, [41, 45 + bob], 41 - s * sw, lift(-c2) * (walk ? 1 : 0), 9, BR.b, true);   // near fore
    x.fillStyle = BR.s; x.fillRect(Math.round(16 + s * sw), 53 + bob, 1, 4); x.fillRect(Math.round(38 - s * sw), 53 + bob, 1, 4);
    x.translate(0, bob);
    // head carried low, ahead of the hump; long muzzle, small round ears, snarling
    const hx = 52, hy = 38;
    fillPoly(x, BR.b, [[45, 32], [50, 30], [55, 31], [58, 34], [62, 37], [62.5, 41], [59, 44], [52, 45], [46, 42]]);
    fillPoly(x, BR.l, [[46, 32], [50, 30.5], [55, 31.5], [57, 34], [52, 33.5], [48, 34.5]]);
    x.fillStyle = BR.d; x.beginPath(); x.arc(48.5, 30.5, 2.6, 0, 7); x.fill(); x.fillStyle = BR.s; x.fillRect(48, 30, 2, 2); // ear
    fillPoly(x, BR.muz, [[55, 37], [62, 37], [62.5, 40], [56, 40.5]]); // muzzle
    fillPoly(x, BR.mouth, [[54, 40.5], [62, 40], [60.5, 43.5], [55, 43]]); // open jaws
    x.fillStyle = BR.claw; x.fillRect(57, 40, 1, 2); x.fillRect(60, 40, 1, 1.5); x.fillRect(58, 42, 1, 1.5);
    x.fillStyle = BR.nose; x.fillRect(61, 36, 2, 2);
    x.fillStyle = BR.eye; x.fillRect(53, 34, 2, 2); x.fillStyle = "#ff7a4a"; x.fillRect(54, 34, 1, 1);
    x.fillStyle = BR.k; x.fillRect(52, 33, 4, 1); // angry brow
    x.translate(0, -bob);
  } else if (dir === "down") {
    // coming at you: the back and hump behind, the big head in front, forelegs either side
    const a = walk ? s * 2.2 : 0;
    x.translate(0, bob);
    fillPoly(x, BR.b, [[14, 42], [16, 32], [23, 26], [32, 23], [41, 26], [48, 32], [50, 42], [46, 51], [18, 51]]); // shoulders and back
    fillPoly(x, BR.l, [[16, 32], [23, 26], [32, 23], [41, 26], [48, 32], [41, 29], [32, 27], [23, 29]]);
    fillPoly(x, BR.h, [[27, 25], [32, 23.5], [37, 25], [32, 25.5]]);
    strands(x, BR.s, 19, 30, 26, 16, (X, Y) => Y > 30 && Y < 47 && X > 19 && X < 45, 2);
    x.translate(0, -bob);
    for (const [lx, o] of [[22, a], [42, -a]]) bearLeg(x, [lx, 44 + bob], lx, Math.max(0, o) * 1.2, 9, BR.b, true);
    x.fillStyle = BR.s; x.fillRect(19, 46 + bob, 1, 8); x.fillRect(45, 46 + bob, 1, 8);
    x.translate(0, bob);
    const hy = 42;
    fillPoly(x, BR.s, [[22, hy - 1], [26, hy + 7], [38, hy + 7], [42, hy - 1], [40, hy + 9], [24, hy + 9]]); // shadow under the head
    x.fillStyle = BR.d; x.beginPath(); x.arc(24, hy - 8, 3, 0, 7); x.arc(40, hy - 8, 3, 0, 7); x.fill();
    x.fillStyle = BR.s; x.fillRect(23, hy - 9, 2, 2); x.fillRect(39, hy - 9, 2, 2);
    fillPoly(x, BR.b, [[24, hy - 6], [28, hy - 9], [36, hy - 9], [40, hy - 6], [41, hy + 1], [37, hy + 6], [27, hy + 6], [23, hy + 1]]);
    fillPoly(x, BR.l, [[25, hy - 6], [28, hy - 8.5], [36, hy - 8.5], [39, hy - 6], [35, hy - 6.5], [29, hy - 6.5]]);
    fillPoly(x, BR.muz, [[28, hy], [36, hy], [36, hy + 4], [33, hy + 6], [31, hy + 6], [28, hy + 4]]);
    x.fillStyle = BR.nose; x.fillRect(30, hy, 4, 2);
    x.fillStyle = BR.mouth; x.fillRect(29, hy + 3, 6, 2); x.fillStyle = BR.claw; x.fillRect(29, hy + 3, 1, 1); x.fillRect(34, hy + 3, 1, 1);
    x.fillStyle = BR.eye; x.fillRect(27, hy - 3, 2, 2); x.fillRect(35, hy - 3, 2, 2); x.fillStyle = "#ff7a4a"; x.fillRect(27, hy - 3, 1, 1); x.fillRect(35, hy - 3, 1, 1);
    x.fillStyle = BR.k; x.fillRect(26, hy - 4, 3, 1); x.fillRect(35, hy - 4, 3, 1);
    x.translate(0, -bob);
  } else {
    // going away: the broad rump and hind legs, the back rising to the hump, ears peeking over
    const a = walk ? s * 2.2 : 0;
    x.translate(0, bob);
    x.fillStyle = BR.d; x.beginPath(); x.arc(25, 25, 3, 0, 7); x.arc(39, 25, 3, 0, 7); x.fill();
    fillPoly(x, BR.b, [[22, 28], [27, 24], [37, 24], [42, 28], [46, 34], [48, 44], [44, 52], [20, 52], [16, 44], [18, 34]]);
    fillPoly(x, BR.l, [[22, 28], [27, 24], [37, 24], [42, 28], [37, 27], [27, 27]]);
    fillPoly(x, BR.l, [[19, 36], [24, 32], [40, 32], [45, 36], [40, 35], [24, 35]]);
    strands(x, BR.s, 18, 28, 28, 20, (X, Y) => Y > 28 && Y < 49 && X > 18 && X < 46, 4);
    x.fillStyle = BR.s; x.fillRect(31, 34, 2, 14); // spine shadow
    x.fillStyle = BR.d; x.fillRect(31, 46, 2, 2); // tail
    x.translate(0, -bob);
    for (const [lx, o] of [[22, a], [42, -a]]) bearLeg(x, [lx, 46 + bob], lx, Math.max(0, o) * 1.2, 9, BR.b, false);
    x.fillStyle = BR.d; for (const [lx, o] of [[22, a], [42, -a]]) x.fillRect(lx - 3, 59 - Math.max(0, o) * 1.2, 6, 2); // paw pads
  }
}

// ---- Beasts on four legs: a bear and a wolf, from one parameterized drawing. Native 64px.
// Both snarl: open jaws, white teeth, an angry brow. The bear has a big shoulder hump and carries its head low.
const BEAR = { body: "#8a5530", belly: "#a86a3a", dark: "#3e2010", shade: "#6a3e20", nose: "#140808", eye: "#200808", bw: 19, bh: 12, leg: 12, lw: 8, head: 8.5, ears: "round", snout: 5.5, tail: 0, snarl: true, hump: 1.35, low: 3 };
const WOLF = { body: "#555862", light: "#6e727c", belly: "#c8cad0", dark: "#2c2e36", shade: "#44464f", nose: "#101014", eye: "#e03a22", bw: 15, bh: 7.5, leg: 13, lw: 4.5, head: 6.5, ears: "point", snout: 6.5, tail: 1, tailUp: true, snarl: true, low: 1 };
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
      if (P.tail && P.tailUp) { x.strokeStyle = P.body; x.lineCap = "round"; x.lineWidth = 5; x.beginPath(); x.moveTo(cx - P.bw + 2, by - 2 + bob); x.quadraticCurveTo(cx - P.bw - 9, by - 6, cx - P.bw - 6, by - 15 + step); x.stroke(); x.strokeStyle = P.belly; x.lineWidth = 2.5; x.beginPath(); x.moveTo(cx - P.bw - 6.5, by - 12); x.lineTo(cx - P.bw - 6, by - 15 + step); x.stroke(); x.lineCap = "butt"; }
      else if (P.tail) { x.strokeStyle = P.body; x.lineCap = "round"; x.lineWidth = 5; x.beginPath(); x.moveTo(cx - P.bw + 2, by - 2 + bob); x.quadraticCurveTo(cx - P.bw - 8, by + 2, cx - P.bw - 10, by + 9 + step); x.stroke(); x.strokeStyle = P.belly; x.lineWidth = 2.5; x.beginPath(); x.moveTo(cx - P.bw - 9, by + 6); x.lineTo(cx - P.bw - 10, by + 9 + step); x.stroke(); x.lineCap = "butt"; }
      else ell(x, P.body, cx - P.bw + 1, by - P.bh * 0.3 + bob, 3, 3);
      x.translate(0, bob);
      ell(x, P.body, cx, by, P.bw, P.bh); ell(x, P.belly, cx + 1, by + P.bh * 0.5, P.bw * 0.78, P.bh * 0.42);
      // lit back, fur strands, a ruff of longer fur at the neck
      fillPoly(x, P.light || P.body, [[cx - P.bw * 0.85, by - P.bh * 0.5], [cx - P.bw * 0.3, by - P.bh * 0.95], [cx + P.bw * 0.5, by - P.bh * 0.95], [cx + P.bw * 0.9, by - P.bh * 0.45], [cx + P.bw * 0.3, by - P.bh * 0.6], [cx - P.bw * 0.4, by - P.bh * 0.6]]);
      strands(x, P.shade, cx - P.bw, by - P.bh, P.bw * 2, P.bh * 1.3, (X, Y) => ((X - cx) / P.bw) ** 2 + ((Y - by) / P.bh) ** 2 < 0.7 && Y < by + P.bh * 0.2, 2, 5);
      fillPoly(x, P.shade, [[cx + P.bw * 0.6, by - P.bh * 0.8], [cx + P.bw * 1.05, by - P.bh * 0.2], [cx + P.bw * 0.75, by + P.bh * 0.6], [cx + P.bw * 0.95, by + P.bh * 0.1], [cx + P.bw * 0.55, by + P.bh * 0.2]]);
      if (P.ears === "round") { ell(x, P.body, front - 1, by - P.bh * 0.55, P.bw * 0.45 * (P.hump || 1), P.bh * 0.75 * (P.hump || 1)); ell(x, P.shade, front - 3, by - P.bh * 0.9, P.bw * 0.3, P.bh * 0.35); } // a bear's shoulder hump
      // hackles along the back
      x.fillStyle = P.dark; for (let k = 0; k < 4; k++) { const sx = cx - P.bw * 0.5 + k * P.bw * 0.3, sy = by - P.bh * (P.ears === "round" ? 0.95 + (k > 1 ? 0.35 : 0) : 0.95); x.beginPath(); x.moveTo(sx - 2, sy + 1); x.lineTo(sx + 1, sy - 2.5); x.lineTo(sx + 2.5, sy + 1); x.fill(); }
      const hx = cx + P.bw + P.head * 0.15, hy = by - P.bh * 0.55 - P.head * 0.25 + (P.low || 0);
      ears(x, hx - 2, hy, P.head, P.dark, P.belly);
      ell(x, P.body, hx, hy, P.head, P.head * 0.9);
      ell(x, P.belly, hx + P.head * 0.75, hy + P.head * 0.3, P.snout, P.head * 0.45);
      ell(x, P.nose, hx + P.head * 0.75 + P.snout - 1, hy + P.head * 0.12, 1.8, 1.5);
      if (P.snarl) {
        // open jaws with fangs
        const mx = hx + P.head * 0.35, my = hy + P.head * 0.42, tx = hx + P.head * 0.75 + P.snout;
        x.fillStyle = "#5a0c0c"; x.beginPath(); x.moveTo(mx, my); x.lineTo(tx, my - 0.5); x.lineTo(tx - 1.5, my + 3.5); x.lineTo(mx + 1, my + 2.5); x.fill();
        x.fillStyle = "#fff"; for (let k = 0; k < 3; k++) { x.fillRect(mx + 2 + k * 2.4, my - 0.2, 1, 1.6); x.fillRect(mx + 2.8 + k * 2.4, my + 1.8, 1, 1.4); }
        x.fillStyle = P.belly; x.fillRect(mx + 1, my + 3, tx - mx - 3, 1.4);
      }
      x.fillStyle = P.eye; x.fillRect(hx + P.head * 0.2, hy - P.head * 0.35, 2, 2); x.fillStyle = P.snarl ? "#ffb0a0" : "#fff"; x.fillRect(hx + P.head * 0.2, hy - P.head * 0.35, 1, 1);
      if (P.snarl) { x.fillStyle = P.dark; x.fillRect(hx + P.head * 0.05, hy - P.head * 0.55, 3.5, 1); }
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
      if (front) ell(x, P.belly, 32, by + 1, P.bw * 0.4, P.bh * 0.85);
      else { strands(x, P.shade, 32 - P.bw * 0.6, by - P.bh * 1.2, P.bw * 1.2, P.bh * 2.4, (X, Y) => ((X - 32) / (P.bw * 0.55)) ** 2 + ((Y - by + 2) / (P.bh * 1.15)) ** 2 < 0.75, 4, 5); x.fillStyle = P.shade; x.fillRect(31, by - P.bh, 2, P.bh * 1.6); }
      x.translate(0, -bob);
      if (front) for (const [lx, o] of [[32 - P.bw * 0.35, a], [32 + P.bw * 0.35, -a]]) { legRect(x, lx, by + 1 + Math.min(0, o), P.leg + 1, P.lw, 0, P.body); x.fillStyle = P.nose; x.fillRect(lx - P.lw * 0.4, G - 1 + Math.min(0, o), P.lw * 0.8, 1.5); }
      x.translate(0, bob);
      const hy = front ? by - P.bh * 0.9 : by - P.bh * 1.35, hr = P.head;
      ears(x, 32, hy, hr * 1.05, P.dark, P.belly);
      ell(x, P.body, 32, hy, hr, hr * 0.92);
      if (front) {
        ell(x, P.belly, 32, hy + hr * 0.45, hr * 0.5, hr * 0.42);
        ell(x, P.nose, 32, hy + hr * 0.3, 2, 1.5);
        if (P.snarl) { ell(x, "#5a0c0c", 32, hy + hr * 0.62, hr * 0.38, hr * 0.2); x.fillStyle = "#fff"; x.fillRect(32 - hr * 0.3, hy + hr * 0.5, 1, 1.5); x.fillRect(32 + hr * 0.3 - 1, hy + hr * 0.5, 1, 1.5); }
        x.fillStyle = P.eye; x.fillRect(32 - hr * 0.45 - 1, hy - hr * 0.2, 2, 2); x.fillRect(32 + hr * 0.45 - 1, hy - hr * 0.2, 2, 2);
        if (P.snarl) { x.fillStyle = P.dark; x.beginPath(); x.moveTo(32 - hr * 0.75, hy - hr * 0.5); x.lineTo(32 - 1, hy - hr * 0.2); x.lineTo(32 - hr * 0.75, hy - hr * 0.3); x.fill(); x.beginPath(); x.moveTo(32 + hr * 0.75, hy - hr * 0.5); x.lineTo(32 + 1, hy - hr * 0.2); x.lineTo(32 + hr * 0.75, hy - hr * 0.3); x.fill(); }
      }
      x.translate(0, -bob);
    }
  };
}
// ---- Humanoids drawn in code: goblins, bugbears, hobgoblins, the Night Weaver's drow; plus a flaming skull.
// One body kit (legs, torso, arms, head) with per-creature colors and hooks for heads, armor and weapons.
// Native 64px; feet on y=61. Views: "front" (walking down), "side" (walking right; left is mirrored), "back".
function fillPoly(x, c, pts) { x.fillStyle = c; x.beginPath(); pts.forEach(([a, b], i) => (i ? x.lineTo(a, b) : x.moveTo(a, b))); x.closePath(); x.fill(); }
function limb(x, c, x0, y0, len, w, a) { x.save(); x.translate(x0, y0); x.rotate(a); x.fillStyle = c; x.beginPath(); x.roundRect(-w / 2, 0, w, len, w / 2.2); x.fill(); x.restore(); }
const tip = (x0, y0, len, a) => [x0 - Math.sin(a) * len, y0 + Math.cos(a) * len];
function humanoid(P) {
  return (x, dir, f) => {
    const walk = f > 0, ph = walk ? (f / 8) * Math.PI * 2 : 0, s = Math.sin(ph), bob = walk ? -Math.abs(Math.cos(ph)) * 1.2 : 0;
    if (dir === "left") { x.translate(64, 0); x.scale(-1, 1); }
    const view = dir === "down" ? "front" : dir === "up" ? "back" : "side";
    const G = 61, hipY = G - P.legH, shY = hipY - P.bodyH + bob, cx = view === "side" ? 30 : 32;
    const hunch = view === "side" ? P.hunch || 0 : 0;
    const headX = cx + hunch + (view === "side" ? P.headR * 0.15 : 0), headY = shY - P.headR * (P.neck ?? 0.7);
    const T = { x, view, s, ph, f, cx, hipY, shY, headX, headY, G, bob, P };
    if (P.behind) P.behind(T);
    if (view === "side") {
      // far arm, far leg, body, near leg, head, near arm
      const fa = -s * 0.5 + (P.armRest || 0), na = s * 0.5 + (P.armRest || 0);
      const shx = cx + hunch * 0.6;
      limb(x, P.skinD || P.skin, shx - 1, shY + 2, P.armL, P.armW, fa);
      limb(x, P.legD || P.legC, cx - 1, hipY - 1, P.legH + 1, P.legW, s * 0.45);
      if (P.boot) { const [bx, by] = tip(cx - 1, hipY - 1, P.legH - 1, s * 0.45); x.fillStyle = P.bootD || P.boot; x.fillRect(bx - P.legW / 2, by - 3, P.legW + 2, 4); }
      body(T);
      limb(x, P.legC, cx + 1, hipY - 1, P.legH + 1, P.legW, -s * 0.45);
      if (P.boot) { const [bx, by] = tip(cx + 1, hipY - 1, P.legH - 1, -s * 0.45); x.fillStyle = P.boot; x.fillRect(bx - P.legW / 2, by - 3, P.legW + 2, 4); }
      if (P.skirt) P.skirt(T);
      P.head(x, view, headX, headY, P.headR, T);
      const [hx, hy] = tip(shx + 1, shY + 2, P.armL - 1, na);
      if (P.weapon) P.weapon(x, view, hx, hy, T);
      limb(x, P.skin, shx + 1, shY + 2, P.armL, P.armW, na);
      if (P.hand) P.hand(x, view, hx, hy, T);
      if (P.offhand) P.offhand(x, view, ...tip(shx - 1, shY + 2, P.armL - 1, fa), T);
    } else {
      const lift = (k) => (walk ? Math.max(0, k * s) * 2.5 : 0);
      const lx = cx - P.legW * 0.62 - (P.legGap || 0), rx = cx + P.legW * 0.62 + (P.legGap || 0);
      const ax = P.bodyW / 2 + P.armW / 2 - 1.5, sw = s * 0.12;
      // the weapon hand is the figure's right: viewer's left from the front, viewer's right from behind
      const wx = view === "front" ? cx - ax : cx + ax, ox = view === "front" ? cx + ax : cx - ax;
      if (view === "back" && P.weapon) P.weapon(x, view, ...tip(wx, shY + 2, P.armL - 1, sw * (view === "front" ? 1 : -1)), T);
      for (const [lx2, k] of [[lx, 1], [rx, -1]]) {
        limb(x, P.legC, lx2, hipY - 1, P.legH + 1 - lift(k), P.legW, 0);
        if (P.boot) { x.fillStyle = P.boot; x.fillRect(lx2 - P.legW / 2 - 0.5, G - 3 - lift(k), P.legW + 1, 3.5); }
      }
      if (P.skirt) P.skirt(T);
      limb(x, P.skinD || P.skin, ox, shY + 2, P.armL, P.armW, -sw * (view === "front" ? 1 : -1));
      body(T);
      limb(x, P.skin, wx, shY + 2, P.armL, P.armW, sw * (view === "front" ? 1 : -1));
      if (P.over) P.over(T);
      P.head(x, view, headX, headY, P.headR, T);
      const wh = tip(wx, shY + 2, P.armL - 1, sw * (view === "front" ? 1 : -1)), oh = tip(ox, shY + 2, P.armL - 1, -sw * (view === "front" ? 1 : -1));
      if (view === "front" && P.weapon) P.weapon(x, view, ...wh, T);
      if (P.hand) P.hand(x, view, ...wh, T);
      if (view === "front" && P.offhand) P.offhand(x, view, ...oh, T);
    }
  };
  function body(T) {
    const { x, view, cx, hipY, shY } = T, P = T.P;
    const w = view === "side" ? P.bodyW * 0.62 : P.bodyW, h = hipY - shY + 2, hx = view === "side" ? (P.hunch || 0) * 0.6 : 0;
    fillPoly(x, P.bodyC, [[cx - w / 2 + hx, shY], [cx + w / 2 + hx, shY], [cx + w / 2 * (P.taper ?? 0.9), hipY + 2], [cx - w / 2 * (P.taper ?? 0.9), hipY + 2]]);
    x.fillStyle = P.bodyD; x.fillRect(cx - w / 2 + hx + (view === "side" ? 0 : 1), shY + 1, view === "side" ? 2 : 2, h - 3);
    if (P.belt) { x.fillStyle = P.belt; x.fillRect(cx - w / 2 * 0.92, hipY - 2, w * 0.92, 2.5); }
    if (P.torso) P.torso(T, w, hx);
  }
}

// ---- goblins
const GOB = { skin: "#86c63c", skinD: "#5a9228", dark: "#2c4a14" };
function goblinHead(opts = {}) {
  return (x, view, hx, hy, r) => {
    const C = { ...GOB, ...opts.colors };
    if (view === "side") {
      fillPoly(x, C.skinD, [[hx - r * 0.5, hy - r * 0.2], [hx - r * 2.3, hy - r * 0.9], [hx - r * 0.4, hy + r * 0.35]]); // long ear swept back
      ell(x, C.skin, hx, hy, r, r * 0.9);
      fillPoly(x, C.skin, [[hx + r * 0.6, hy - r * 0.2], [hx + r * 1.55, hy + r * 0.25], [hx + r * 0.6, hy + r * 0.35]]); // long nose
      x.fillStyle = "#3a0808"; x.fillRect(hx + r * 0.05, hy + r * 0.45, r * 0.9, r * 0.32); x.fillStyle = "#fff"; for (let k = 0; k < 3; k++) x.fillRect(hx + r * 0.15 + k * 2, hy + r * 0.45, 1, 1.2);
      x.fillStyle = "#e01818"; x.fillRect(hx + r * 0.35, hy - r * 0.3, 2, 2); x.fillStyle = C.dark; x.fillRect(hx + r * 0.1, hy - r * 0.55, 3.5, 1);
    } else if (view === "front") {
      for (const k of [-1, 1]) fillPoly(x, C.skinD, [[hx + k * r * 0.7, hy - r * 0.35], [hx + k * r * 2.3, hy - r * 0.8], [hx + k * r * 0.75, hy + r * 0.25]]);
      for (const k of [-1, 1]) fillPoly(x, "#c86a6a", [[hx + k * r * 0.95, hy - r * 0.3], [hx + k * r * 1.8, hy - r * 0.62], [hx + k * r * 0.95, hy]]);
      ell(x, C.skin, hx, hy, r, r * 0.92);
      x.fillStyle = C.dark; x.fillRect(hx - r * 0.75, hy - r * 0.42, r * 0.6, 1); x.fillRect(hx + r * 0.15, hy - r * 0.42, r * 0.6, 1);
      x.fillStyle = "#e01818"; x.fillRect(hx - r * 0.5, hy - r * 0.25, 2, 2); x.fillRect(hx + r * 0.5 - 2, hy - r * 0.25, 2, 2);
      x.fillStyle = C.skinD; x.fillRect(hx - 1, hy - r * 0.05, 2, r * 0.35);
      x.fillStyle = "#3a0808"; x.beginPath(); x.ellipse(hx, hy + r * 0.48, r * 0.62, r * 0.22, 0, 0, Math.PI * 2); x.fill();
      x.fillStyle = "#fff"; for (let k = -2; k <= 2; k++) x.fillRect(hx + k * 2 - 0.5, hy + r * 0.32, 1, 1.4);
    } else {
      for (const k of [-1, 1]) fillPoly(x, C.skinD, [[hx + k * r * 0.7, hy - r * 0.35], [hx + k * r * 2.3, hy - r * 0.8], [hx + k * r * 0.75, hy + r * 0.25]]);
      ell(x, C.skinD, hx, hy, r, r * 0.92); ell(x, C.skin, hx, hy - r * 0.2, r * 0.7, r * 0.55);
    }
    if (opts.helmet) {
      const R = r * 1.05;
      x.fillStyle = "#8a8e96"; x.beginPath(); x.ellipse(hx, hy - r * 0.15, R, R * 0.8, 0, Math.PI, Math.PI * 2); x.fill();
      x.fillStyle = "#c4c8d0"; x.fillRect(hx - R * 0.6, hy - r * 0.75, R * 0.5, 1.2);
      x.fillStyle = "#5a5e66"; x.fillRect(hx - R, hy - r * 0.2, R * 2, 2);
      fillPoly(x, "#c4c8d0", [[hx - 1.2, hy - r * 0.9], [hx, hy - r * 1.55], [hx + 1.2, hy - r * 0.9]]);
      if (view !== "back") { x.fillStyle = "#5a5e66"; x.fillRect(hx + (view === "side" ? r * 0.55 : -0.7), hy - r * 0.2, 1.4, r * 0.55); }
    }
    if (opts.hood) {
      x.fillStyle = opts.hood; x.beginPath(); x.ellipse(hx - (view === "side" ? r * 0.2 : 0), hy - r * 0.15, r * 1.08, r * 0.95, 0, Math.PI * 0.95, Math.PI * 2.05); x.fill();
      if (view === "back") ell(x, opts.hood, hx, hy, r, r * 0.9);
    }
  };
}
const meatClub = (x, view, hx, hy, T) => {
  const sw = T.s * 0.2, a = view === "side" ? -0.9 + sw : view === "front" ? 0.5 : -0.5;
  x.save(); x.translate(hx, hy); x.rotate(a);
  x.fillStyle = "#f0e8d8"; x.fillRect(-1, -2, 2.4, 7); ell(x, "#f0e8d8", 0.2, 5.5, 1.8, 1.4);
  ell(x, "#8a3a1e", 0.2, -6, 4.2, 5.2); ell(x, "#b85a34", -0.6, -7, 2.6, 3.2); ell(x, "#f0a8a0", 0.2, -1.8, 3.2, 1.4);
  x.restore();
};
const scimitar = (x, view, hx, hy, T) => {
  const a = view === "side" ? -2.3 + T.s * 0.15 : view === "front" ? 2.7 : -2.7;
  x.save(); x.translate(hx, hy); x.rotate(a);
  x.fillStyle = "#6a4020"; x.fillRect(-1.2, -1, 2.4, 5); x.fillStyle = "#c8a040"; x.fillRect(-3, 3.5, 6, 1.5);
  x.fillStyle = "#d8dce4"; x.beginPath(); x.moveTo(-1.5, 5); x.quadraticCurveTo(-2.5, 12, 1, 18); x.quadraticCurveTo(4.5, 12, 1.8, 5); x.fill();
  x.fillStyle = "#fff"; x.fillRect(0.6, 7, 0.8, 7);
  x.restore();
};
const roundShield = (arrows) => (x, view, hx, hy, T) => {
  if (view === "back") return;
  const sx = view === "side" ? hx + 2 : hx + 1;
  ell(x, "#3a2410", sx, hy - 2, view === "side" ? 3.5 : 6.5, 6.5); ell(x, "#7a5028", sx, hy - 2, view === "side" ? 2.6 : 5.5, 5.5);
  x.fillStyle = "#c8a040"; x.fillRect(sx - 1, hy - 3, 2, 2);
  if (arrows) { x.strokeStyle = "#5a3a18"; x.lineWidth = 1; for (const [dx, dy, a] of [[2, -5, 0.6], [-2, 1, -0.4]]) { x.beginPath(); x.moveTo(sx + dx, hy + dy); x.lineTo(sx + dx + Math.cos(a) * 7, hy + dy + Math.sin(a) * 7 - 3); x.stroke(); x.fillStyle = "#e8e0d0"; x.fillRect(sx + dx + Math.cos(a) * 7 - 1, hy + dy + Math.sin(a) * 7 - 4, 2, 2); } }
};
const bow = (x, view, hx, hy, T) => {
  if (view === "back") return;
  const flip = view === "front" ? -1 : 1, ox = hx - 3 * flip;
  x.save(); x.translate(ox, hy - 3); x.scale(flip, 1);
  x.strokeStyle = "#3a2010"; x.lineWidth = 3.2; x.beginPath(); x.arc(0, 0, 10, -1.15, 1.15); x.stroke();
  x.strokeStyle = "#a8703a"; x.lineWidth = 1.6; x.beginPath(); x.arc(0, 0, 10, -1.1, 1.1); x.stroke();
  x.strokeStyle = "#f0e6cc"; x.lineWidth = 0.8; x.beginPath(); x.moveTo(Math.cos(-1.15) * 10, Math.sin(-1.15) * 10); x.lineTo(Math.cos(1.15) * 10, Math.sin(1.15) * 10); x.stroke();
  x.restore();
};
const GOBLIN = { ...GOB, legC: "#86c63c", legD: "#5a9228", bodyC: "#7aba36", bodyD: "#5a9228", legH: 10, legW: 4.2, bodyH: 11, bodyW: 12, armL: 10, armW: 3.6, headR: 7, hunch: 2.5, neck: 0.55,
  head: goblinHead(), weapon: meatClub,
  skirt: (T) => { const { x, cx, hipY } = T; fillPoly(x, "#8a5a2a", [[cx - 6, hipY - 1], [cx + 6, hipY - 1], [cx + 5, hipY + 5], [cx + 1, hipY + 3], [cx - 2, hipY + 6], [cx - 5, hipY + 4]]); },
  torso: (T, w) => { const { x, cx, shY, hipY } = T; ell(x, "#a8d868", cx + (T.view === "side" ? 1 : 0), (shY + hipY) / 2 + 1, w * 0.3, (hipY - shY) * 0.3); } };
const GOBLIN_ARCHER = { ...GOBLIN, head: goblinHead({ hood: "#6a4a2a" }), weapon: null, hand: bow, behind: (T) => { const { x, cx, shY } = T; if (T.view !== "front") { x.fillStyle = "#5a3a1a"; x.fillRect(cx - 5, shY - 2, 3, 12); x.fillStyle = "#e8e0d0"; x.fillRect(cx - 5, shY - 4, 1, 3); x.fillRect(cx - 3, shY - 4, 1, 3); } } };
const GOBLIN_LT = { ...GOBLIN, legC: "#5a3a22", legD: "#3e2614", boot: "#3a2414", bodyC: "#8a8e96", bodyD: "#5a5e66", belt: "#6a4020", legH: 12, bodyH: 13, bodyW: 13, armL: 11, hunch: 1.5,
  head: goblinHead({ helmet: true }), weapon: scimitar, offhand: roundShield(true), skirt: null,
  torso: (T, w, hx) => { const { x, cx, shY, hipY } = T; x.fillStyle = "#a8acb4"; for (let yy = shY + 2; yy < hipY - 2; yy += 2.5) for (let xx = -w / 2 + 2; xx < w / 2 - 1; xx += 2.5) x.fillRect(cx + xx + hx * 0.5, yy, 1, 1); x.strokeStyle = "#6a4020"; x.lineWidth = 1.6; x.beginPath(); x.moveTo(cx - w / 2 + 1, shY + 1); x.lineTo(cx + w / 2 - 1, hipY - 3); x.stroke(); } };

// ---- bugbears: huge, shaggy, orange-skinned brutes with spiked clubs
const BUG = { skin: "#e3935a", skinD: "#b8653a" };
function shag(x, cx, cy, rx, ry, c, n = 9, a0 = Math.PI * 0.95, a1 = Math.PI * 2.05) {
  x.fillStyle = c; x.beginPath();
  for (let k = 0; k <= n; k++) { const a = a0 + ((a1 - a0) * k) / n, r = k % 2 ? 1 : 1.28; x.lineTo(cx + Math.cos(a) * rx * r, cy + Math.sin(a) * ry * r); }
  x.lineTo(cx, cy + ry * 0.4); x.closePath(); x.fill();
}
function bugbearHead(opts = {}) {
  return (x, view, hx, hy, r, T) => {
    if (view === "side") {
      shag(x, hx - r * 0.3, hy - r * 0.1, r * 1.15, r * 1.05, "#6a4a30", 8, Math.PI * 0.55, Math.PI * 1.75);
      ell(x, BUG.skin, hx + r * 0.1, hy + r * 0.05, r * 0.85, r * 0.85);
      fillPoly(x, BUG.skin, [[hx + r * 0.5, hy - r * 0.1], [hx + r * 1.25, hy + r * 0.15], [hx + r * 1.15, hy + r * 0.8], [hx + r * 0.3, hy + r * 0.85]]); // heavy jaw
      x.fillStyle = "#3a0a08"; x.fillRect(hx + r * 0.45, hy + r * 0.38, r * 0.75, r * 0.3); x.fillStyle = "#fff"; x.fillRect(hx + r * 0.6, hy + r * 0.3, 1.2, 2); x.fillRect(hx + r * 1.0, hy + r * 0.62, 1.2, -2);
      x.fillStyle = "#5a2a10"; x.fillRect(hx + r * 0.2, hy - r * 0.4, r * 0.8, 1.5); x.fillStyle = "#1a0a04"; x.fillRect(hx + r * 0.5, hy - r * 0.2, 2, 2);
      fillPoly(x, "#6a4a30", [[hx - r * 0.3, hy - r * 0.6], [hx - r * 0.2, hy - r * 1.6], [hx + r * 0.3, hy - r * 0.7]]);
    } else if (view === "front") {
      shag(x, hx, hy - r * 0.05, r * 1.25, r * 1.1, "#6a4a30", 10);
      for (const k of [-1, 1]) { fillPoly(x, "#6a4a30", [[hx + k * r * 0.6, hy - r * 0.5], [hx + k * r * 1.5, hy - r * 1.5], [hx + k * r * 1.1, hy - r * 0.2]]); fillPoly(x, "#c88a60", [[hx + k * r * 0.8, hy - r * 0.55], [hx + k * r * 1.3, hy - r * 1.2], [hx + k * r * 1.05, hy - r * 0.35]]); }
      ell(x, BUG.skin, hx, hy + r * 0.1, r * 0.85, r * 0.9);
      x.fillStyle = "#5a2a10"; x.fillRect(hx - r * 0.7, hy - r * 0.35, r * 1.4, 1.8);
      x.fillStyle = "#1a0a04"; x.fillRect(hx - r * 0.45, hy - r * 0.15, 2, 2); x.fillRect(hx + r * 0.45 - 2, hy - r * 0.15, 2, 2);
      ell(x, BUG.skinD, hx, hy + r * 0.18, r * 0.22, r * 0.16);
      x.fillStyle = "#3a0a08"; x.beginPath(); x.ellipse(hx, hy + r * 0.6, r * 0.55, r * 0.26, 0, 0, Math.PI * 2); x.fill();
      x.fillStyle = "#fff"; x.fillRect(hx - r * 0.42, hy + r * 0.62, 1.4, -2.4); x.fillRect(hx + r * 0.42 - 1.4, hy + r * 0.62, 1.4, -2.4); x.fillRect(hx - r * 0.2, hy + r * 0.38, 1.2, 1.6); x.fillRect(hx + r * 0.2 - 1.2, hy + r * 0.38, 1.2, 1.6);
    } else {
      for (const k of [-1, 1]) fillPoly(x, "#6a4a30", [[hx + k * r * 0.6, hy - r * 0.5], [hx + k * r * 1.5, hy - r * 1.5], [hx + k * r * 1.1, hy - r * 0.2]]);
      shag(x, hx, hy, r * 1.15, r * 1.1, "#6a4a30", 12, 0, Math.PI * 2);
      ell(x, "#8a6a48", hx, hy - r * 0.2, r * 0.6, r * 0.5);
    }
    if (opts.crown && view !== "back") {
      const cy = hy - r * 0.85, w = r * 1.2, ox = view === "side" ? hx - r * 0.1 : hx;
      x.fillStyle = "#e8b830"; x.fillRect(ox - w / 2, cy, w, 3);
      for (let k = 0; k < 4; k++) fillPoly(x, "#e8b830", [[ox - w / 2 + k * w / 3 - 1.2, cy], [ox - w / 2 + k * w / 3, cy - 3.5], [ox - w / 2 + k * w / 3 + 1.2, cy]]);
      x.fillStyle = "#c02828"; x.fillRect(ox - 1, cy + 0.8, 2, 1.4);
    } else if (opts.crown) { x.fillStyle = "#e8b830"; x.fillRect(hx - r * 0.6, hy - r * 0.85, r * 1.2, 3); }
  };
}
const spikedClub = (x, view, hx, hy, T) => {
  const a = view === "side" ? 2.45 + T.s * 0.15 : view === "front" ? 2.85 : -2.85;
  x.save(); x.translate(hx, hy); x.rotate(a);
  x.fillStyle = "#4a2c14"; x.fillRect(-1.6, -2, 3.2, 8);
  fillPoly(x, "#7a5232", [[-2, 5], [2, 5], [4.2, 20], [-4.2, 20]]); ell(x, "#7a5232", 0, 20, 4.4, 2.6);
  x.fillStyle = "#9a7048"; x.fillRect(-1, 7, 1.5, 12);
  x.fillStyle = "#f0e6cc"; for (const [sx, sy, d] of [[-4.5, 18, -1], [4.5, 16, 1], [-3.6, 12, -1], [3.8, 10, 1], [0, 22.5, 0], [-2, 21.5, -1], [2.5, 21, 1]]) fillPoly(x, "#f0e6cc", [[sx, sy - 1], [sx + d * 2.5 + (d ? 0 : 0), sy + (d ? 0 : 3)], [sx, sy + 1]]);
  x.restore();
};
const furCollar = (T, w, hx) => { const { x, cx, shY } = T; for (let k = -2; k <= 2; k++) ell(x, k % 2 ? "#e8e0d0" : "#cfc6b4", cx + hx + k * (w / 5), shY + 1.5, w / 6, 3); };
const BUGBEAR = { ...BUG, legC: "#e3935a", legD: "#b8653a", boot: "#5a3a22", bodyC: "#6a4a30", bodyD: "#4a3020", belt: "#3a2414",
  legH: 12, legW: 6.5, legGap: 1, bodyH: 17, bodyW: 22, taper: 0.8, armL: 15, armW: 6.5, headR: 8, hunch: 2.5, neck: 0.5,
  head: bugbearHead(), weapon: spikedClub,
  torso: (T, w, hx) => { const { x, cx, shY, hipY } = T; fillPoly(x, "#3e2c20", [[cx - w * 0.28, hipY - 8], [cx + w * 0.28, hipY - 8], [cx + w * 0.22, hipY + 3], [cx - w * 0.22, hipY + 3]]); x.strokeStyle = "#a8a090"; x.lineWidth = 1; x.beginPath(); x.moveTo(cx - 2, hipY - 5); x.lineTo(cx + 2, hipY); x.moveTo(cx + 2, hipY - 5); x.lineTo(cx - 2, hipY); x.stroke(); furCollar(T, w, hx); },
  skirt: (T) => { const { x, cx, hipY } = T; fillPoly(x, "#5a3e28", [[cx - 9, hipY], [cx + 9, hipY], [cx + 8, hipY + 6], [cx + 3, hipY + 4], [cx, hipY + 7], [cx - 4, hipY + 4], [cx - 8, hipY + 6]]); } };
const BUGBEAR_KING = { ...BUGBEAR, head: bugbearHead({ crown: true }),
  behind: (T) => { const { x, cx, shY, G, view } = T; if (view === "back") return; fillPoly(x, "#5a2070", [[cx - 11, shY], [cx + 11, shY], [cx + 14, G - 4 + Math.sin(T.ph) * 1.5], [cx - 14, G - 4 - Math.sin(T.ph) * 1.5]]); },
  over: (T) => { const { x, cx, shY, G, view } = T; if (view !== "back") return; fillPoly(x, "#6a2884", [[cx - 11, shY], [cx + 11, shY], [cx + 14, G - 4], [cx - 14, G - 4]]); x.fillStyle = "#4a1860"; x.fillRect(cx - 1, shY + 2, 2, G - shY - 8); } };

// ---- hobgoblin: orange-brown skin, grey topknot, lamellar armor, red tabard, spear
function hobHead(x, view, hx, hy, r) {
  const S = "#c46a3c", D = "#94482a", hair = "#a8a8ae";
  if (view === "side") {
    ell(x, hair, hx - r * 0.75, hy - r * 0.9, r * 0.5, r * 0.45); fillPoly(x, hair, [[hx - r * 1.1, hy - r * 0.8], [hx - r * 1.9, hy + r * 0.6], [hx - r * 1.3, hy + r * 0.9], [hx - r * 0.7, hy - r * 0.4]]);
    ell(x, S, hx, hy, r * 0.9, r * 0.95); ell(x, hair, hx - r * 0.3, hy - r * 0.6, r * 0.7, r * 0.45);
    fillPoly(x, S, [[hx - r * 0.35, hy - r * 0.15], [hx - r * 1.2, hy - r * 0.75], [hx - r * 0.5, hy + r * 0.2]]);
    x.fillStyle = "#1a0a04"; x.fillRect(hx + r * 0.35, hy - r * 0.15, 2, 1.6); x.fillStyle = D; x.fillRect(hx + r * 0.15, hy - r * 0.38, 3.5, 1);
    x.fillStyle = "#fff"; x.fillRect(hx + r * 0.55, hy + r * 0.35, 1, -2.2);
    x.fillStyle = "#e8b830"; x.fillRect(hx - r * 0.75, hy + r * 0.15, 1.4, 1.6);
  } else if (view === "front") {
    for (const k of [-1, 1]) fillPoly(x, S, [[hx + k * r * 0.7, hy - r * 0.2], [hx + k * r * 1.55, hy - r * 0.6], [hx + k * r * 0.8, hy + r * 0.3]]);
    ell(x, S, hx, hy, r * 0.9, r); ell(x, hair, hx, hy - r * 0.75, r * 0.8, r * 0.35); ell(x, hair, hx + r * 0.2, hy - r * 1.15, r * 0.45, r * 0.38);
    x.fillStyle = "#1a0a04"; x.fillRect(hx - r * 0.5, hy - r * 0.1, 2, 1.6); x.fillRect(hx + r * 0.5 - 2, hy - r * 0.1, 2, 1.6);
    x.fillStyle = D; x.fillRect(hx - r * 0.7, hy - r * 0.32, r * 0.55, 1); x.fillRect(hx + r * 0.15, hy - r * 0.32, r * 0.55, 1); x.fillRect(hx - 1.5, hy + r * 0.5, 3, 1);
    x.fillStyle = "#fff"; x.fillRect(hx - r * 0.45, hy + r * 0.55, 1, -2); x.fillRect(hx + r * 0.45 - 1, hy + r * 0.55, 1, -2);
  } else {
    for (const k of [-1, 1]) fillPoly(x, S, [[hx + k * r * 0.7, hy - r * 0.2], [hx + k * r * 1.55, hy - r * 0.6], [hx + k * r * 0.8, hy + r * 0.3]]);
    ell(x, hair, hx, hy - r * 0.05, r * 0.92, r); ell(x, "#8a8a92", hx, hy - r * 1.1, r * 0.45, r * 0.38); fillPoly(x, hair, [[hx - 2, hy - r], [hx + 2, hy - r], [hx + 1.5, hy + r * 1.4], [hx - 1.5, hy + r * 1.4]]);
  }
}
const spear = (x, view, hx, hy, T) => {
  const a = view === "side" ? Math.PI + 0.15 + T.s * 0.04 : Math.PI;
  x.save(); x.translate(hx, hy); x.rotate(a);
  x.fillStyle = "#6a4420"; x.fillRect(-0.9, -12, 1.8, 40); x.fillStyle = "#e8b830"; x.fillRect(-1.3, 22, 2.6, 1.4);
  fillPoly(x, "#d8dce4", [[-2, 27], [2, 27], [0, 34]]); x.fillStyle = "#fff"; x.fillRect(-0.4, 28, 0.8, 4);
  fillPoly(x, "#a82a20", [[0.9, 18], [0.9, 25], [7, 22 + Math.sin(T.ph) * 1.2]]);
  x.restore();
};
const HOBGOBLIN = { skin: "#c46a3c", skinD: "#94482a", legC: "#6a4628", legD: "#4a3018", boot: "#4a2e18", bodyC: "#9298a2", bodyD: "#62666e", belt: "#6a4020",
  legH: 13, legW: 4.8, bodyH: 15, bodyW: 15, armL: 12, armW: 4.2, headR: 6.8, hunch: 0.5, neck: 0.65, head: hobHead, weapon: spear,
  behind: (T) => { const { x, cx, shY, hipY, view } = T; if (view === "back") return; fillPoly(x, "#8a2a20", [[cx - 7, shY], [cx + 7, shY], [cx + 9, hipY + 8], [cx - 9, hipY + 8]]); },
  over: (T) => { const { x, cx, shY, hipY, view } = T; if (view !== "back") return; fillPoly(x, "#9a3226", [[cx - 7, shY], [cx + 7, shY], [cx + 9, hipY + 8], [cx - 9, hipY + 8]]); },
  torso: (T, w, hx) => { const { x, cx, shY, hipY } = T; for (let yy = shY + 2; yy < hipY - 2; yy += 3) { x.fillStyle = "#b8bec8"; x.fillRect(cx - w / 2 + 1 + hx, yy, w - 2, 1.2); x.fillStyle = "#62666e"; x.fillRect(cx - w / 2 + 1 + hx, yy + 1.8, w - 2, 0.8); } if (T.view !== "back") { x.fillStyle = "#e8b830"; x.fillRect(cx - 1.5 + hx, shY + 3, 3, 3); } },
  skirt: (T) => { const { x, cx, hipY, view } = T; fillPoly(x, "#a82a20", [[cx - 4.5, hipY], [cx + 4.5, hipY], [cx + 4, hipY + 9], [cx - 4, hipY + 9]]); x.fillStyle = "#e8b830"; x.fillRect(cx - 4, hipY + 8, 8, 1); fillPoly(x, "#9298a2", [[cx - 7, hipY], [cx - 4.5, hipY], [cx - 4.5, hipY + 5], [cx - 7.5, hipY + 4]]); fillPoly(x, "#9298a2", [[cx + 7, hipY], [cx + 4.5, hipY], [cx + 4.5, hipY + 5], [cx + 7.5, hipY + 4]]); } };

// ---- the Night Weaver's drow: grey-violet skin, white hair, red eyes, deep blue hooded cloaks
const DROW = { skin: "#7c7e98", skinD: "#5c5e76", cloak: "#2c3f80", cloakD: "#1c2856", cloakL: "#4a62a8" };
function drowHead(hoodC) {
  return (x, view, hx, hy, r) => {
    const C = DROW, H = hoodC || C.cloak;
    if (view === "back") { ell(x, H, hx, hy - 0.5, r * 1.25, r * 1.2); fillPoly(x, H, [[hx - r * 0.3, hy - r * 1.1], [hx + r * 0.2, hy - r * 1.9], [hx + r * 0.7, hy - r * 0.9]]); return; }
    ell(x, H, hx - (view === "side" ? r * 0.35 : 0), hy - 0.5, r * 1.25, r * 1.2);
    fillPoly(x, H, [[hx - r * 0.5, hy - r * 1.0], [hx - (view === "side" ? r * 0.6 : 0), hy - r * 1.95], [hx + r * 0.4, hy - r * 1.0]]);
    const fx = view === "side" ? hx + r * 0.25 : hx;
    ell(x, "#0e1226", fx, hy + 0.3, r * (view === "side" ? 0.65 : 0.85), r * 0.95);
    ell(x, C.skin, fx + (view === "side" ? 0.6 : 0), hy + 0.8, r * (view === "side" ? 0.5 : 0.62), r * 0.75);
    x.fillStyle = "#f0f0f6"; x.fillRect(fx - r * 0.65, hy - r * 0.55, view === "side" ? 2 : r * 1.3, 1.6); x.fillRect(fx - r * 0.7, hy - r * 0.3, 1.2, r * 1.3); if (view === "front") x.fillRect(fx + r * 0.6, hy - r * 0.3, 1.2, r * 1.3);
    x.fillStyle = "#ff3a2a"; if (view === "side") x.fillRect(fx + r * 0.3, hy + r * 0.05, 1.6, 1.2); else { x.fillRect(fx - r * 0.38, hy + r * 0.05, 1.6, 1.2); x.fillRect(fx + r * 0.38 - 1.6, hy + r * 0.05, 1.6, 1.2); }
    if (view === "side") fillPoly(x, C.skin, [[fx + r * 0.1, hy], [fx - r * 0.2, hy - r * 0.9], [fx + r * 0.4, hy - r * 0.1]]);
  };
}
function cloakBehind(len, C = DROW) {
  return (T) => {
    const { x, cx, shY, G, view, ph } = T, w = 7, sway = Math.sin(ph) * 1.6, bottom = Math.min(G + 1, shY + len);
    if (view === "back") return;
    const pts = [[cx - w, shY - 1], [cx + w, shY - 1]];
    const n = 5, half = view === "side" ? 6 : 13;
    for (let k = 0; k <= n; k++) { const xx = cx + half - (k / n) * half * 2 + (view === "side" ? -5 + sway : sway * (k / n - 0.5)); pts.push([xx, bottom - (k % 2 ? 4 : 0)]); }
    fillPoly(x, C.cloakD, pts);
  };
}
function cloakOver(len, C = DROW) {
  return (T) => {
    const { x, cx, shY, G, view, ph } = T, sway = Math.sin(ph) * 1.6, bottom = Math.min(G + 1, shY + len);
    if (view === "back") {
      const pts = [[cx - 8, shY - 2], [cx + 8, shY - 2]];
      for (let k = 0; k <= 6; k++) pts.push([cx + 13 - (k / 6) * 26 + sway * 0.5, bottom - (k % 2 ? 4 : 0)]);
      fillPoly(x, C.cloak, pts); x.strokeStyle = C.cloakL; x.lineWidth = 1; for (const dx of [-5, 0, 5]) { x.beginPath(); x.moveTo(cx + dx * 0.5, shY + 2); x.lineTo(cx + dx * 1.6 + sway * 0.4, bottom - 3); x.stroke(); }
    } else if (view === "front") {
      for (const k of [-1, 1]) fillPoly(x, C.cloak, [[cx + k * 3, shY - 1], [cx + k * 9, shY], [cx + k * 13 + sway * 0.5, bottom - 2], [cx + k * 7, bottom], [cx + k * 6, shY + 8]]);
      x.strokeStyle = C.cloakL; x.lineWidth = 1; for (const k of [-1, 1]) { x.beginPath(); x.moveTo(cx + k * 8, shY + 2); x.lineTo(cx + k * 11 + sway * 0.4, bottom - 3); x.stroke(); }
    } else {
      fillPoly(x, C.cloak, [[cx - 6, shY - 1], [cx + 3, shY - 1], [cx + 1, shY + 10], [cx - 4 + sway, bottom - 1], [cx - 10 + sway, bottom - 5]]);
    }
  };
}
const spellbook = (x, view, hx, hy, T) => {
  if (view === "back") return;
  const g = 0.6 + 0.4 * Math.sin(T.f * 1.3);
  x.save(); x.globalAlpha = 0.22 * g; ell(x, "#ff3020", hx + (view === "side" ? 5 : 0), hy - 4, 5.5, 4.5); x.restore();
  const bx = view === "side" ? hx + 1 : hx - 5;
  fillPoly(x, "#6a4020", [[bx - 1, hy - 1], [bx + 11, hy - 1], [bx + 10, hy + 2], [bx, hy + 2]]);
  fillPoly(x, "#f0e2c0", [[bx, hy - 3], [bx + 5, hy - 2], [bx + 5, hy + 1], [bx, hy]]); fillPoly(x, "#e2d0a8", [[bx + 5, hy - 2], [bx + 10, hy - 3], [bx + 10, hy], [bx + 5, hy + 1]]);
  x.fillStyle = "#ff4a30"; x.fillRect(bx + 4, hy - 6 - (T.f % 3), 2, 2); x.fillStyle = "#ffd0a0"; x.fillRect(bx + 5, hy - 4, 1, 1);
};
const twinBlade = (x, view, hx, hy, T) => {
  x.save(); x.translate(hx, hy); x.rotate(view === "side" ? -1.9 + T.s * 0.2 : view === "front" ? 0.3 : -0.3);
  x.fillStyle = "#2a2a3a"; x.fillRect(-1, -1, 2, 3); x.fillStyle = "#b080ff"; x.fillRect(-2, 1.5, 4, 1);
  fillPoly(x, "#c8d0e8", [[-1, 2.5], [1, 2.5], [0.3, 13], [-0.3, 13]]);
  x.restore();
};
const DROW_MAGE = { ...DROW, legC: "#6e9a9c", legD: "#4e7a7c", boot: "#262c3c", bootD: "#1a1e2c", bodyC: "#1e2a5a", bodyD: "#141c40", belt: "#6a4020",
  legH: 15, legW: 4.4, bodyH: 15, bodyW: 12, armL: 12, armW: 3.4, headR: 6.4, neck: 0.75,
  head: drowHead(), hand: spellbook, behind: cloakBehind(44), over: cloakOver(44),
  torso: (T, w, hx) => { const { x, cx, shY } = T; if (T.view !== "back") { x.fillStyle = "#3a4a8a"; fillPoly(x, "#3a4a8a", [[cx - 3 + hx, shY + 2], [cx + 3 + hx, shY + 2], [cx + hx, shY + 7]]); } } };
const DROW_BLADE = { ...DROW, legC: "#3a4660", legD: "#2a3448", boot: "#1a1e2c", bodyC: "#283458", bodyD: "#1a2240", belt: "#4a3020",
  legH: 13, legW: 4, bodyH: 13, bodyW: 11, armL: 11, armW: 3.2, headR: 6, neck: 0.75,
  head: drowHead("#1e2a52"), weapon: twinBlade, offhand: twinBlade, behind: cloakBehind(26, { ...DROW, cloakD: "#141c3a" }), over: cloakOver(26, { ...DROW, cloak: "#1e2a52", cloakL: "#34467a" }) };

// ---- Cinderskull: a skull wreathed in flame, trailing fire as it flies
const FIRE = ["#d8401c", "#ee7a2a", "#f5b52e", "#f8dc7a"];
function flameskull(x, dir, f) {
  const fl = (k) => Math.sin(f * 1.7 + k * 2.1), bob = Math.sin((f / 8) * Math.PI * 2) * 1.5;
  if (dir === "left") { x.translate(64, 0); x.scale(-1, 1); }
  const side = dir === "left" || dir === "right", cx = side ? 36 : 32, cy = 30 + bob;
  // shadow-free: it floats; flames first
  if (side) {
    for (let i = 0; i < 4; i++) {
      const c = FIRE[i], r = 15 - i * 3.2;
      x.fillStyle = c; x.beginPath();
      x.moveTo(cx + r * 0.9, cy - r * 0.6); x.quadraticCurveTo(cx + r * 1.2, cy, cx + r * 0.9, cy + r * 0.6);
      x.quadraticCurveTo(cx - r * 0.2, cy + r * 1.0, cx - r * 1.6 - 6 + fl(i) * 2, cy + r * 0.3 + fl(i + 1));
      x.lineTo(cx - r * 1.0, cy + 1); x.lineTo(cx - r * 2.1 - 4 + fl(i + 2) * 2, cy - r * 0.45);
      x.quadraticCurveTo(cx - r * 0.3, cy - r * 1.15, cx + r * 0.9, cy - r * 0.6); x.fill();
    }
    for (let k = 0; k < 3; k++) { const px = cx - 22 - k * 4 + fl(k) * 2, py = cy - 6 + k * 5 + fl(k + 3) * 2; x.fillStyle = FIRE[(k + f) % 3 + 1]; x.fillRect(px, py, 2.5, 2.5); }
  } else {
    for (let i = 0; i < 4; i++) {
      const c = FIRE[i], r = 15 - i * 3.2; x.fillStyle = c; x.beginPath();
      x.moveTo(cx - r, cy + r * 0.3); x.quadraticCurveTo(cx - r * 1.05, cy + r, cx, cy + r);
      x.quadraticCurveTo(cx + r * 1.05, cy + r, cx + r, cy + r * 0.3);
      for (let k = 0; k <= 4; k++) { const tx = cx + r - (k / 4) * r * 2, ty = cy - r * (k % 2 ? 0.9 : 1.5) - (k % 2 ? 0 : 4 + fl(k + i) * 2); x.lineTo(tx, ty); }
      x.closePath(); x.fill();
    }
  }
  if (dir === "up") { ell(x, "#d8d2c0", cx, cy + 1, 7, 7.5); ell(x, "#f4efe2", cx, cy - 1, 6, 5.5); return; }
  // the skull
  const sx = cx + (side ? 2 : 0), sy = cy + 1;
  x.fillStyle = "#2a1208"; x.beginPath(); x.roundRect(sx - 8.5, sy - 9, 17, 15, 6); x.fill();
  x.fillStyle = "#f4efe2"; x.beginPath(); x.roundRect(sx - 7.5, sy - 8, 15, 13, 5.5); x.fill();
  x.fillStyle = "#d8d2c0"; x.fillRect(sx - 7, sy - 4, 3, 7);
  x.fillStyle = "#f4efe2"; x.fillRect(sx - 5, sy + 4, 10, 4); x.fillStyle = "#2a1208"; x.fillRect(sx - 5, sy + 7.5, 10, 1.2); for (let k = -1; k <= 1; k++) x.fillRect(sx + k * 3 - 0.5, sy + 4.5, 1, 3);
  const ex = side ? sx + 1 : sx;
  x.fillStyle = "#2a1208"; x.fillRect(ex - 5.5, sy - 3, 4.5, 4); x.fillRect(ex + 1.5, sy - 3, 4.5, 4); fillPoly(x, "#2a1208", [[ex - 1, sy + 3], [ex + 1, sy + 3], [ex, sy + 1]]);
  const g = f % 2 ? "#ff9a3a" : "#ffc24a"; x.fillStyle = g; x.fillRect(ex - 3.5, sy - 1.5, 1.6, 1.6); x.fillRect(ex + 3.5, sy - 1.5, 1.6, 1.6);
}

// Recolor a finished sheet pixel by pixel (canvas filters aren't reliable on every phone).
function remap(sheet, fn) {
  const c = document.createElement("canvas"); c.width = sheet.canvas.width; c.height = sheet.canvas.height;
  const x = c.getContext("2d"); x.drawImage(sheet.canvas, 0, 0);
  const d = x.getImageData(0, 0, c.width, c.height), a = d.data;
  for (let i = 0; i < a.length; i += 4) if (a[i + 3]) { const [r, g, b] = fn(a[i], a[i + 1], a[i + 2]); a[i] = r; a[i + 1] = g; a[i + 2] = b; }
  x.putImageData(d, 0, 0);
  return { ...sheet, canvas: c };
}
// The green dragon is the red one with its reds and greens swapped, a little darker.
const toGreen = (r, g, b) => [r * 0.22 + g * 0.3, r * 0.6 + g * 0.2, b * 0.4 + r * 0.14];
// Blue (the storm dragon and its drakes) and white (the frost cult's pets) the same way.
const toBlue = (r, g, b) => [r * 0.2 + b * 0.25, r * 0.36 + g * 0.3, r * 0.88 + b * 0.3];
const toWhite = (r, g, b) => { const l = r * 0.45 + g * 0.4 + b * 0.15; return [l * 0.9 + 70, l * 0.95 + 78, l + 96]; };

// The five-headed queen: the great red dragon with four more heads on long necks, one per colour.
// For left/right the dragon has already mirrored the canvas, so heads are placed as if facing right.
const HEADS = { blue: ["#2f62c8", "#7ab0ff"], green: ["#2c8a34", "#8ae06a"], black: ["#2a2a34", "#6a6a80"], white: ["#d8e4ee", "#ffffff"] };
function wyrmHead(x, bx, by, hx, hy, [c, l], face) {
  x.strokeStyle = c; x.lineCap = "round"; x.lineWidth = 5.5;
  x.beginPath(); x.moveTo(bx, by); x.quadraticCurveTo(bx + (hx - bx) * 0.2, hy + (by - hy) * 0.35, hx, hy); x.stroke(); x.lineCap = "butt";
  ell(x, c, hx, hy, 4.8, 4);
  ell(x, l, hx - 1, hy - 1.5, 1.8, 1);
  if (face) {
    fillPoly(x, c, [[hx + face * 2, hy - 2.4], [hx + face * 8.5, hy - 0.4], [hx + face * 8.5, hy + 1.6], [hx + face * 2, hy + 2.6]]);
    x.fillStyle = l; x.fillRect(face > 0 ? hx + 1 : hx - 7, hy - 2.3, 6, 1);
    x.fillStyle = "#3a0c08"; x.fillRect(face > 0 ? hx + 3 : hx - 8, hy + 1.2, 5, 1);
    x.fillStyle = "#ffd23a"; x.fillRect(hx - (face > 0 ? 0.6 : 1), hy - 1.4, 1.6, 1.4);
  } else if (face === 0) {
    ell(x, c, hx, hy + 3.6, 2.8, 2.2); x.fillStyle = l; x.fillRect(hx - 1, hy + 0.5, 2, 1);
    x.fillStyle = "#ffd23a"; x.fillRect(hx - 2.6, hy - 1, 1.4, 1.3); x.fillRect(hx + 1.2, hy - 1, 1.4, 1.3);
  }
  horns(x, [[hx - 2, hy - 2.5, hx - 5, hy - 7, 1.2], [hx + 2, hy - 2.5, hx + 5, hy - 7, 1.2]]);
}
function queen(x, dir, f) {
  const ph = f === 0 ? 0 : (f / 8) * Math.PI * 2, bob = f === 0 ? 0 : -Math.abs(Math.cos(ph)) * 1, sway = f === 0 ? 0 : Math.sin(ph) * 1.2;
  const side = dir === "left" || dir === "right", face = side ? 1 : dir === "down" ? 0 : null;
  // the two tall heads rise from behind the body, so the great red head stays in front of them
  x.save(); if (dir === "left") { x.translate(64, 0); x.scale(-1, 1); } x.translate(0, bob);
  if (side) { wyrmHead(x, 37, 41, 28 - sway, 9, HEADS.white, face); wyrmHead(x, 39, 41, 57 - sway, 4, HEADS.blue, face); }
  else { wyrmHead(x, 30, 30, 22 - sway, 5, HEADS.black, face); wyrmHead(x, 34, 30, 42 + sway, 5, HEADS.white, face); }
  x.restore();
  dragon(x, dir, f);
  // the other two swing out in front, low and to the sides
  x.translate(0, bob);
  if (side) { wyrmHead(x, 38, 42, 20 + sway, 21, HEADS.black, face); wyrmHead(x, 39, 42, 57 + sway, 31, HEADS.green, face); }
  else { wyrmHead(x, 28, 34, 12 + sway, 19, HEADS.green, face); wyrmHead(x, 36, 34, 52 - sway, 19, HEADS.blue, face); }
  x.translate(0, -bob);
}

const ART = {
  queen: [queen, 3.0, true], dragon_white: [dragon, 2.4, true, null, toWhite], drake_green: [dragon, 0.95, true, null, toGreen], drake_red: [dragon, 0.95, true],
  wolf_white: [beast({ ...WOLF, body: "#c8d4e0", light: "#e8f0f8", belly: "#ffffff", dark: "#7a8aa0", shade: "#a8b8c8", eye: "#5ab0ff" }), 1.0, true],
  owlbear: [owlbear, 1.0, true], cube: [cube, 1.0, true, { color: [14, 52, 24], snap: false }], dragon: [dragon, 2.3, true],
  dragon_green: [dragon, 2.2, true, null, toGreen], dragon_blue: [dragon, 2.3, true, null, toBlue],
  drake: [dragon, 0.95, true, null, toBlue], drake_white: [dragon, 1.0, true, null, toWhite], drake_big: [dragon, 1.6, true, null, toBlue], bear: [bear, 1.0, true], wolf: [beast(WOLF), 0.9, true],
  goblin: [humanoid(GOBLIN), 0.8, true], goblin_archer: [humanoid(GOBLIN_ARCHER), 0.8, true], goblin_lt: [humanoid(GOBLIN_LT), 1.45, true],
  bugbear: [humanoid(BUGBEAR), 1.2, true], bugbear_king: [humanoid(BUGBEAR_KING), 2.0, true], hobgoblin: [humanoid(HOBGOBLIN), 1.0, true],
  drow_mage: [humanoid(DROW_MAGE), 1.7, true], drow: [humanoid(DROW_BLADE), 0.95, true], flameskull: [flameskull, 1.6, true, { color: [60, 16, 6], float: true }],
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
