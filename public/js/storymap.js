// The campaign map: ink on parchment, drawn in code. Shows where each chapter happens, the road
// travelled so far, and the next stop glowing. Used before a chapter and in the camp journal.
import { fill } from "./campaigns.js";

const INK = "#4a3020", FAINT = "rgba(74,48,32,0.35)";
// Stable pseudo-random numbers, so a map looks the same every time.
const rng = (seed) => () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;

function tree(x, cx, cy, s) {
  x.fillStyle = "#5a7a3a"; x.strokeStyle = INK; x.lineWidth = 1.2;
  x.beginPath(); x.moveTo(cx, cy - 9 * s); x.lineTo(cx - 5 * s, cy); x.lineTo(cx + 5 * s, cy); x.closePath(); x.fill(); x.stroke();
  x.beginPath(); x.moveTo(cx, cy); x.lineTo(cx, cy + 3 * s); x.stroke();
}
function peak(x, cx, cy, s, snow) {
  x.fillStyle = snow ? "#e8eef2" : "#b89a6a"; x.strokeStyle = INK; x.lineWidth = 1.3;
  x.beginPath(); x.moveTo(cx - 10 * s, cy); x.lineTo(cx, cy - 13 * s); x.lineTo(cx + 10 * s, cy); x.closePath(); x.fill(); x.stroke();
  x.fillStyle = snow ? "#fff" : "#8a6a3a"; x.beginPath(); x.moveTo(cx, cy - 13 * s); x.lineTo(cx + 10 * s, cy); x.lineTo(cx + 2 * s, cy); x.closePath(); x.globalAlpha = 0.35; x.fill(); x.globalAlpha = 1;
}
const MARKS = {
  forest(x, w, h, [, px, py], r) { for (let i = 0; i < 9; i++) tree(x, px * w + (r() - 0.5) * 70, py * h + (r() - 0.5) * 34, 0.9 + r() * 0.5); },
  hills(x, w, h, [, px, py], r) { for (let i = 0; i < 4; i++) peak(x, px * w + (i - 1.5) * 20 + (r() - 0.5) * 8, py * h + (r() - 0.5) * 12, 0.9 + r() * 0.4, false); },
  snow(x, w, h, [, px, py], r) { for (let i = 0; i < 3; i++) peak(x, px * w + (i - 1) * 22, py * h + (r() - 0.5) * 10, 1.1 + r() * 0.4, true); },
  sand(x, w, h, [, px, py], r) {
    x.strokeStyle = "#a8803a"; x.lineWidth = 1.4;
    for (let i = 0; i < 5; i++) { const cx = px * w + (r() - 0.5) * 80, cy = py * h + (r() - 0.5) * 36; x.beginPath(); x.arc(cx, cy + 8, 12, Math.PI * 1.15, Math.PI * 1.85); x.stroke(); }
    x.fillStyle = "#b8904a"; for (let i = 0; i < 30; i++) x.fillRect(px * w + (r() - 0.5) * 90, py * h + (r() - 0.5) * 44, 1.5, 1.5);
  },
  volcano(x, w, h, [, px, py]) {
    const cx = px * w, cy = py * h;
    x.fillStyle = "#5a4030"; x.strokeStyle = INK; x.lineWidth = 1.4;
    x.beginPath(); x.moveTo(cx - 22, cy + 6); x.lineTo(cx - 6, cy - 16); x.lineTo(cx + 6, cy - 16); x.lineTo(cx + 22, cy + 6); x.closePath(); x.fill(); x.stroke();
    x.fillStyle = "#e8461a"; x.fillRect(cx - 5, cy - 18, 10, 3);
    x.fillStyle = "rgba(90,80,80,0.5)"; for (let i = 0; i < 3; i++) { x.beginPath(); x.arc(cx + i * 6 - 4, cy - 26 - i * 7, 5 + i, 0, 7); x.fill(); }
  },
  sea(x, w, h, [, x0, y0, x1, y1], r) {
    const X0 = x0 * w, Y0 = y0 * h, X1 = x1 * w, Y1 = y1 * h;
    x.fillStyle = "rgba(90,140,170,0.28)"; x.beginPath(); x.moveTo(X0, Y0); x.lineTo(X1, Y0);
    for (let y = Y0; y <= Y1; y += 18) x.lineTo(X1 + Math.sin(y * 0.07) * 9 + (r() - 0.5) * 4, y);
    x.lineTo(X0, Y1); x.closePath(); x.fill();
    x.strokeStyle = "rgba(60,100,130,0.6)"; x.lineWidth = 1.2;
    for (let i = 0; i < 9; i++) { const wx = X0 + 8 + r() * (X1 - X0 - 26), wy = Y0 + 10 + r() * (Y1 - Y0 - 20); x.beginPath(); x.arc(wx, wy, 4, Math.PI * 1.1, Math.PI * 1.9); x.arc(wx + 8, wy, 4, Math.PI * 1.1, Math.PI * 1.9); x.stroke(); }
  },
  river(x, w, h, [, x0, y0, x1, y1]) {
    x.strokeStyle = "rgba(60,110,150,0.7)"; x.lineWidth = 3; x.beginPath(); x.moveTo(x0 * w, y0 * h);
    x.bezierCurveTo(x0 * w + (x1 - x0) * w * 0.3, y0 * h - 20, x0 * w + (x1 - x0) * w * 0.6, y1 * h + 20, x1 * w, y1 * h); x.stroke();
  },
  road(x, w, h, [, x0, y0, x1, y1]) { x.strokeStyle = "#8a6a3a"; x.lineWidth = 2; x.setLineDash([2, 4]); x.beginPath(); x.moveTo(x0 * w, y0 * h); x.lineTo(x1 * w, y1 * h); x.stroke(); x.setLineDash([]); },
};

// canvas: a <canvas>; map: GUIDE[id].map; done: chapters cleared; next: the chapter about to be played (or 0).
export function drawMap(canvas, map, { done = 0, next = 0, title = "" } = {}) {
  const dpr = 2, W = canvas.clientWidth || 360, H = canvas.clientHeight || 240;
  canvas.width = W * dpr; canvas.height = H * dpr;
  const x = canvas.getContext("2d"); x.setTransform(dpr, 0, 0, dpr, 0, 0);
  const r = rng(1234 + map.stops.length * 7 + Math.round(map.stops[0][0] * 1000));
  // parchment: a warm gradient, a few stains, a burnt edge
  const g = x.createRadialGradient(W / 2, H / 2, H * 0.2, W / 2, H / 2, W * 0.7);
  g.addColorStop(0, "#f6e8c4"); g.addColorStop(0.75, "#e8d09a"); g.addColorStop(1, "#c8a46a");
  x.fillStyle = g; x.fillRect(0, 0, W, H);
  for (let i = 0; i < 14; i++) { x.fillStyle = `rgba(140,100,50,${0.03 + r() * 0.05})`; x.beginPath(); x.arc(r() * W, r() * H, 8 + r() * 30, 0, 7); x.fill(); }
  for (const m of map.marks || []) MARKS[m[0]]?.(x, W, H, m, r);
  // the route: travelled in solid ink, the rest dotted and faint
  const P = map.stops.map(([px, py]) => [px * W, py * H]);
  for (let i = 1; i < P.length; i++) {
    const travelled = i <= done, toward = i === next - 1 && next;
    x.strokeStyle = travelled ? "#8a2a1a" : toward ? "#b0402a" : FAINT; x.lineWidth = travelled || toward ? 2.6 : 2;
    x.setLineDash(travelled ? [] : [3, 5]);
    const [ax, ay] = P[i - 1], [bx, by] = P[i], mx = (ax + bx) / 2 + (by - ay) * 0.15, my = (ay + by) / 2 - (bx - ax) * 0.15;
    x.beginPath(); x.moveTo(ax, ay); x.quadraticCurveTo(mx, my, bx, by); x.stroke();
  }
  x.setLineDash([]);
  // stops
  x.textAlign = "center"; x.textBaseline = "middle";
  map.stops.forEach(([px, py, icon, label], i) => {
    const n = i + 1, cx = px * W, cy = py * H, isDone = n <= done, isNext = n === next, future = !isDone && !isNext;
    if (isNext) { const glow = x.createRadialGradient(cx, cy, 4, cx, cy, 30); glow.addColorStop(0, "rgba(255,200,60,0.9)"); glow.addColorStop(1, "rgba(255,200,60,0)"); x.fillStyle = glow; x.beginPath(); x.arc(cx, cy, 30, 0, 7); x.fill(); }
    x.globalAlpha = future ? 0.55 : 1;
    x.fillStyle = isDone ? "#f4e4bc" : "#fff6dc"; x.strokeStyle = isNext ? "#b0402a" : INK; x.lineWidth = isNext ? 2.6 : 1.6;
    x.beginPath(); x.arc(cx, cy, 13, 0, 7); x.fill(); x.stroke();
    x.font = "15px system-ui, sans-serif"; x.fillText(icon, cx, cy + 1);
    if (isDone) { x.font = "bold 12px system-ui"; x.fillStyle = "#2a7a2a"; x.fillText("✔", cx + 11, cy - 10); }
    x.font = `${isNext ? "bold " : ""}11px Georgia, serif`; x.fillStyle = INK;
    const t = `${n}. ${fill(label).replace(/^the /, "The ")}`, tw = x.measureText(t).width;
    const ly = cy + 22, lx = Math.min(W - tw / 2 - 4, Math.max(tw / 2 + 4, cx));
    x.fillStyle = "rgba(246,232,196,0.85)"; x.fillRect(lx - tw / 2 - 3, ly - 7, tw + 6, 14);
    x.fillStyle = INK; x.fillText(t, lx, ly);
    x.globalAlpha = 1;
  });
  // compass and frame
  const cx = W - 22, cy = 24; x.strokeStyle = INK; x.fillStyle = INK; x.lineWidth = 1;
  x.beginPath(); x.moveTo(cx, cy - 13); x.lineTo(cx + 4, cy); x.lineTo(cx, cy + 13); x.lineTo(cx - 4, cy); x.closePath(); x.stroke();
  x.beginPath(); x.moveTo(cx, cy - 13); x.lineTo(cx + 4, cy); x.lineTo(cx - 4, cy); x.closePath(); x.fill();
  x.font = "bold 9px Georgia"; x.fillText("N", cx, cy - 19);
  if (title) { x.font = "italic bold 13px Georgia, serif"; x.textAlign = "left"; x.fillStyle = INK; x.fillText(title, 10, 14); }
  x.strokeStyle = "#6a4a2a"; x.lineWidth = 3; x.strokeRect(1.5, 1.5, W - 3, H - 3); x.lineWidth = 1; x.strokeRect(6, 6, W - 12, H - 12);
}
