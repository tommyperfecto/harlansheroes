// Canvas scene: map rendering, camera, walking, entities and hit-testing.
import { TS, loadTiles, renderGround, drawBuilding, drawProp, drawOak, buildingRect } from "./map.js";
import { WORLD } from "./world.js";
import { buildSheet, drawFrame } from "./sprites.js";
import { OPERATIONS } from "./content.js";

const TREE = { oak: "oak_top", oak2: "oak_top2", autumn: "autumn_top" };
export function drawTree(ctx, x, y, kind) {
  if (TREE[kind]) return drawOak(ctx, x, y, TREE[kind]);
  drawProp(ctx, kind === "dead" ? "dead_tree" : kind, x, y);
}
const OP_PROPS = {
  lumber: [[["woodpile", 0.9, 3.4], ["log", 2.9, 3.6]], [["woodshed", 2.1, 2.3]], [["cart", 3.2, 3.7]]],
  quarry: [[["rocks", 0.9, 3.4], ["wheelbarrow", 2.9, 3.7]], [["boulder", 1.6, 2], ["barrel", 3.4, 2.2]], [["anvil", 0.7, 2], ["cart", 2.6, 1.6]]],
  fishery: [[["barrel", 0.7, 3.5], ["fish", 2.6, 3.6]], [["stall", 2.2, 2.2]], [["tent", 1.5, 1.4]]],
};
export const colorFor = (s) => { let h = 0; for (const c of String(s)) h = (h * 31 + c.charCodeAt(0)) | 0; return `hsl(${Math.abs(h) % 360} 70% 62%)`; };

function board(ctx, cx, by, text, color = "#f4e4bc") {
  ctx.font = "bold 9px system-ui, sans-serif";
  const w = Math.max(30, ctx.measureText(text).width + 8);
  ctx.fillStyle = "#5b3a1e"; ctx.fillRect(cx - 2, by - 22, 4, 22);
  ctx.fillStyle = "#3a230f"; ctx.fillRect(cx - w / 2 - 1, by - 33, w + 2, 15);
  ctx.fillStyle = color; ctx.fillRect(cx - w / 2, by - 32, w, 13);
  ctx.fillStyle = "#2b1a0a"; ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.fillText(text, cx, by - 25.5);
}
function tag(ctx, x, y, text, color = "#fff") {
  ctx.font = "bold 11px system-ui, sans-serif"; ctx.textAlign = "center"; ctx.textBaseline = "bottom";
  ctx.lineWidth = 3; ctx.strokeStyle = "rgba(0,0,0,.75)"; ctx.strokeText(text, x, y); ctx.fillStyle = color; ctx.fillText(text, x, y);
}

export class Scene {
  constructor(canvas, hooks) {
    this.c = canvas; this.ctx = canvas.getContext("2d"); this.hooks = hooks;
    this.cam = { x: 0, y: 0 }; this.zoom = 1; this.ents = new Map(); this.plots = {}; this.myId = null;
    this.t = 0; this.ready = loadTiles();
    canvas.addEventListener("pointerup", (e) => this.tap(e));
    addEventListener("resize", () => this.resize());
    this.resize();
    const loop = (t) => { this.step(Math.min(0.05, (t - (this.last || t)) / 1000)); this.last = t; this.draw(); requestAnimationFrame(loop); };
    requestAnimationFrame(loop);
  }
  resize() {
    const r = this.c.getBoundingClientRect(), dpr = devicePixelRatio || 1;
    this.c.width = Math.round(r.width * dpr); this.c.height = Math.round(r.height * dpr);
    this.vw = r.width; this.vh = r.height; this.dpr = dpr;
    this.zoom = Math.max(1, Math.min(2.5, Math.round(Math.min(r.height / (14 * TS), r.width / (12 * TS)) * 4) / 4));
  }
  async setMap(id) {
    await this.ready;
    this.map = WORLD[id]; this.mapId = id; this.ground = renderGround(this.map);
    const m = this.map;
    this.blocked = Array.from({ length: m.h }, (_, y) => Array.from({ length: m.w }, (_, x) => m.ground[y][x] === "w"));
    for (const b of m.buildings) for (let y = b.y - 2; y < b.y + b.wallH; y++) for (let x = b.x; x < b.x + b.w; x++) if (this.blocked[y]) this.blocked[y][x] = true;
    if (m.kind === "hills") for (let y = 0; y < 4; y++) for (let x = 0; x < m.w; x++) this.blocked[y][x] = true;
    if (m.kind === "river") for (let y = 10; y <= 12; y++) { this.blocked[y][14] = false; this.blocked[y][15] = false; }
    for (const e of this.ents.values()) if (e.id !== this.myId) this.ents.delete(e.id);
  }
  // ---- entities: {id, look, x, y (tile coords of feet), dir, name, kind, wander, color} ----
  async upsert(e) {
    let cur = this.ents.get(e.id);
    if (!cur) { cur = { dir: "down", path: [], anim: 0, ...e }; this.ents.set(e.id, cur); }
    else if (cur.id !== this.myId && !cur.wander) { cur.x = e.x; cur.y = e.y; }
    Object.assign(cur, { look: e.look, name: e.name, kind: e.kind, sub: e.sub, color: e.color });
    const key = JSON.stringify(e.look);
    if (cur.lookKey !== key) { cur.lookKey = key; cur.sheet = null; buildSheet(e.look).then((s) => { if (cur.lookKey === key) cur.sheet = s; }); }
    return cur;
  }
  prune(keep) { for (const id of this.ents.keys()) if (!keep.has(id)) this.ents.delete(id); }
  me() { return this.ents.get(this.myId); }

  // ---- movement ----
  free(x, y) { return y >= 0 && x >= 0 && y < this.map.h && x < this.map.w && !this.blocked[y][x]; }
  path(fx, fy, tx, ty) {
    const m = this.map, key = (x, y) => y * m.w + x;
    if (!this.free(tx, ty)) { // nearest free tile to target
      let best = null, bd = 1e9;
      for (let y = 0; y < m.h; y++) for (let x = 0; x < m.w; x++) if (this.free(x, y)) { const d = (x - tx) ** 2 + (y - ty) ** 2; if (d < bd) { bd = d; best = [x, y]; } }
      [tx, ty] = best;
    }
    if (!this.free(fx, fy)) return [[tx, ty]];
    const prev = new Map([[key(fx, fy), null]]), q = [[fx, fy]];
    while (q.length) {
      const [x, y] = q.shift();
      if (x === tx && y === ty) break;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nx = x + dx, ny = y + dy;
        if (this.free(nx, ny) && !prev.has(key(nx, ny))) { prev.set(key(nx, ny), [x, y]); q.push([nx, ny]); }
      }
    }
    if (!prev.has(key(tx, ty))) return [[tx, ty]];
    const out = []; let cur = [tx, ty];
    while (cur) { out.unshift(cur); cur = prev.get(key(cur[0], cur[1])); }
    return out.slice(1);
  }
  walkTo(tx, ty, then) {
    const me = this.me(); if (!me) return;
    const p = this.path(Math.floor(me.x), Math.floor(me.y - 0.3), Math.floor(tx), Math.floor(ty));
    me.path = p.map(([x, y]) => [x + 0.5, y + 0.75]);
    me.onArrive = then;
    if (!me.path.length && then) { me.onArrive = null; then(); }
  }
  step(dt) {
    this.t += dt;
    for (const e of this.ents.values()) {
      if (e.wander && !e.path.length && Math.random() < dt * 0.25) {
        const [x0, y0, x1, y1] = e.wander;
        const tx = x0 + Math.random() * (x1 - x0), ty = y0 + Math.random() * (y1 - y0);
        e.path = [[tx, ty]];
      }
      if (e.path.length) {
        const [tx, ty] = e.path[0];
        const dx = tx - e.x, dy = ty - e.y, d = Math.hypot(dx, dy);
        const sp = (e.id === this.myId ? 5 : 1.4) * dt;
        if (Math.abs(dx) > Math.abs(dy)) e.dir = dx > 0 ? "right" : "left"; else if (d > 0.01) e.dir = dy > 0 ? "down" : "up";
        if (d <= sp) { e.x = tx; e.y = ty; e.path.shift(); if (!e.path.length && e.onArrive) { const f = e.onArrive; e.onArrive = null; f(); } }
        else { e.x += (dx / d) * sp; e.y += (dy / d) * sp; }
        e.anim += dt * 10;
      } else e.anim = 0;
    }
    const me = this.me();
    if (me && this.map) {
      const vw = this.vw / this.zoom, vh = this.vh / this.zoom, mw = this.map.w * TS, mh = this.map.h * TS;
      const tx = mw <= vw ? (mw - vw) / 2 : Math.max(0, Math.min(mw - vw, me.x * TS - vw / 2));
      const ty = mh <= vh ? (mh - vh) / 2 : Math.max(0, Math.min(mh - vh, me.y * TS - vh / 2));
      if (this.snap) { this.cam.x = tx; this.cam.y = ty; this.snap = false; }
      this.cam.x += (tx - this.cam.x) * Math.min(1, dt * 6); this.cam.y += (ty - this.cam.y) * Math.min(1, dt * 6);
    }
  }

  // ---- drawing ----
  draw() {
    const { ctx, map } = this;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = "#1d2a1b"; ctx.fillRect(0, 0, this.c.width, this.c.height);
    if (!map || !this.ground) return;
    const z = this.zoom * this.dpr;
    ctx.setTransform(z, 0, 0, z, -Math.round(this.cam.x * z) , -Math.round(this.cam.y * z));
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(this.ground, 0, 0);
    const items = [];
    for (const b of map.buildings) items.push([(b.y + b.wallH) * TS, () => drawBuilding(ctx, b)]);
    for (const [k, fx, fy] of map.props) items.push([fy, () => drawProp(ctx, k, fx, fy)]);
    for (const [tx, ty, k] of map.trees) items.push([ty * TS, () => drawTree(ctx, tx * TS, ty * TS, k)]);
    for (const l of [...(map.lots || []), ...(map.plots || [])]) this.drawPlot(l, items);
    for (const e of this.ents.values()) items.push([e.y * TS, () => this.drawEnt(e)]);
    items.sort((a, b) => a[0] - b[0]).forEach((i) => i[1]());
    // exits
    for (const x of map.exits) {
      const cx = (x.x + x.w / 2) * TS, cy = (x.y + x.h / 2) * TS;
      const bob = Math.sin(this.t * 3) * 2;
      const px = Math.max(40, Math.min(map.w * TS - 40, cx)), py = Math.max(16, Math.min(map.h * TS - 14, cy));
      ctx.font = "bold 12px system-ui, sans-serif";
      const label = `${x.arrow} ${x.name}`, w = ctx.measureText(label).width + 12;
      ctx.fillStyle = "rgba(20,14,8,.72)"; ctx.fillRect(px - w / 2, py - 10 + bob, w, 20);
      ctx.fillStyle = "#ffe9a8"; ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.fillText(label, px, py + bob);
    }
    // building labels
    for (const b of map.buildings) {
      const r = buildingRect(b); tag(ctx, r.x + r.w / 2, r.y + 14, b.name, "#ffe9a8");
      if (this.alerts?.[b.id]) {
        const bx = r.x + r.w / 2, by = r.y + 30 + Math.sin(this.t * 4) * 3;
        ctx.fillStyle = "#fff"; ctx.beginPath(); ctx.arc(bx, by, 10, 0, 7); ctx.fill();
        ctx.fillStyle = "#c0392b"; ctx.font = "bold 14px system-ui"; ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.fillText("!", bx, by + 1);
      }
    }
  }
  drawPlot(l, items) {
    const { ctx } = this, info = this.plots[l.id];
    const x = l.x * TS, y = l.y * TS, w = l.w * TS, h = l.h * TS;
    const mine = info && this.myChars?.has(info.owner);
    ctx.save();
    if (info) { ctx.fillStyle = "rgba(110,70,30,.16)"; ctx.fillRect(x + 2, y + 2, w - 4, h - 4); }
    ctx.strokeStyle = info ? colorFor(info.owner) : "rgba(255,255,255,.55)"; ctx.lineWidth = info ? 2 : 1.5;
    if (!info) ctx.setLineDash([5, 4]);
    ctx.strokeRect(x + 2, y + 2, w - 4, h - 4);
    ctx.restore();
    const label = !info ? "For sale" : info.ownerName + (info.level ? ` · L${info.level}` : "");
    items.push([y + h - 2, () => board(ctx, x + w / 2, y + h - 2, label, info ? "#f4e4bc" : "#e7f4c6")]);
    if (info?.op && info.level) {
      for (let lv = 0; lv < info.level; lv++) for (const [k, px, py] of OP_PROPS[info.op][lv]) items.push([y + py * TS, () => drawProp(ctx, k, x + px * TS, y + py * TS)]);
    }
    if (mine && info.store && Object.values(info.store).some((n) => n > 0)) {
      items.push([1e6, () => {
        const bx = x + w - 12, by = y + 10 + Math.sin(this.t * 4) * 3;
        ctx.fillStyle = "#fff"; ctx.beginPath(); ctx.arc(bx, by, 9, 0, 7); ctx.fill();
        ctx.fillStyle = "#c0392b"; ctx.font = "bold 13px system-ui"; ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.fillText("!", bx, by + 1);
      }]);
    }
  }
  drawEnt(e) {
    const { ctx } = this, fx = e.x * TS, fy = e.y * TS;
    ctx.fillStyle = "rgba(0,0,0,.22)"; ctx.beginPath(); ctx.ellipse(fx, fy - 1, 10, 4, 0, 0, 7); ctx.fill();
    if (e.sheet) drawFrame(ctx, e.sheet, e.dir, e.anim ? 1 + (Math.floor(e.anim) % 8) : 0, fx, fy, 0.75);
    const top = fy - 46 * (e.sheet?.scale || 1);
    if (e.kind === "char") tag(ctx, fx, top, e.name, e.id === this.myId ? "#ffe066" : e.color || "#fff");
    else if (e.sub) tag(ctx, fx, top, e.sub, "#cfe8ff");
  }

  // ---- input ----
  tap(ev) {
    if (!this.map) return;
    const r = this.c.getBoundingClientRect();
    const wx = (ev.clientX - r.left) / this.zoom + this.cam.x, wy = (ev.clientY - r.top) / this.zoom + this.cam.y;
    const tx = wx / TS, ty = wy / TS, m = this.map, H = this.hooks;
    const ents = [...this.ents.values()].filter((e) => e.id !== this.myId).sort((a, b) => b.y - a.y);
    for (const e of ents) if (Math.abs(tx - e.x) < 0.55 && ty < e.y + 0.2 && ty > e.y - 1.5 * (e.sheet?.scale || 1)) {
      return this.walkTo(e.x + (e.x > this.me().x ? -1 : 1), e.y - 0.3, () => { this.face(e); H.entity(e); });
    }
    for (const b of m.buildings) { const R = buildingRect(b); if (wx >= R.x && wx < R.x + R.w && wy >= R.y && wy < R.y + R.h) {
      const dx = b.x + Math.floor(b.w / 2); return this.walkTo(dx, b.y + b.wallH, () => { this.me().dir = "up"; H.building(b); });
    } }
    for (const x of m.exits) if (tx >= x.x - 0.5 && tx < x.x + x.w + 0.5 && ty >= x.y - 0.5 && ty < x.y + x.h + 0.5) {
      return this.walkTo(x.x + (x.w > 1 ? 0.5 : 0), x.y + (x.h > 1 ? 0.5 : 0), () => H.exit(x));
    }
    for (const p of [...(m.lots || []), ...(m.plots || [])]) if (tx >= p.x && tx < p.x + p.w && ty >= p.y && ty < p.y + p.h + 0.4) {
      return this.walkTo(p.x + 1, p.y + p.h, () => { this.me().dir = "up"; H.plot(p); });
    }
    this.walkTo(tx, ty, () => H.moved());
  }
  face(e) { const me = this.me(); if (!me) return; me.dir = Math.abs(e.x - me.x) > Math.abs(e.y - me.y) ? (e.x > me.x ? "right" : "left") : (e.y > me.y ? "down" : "up"); }
}
