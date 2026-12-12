// The horde run: party chain, auto-attacks, monsters, level-ups.
import { buildSheet, buildSpec, drawFrame } from "./sprites.js";
import { critterSheet } from "./critters.js";
import { loadTiles, tileImg, drawProp } from "./map.js";
import { HERITAGES, HAIR, HAIR_COLORS, EYE_COLORS, OUTFIT_COLORS, CLASSES, cleanLook } from "./looks.js";
import {
  CLASS_KIT, CLASS_NAMES, ATTACKS, ATTACK_LEVELS, attackStats, levelUpText, RELICS, MONSTERS, CHAPTERS, LEGENDS, RUN_SECONDS,
  MAX_PARTY, POWERS, spawnRate, hpScale, maxMonsters, xpForLevel, heroBonus,
} from "./content.js";

const SPACING = 24;
// Formation slots: [side, forward] offsets from the leader, rotated to the direction of travel.
// Slot 1 and onward are filled toughest-first.
export const FORMATIONS = {
  column: { name: "Column", icon: "🐍", desc: "Single file behind the leader. Easy to steer, but the tail is exposed." },
  wedge: { name: "Wedge", icon: "🔺", desc: "The leader at the point, the toughest heroes on the flanks.", slots: [[0, 0], [-24, -20], [24, -20], [-46, -40], [46, -40], [0, -36]] },
  line: { name: "Battle Line", icon: "🛡️", desc: "Shoulder to shoulder, toughest on the ends. A wide front for melee.", slots: [[0, 0], [-52, 0], [52, 0], [-26, 0], [26, 0], [0, -26]] },
  ring: { name: "Ring", icon: "⭕", desc: "Companions circle the leader and take the hits first.", slots: [[0, 0], ...Array.from({ length: 5 }, (_, i) => { const a = (i / 5) * Math.PI * 2 + Math.PI / 2; return [Math.cos(a) * 32, Math.sin(a) * 32]; })] },
};
const FORMATION_ORDER = Object.keys(FORMATIONS);
const rnd = (a = 1, b) => (b === undefined ? Math.random() * a : a + Math.random() * (b - a));
const pick = (a) => a[Math.floor(Math.random() * a.length)];
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const fmtTime = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const clsName = (c) => CLASS_NAMES[c] || CLASSES[c].name;
const PROJECTILE_ATKS = new Set(["missile", "fireball", "blast", "volley", "knives", "flame", "flurry", "thorns", "axes"]);
const WANDERER_NAMES = ["Bram", "Tilda", "Osk", "Wren", "Corin", "Maeve", "Dunstan", "Ilsa", "Fennick", "Rook", "Hale", "Sabine", "Pip", "Garrick", "Odette", "Lorn"];

export function randomLook(cls) {
  const hk = pick(Object.keys(HERITAGES)), H = HERITAGES[hk];
  return cleanLook({
    build: Math.random() < 0.5 ? "male" : "female", heritage: hk, skin: pick(H.skins), eyes: pick(EYE_COLORS),
    hair: pick(Object.keys(HAIR)), hairColor: pick(HAIR_COLORS), beard: Math.random() < 0.3 ? "beard_trimmed" : (H.beardDefault || "none"),
    outfit: pick(OUTFIT_COLORS), cls: cls || pick(Object.keys(CLASSES)),
  });
}

// Pre-render emoji to small canvases (much cheaper than fillText every frame).
const emojiCache = new Map();
function emoji(ch, size) {
  const k = ch + size;
  if (!emojiCache.has(k)) {
    const c = document.createElement("canvas"); c.width = c.height = size * 1.4;
    const x = c.getContext("2d"); x.font = `${size}px serif`; x.textAlign = "center"; x.textBaseline = "middle";
    x.fillText(ch, c.width / 2, c.height / 2 + size * 0.06); emojiCache.set(k, c);
  }
  return emojiCache.get(k);
}
// White silhouette of a sheet, for hit flashes.
function flashOf(sheet) {
  if (!sheet.flash) {
    const c = document.createElement("canvas"); c.width = sheet.canvas.width; c.height = sheet.canvas.height;
    const x = c.getContext("2d"); x.drawImage(sheet.canvas, 0, 0); x.globalCompositeOperation = "source-in"; x.fillStyle = "#fff"; x.fillRect(0, 0, c.width, c.height);
    sheet.flash = { canvas: c, scale: sheet.scale };
  }
  return sheet.flash;
}
function hashf(x, y, s = 0) { let h = (x * 374761393 + y * 668265263 + s * 2147483647) | 0; h = (h ^ (h >>> 13)) * 1274126177; return ((h ^ (h >>> 16)) >>> 0) / 4294967296; }

/**
 * startRun({ root, party:[{id,name,look,level}], bench:[same], up:{upgradeId:rank} })
 * Resolves with { victory, seconds, kills, gold, xp, heroIds, level, quit }
 */
export async function startRun({ root, party, bench = [], up = {}, formation = "wedge", chapter = 1 }) {
  const CH = CHAPTERS.find((c) => c.id === chapter) || CHAPTERS[0];
  const WAVES = CH.waves, BOSSES = CH.bosses, DECO = CH.deco;
  root.innerHTML = `<canvas class="run-canvas"></canvas>
    <div class="run-top"><button class="btn small run-form" aria-label="Change formation"></button><button class="btn small run-pause" aria-label="Pause">⏸</button></div>
    <div class="powers"></div>
    <div class="run-overlay hidden"></div>`;
  const canvas = root.querySelector("canvas"), ctx = canvas.getContext("2d");
  const overlay = root.querySelector(".run-overlay");
  overlay.innerHTML = `<div class="card loading-card">Gathering the horde…</div>`; overlay.classList.remove("hidden");

  await loadTiles();
  const monsterSheets = {};
  const used = new Set([...WAVES.flat().map((w) => w[0]), ...BOSSES.flatMap((b) => [b.id, b.escort].filter(Boolean))]);
  await Promise.all(Object.entries(MONSTERS).filter(([id]) => used.has(id)).map(async ([id, m]) => { monsterSheets[id] = m.critter ? await critterSheet(m.critter, m.scale) : await buildSpec({ layers: m.layers, scale: m.scale }); }));
  overlay.classList.add("hidden");

  // ---------- state ----------
  const S = {
    t: 0, kills: 0, gold: 0, xpTotal: 0, level: 1, xp: 0, xpNeed: xpForLevel(1), hp: 0, maxHp: 0,
    relics: {}, rerolls: up.reroll || 0, revives: up.revival || 0, paused: false, over: false, victory: false,
    trail: [], members: [], enemies: [], shots: [], fx: [], zones: [], gems: [], pickups: [], nums: [], parts: [],
    nextSpawn: 0, nextElite: 75, nextRing: 240, formation: FORMATIONS[formation] ? formation : "wedge", fa: Math.PI / 2, bossIdx: 0, pendingLevels: 0, tank: null, tankUntil: 0, shake: 0, banner: null, uid: 1, lordDead: false,
  };
  const bench2 = bench.slice();
  const mods = () => {
    const r = S.relics;
    return {
      dmg: 1 + 0.05 * (up.might || 0) + 0.1 * (r.might || 0),
      area: 1 + 0.1 * (r.tome || 0),
      cd: Math.pow(0.92, r.haste || 0),
      speed: 105 * (1 + 0.05 * (up.swift || 0) + 0.1 * (r.boots || 0)),
      magnet: 80 * (1 + 0.2 * (up.magnet || 0) + 0.35 * (r.lode || 0)),
      armor: (up.armor || 0) + (r.shield || 0),
      regen: 0.2 * (up.recovery || 0) + 0.4 * (r.regen || 0),
      gold: 1 + 0.1 * (up.greed || 0) + 0.2 * (r.coin || 0),
      xp: 1 + 0.08 * (up.wisdom || 0) + 0.1 * (r.wisdom || 0),
      proj: r.multi || 0,
      hp: 1.3 + 0.1 * (up.toughness || 0) + 0.12 * (r.heart || 0),
    };
  };
  let M = mods();
  const memberHp = (m) => CLASS_KIT[m.cls].hp * (m.legend ? LEGENDS[m.legend].hpMul : 1) * (1 + heroBonus(m.level).hp);
  // A legend's power replaces its class power.
  const pw = (m) => (m.legend ? LEGENDS[m.legend].power : POWERS[m.cls]);
  function say(m, text, t = 2.6) { m.say = { text, t }; }
  function recomputeHp() {
    M = mods();
    for (const m of S.members) {
      const max = Math.round(memberHp(m) * M.hp), gain = max - (m.maxHp || 0);
      m.maxHp = max; if (!m.down) m.hp = clamp((m.hp ?? 0) + Math.max(0, gain), 0, max);
    }
    totals();
  }
  function totals() { S.hp = S.members.reduce((a, m) => a + (m.down ? 0 : m.hp), 0); S.maxHp = S.members.reduce((a, m) => a + m.maxHp, 0); }
  const living = () => S.members.filter((m) => !m.down);
  const leader = () => S.members.find((m) => !m.down) || S.members[0];
  function healEach(amount, revive = 0) {
    for (const m of S.members) {
      if (m.down) { if (revive) { m.downT -= revive; } continue; }
      m.hp = Math.min(m.maxHp, m.hp + amount * (m.maxHp / 100));
    }
  }
  function knockDown(m) {
    m.down = true; m.hp = 0; m.downT = 12; m.orbit = 0;
    if (m.legend) say(m, LEGENDS[m.legend].say.down, 3);
    if (S.tank === m && S.tankUntil > S.t) { S.tankUntil = 0; }
    if (!living().length) {
      if (S.revives > 0) {
        S.revives--; for (const q of S.members) { q.down = false; q.hp = q.maxHp * 0.5; }
        S.banner = { text: "🕊️ Second Wind! The party rises!", t: 2.5 };
        const l = leader(); near(l.x, l.y, 180, (q) => { if (!q.boss) { const a = Math.atan2(q.y - l.y, q.x - l.x); q.kx += Math.cos(a) * 500; q.ky += Math.sin(a) * 500; } });
      } else { totals(); finish(false); }
      return;
    }
    if (!m.legend) S.banner = { text: `${m.name} is down! Back up in 12s.`, t: 2 };
  }
  function setFormation(f) {
    S.formation = f; S.banner = { text: `${FORMATIONS[f].icon} ${FORMATIONS[f].name}`, t: 1.2 };
    const b = root.querySelector(".run-form"); if (b) b.textContent = FORMATIONS[f].icon;
  }
  async function addMember(h, temp = false) {
    const Lg = h.legend ? LEGENDS[h.legend] : null;
    const look = Lg && Lg.critter ? null : cleanLook(h.look), cls = Lg ? Lg.cls : look.cls;
    const m = {
      uid: S.uid++, id: temp ? null : h.id, name: h.name, look, cls, legend: h.legend || null, level: h.level || 1, atk: CLASS_KIT[cls].atk,
      alvl: Math.min(8, heroBonus(h.level || 1).startAtk + (S.members.length ? up.rally || 0 : 0)), cd: rnd(0.3, 1), sheet: Lg && Lg.critter ? await critterSheet(Lg.critter) : await buildSheet(look),
      x: 0, y: 0, dir: "down", fx: 0, fy: 1, frame: 0, healT: 4, orbit: 0, orbitA: rnd(6), hp: 0, maxHp: 0, down: false, downT: 0, hurt: 0, pcd: (Lg ? Lg.power : POWERS[cls]).cd * 0.5, guardUntil: 0, rageUntil: 0,
    };
    const lead = S.members.length ? leader() : null;
    if (lead) { m.x = lead.x; m.y = lead.y; }
    S.members.push(m);
    if (Lg) say(m, Lg.say.join, 3);
    recomputeHp();
    buildPowerBar();
    return m;
  }
  for (const h of party) await addMember(h);
  for (const m of S.members) m.hp = m.maxHp;
  totals();

  // ---------- input ----------
  const keys = new Set();
  const joy = { on: false, id: null, sx: 0, sy: 0, x: 0, y: 0 };
  const onKey = (e) => {
    const k = e.key.toLowerCase();
    if (["arrowup", "arrowdown", "arrowleft", "arrowright", "w", "a", "s", "d"].includes(k)) { e.preventDefault(); e.type === "keydown" ? keys.add(k) : keys.delete(k); }
    if (e.type === "keydown" && (k === "escape" || k === "p")) togglePause();
    if (e.type === "keydown" && k === "f" && !S.paused) nextFormation();
    if (e.type === "keydown" && /^[1-6]$/.test(k) && S.members[+k - 1]) usePower(S.members[+k - 1]);
  };
  window.addEventListener("keydown", onKey); window.addEventListener("keyup", onKey);
  canvas.addEventListener("pointerdown", (e) => { if (joy.on) return; joy.on = true; joy.id = e.pointerId; joy.sx = joy.x = e.clientX; joy.sy = joy.y = e.clientY; canvas.setPointerCapture(e.pointerId); });
  canvas.addEventListener("pointermove", (e) => { if (joy.on && e.pointerId === joy.id) { joy.x = e.clientX; joy.y = e.clientY; } });
  const endJoy = (e) => { if (e.pointerId === joy.id) joy.on = false; };
  canvas.addEventListener("pointerup", endJoy); canvas.addEventListener("pointercancel", endJoy);
  const blur = () => { keys.clear(); joy.on = false; if (!S.paused && !S.over) togglePause(); };
  window.addEventListener("blur", blur);
  const vis = () => { if (document.hidden) blur(); };
  document.addEventListener("visibilitychange", vis);
  function inputVec() {
    let x = 0, y = 0;
    if (S.bot) return botVec();
    if (keys.has("a") || keys.has("arrowleft")) x--; if (keys.has("d") || keys.has("arrowright")) x++;
    if (keys.has("w") || keys.has("arrowup")) y--; if (keys.has("s") || keys.has("arrowdown")) y++;
    if (joy.on) { const dx = joy.x - joy.sx, dy = joy.y - joy.sy, d = Math.hypot(dx, dy); if (d > 6) { const k = Math.min(1, d / 45); x = (dx / d) * k; y = (dy / d) * k; } }
    const d = Math.hypot(x, y); if (d > 1) { x /= d; y /= d; }
    return [x, y];
  }

  // Test bot: flee nearby monsters, drift toward gems.
  function botVec() {
    const l = leader(); let x = 0, y = 0;
    for (const e of S.enemies) { const dx = l.x - e.x, dy = l.y - e.y, d2 = dx * dx + dy * dy; if (d2 < 75 * 75) { const w = (e.boss ? 4 : 1) / Math.max(100, d2); x += dx * w; y += dy * w; } }
    const g = S.gems.length ? S.gems.reduce((b, q) => ((q.x - l.x) ** 2 + (q.y - l.y) ** 2 < (b.x - l.x) ** 2 + (b.y - l.y) ** 2 ? q : b)) : null;
    if (g) { const dx = g.x - l.x, dy = g.y - l.y, d = Math.hypot(dx, dy) || 1; const w = d < 260 ? 0.012 : 0.003; x += (dx / d) * w; y += (dy / d) * w; }
    x += Math.cos(S.t * 0.3) * 0.002; y += Math.sin(S.t * 0.3) * 0.002;
    const d = Math.hypot(x, y); return d ? [x / d, y / d] : [0, 0];
  }

  // ---------- view ----------
  let W = 0, H = 0, dpr = 1, zoom = 1;
  function resize() {
    dpr = Math.min(2, window.devicePixelRatio || 1);
    W = root.clientWidth; H = root.clientHeight;
    canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
    canvas.style.width = W + "px"; canvas.style.height = H + "px";
    zoom = clamp(Math.min(W, H) / 400, 0.8, 1.5);
  }
  resize(); window.addEventListener("resize", resize);
  const viewR = () => Math.hypot(W, H) / 2 / zoom;

  // ---------- spatial grid ----------
  const CELL = 64; let grid = new Map();
  function buildGrid() {
    grid = new Map();
    for (const e of S.enemies) { const k = Math.floor(e.x / CELL) + "," + Math.floor(e.y / CELL); let a = grid.get(k); if (!a) grid.set(k, a = []); a.push(e); }
  }
  function near(x, y, r, fn) {
    const x0 = Math.floor((x - r) / CELL), x1 = Math.floor((x + r) / CELL), y0 = Math.floor((y - r) / CELL), y1 = Math.floor((y + r) / CELL);
    for (let gx = x0; gx <= x1; gx++) for (let gy = y0; gy <= y1; gy++) { const a = grid.get(gx + "," + gy); if (a) for (const e of a) if (!e.dead && (e.x - x) ** 2 + (e.y - y) ** 2 <= (r + e.r) ** 2) fn(e); }
  }
  function nearest(x, y, maxR = 9e9, skip) {
    let best = null, bd = maxR * maxR;
    for (const e of S.enemies) { if (e.dead || (skip && skip.has(e))) continue; const d = (e.x - x) ** 2 + (e.y - y) ** 2; if (d < bd) { bd = d; best = e; } }
    return best;
  }

  // ---------- enemies ----------
  function spawn(id, opts = {}) {
    const def = MONSTERS[id], lead = leader();
    const a = opts.angle ?? rnd(Math.PI * 2), R = opts.radius ?? viewR() + 30;
    // Veteran parties face tougher regular monsters (+3% per average hero level), so a leveled party can't just stand still.
    const vet = def.boss ? 1 : 1 + 0.03 * (S.members.reduce((a, m) => a + m.level, 0) / S.members.length - 1);
    const hpM = (def.boss ? 1.5 + S.members.length * 0.25 : hpScale(S.t) * (opts.elite ? 9 : 1)) * CH.diff * vet;
    const e = {
      id, def, x: lead.x + Math.cos(a) * R, y: lead.y + Math.sin(a) * R, hp: def.hp * hpM, maxHp: def.hp * hpM,
      speed: def.speed * rnd(0.9, 1.1) * (opts.elite ? 1.05 : 1), dmg: def.dmg * 1.25 * (1 + S.t / 420) * (opts.elite ? 1.5 : 1) * (0.5 + CH.diff / 2), breathT: 4,
      r: 11 * def.scale * (opts.elite ? 1.3 : 1), sheet: monsterSheets[id], zoom: opts.elite ? 1.3 : 1, elite: !!opts.elite, boss: !!def.boss,
      kx: 0, ky: 0, slow: 0, stun: 0, flash: 0, frame: rnd(8), dir: "down", hitAt: new Map(), touch: 0,
    };
    S.enemies.push(e);
    return e;
  }
  function waveFor(t) { return WAVES[Math.min(WAVES.length - 1, Math.floor(t / 60))]; }
  function rollWave(t) { const w = waveFor(t), tot = w.reduce((a, b) => a + b[1], 0); let r = rnd(tot); for (const [id, n] of w) { if ((r -= n) < 0) return id; } return w[0][0]; }

  function damage(e, amt, opts = {}) {
    if (e.dead) return;
    amt = Math.max(1, Math.round(amt * rnd(0.9, 1.1)));
    e.hp -= amt; e.flash = 0.1;
    if (opts.kx) { const res = e.boss ? 0.08 : e.elite ? 0.4 : 1; e.kx += opts.kx * res; e.ky += opts.ky * res; }
    if (opts.slow) { e.slow = Math.max(e.slow, opts.slow); e.slowK = opts.slowK || 0.5; }
    if (opts.stun && !e.boss) e.stun = Math.max(e.stun || 0, opts.stun);
    if (S.nums.length < 70) S.nums.push({ x: e.x + rnd(-6, 6), y: e.y - 30 * e.def.scale, v: amt, t: 0.7, big: amt >= 40 });
    if (e.hp <= 0) kill(e);
  }
  function kill(e) {
    e.dead = true; S.kills++;
    for (let i = 0; i < 5; i++) S.parts.push({ x: e.x, y: e.y - 14, vx: rnd(-60, 60), vy: rnd(-80, 10), t: rnd(0.3, 0.6), c: e.boss ? "#c33" : "#d8d2c4" });
    const xp = e.def.xp * (e.elite ? 6 : 1);
    dropGem(e.x, e.y, xp);
    const r = Math.random();
    if (e.boss || e.elite) S.pickups.push({ kind: "chest", x: e.x, y: e.y, boss: e.boss });
    else if (r < 0.035) S.pickups.push({ kind: "gold", x: e.x, y: e.y, v: Math.ceil(rnd(1, 4)) });
    else if (r < 0.041) S.pickups.push({ kind: "chicken", x: e.x, y: e.y });
    else if (r < 0.0435) S.pickups.push({ kind: "magnet", x: e.x, y: e.y });
    if (e.boss) {
      S.shake = 0.6;
      for (let i = 0; i < 12; i++) S.pickups.push({ kind: "gold", x: e.x + rnd(-50, 50), y: e.y + rnd(-50, 50), v: 5 });
      if (e.def.final) { S.lordDead = true; S.banner = { text: `${e.def.name} falls!`, t: 3 }; setTimeout(() => finish(true), 2500); }
    }
  }
  function dropGem(x, y, v) {
    if (S.gems.length > 400) { let g = S.gems[0], bd = 9e9; for (const q of S.gems) { const d = (q.x - x) ** 2 + (q.y - y) ** 2; if (d < bd) { bd = d; g = q; } } g.v += v; return; }
    S.gems.push({ x: x + rnd(-4, 4), y: y + rnd(-4, 4), v, pull: false });
  }

  // ---------- attacks ----------
  function stats(m) {
    const s = attackStats(m.atk, m.alvl);
    s.dmg *= M.dmg * (1 + heroBonus(m.level).dmg) * (m.rageUntil > S.t ? 1.6 : 1);
    if (s.area) s.area *= M.area;
    s.cd *= M.cd;
    if (PROJECTILE_ATKS.has(m.atk) && s.count) s.count += M.proj;
    return s;
  }
  function shoot(m, tx, ty, s, kind, extra = {}) {
    const a = Math.atan2(ty - m.y, tx - m.x) + (extra.spread || 0);
    S.shots.push({ kind, x: m.x, y: m.y - 16, vx: Math.cos(a) * s.speed, vy: Math.sin(a) * s.speed, dmg: s.dmg, pierce: s.pierce || 0, life: 1.6, hit: new Set(), r: kind === "fireball" ? 9 : 6, a, ...extra });
  }
  function fire(m) {
    const s = stats(m);
    m.cd = s.cd;
    const cx = m.x, cy = m.y - 14;
    switch (m.atk) {
      case "cleave": {
        const tgt = nearest(cx, cy, s.area + 50);
        const dirs = [tgt ? Math.atan2(tgt.y - cy, tgt.x - cx) : Math.atan2(m.fy, m.fx)]; if (s.back) dirs.push(dirs[0] + Math.PI);
        for (const d of dirs) S.fx.push({ kind: "arc", x: cx, y: cy, a: d, arc: s.full ? Math.PI * 2 : s.arc, r: s.area, t: 0.18, max: 0.18 });
        near(cx, cy, s.area, (e) => {
          const ea = Math.atan2(e.y - cy, e.x - cx);
          if (s.full || dirs.some((d) => Math.abs(Math.atan2(Math.sin(ea - d), Math.cos(ea - d))) < s.arc / 2 + 0.2)) damage(e, s.dmg, { kx: Math.cos(ea) * 90, ky: Math.sin(ea) * 90 });
        });
        break;
      }
      case "axes": m.orbit = s.perm ? 9e9 : s.dur; break;
      case "aura":
        near(cx, cy, s.area, (e) => damage(e, s.dmg));
        if (s.heal) for (const q of living()) if ((q.x - m.x) ** 2 + (q.y - m.y) ** 2 < s.area * s.area * 1.5) q.hp = Math.min(q.maxHp, q.hp + s.heal);
        break;
      case "flame": {
        const used = new Set();
        for (let i = 0; i < s.count; i++) {
          const pool = S.enemies.filter((e) => !e.dead && !used.has(e) && (e.x - cx) ** 2 + (e.y - cy) ** 2 < 300 * 300);
          if (!pool.length) break;
          const e = pick(pool); used.add(e);
          S.fx.push({ kind: "flame", x: e.x, y: e.y, r: s.area, t: 0.45, max: 0.45, dmg: s.dmg, struck: false });
        }
        break;
      }
      case "missile": {
        const used = new Set();
        for (let i = 0; i < s.count; i++) {
          const e = nearest(cx, cy, 380, used) || nearest(cx, cy, 380); if (!e) break; used.add(e);
          shoot(m, e.x, e.y, s, "missile", { target: e, spread: rnd(-0.6, 0.6), life: 2.2 });
        }
        break;
      }
      case "fireball": {
        for (let i = 0; i < s.count; i++) {
          const e = i === 0 ? nearest(cx, cy, 400) : pick(S.enemies.filter((q) => !q.dead && (q.x - cx) ** 2 + (q.y - cy) ** 2 < 400 * 400) || []);
          if (!e) break; shoot(m, e.x, e.y, s, "fireball", { area: s.area });
        }
        break;
      }
      case "blast": case "volley": {
        const e = nearest(cx, cy, 420); if (!e) { m.cd = 0.2; break; }
        for (let i = 0; i < s.count; i++) shoot(m, e.x, e.y, s, m.atk === "blast" ? "blast" : "arrow", { spread: (i - (s.count - 1) / 2) * 0.13 });
        break;
      }
      case "knives": {
        const e = nearest(cx, cy, 240), tx = e ? e.x : m.x + m.fx * 100, ty = e ? e.y : m.y + m.fy * 100;
        for (let i = 0; i < s.count; i++) shoot(m, tx, ty, s, "knife", { spread: (i - (s.count - 1) / 2) * 0.12 + rnd(-0.05, 0.05) });
        break;
      }
      case "flurry": {
        const pool = []; near(cx, cy, s.area, (e) => pool.push(e));
        for (let i = 0; i < s.count && pool.length; i++) {
          const e = pool.splice((Math.random() * pool.length) | 0, 1)[0], a = Math.atan2(e.y - cy, e.x - cx);
          damage(e, s.dmg, { kx: Math.cos(a) * s.knock * 2, ky: Math.sin(a) * s.knock * 2 });
          S.fx.push({ kind: "punch", x: e.x, y: e.y - 14, t: 0.15, max: 0.15 });
        }
        break;
      }
      case "thorns":
        for (let i = 0; i < s.count; i++) {
          const e = Math.random() < 0.6 ? pick(S.enemies.filter((q) => !q.dead && (q.x - cx) ** 2 + (q.y - cy) ** 2 < 200 * 200)) : null;
          const a = rnd(Math.PI * 2), d = rnd(30, 130);
          S.zones.push({ x: e ? e.x : m.x + Math.cos(a) * d, y: e ? e.y : m.y + Math.sin(a) * d, r: s.area, t: s.dur, tick: 0, tickEvery: s.tick, dmg: s.dmg });
        }
        break;
      case "wave":
        S.fx.push({ kind: "wave", x: cx, y: cy, r: s.area, t: 0.4, max: 0.4, dmg: s.dmg, knock: s.knock, hit: new Set() });
        break;
      case "maul": {
        const used = new Set();
        for (let i = 0; i < s.count; i++) {
          const e = nearest(cx, cy, s.area + 20, used); if (!e) break; used.add(e);
          const a = Math.atan2(e.y - cy, e.x - cx);
          damage(e, s.dmg, { kx: Math.cos(a) * s.knock, ky: Math.sin(a) * s.knock });
          S.fx.push({ kind: "claw", x: e.x, y: e.y - 16, t: 0.2, max: 0.2 });
        }
        if (!used.size) m.cd = 0.15;
        break;
      }
      case "engulf":
        near(m.x, m.y - 8, s.area, (e) => damage(e, s.dmg, { slow: 0.6, slowK: 0.3 }));
        break;
    }
  }

  // ---------- class powers ----------
  function powerDmg(m, base) { return base * M.dmg * (1 + heroBonus(m.level).dmg) * (1 + 0.15 * (m.alvl - 1)); }
  function crowdCenter(m, r) {
    let best = null, bn = -1;
    for (const e of S.enemies) { if (e.dead || (e.x - m.x) ** 2 + (e.y - m.y) ** 2 > 320 * 320) continue; let n = 0; near(e.x, e.y, r, () => n++); if (n > bn) { bn = n; best = e; } }
    return best;
  }
  // Auto-cast: each power waits for a moment that suits it.
  function wantsPower(m) {
    const count = (x, y, r) => { let n = 0, big = false; near(x, y, r, (e) => { n++; if (e.boss || e.elite) big = true; }); return big ? n + 8 : n; };
    const hurt = (q) => q.down || q.hp / q.maxHp < 0.35;
    const readyFor = (m.readyT = (m.readyT || 0) + 0.25);
    if (m.legend === "kaew") return m.hp / m.maxHp > 0.6 && (S.members.some((q) => q !== m && (q.down || q.hp / q.maxHp < 0.45)) || S.hp / S.maxHp < 0.6);
    if (m.legend) return count(m.x, m.y, 140) >= (readyFor > 15 ? 4 : 8);
    switch (m.cls) {
      case "fighter": return m.hp / m.maxHp < 0.5;
      case "paladin": return S.members.some(hurt);
      case "cleric": return S.members.some((q) => q.down) || S.members.filter((q) => q.hp / q.maxHp < 0.5).length >= 2 || S.hp / S.maxHp < 0.55;
      case "rogue": { const l = leader(); return count(l.x, l.y, 80) >= 10 || (l.hp / l.maxHp < 0.35 && count(l.x, l.y, 60) >= 3); }
      case "wizard": case "sorcerer": case "ranger": return count(m.x, m.y, 260) >= (readyFor > 15 ? 3 : 7);
      case "bard": return count(m.x, m.y, 220) >= (readyFor > 15 ? 5 : 10);
      default: return count(m.x, m.y, 110) >= (readyFor > 15 ? 4 : 8); // barbarian, warlock, monk, druid
    }
  }
  function usePower(m) {
    if (m.down || m.pcd > 0 || S.paused || S.over) return;
    const P = pw(m), cx = m.x, cy = m.y - 14;
    if (m.legend) say(m, LEGENDS[m.legend].say.power, 3);
    switch (m.legend || m.cls) {
      case "kaew": S.tank = m; S.tankUntil = S.t + 60; S.fx.push({ kind: "power", x: m.x, y: m.y - 10, r: 80, color: "#ffb02e", t: 0.7, max: 0.7 }); break;
      case "karna":
        near(cx, cy, 150 * M.area, (e) => { const a = Math.atan2(e.y - cy, e.x - cx); damage(e, powerDmg(m, 30), { stun: 2.5, kx: Math.cos(a) * 120, ky: Math.sin(a) * 120 }); });
        S.fx.push({ kind: "wave", x: cx, y: cy, r: 150 * M.area, t: 0.45, max: 0.45, dmg: 0, knock: 0, hit: new Set() }); S.shake = 0.35; break;
      case "glabbagool": {
        const pool = []; near(m.x, m.y, 140 * M.area, (e) => { if (!e.boss) pool.push(e); });
        pool.sort((a, b) => ((a.x - m.x) ** 2 + (a.y - m.y) ** 2) - ((b.x - m.x) ** 2 + (b.y - m.y) ** 2)).slice(0, 10).forEach((e) => {
          S.fx.push({ kind: "gulp", x: e.x, y: e.y, tx: m.x, ty: m.y, t: 0.5, max: 0.5 }); kill(e);
        });
        m.hp = Math.min(m.maxHp, m.hp + m.maxHp * 0.3); break;
      }
      case "fighter": m.hp = Math.min(m.maxHp, m.hp + m.maxHp * 0.6); m.guardUntil = S.t + 6; S.fx.push({ kind: "heal", x: m.x, y: m.y, t: 0.8, max: 0.8 }); break;
      case "barbarian": m.rageUntil = S.t + 8; S.fx.push({ kind: "power", x: m.x, y: m.y - 10, r: 60, color: "#ff5a3c", t: 0.5, max: 0.5 }); break;
      case "paladin": {
        const t = S.members.slice().sort((a, b) => (a.down ? -1 : a.hp / a.maxHp) - (b.down ? -1 : b.hp / b.maxHp))[0];
        if (t.down) { t.down = false; t.downT = 0; } t.hp = t.maxHp; S.fx.push({ kind: "heal", x: t.x, y: t.y, t: 1, max: 1 }); break;
      }
      case "cleric": for (const q of S.members) { if (q.down) { q.down = false; q.downT = 0; q.hp = 0; } q.hp = Math.min(q.maxHp, q.hp + q.maxHp * 0.35); S.fx.push({ kind: "heal", x: q.x, y: q.y, t: 1, max: 1 }); } break;
      case "wizard": {
        const e = crowdCenter(m, 90); const x = e ? e.x : cx + m.fx * 120, y = e ? e.y : cy + m.fy * 120;
        S.fx.push({ kind: "boom", x, y, r: 115 * M.area, t: 0.5, max: 0.5 }); S.shake = 0.3;
        near(x, y, 115 * M.area, (q) => { const a = Math.atan2(q.y - y, q.x - x); damage(q, powerDmg(m, 90), { kx: Math.cos(a) * 200, ky: Math.sin(a) * 200 }); });
        break;
      }
      case "sorcerer": {
        let from = { x: cx, y: cy }, hit = new Set(), pts = [[cx, cy]];
        for (let i = 0; i < 14; i++) { const e = nearest(from.x, from.y, i ? 140 : 320, hit); if (!e) break; hit.add(e); pts.push([e.x, e.y - 14]); damage(e, powerDmg(m, 55), { stun: 0.4 }); from = e; }
        S.fx.push({ kind: "bolt", pts, t: 0.35, max: 0.35 }); break;
      }
      case "warlock": S.zones.push({ x: m.x, y: m.y, r: 95 * M.area, t: 6, tick: 0, tickEvery: 0.5, dmg: powerDmg(m, 9), slowFor: 0.6, slowK: 0.25, color: "#120818", edge: "#7b3fb0", dark: true }); break;
      case "ranger": {
        const pool = S.enemies.filter((e) => !e.dead && (e.x - cx) ** 2 + (e.y - cy) ** 2 < 300 * 300).sort(() => Math.random() - 0.5).slice(0, 20);
        pool.forEach((e, i) => S.fx.push({ kind: "flame", x: e.x, y: e.y, r: 22, t: 0.45 + i * 0.03, max: 0.45 + i * 0.03, dmg: powerDmg(m, 45), struck: false }));
        break;
      }
      case "rogue": S.dashUntil = S.t + 2; S.fx.push({ kind: "power", x: m.x, y: m.y - 10, r: 50, color: "#cfd8e8", t: 0.4, max: 0.4 }); break;
      case "monk": near(cx, cy, 100 * M.area, (e) => damage(e, powerDmg(m, 25), { stun: 3 })); S.fx.push({ kind: "wave", x: cx, y: cy, r: 100 * M.area, t: 0.3, max: 0.3, dmg: 0, knock: 0, hit: new Set() }); break;
      case "druid": S.zones.push({ x: m.x, y: m.y, r: 150 * M.area, t: 4, tick: 0, tickEvery: 0.5, dmg: powerDmg(m, 6), stun: 0.6 }); break;
      case "bard": S.inspireUntil = S.t + 8; S.fx.push({ kind: "power", x: m.x, y: m.y - 10, r: 70, color: "#ffd84a", t: 0.6, max: 0.6 }); break;
    }
    m.pcd = P.cd * Math.sqrt(M.cd); m.readyT = 0; S.powerLog = S.powerLog || {}; S.powerLog[m.legend || m.cls] = (S.powerLog[m.legend || m.cls] || 0) + 1;
    S.banner = { text: `${P.icon} ${m.name}: ${P.name}!`, t: 1.4 };
    syncPowerBar(true);
  }
  // DOM bar of hero buttons: portrait, health, power cooldown.
  function buildPowerBar() {
    const bar_ = root.querySelector(".powers"); bar_.innerHTML = "";
    S.members.forEach((m, i) => {
      const P = pw(m), b = document.createElement("button"); b.className = "pw" + (m.legend ? " legend" : ""); b.title = `${P.name}: ${P.desc}`;
      b.innerHTML = `<canvas width="44" height="44"></canvas><span class="pi">${P.icon}</span><span class="pk">${i + 1}</span><i class="hpb"><b></b></i><span class="cool"></span>`;
      const c = b.querySelector("canvas").getContext("2d"); c.imageSmoothingEnabled = false;
      if (m.legend && LEGENDS[m.legend].critter) c.drawImage(m.sheet.canvas, 0, 128, 64, 64, -2, 0, 48, 48);
      else drawFrame(c, m.sheet, "down", 0, 22, 70, 1.4 / (m.sheet.scale || 1));
      b.onpointerdown = (e) => { e.stopPropagation(); e.preventDefault(); usePower(m); };
      m.btn = b; bar_.append(b);
    });
    syncPowerBar(true);
  }
  var lastSync = -1;
  function syncPowerBar(force) {
    if (!force && S.t - lastSync < 0.1) return; lastSync = S.t;
    for (const m of S.members) {
      if (!m.btn) continue;
      const P = pw(m), k = m.down ? 1 : m.pcd / (P.cd * Math.sqrt(M.cd));
      m.btn.style.setProperty("--p", k.toFixed(3));
      m.btn.classList.toggle("ready", !m.down && m.pcd <= 0); m.btn.classList.toggle("down", m.down);
      m.btn.querySelector(".hpb b").style.width = (m.down ? 0 : (100 * m.hp) / m.maxHp).toFixed(0) + "%";
    }
  }

  // ---------- level-ups ----------
  function choices() {
    const opts = [];
    for (const m of S.members) if (m.alvl < 8) opts.push({ kind: "atk", m, w: 3, icon: ATTACKS[m.atk].icon, title: `${m.name}: ${ATTACKS[m.atk].name} ${m.alvl + 1}`, desc: levelUpText(m.atk, m.alvl + 1) });
    if (S.members.length < MAX_PARTY) {
      // Your own camp heroes come first; a wandering stranger is the other option.
      const solo = S.members.length === 1, w = solo ? 1000 : S.members.length <= 2 ? 6 : 3.5;
      const h = bench2[0];
      if (h) { const cls = cleanLook(h.look).cls; opts.push({ kind: "recruit", h, cls, w, icon: "➕", title: `${h.name} joins!`, desc: `Lv ${h.level} ${CLASSES[cls].name}: ${CLASS_KIT[cls].blurb}` }); }
      // Now and then a legend of Longsaddle turns up. Never two of the same name in one party.
      const names = new Set(S.members.map((m) => m.name.trim().toLowerCase()));
      for (const [key, Lg] of Object.entries(LEGENDS)) {
        if (names.has(Lg.name.toLowerCase()) || Math.random() >= Lg.chance) continue;
        opts.push({ kind: "recruit", legend: key, cls: Lg.cls, w, icon: "⭐", title: `${Lg.name} the ${Lg.title} joins!`, desc: `${Lg.power.icon} ${Lg.power.name} ${Lg.power.desc}` });
      }
      const cls = pick(Object.keys(CLASSES).filter((c) => !S.members.some((m) => m.cls === c)));
      opts.push({ kind: "recruit", cls, w: h ? (solo ? 500 : 1.5) : w, icon: "🧭", title: `A wandering ${clsName(cls).toLowerCase()} joins!`, desc: `${CLASS_KIT[cls].blurb} (just for this run)` });
    }
    const owned = Object.keys(S.relics);
    for (const [id, r] of Object.entries(RELICS)) {
      const rank = S.relics[id] || 0;
      if (rank >= r.max || (!rank && owned.length >= 6)) continue;
      opts.push({ kind: "relic", id, w: rank ? 2.2 : 1.5, icon: r.icon, title: `${r.name}${rank ? " " + (rank + 1) : ""}`, desc: r.desc });
    }
    const out = [];
    while (out.length < 3 && opts.length) {
      const tot = opts.reduce((a, o) => a + o.w, 0); let r = rnd(tot), i = 0;
      for (; i < opts.length - 1; i++) if ((r -= opts[i].w) < 0) break;
      out.push(opts.splice(i, 1)[0]);
    }
    if (!out.length) out.push({ kind: "gold", icon: "🪙", title: "A purse of gold", desc: "+25 gold" }, { kind: "heal", icon: "🍗", title: "A hearty meal", desc: "Heal 40% HP" });
    return out;
  }
  async function apply(o) {
    if (o.kind === "atk") o.m.alvl++;
    else if (o.kind === "recruit" && o.legend) { const Lg = LEGENDS[o.legend]; await addMember({ name: Lg.name, look: Lg.look, legend: o.legend, level: Math.max(1, Math.round(S.members.reduce((a, m) => a + m.level, 0) / S.members.length)) }, true); }
    else if (o.kind === "relic") { S.relics[o.id] = (S.relics[o.id] || 0) + 1; recomputeHp(); }
    else if (o.kind === "recruit") {
      if (o.h) { bench2.splice(bench2.indexOf(o.h), 1); await addMember(o.h); }
      else await addMember({ name: pick(WANDERER_NAMES), look: randomLook(o.cls), level: Math.max(1, Math.round(S.members.reduce((a, m) => a + m.level, 0) / S.members.length) - 1) }, true);
    } else if (o.kind === "gold") S.gold += 25;
    else if (o.kind === "heal") healEach(40, 99);
  }
  async function showLevelUp() {
    if (S.bot) {
      S.paused = true;
      while (S.pendingLevels > 0) {
        const list = choices(), pri = { recruit: 0, atk: 1, relic: 2, gold: 3, heal: 3 };
        list.sort((a, b) => pri[a.kind] - pri[b.kind]);
        await apply(list[0]); S.pendingLevels--; if (S.pendingLevels > 0) S.level++;
      }
      S.paused = false; return;
    }
    S.paused = true;
    const render = () => {
      const list = choices();
      overlay.innerHTML = `<div class="card levelup"><h2>Level ${S.level}!</h2><p class="muted">Choose one</p>
        <div class="choices">${list.map((o, i) => `<button class="choice" data-i="${i}"><span class="ci">${o.icon}</span><span><b>${esc(o.title)}</b><small>${esc(o.desc)}</small></span></button>`).join("")}</div>
        ${S.rerolls ? `<button class="btn small reroll">🎲 Reroll (${S.rerolls})</button>` : ""}</div>`;
      overlay.classList.remove("hidden");
      overlay.querySelectorAll(".choice").forEach((b) => b.onclick = async () => {
        overlay.querySelectorAll("button").forEach((x) => x.disabled = true);
        await apply(list[+b.dataset.i]);
        S.pendingLevels--;
        if (S.pendingLevels > 0) { S.level++; render(); } else { overlay.classList.add("hidden"); S.paused = false; last = performance.now(); }
      });
      const rr = overlay.querySelector(".reroll"); if (rr) rr.onclick = () => { S.rerolls--; render(); };
    };
    render();
  }
  async function openChest(boss) {
    const n = boss ? 3 : Math.random() < 0.25 ? 3 : 1;
    const got = [];
    for (let i = 0; i < n; i++) { const c = choices().filter((o) => o.kind !== "recruit"); const o = c[0] || { kind: "gold", title: "+25 gold" }; await apply(o); got.push(o.title); }
    const gold = Math.round(rnd(10, 25) * (boss ? 3 : 1) * M.gold); S.gold += gold;
    S.banner = { text: `🎁 ${got.join(" · ")} · +${gold} gold`, t: 3.5 };
  }

  // ---------- pause / end ----------
  let resolveRun; const done = new Promise((r) => resolveRun = r);
  function togglePause() {
    if (S.over || S.pendingLevels > 0) return;
    S.paused = !S.paused;
    if (S.paused) {
      const party = S.members.map((m) => `<li>${esc(m.name)}: ${ATTACKS[m.atk].icon} ${ATTACKS[m.atk].name} <b>${m.alvl}</b></li>`).join("");
      const rel = Object.entries(S.relics).map(([id, n]) => `<li>${RELICS[id].icon} ${RELICS[id].name} <b>${n}</b></li>`).join("") || "<li class='muted'>None yet</li>";
      overlay.innerHTML = `<div class="card paused"><h2>Paused</h2><div class="cols"><div><h3>Party</h3><ul>${party}</ul></div><div><h3>Relics</h3><ul>${rel}</ul></div></div>
        <h3>Formation</h3><div class="forms">${FORMATION_ORDER.map((f) => `<button class="chip ${S.formation === f ? "on" : ""}" data-f="${f}">${FORMATIONS[f].icon} ${FORMATIONS[f].name}</button>`).join("")}</div>
        <p class="small muted form-desc">${FORMATIONS[S.formation].desc}</p>
        <button class="btn resume">Resume</button> <button class="btn ghost quit">Retreat to camp</button></div>`;
      overlay.classList.remove("hidden");
      overlay.querySelector(".resume").onclick = togglePause;
      overlay.querySelectorAll("[data-f]").forEach((b) => b.onclick = () => { setFormation(b.dataset.f); overlay.querySelectorAll("[data-f]").forEach((c) => c.classList.toggle("on", c === b)); overlay.querySelector(".form-desc").textContent = FORMATIONS[b.dataset.f].desc; });
      overlay.querySelector(".quit").onclick = () => { if (confirm("Retreat? You keep the gold and experience earned so far.")) finish(false, true); };
    } else { overlay.classList.add("hidden"); last = performance.now(); }
  }
  root.querySelector(".run-pause").onclick = togglePause;
  const nextFormation = () => setFormation(FORMATION_ORDER[(FORMATION_ORDER.indexOf(S.formation) + 1) % FORMATION_ORDER.length]);
  root.querySelector(".run-form").onclick = nextFormation;
  root.querySelector(".run-form").textContent = FORMATIONS[S.formation].icon;
  function finish(victory, quit = false) {
    if (S.over) return;
    S.over = true; S.victory = victory;
    cleanup();
    resolveRun({
      victory, quit, chapter: CH.id, seconds: Math.floor(S.t), kills: S.kills, gold: Math.round(S.gold), xp: Math.round(S.xpTotal), level: S.level,
      heroIds: S.members.filter((m) => m.id).map((m) => m.id),
      party: S.members.map((m) => ({ name: m.name, cls: m.cls, legend: m.legend, alvl: m.alvl, temp: !m.id })),
    });
  }
  function cleanup() {
    cancelAnimationFrame(raf);
    window.removeEventListener("keydown", onKey); window.removeEventListener("keyup", onKey);
    window.removeEventListener("resize", resize); window.removeEventListener("blur", blur);
    document.removeEventListener("visibilitychange", vis);
  }

  // ---------- update ----------
  function update(dt) {
    S.t += dt;
    const lead = leader();
    // movement and the formation
    const [ix, iy] = inputVec();
    if (ix || iy) {
      const spd = M.speed * (S.dashUntil > S.t ? 2 : 1);
      lead.x += ix * spd * dt; lead.y += iy * spd * dt;
      const d = Math.hypot(ix, iy); lead.fx = ix / d; lead.fy = iy / d;
      const last = S.trail[0];
      if (!last || Math.hypot(last.x - lead.x, last.y - lead.y) > 3) S.trail.unshift({ x: lead.x, y: lead.y });
      if (S.trail.length > 400) S.trail.length = 400;
      const want = Math.atan2(lead.fy, lead.fx), da = Math.atan2(Math.sin(want - S.fa), Math.cos(want - S.fa));
      S.fa += clamp(da, -3.5 * dt, 3.5 * dt);
    }
    const moving = !!(ix || iy);
    const followers = living().filter((m) => m !== lead).sort((a, b) => CLASS_KIT[b.cls].hp - CLASS_KIT[a.cls].hp || a.uid - b.uid);
    const F = FORMATIONS[S.formation], fx = Math.cos(S.fa), fy = Math.sin(S.fa);
    for (const m of S.members) {
      if (m.say && (m.say.t -= dt) <= 0) m.say = null;
      if (m.down) { m.downT -= dt; m.moving = false; m.frame = 0; if (m.downT <= 0) { m.down = false; m.hp = m.maxHp * 0.35; S.banner = { text: `${m.name} is back on their feet!`, t: 1.5 }; } continue; }
      const i = followers.indexOf(m) + 1;
      if (m !== lead) {
        let tx, ty;
        if (F.slots) { const [sx, sf] = F.slots[i] || [0, -SPACING * i]; tx = lead.x + fx * sf - fy * sx; ty = lead.y + fy * sf + fx * sx; }
        else {
          let want = i * SPACING, acc = 0, px = lead.x, py = lead.y; tx = px; ty = py;
          for (const p of S.trail) { const seg = Math.hypot(p.x - px, p.y - py); if (acc + seg >= want) { const k = (want - acc) / (seg || 1); tx = px + (p.x - px) * k; ty = py + (p.y - py) * k; break; } acc += seg; px = p.x; py = p.y; tx = px; ty = py; }
        }
        const dx = tx - m.x, dy = ty - m.y, dd = Math.hypot(dx, dy);
        if (dd > 0.5) { const step = Math.min(dd, Math.max(M.speed * 1.5 * dt, dd * 0.2)); m.x += (dx / dd) * step; m.y += (dy / dd) * step; if (dd > 3) { m.fx = dx / dd; m.fy = dy / dd; } else { m.fx = lead.fx; m.fy = lead.fy; } m.moving = dd > 2; } else { m.moving = false; m.fx = lead.fx; m.fy = lead.fy; }
      } else m.moving = moving;
      m.hurt = Math.max(0, m.hurt - dt);
      m.hp = Math.min(m.maxHp, m.hp + M.regen * dt);
      m.dir = Math.abs(m.fx) > Math.abs(m.fy) ? (m.fx > 0 ? "right" : "left") : (m.fy > 0 ? "down" : "up");
      m.frame = m.moving ? (m.frame + dt * 10) % 8 : 0;
      // attacks
      m.cd -= dt * (S.inspireUntil > S.t ? 1.5 : 1);
      m.pcd = Math.max(0, m.pcd - dt);
      if (m.rageUntil > S.t && m.atk === "axes") m.orbit = Math.max(m.orbit, 0.2);
      if (m.pcd <= 0 && (m.autoT = (m.autoT || 0) - dt) <= 0) { m.autoT = 0.25; if (wantsPower(m)) usePower(m); }
      if (m.cd <= 0) fire(m);
      if (m.orbit > 0) {
        m.orbit -= dt; m.orbitA += dt * 4.2;
        const s = stats(m);
        for (let k = 0; k < s.count; k++) {
          const a = m.orbitA + (k / s.count) * Math.PI * 2, ax = m.x + Math.cos(a) * s.area, ay = m.y - 14 + Math.sin(a) * s.area * 0.8;
          near(ax, ay, 14, (e) => { const key = m.uid; if ((e.hitAt.get(key) || 0) <= S.t) { e.hitAt.set(key, S.t + s.hitcd); damage(e, s.dmg, { kx: Math.cos(a) * 60, ky: Math.sin(a) * 60 }); } });
        }
      }
      if (m.atk === "flame") { m.healT -= dt; if (m.healT <= 0) { const s = stats(m); m.healT = s.healcd; healEach(s.heal * 2, 5); for (const q of living()) S.fx.push({ kind: "heal", x: q.x, y: q.y, t: 0.6, max: 0.6 }); } }
    }
    totals();

    // spawning
    const R = viewR();
    if (!S.lordDead) {
      S.nextSpawn -= dt * spawnRate(S.t) * (CH.spawn || 1);
      const live = S.enemies.length;
      while (S.nextSpawn <= 0) { S.nextSpawn += 1; if (live < maxMonsters) spawn(rollWave(S.t)); }
      // From minute 4, the horde surrounds the party every minute: no parking in one spot.
      if (S.t >= S.nextRing && S.t < RUN_SECONDS - 10) {
        S.nextRing += 60;
        const n = Math.round(14 + S.t / 20 + CH.id * 2), R0 = viewR() * 0.8, a0 = rnd(6);
        for (let i = 0; i < n; i++) spawn(rollWave(S.t), { angle: a0 + (i / n) * Math.PI * 2, radius: R0 });
        S.banner = { text: "⚠️ They're surrounding you!", t: 2 };
      }
      if (S.t >= S.nextElite && S.t < RUN_SECONDS) { S.nextElite += 75; spawn(rollWave(S.t), { elite: true }); S.banner = { text: "An elite approaches!", t: 2 }; }
      const b = BOSSES[S.bossIdx];
      if (b && S.t >= b.at) { S.bossIdx++; spawn(b.id); S.banner = { text: `${MONSTERS[b.id].name} has arrived!`, t: 3 }; S.shake = 0.5; if (b.escort) for (let i = 0; i < 24; i++) spawn(b.escort, { angle: (i / 24) * Math.PI * 2 }); }
    }

    // enemies
    buildGrid();
    for (const e of S.enemies) {
      if (e.dead) continue;
      let tgt = lead, bd = 9e9;
      for (const m of S.members) { if (m.down) continue; const d = (m.x - e.x) ** 2 + (m.y - e.y) ** 2; if (d < bd) { bd = d; tgt = m; } }
      const dx = tgt.x - e.x, dy = tgt.y - e.y, d = Math.sqrt(bd) || 1;
      if (e.def.regen && e.hp < e.maxHp) e.hp = Math.min(e.maxHp, e.hp + e.maxHp * e.def.regen * dt);
      if (e.def.breath && (e.breathT -= dt) <= 0 && d < 300) {
        e.breathT = rnd(4.5, 6);
        const ba = Math.atan2(dy, dx); // starts at the dragon's head end, not its feet
        S.fx.push({ kind: "breath", x: e.x + Math.cos(ba) * 50, y: e.y - 10 + Math.sin(ba) * 25, a: ba, len: 250, arc: 0.6, t: 1.6, max: 1.6, warn: 1.0, dmg: e.dmg * 1.3, struck: false });
        S.banner = { text: "🔥 Scorchgullet breathes deep… MOVE!", t: 1.2 };
      }
      if (d > R * 2.2 && !e.boss) { const a = Math.atan2(lead.y - e.y, lead.x - e.x) + rnd(-0.5, 0.5); e.x = lead.x + Math.cos(a) * (R + 20); e.y = lead.y + Math.sin(a) * (R + 20); continue; }
      e.stun -= dt;
      const sp = e.stun > 0 ? 0 : e.speed * (e.slow > 0 ? (e.slowK || 0.5) : 1);
      let vx = (dx / d) * sp, vy = (dy / d) * sp;
      // separation
      let sx = 0, sy = 0, n = 0;
      near(e.x, e.y, e.r, (o) => { if (o === e || n > 5) return; const ox = e.x - o.x, oy = e.y - o.y, od = Math.hypot(ox, oy) || 0.1; const push = (e.r + o.r - od) / (e.r + o.r); if (push > 0) { sx += (ox / od) * push; sy += (oy / od) * push; n++; } });
      vx += sx * 60; vy += sy * 60;
      e.x += (vx + e.kx) * dt; e.y += (vy + e.ky) * dt;
      e.kx *= Math.pow(0.002, dt); e.ky *= Math.pow(0.002, dt);
      e.slow -= dt; e.flash -= dt; e.touch -= dt;
      e.dir = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? "right" : "left") : (dy > 0 ? "down" : "up");
      e.frame = (e.frame + dt * 8 * (sp / 60)) % 8;
      if (d < e.r + 10 && e.touch <= 0) {
        e.touch = 1.0;
        const dmg = Math.max(1, e.dmg - M.armor);
        if (!e.boss) { e.kx -= (dx / d) * 140; e.ky -= (dy / d) * 140; }
        if (S.dashUntil > S.t) continue;
        hurtHero(tgt, dmg); if (S.over) return;
      }
    }
    // shots
    for (const p of S.shots) {
      if (p.target) {
        if (p.target.dead) p.target = nearest(p.x, p.y, 300);
        if (p.target) { const a = Math.atan2(p.target.y - 14 - p.y, p.target.x - p.x), cur = Math.atan2(p.vy, p.vx); let da = Math.atan2(Math.sin(a - cur), Math.cos(a - cur)); const na = cur + clamp(da, -7 * dt, 7 * dt), sp = Math.hypot(p.vx, p.vy); p.vx = Math.cos(na) * sp; p.vy = Math.sin(na) * sp; }
      }
      p.x += p.vx * dt; p.y += p.vy * dt; p.life -= dt; p.a = Math.atan2(p.vy, p.vx);
      near(p.x, p.y + 14, p.r, (e) => {
        if (p.life <= 0 || p.hit.has(e)) return;
        p.hit.add(e);
        if (p.kind === "fireball") { explode(p); p.life = 0; return; }
        damage(e, p.dmg, { kx: (p.vx / 400) * 40, ky: (p.vy / 400) * 40 });
        if (p.pierce-- <= 0) p.life = 0;
      });
      if (p.life <= 0 && p.kind === "fireball" && !p.boom) explode(p);
    }
    S.shots = S.shots.filter((p) => p.life > 0);
    function explode(p) {
      if (p.boom) return; p.boom = true;
      S.fx.push({ kind: "boom", x: p.x, y: p.y, r: p.area, t: 0.3, max: 0.3 });
      near(p.x, p.y + 14, p.area, (e) => damage(e, p.dmg));
    }
    // effects
    for (const f of S.fx) {
      f.t -= dt;
      if (f.kind === "flame" && !f.struck && f.t < 0.25) { f.struck = true; near(f.x, f.y, f.r, (e) => damage(e, f.dmg)); }
      if (f.kind === "breath" && !f.struck && f.max - f.t >= f.warn) {
        f.struck = true; S.shake = 0.4;
        for (const m of living()) {
          const dx = m.x - f.x, dy = m.y - 10 - f.y, d = Math.hypot(dx, dy), da = Math.atan2(Math.sin(Math.atan2(dy, dx) - f.a), Math.cos(Math.atan2(dy, dx) - f.a));
          if (d < f.len && Math.abs(da) < f.arc / 2) { hurtHero(m, f.dmg); if (S.over) return; }
        }
      }
      if (f.kind === "wave") { const r = f.r * (1 - f.t / f.max); near(f.x, f.y, r, (e) => { if (f.hit.has(e)) return; f.hit.add(e); const a = Math.atan2(e.y - f.y, e.x - f.x); damage(e, f.dmg, { kx: Math.cos(a) * f.knock * 3, ky: Math.sin(a) * f.knock * 3 }); }); }
    }
    S.fx = S.fx.filter((f) => f.t > 0);
    for (const z of S.zones) {
      z.t -= dt; z.tick -= dt;
      if (z.tick <= 0) { z.tick = z.tickEvery; near(z.x, z.y, z.r, (e) => damage(e, z.dmg, { slow: z.slowFor || 0.6, slowK: z.slowK, stun: z.stun })); }
    }
    S.zones = S.zones.filter((z) => z.t > 0);
    S.enemies = S.enemies.filter((e) => !e.dead);

    // gems and pickups
    const mag = M.magnet;
    for (const g of S.gems) {
      const dx = lead.x - g.x, dy = lead.y - 10 - g.y, d = Math.hypot(dx, dy);
      if (d < mag || g.pull) { g.pull = true; const sp = 260 + (g.sp = (g.sp || 0) + dt * 500); g.x += (dx / d) * Math.min(d, sp * dt); g.y += (dy / d) * Math.min(d, sp * dt); }
      if (d < 14) { g.got = true; gainXp(g.v); }
    }
    S.gems = S.gems.filter((g) => !g.got);
    for (const p of S.pickups) {
      const dx = lead.x - p.x, dy = lead.y - 10 - p.y, d = Math.hypot(dx, dy);
      if (d < mag * 0.7) { p.x += (dx / d) * Math.min(d, 300 * dt); p.y += (dy / d) * Math.min(d, 300 * dt); }
      if (d < 16) {
        p.got = true;
        if (p.kind === "gold") S.gold += p.v * M.gold;
        else if (p.kind === "chicken") { healEach(30, 99); for (const q of living()) S.fx.push({ kind: "heal", x: q.x, y: q.y, t: 0.6, max: 0.6 }); }
        else if (p.kind === "magnet") S.gems.forEach((g) => g.pull = true);
        else if (p.kind === "chest") openChest(p.boss);
      }
    }
    S.pickups = S.pickups.filter((p) => !p.got);
    // floaty bits
    for (const n of S.nums) { n.t -= dt; n.y -= 30 * dt; }
    S.nums = S.nums.filter((n) => n.t > 0);
    for (const p of S.parts) { p.t -= dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 200 * dt; }
    S.parts = S.parts.filter((p) => p.t > 0);
    if (S.banner) { S.banner.t -= dt; if (S.banner.t <= 0) S.banner = null; }
    S.shake = Math.max(0, S.shake - dt); S.hurt = Math.max(0, (S.hurt || 0) - dt);
    drainXp(dt);
    if (S.pendingLevels > 0 && !S.paused) showLevelUp();
  }
  // All damage to heroes goes through here, so Kaew can take it.
  function hurtHero(tgt, dmg) {
    if (S.tankUntil > S.t && S.tank && !S.tank.down) { tgt = S.tank; dmg *= 0.6; }
    tgt.hp -= dmg * (tgt.guardUntil > S.t || tgt.rageUntil > S.t ? 0.5 : 1); tgt.hurt = 0.2; if (tgt === leader()) S.hurt = 0.25;
    if (tgt.hp <= 0) knockDown(tgt);
  }
  // XP goes into a bank that pays out at most about one level every 2s, so big pickups don't flood level-ups.
  function gainXp(v) { v *= M.xp; S.xpBank = (S.xpBank || 0) + v; S.xpTotal += v; }
  function drainXp(dt) {
    if (!S.xpBank || S.pendingLevels > 0) return;
    const move = Math.min(S.xpBank, Math.max(S.xpNeed * 0.45 * dt, 4 * dt));
    S.xpBank -= move; addXp(move);
  }
  function addXp(v) {
    S.xp += v;
    while (S.xp >= S.xpNeed) {
      S.xp -= S.xpNeed;
      if (S.pendingLevels === 0) S.level++;
      S.pendingLevels++;
      S.xpNeed = xpForLevel(S.level + S.pendingLevels - 1);
    }
  }

  // ---------- draw ----------
  let groundPat = null;
  function makeGround() {
    const g = tileImg("grass"); if (!g) return null;
    const c = document.createElement("canvas"); c.width = c.height = 32 * 8;
    const x = c.getContext("2d");
    if (CH.ground) x.filter = CH.ground; // each chapter recolors the grass: swamp, ash, night
    for (let i = 0; i < 8; i++) for (let j = 0; j < 8; j++) x.drawImage(g, Math.floor(hashf(i, j) * 3) * 32, 5 * 32, 32, 32, i * 32, j * 32, 32, 32);
    return ctx.createPattern(c, "repeat");
  }
  function draw() {
    const lead = leader();
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.imageSmoothingEnabled = false;
    let camX = lead.x, camY = lead.y - 20;
    if (S.shake > 0) { camX += rnd(-4, 4); camY += rnd(-4, 4); }
    ctx.save();
    ctx.translate(W / 2, H / 2); ctx.scale(zoom, zoom); ctx.translate(-camX, -camY);
    const vw = W / 2 / zoom, vh = H / 2 / zoom;
    // ground
    if (!groundPat) groundPat = makeGround();
    ctx.fillStyle = groundPat || "#4a7a3a"; ctx.fillRect(camX - vw - 2, camY - vh - 2, vw * 2 + 4, vh * 2 + 4);
    const D = 96;
    for (let gx = Math.floor((camX - vw) / D) - 1; gx <= Math.floor((camX + vw) / D) + 1; gx++) for (let gy = Math.floor((camY - vh) / D) - 1; gy <= Math.floor((camY + vh) / D) + 2; gy++) {
      const h = hashf(gx, gy, 3); if (h > 0.45) continue;
      drawProp(ctx, DECO[Math.floor(hashf(gx, gy, 5) * DECO.length)], gx * D + hashf(gx, gy, 9) * D, gy * D + hashf(gx, gy, 11) * D);
    }
    // zones
    for (const z of S.zones) { ctx.globalAlpha = Math.min(1, z.t * 2) * 0.55; ctx.fillStyle = z.color || "#2d6a1f"; ctx.beginPath(); ctx.ellipse(z.x, z.y, z.r, z.r * 0.7, 0, 0, 7); ctx.fill(); ctx.strokeStyle = z.edge || "#8bd16a"; ctx.lineWidth = 2; ctx.stroke(); ctx.globalAlpha = 1;
      if (z.dark) continue;
      for (let k = 0; k < 6; k++) { const a = k * 1.05 + z.x, rr = z.r * 0.6; ctx.fillStyle = "#a7e07a"; ctx.fillRect(z.x + Math.cos(a) * rr - 1, z.y + Math.sin(a) * rr * 0.7 - 5, 2, 6); } }
    // auras
    for (const m of S.members) if (m.atk === "aura") { const s = stats(m); ctx.globalAlpha = 0.18 + 0.06 * Math.sin(S.t * 5); ctx.fillStyle = "#ffe27a"; ctx.beginPath(); ctx.ellipse(m.x, m.y - 6, s.area, s.area * 0.75, 0, 0, 7); ctx.fill(); ctx.globalAlpha = 1; }
    // gems and pickups
    for (const g of S.gems) { const c = g.v >= 25 ? "#e5484d" : g.v >= 5 ? "#3fbf6f" : "#4da3ff"; const s = g.v >= 25 ? 6 : g.v >= 5 ? 5 : 4; ctx.fillStyle = c; ctx.beginPath(); ctx.moveTo(g.x, g.y - s); ctx.lineTo(g.x + s * 0.7, g.y); ctx.lineTo(g.x, g.y + s); ctx.lineTo(g.x - s * 0.7, g.y); ctx.fill(); ctx.fillStyle = "rgba(255,255,255,.7)"; ctx.fillRect(g.x - 1, g.y - s * 0.5, 1.5, 2); }
    const PICK = { gold: "🪙", chicken: "🍗", magnet: "📜", chest: "🎁" };
    for (const p of S.pickups) {
      const bob = Math.sin(S.t * 4 + p.x) * 2;
      if (p.kind === "gold") { drawCoin(p.x, p.y + bob, S.t * 5 + p.x * 0.1); continue; }
      const im = emoji(PICK[p.kind], p.kind === "chest" ? 22 : 14); ctx.drawImage(im, p.x - im.width / 2, p.y - im.height / 2 + bob);
    }
    // sprites, y-sorted
    const list = [...S.enemies, ...S.members].sort((a, b) => a.y - b.y);
    for (const o of list) {
      const isE = !!o.def, sc = (o.sheet.scale || 1) * (o.zoom || 1);
      ctx.fillStyle = "rgba(0,0,0,.28)"; ctx.beginPath(); ctx.ellipse(o.x, o.y, 11 * sc, 4 * sc, 0, 0, 7); ctx.fill();
      if (isE && (o.elite || o.boss)) { ctx.strokeStyle = o.boss ? "#e5484d" : "#f5c542"; ctx.lineWidth = 2; ctx.beginPath(); ctx.ellipse(o.x, o.y, 14 * sc, 5 * sc, 0, 0, 7); ctx.stroke(); }
      const sheet = (isE && o.flash > 0) || (!isE && o.hurt > 0.1) ? flashOf(o.sheet) : o.sheet;
      if (!isE && o.down) ctx.globalAlpha = 0.4;
      drawFrame(ctx, sheet, o.dir, isE ? Math.floor(o.frame) + 1 : (o.moving ? Math.floor(o.frame) + 1 : 0), o.x, o.y, o.zoom || 1);
      ctx.globalAlpha = 1;
      if (!isE) {
        const y = o.y - 54 * sc;
        if (o.down) { ctx.font = "bold 10px system-ui, sans-serif"; ctx.textAlign = "center"; ctx.fillStyle = "#fff"; ctx.fillText(`💤 ${Math.ceil(o.downT)}`, o.x, y); }
        else if (o.hp < o.maxHp) { ctx.fillStyle = "#200"; ctx.fillRect(o.x - 12, y, 24, 3); ctx.fillStyle = o.hp / o.maxHp < 0.3 ? "#e5484d" : "#3fbf6f"; ctx.fillRect(o.x - 12, y, (24 * o.hp) / o.maxHp, 3); }
      }
      if (isE && o.stun > 0) { const im = emoji("💫", 12); ctx.drawImage(im, o.x - im.width / 2, o.y - 62 * sc); }
      if (!isE && (o.guardUntil > S.t || o.rageUntil > S.t)) { ctx.strokeStyle = o.rageUntil > S.t ? "#ff5a3c" : "#9fd3ff"; ctx.lineWidth = 2; ctx.beginPath(); ctx.ellipse(o.x, o.y - 20 * sc, 16 * sc, 26 * sc, 0, 0, 7); ctx.stroke(); }
      if (isE && (o.boss || o.elite) && o.hp < o.maxHp) { const w = o.boss ? 60 : 34, y = o.y - 64 * sc - 4; ctx.fillStyle = "#200"; ctx.fillRect(o.x - w / 2, y, w, 4); ctx.fillStyle = "#e5484d"; ctx.fillRect(o.x - w / 2, y, (w * o.hp) / o.maxHp, 4); }
    }
    // Kaew's "I can take it": a golden tether from everyone to him
    if (S.tankUntil > S.t && S.tank && !S.tank.down) {
      ctx.globalAlpha = 0.45 + 0.15 * Math.sin(S.t * 6); ctx.strokeStyle = "#ffb02e"; ctx.lineWidth = 2;
      for (const m of living()) if (m !== S.tank) { ctx.beginPath(); ctx.moveTo(m.x, m.y - 20); ctx.lineTo(S.tank.x, S.tank.y - 20); ctx.stroke(); }
      ctx.beginPath(); ctx.ellipse(S.tank.x, S.tank.y - 22, 18, 28, 0, 0, 7); ctx.stroke(); ctx.globalAlpha = 1;
    }
    // orbiting axes
    for (const m of S.members) if (m.orbit > 0) { const s = stats(m); for (let k = 0; k < s.count; k++) { const a = m.orbitA + (k / s.count) * Math.PI * 2; const im = emoji("🪓", 16); ctx.save(); ctx.translate(m.x + Math.cos(a) * s.area, m.y - 14 + Math.sin(a) * s.area * 0.8); ctx.rotate(S.t * 12); ctx.drawImage(im, -im.width / 2, -im.height / 2); ctx.restore(); } }
    // shots
    for (const p of S.shots) {
      ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.a);
      if (p.kind === "missile") { ctx.fillStyle = "#9fd3ff"; ctx.beginPath(); ctx.arc(0, 0, 4, 0, 7); ctx.fill(); ctx.fillStyle = "rgba(120,180,255,.4)"; ctx.fillRect(-12, -2, 10, 4); }
      else if (p.kind === "fireball") { ctx.fillStyle = "#ff7a1a"; ctx.beginPath(); ctx.arc(0, 0, 7, 0, 7); ctx.fill(); ctx.fillStyle = "#ffd36b"; ctx.beginPath(); ctx.arc(1, 0, 3.5, 0, 7); ctx.fill(); }
      else if (p.kind === "blast") { ctx.fillStyle = "#b25cff"; ctx.fillRect(-10, -3, 20, 6); ctx.fillStyle = "#f0d8ff"; ctx.fillRect(-6, -1, 12, 2); }
      else if (p.kind === "arrow") { ctx.fillStyle = "#6b4a2b"; ctx.fillRect(-9, -1, 16, 2); ctx.fillStyle = "#ccc"; ctx.fillRect(6, -2, 4, 4); ctx.fillStyle = "#eee"; ctx.fillRect(-10, -2, 3, 4); }
      else { ctx.fillStyle = "#ddd"; ctx.fillRect(-5, -1.5, 10, 3); ctx.fillStyle = "#553"; ctx.fillRect(-7, -1.5, 3, 3); }
      ctx.restore();
    }
    // effects
    for (const f of S.fx) {
      const k = f.t / f.max;
      if (f.kind === "arc") { ctx.globalAlpha = k; ctx.strokeStyle = "#fff"; ctx.lineWidth = 6 * k + 2; ctx.beginPath(); ctx.arc(f.x, f.y, f.r * (1.1 - k * 0.3), f.a - f.arc / 2, f.a + f.arc / 2); ctx.stroke(); ctx.globalAlpha = 1; }
      else if (f.kind === "flame") { ctx.globalAlpha = Math.min(1, k * 2); ctx.fillStyle = f.struck ? "#ffcf4a" : "rgba(255,240,180,.5)"; const w = f.struck ? f.r : 6; ctx.fillRect(f.x - w / 2, f.y - 120, w, 120); ctx.beginPath(); ctx.ellipse(f.x, f.y, f.r, f.r * 0.6, 0, 0, 7); ctx.fill(); ctx.globalAlpha = 1; }
      else if (f.kind === "boom") { ctx.globalAlpha = k; ctx.fillStyle = "#ff8a2a"; ctx.beginPath(); ctx.arc(f.x, f.y, f.r * (1.2 - k * 0.5), 0, 7); ctx.fill(); ctx.globalAlpha = 1; }
      else if (f.kind === "wave") { const r = f.r * (1 - k); ctx.globalAlpha = k; ctx.strokeStyle = "#cfe8ff"; ctx.lineWidth = 5; ctx.beginPath(); ctx.ellipse(f.x, f.y, r, r * 0.75, 0, 0, 7); ctx.stroke(); ctx.globalAlpha = 1; }
      else if (f.kind === "bolt") { ctx.globalAlpha = k; ctx.strokeStyle = "#cfe9ff"; ctx.lineWidth = 3; ctx.beginPath(); f.pts.forEach(([x, y], i) => { const jx = i ? rnd(-4, 4) : 0; i ? ctx.lineTo(x + jx, y + jx) : ctx.moveTo(x, y); }); ctx.stroke(); ctx.strokeStyle = "#fff"; ctx.lineWidth = 1; ctx.stroke(); ctx.globalAlpha = 1; }
      else if (f.kind === "power") { ctx.globalAlpha = k; ctx.strokeStyle = f.color; ctx.lineWidth = 4; ctx.beginPath(); ctx.ellipse(f.x, f.y, f.r * (1.2 - k * 0.6), f.r * 0.75 * (1.2 - k * 0.6), 0, 0, 7); ctx.stroke(); ctx.globalAlpha = 1; }
      else if (f.kind === "punch") { ctx.globalAlpha = k; ctx.fillStyle = "#fff"; ctx.beginPath(); ctx.arc(f.x, f.y, 10 * (1.5 - k), 0, 7); ctx.fill(); ctx.globalAlpha = 1; }
      else if (f.kind === "breath") {
        const fire = f.max - f.t >= f.warn, len = fire ? f.len : f.len * Math.min(1, (f.max - f.t) / f.warn);
        ctx.globalAlpha = fire ? Math.min(1, f.t * 2) * 0.85 : 0.25 + 0.15 * Math.sin(S.t * 30);
        ctx.fillStyle = fire ? "#ff6a1a" : "#ff2a2a";
        ctx.beginPath(); ctx.moveTo(f.x, f.y); ctx.arc(f.x, f.y, len, f.a - f.arc / 2, f.a + f.arc / 2); ctx.closePath(); ctx.fill();
        if (fire) { ctx.fillStyle = "#ffd36b"; ctx.beginPath(); ctx.moveTo(f.x, f.y); ctx.arc(f.x, f.y, len * 0.7, f.a - f.arc / 4, f.a + f.arc / 4); ctx.closePath(); ctx.fill(); }
        ctx.globalAlpha = 1;
      }
      else if (f.kind === "claw") { ctx.globalAlpha = k; ctx.strokeStyle = "#fff"; ctx.lineWidth = 2; for (let i = -1; i <= 1; i++) { ctx.beginPath(); ctx.moveTo(f.x - 8 + i * 5, f.y - 8); ctx.lineTo(f.x + 6 + i * 5, f.y + 8); ctx.stroke(); } ctx.globalAlpha = 1; }
      else if (f.kind === "gulp") { const q = 1 - k; ctx.globalAlpha = k; ctx.fillStyle = "#7be07f"; ctx.beginPath(); ctx.arc(f.x + (f.tx - f.x) * q, f.y - 10 + (f.ty - f.y) * q, 8 * k + 2, 0, 7); ctx.fill(); ctx.globalAlpha = 1; }
      else if (f.kind === "heal") { ctx.globalAlpha = k; ctx.fillStyle = "#7dffa0"; for (let i = 0; i < 4; i++) { const im = emoji("✚", 10); ctx.drawImage(im, f.x - 20 + i * 12, f.y - 40 - (1 - k) * 30 - (i % 2) * 8); } ctx.globalAlpha = 1; }
    }
    for (const p of S.parts) { ctx.globalAlpha = Math.min(1, p.t * 3); ctx.fillStyle = p.c; ctx.fillRect(p.x - 1.5, p.y - 1.5, 3, 3); }
    ctx.globalAlpha = 1;
    ctx.font = "bold 11px system-ui, sans-serif"; ctx.textAlign = "center";
    for (const n of S.nums) { ctx.globalAlpha = Math.min(1, n.t * 2.5); ctx.fillStyle = "#000"; ctx.fillText(n.v, n.x + 1, n.y + 1); ctx.fillStyle = n.big ? "#ffd84a" : "#fff"; ctx.fillText(n.v, n.x, n.y); }
    ctx.globalAlpha = 1;
    // speech bubbles, drawn last so they sit above everything
    ctx.font = "bold 10px system-ui, sans-serif"; ctx.textAlign = "center";
    const placed = [];
    for (const m of S.members) {
      if (!m.say) continue;
      const sc = m.sheet.scale || 1, bx = m.x, tw = Math.min(170, ctx.measureText(m.say.text).width) + 12;
      let by = m.y - 62 * sc - 10;
      // stack bubbles that would overlap
      for (let k = 0; k < 6 && placed.some((q) => Math.abs(q.x - bx) < (q.w + tw) / 2 && Math.abs(q.y - by) < 22); k++) by -= 22;
      placed.push({ x: bx, y: by, w: tw });
      ctx.globalAlpha = Math.min(1, m.say.t * 3);
      ctx.fillStyle = "#fffdf4"; ctx.strokeStyle = "#2a1a0a"; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.roundRect(bx - tw / 2, by - 15, tw, 18, 6); ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(bx - 4, by + 3); ctx.lineTo(bx, by + 9); ctx.lineTo(bx + 4, by + 3); ctx.fill();
      ctx.fillStyle = "#2a1a0a"; ctx.fillText(m.say.text, bx, by - 2, 170); ctx.globalAlpha = 1;
    }
    ctx.restore();
    if (CH.tint) { ctx.fillStyle = CH.tint; ctx.fillRect(0, 0, W, H); }
    // hurt vignette
    if (S.hurt > 0) { ctx.fillStyle = `rgba(200,0,0,${S.hurt * 0.6})`; ctx.fillRect(0, 0, W, 6); ctx.fillRect(0, H - 6, W, 6); ctx.fillRect(0, 0, 6, H); ctx.fillRect(W - 6, 0, 6, H); }
    // joystick
    if (joy.on) { const r = canvas.getBoundingClientRect(); const sx = joy.sx - r.left, sy = joy.sy - r.top; let dx = joy.x - joy.sx, dy = joy.y - joy.sy; const d = Math.hypot(dx, dy); if (d > 45) { dx *= 45 / d; dy *= 45 / d; }
      ctx.globalAlpha = 0.35; ctx.fillStyle = "#fff"; ctx.beginPath(); ctx.arc(sx, sy, 48, 0, 7); ctx.fill(); ctx.globalAlpha = 0.7; ctx.beginPath(); ctx.arc(sx + dx, sy + dy, 20, 0, 7); ctx.fill(); ctx.globalAlpha = 1; }
    drawHud();
  }
  // Gold coins are drawn by hand (the coin emoji looks like a grey pebble on some phones). They spin.
  function drawCoin(x, y, phase) {
    const r = 5, w = Math.max(1.2, Math.abs(Math.cos(phase)) * r);
    ctx.fillStyle = "#7a4a08"; ctx.beginPath(); ctx.ellipse(x, y, w + 1, r + 1, 0, 0, 7); ctx.fill();
    ctx.fillStyle = "#f2b81c"; ctx.beginPath(); ctx.ellipse(x, y, w, r, 0, 0, 7); ctx.fill();
    if (w > 2.5) { ctx.fillStyle = "#ffe27a"; ctx.beginPath(); ctx.ellipse(x - w * 0.25, y - r * 0.25, w * 0.45, r * 0.45, 0, 0, 7); ctx.fill(); ctx.fillStyle = "#c98a10"; ctx.fillRect(x - 0.6, y - 2.5, 1.2, 5); }
    ctx.fillStyle = "#fff"; ctx.fillRect(x - w * 0.5, y - r * 0.6, 1.2, 1.2);
  }
  function bar(x, y, w, h, k, fg, bg = "rgba(0,0,0,.55)") { ctx.fillStyle = bg; ctx.fillRect(x, y, w, h); ctx.fillStyle = fg; ctx.fillRect(x + 1, y + 1, Math.max(0, (w - 2) * clamp(k, 0, 1)), h - 2); }
  function drawHud() {
    bar(0, 0, W, 10, S.xp / S.xpNeed, "#4da3ff", "rgba(0,0,0,.7)");
    ctx.font = "bold 10px system-ui, sans-serif"; ctx.textAlign = "right"; ctx.fillStyle = "#fff"; ctx.fillText(`LV ${S.level}`, W - 6, 9);
    const top = 16;
    ctx.textAlign = "center"; ctx.font = "bold 20px system-ui, sans-serif";
    const left = Math.max(0, RUN_SECONDS - S.t);
    ctx.fillStyle = "#000"; const clock = fmtTime(S.t);
    ctx.fillText(clock, W / 2 + 1, top + 19); ctx.fillStyle = S.t >= RUN_SECONDS - 30 && left > 0 ? "#ff8080" : "#fff"; ctx.fillText(clock, W / 2, top + 18);
    if (S.tankUntil > S.t && S.tank && !S.tank.down) { ctx.font = "bold 11px system-ui, sans-serif"; ctx.fillStyle = "#ffcf6a"; ctx.fillText(`🛡️ ${S.tank.name} is taking it · ${Math.ceil(S.tankUntil - S.t)}s`, W / 2, top + 36); }
    ctx.font = "bold 12px system-ui, sans-serif"; ctx.textAlign = "left";
    const hpw = Math.min(220, W * 0.42);
    bar(8, top + 4, hpw, 14, S.hp / S.maxHp, S.hp / S.maxHp < 0.3 ? "#e5484d" : "#3fbf6f");
    ctx.fillStyle = "#fff"; ctx.fillText(`${Math.ceil(S.hp)} / ${S.maxHp}`, 12, top + 15);
    ctx.textAlign = "right";
    const gtxt = `💀 ${S.kills}   🪙 ${Math.round(S.gold)}`;
    ctx.fillStyle = "#000"; ctx.fillText(gtxt, W - 7, top + 55); ctx.fillStyle = "#fff"; ctx.fillText(gtxt, W - 8, top + 54);
    if (S.banner) { ctx.font = "bold 15px system-ui, sans-serif"; ctx.textAlign = "center"; const y = H * 0.27; ctx.globalAlpha = Math.min(1, S.banner.t * 2); const w = Math.min(W - 20, ctx.measureText(S.banner.text).width + 30); ctx.fillStyle = "rgba(20,10,5,.75)"; ctx.fillRect(W / 2 - w / 2, y - 18, w, 28); ctx.fillStyle = "#ffe9a8"; ctx.fillText(S.banner.text, W / 2, y + 1, W - 30); ctx.globalAlpha = 1; }
  }

  // ---------- loop ----------
  let last = performance.now(), raf = 0;
  const frame = (now) => {
    raf = requestAnimationFrame(frame);
    const dt = Math.min(1 / 30, (now - last) / 1000); last = now;
    for (let i = 0; i < (S.speed || 1); i++) if (!S.paused && !S.over) update(dt);
    if (!S.over) { draw(); syncPowerBar(); }
  };
  raf = requestAnimationFrame(frame);
  // test hook
  window.__run = { S, finish, gainXp, spawn, addMember, usePower, choices, apply };
  return done;
}
