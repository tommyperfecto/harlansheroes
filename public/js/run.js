// The horde run: party chain, auto-attacks, monsters, level-ups.
import { buildSheet, buildSpec, drawFrame } from "./sprites.js";
import { critterSheet } from "./critters.js";
import { loadTiles, tileImg, drawProp, drawBuilding, PROPS } from "./map.js";
import { campaignOf, chapterOfCampaign, chapterMonsters, fill, title, prose } from "./campaigns.js";
import { GUIDE, BOSSES as BOSS_ABOUT } from "./story.js";
import { drawMap } from "./storymap.js";
import { HERITAGES, HAIR, HAIR_COLORS, EYE_COLORS, OUTFIT_COLORS, CLASSES, cleanLook } from "./looks.js";
import {
  CLASS_KIT, CLASS_NAMES, CLASS_ROLE, ATTACKS, ATTACK_LEVELS, attackStats, levelUpText, RELICS, MONSTERS, CHAPTERS, LEGENDS,
  MAX_PARTY, POWERS, spawnRate, hpScale, hpScaleOpen, maxMonsters, xpForLevel, heroBonus, veteranScale,
} from "./content.js";
import { treeFx, heroFx, isMelee, SUBCLASSES, FEATS, FEAT_LEVELS, featAllowed } from "./progression.js";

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
export async function startRun({ root, party, bench = [], legends = {}, up = {}, formation = "wedge", mode = "endless", campaign = "lostforge", chapter = 1, best = 0 }) {
  // Two kinds of run. Free play: Longsaddle's five places come round every 5 minutes, harder each time, until the party falls.
  // Story: a chapter of a campaign, its stages and cut scenes played in order.
  const STORY = mode === "story";
  const CAMP = STORY ? campaignOf(campaign) : null, CHAP = STORY ? chapterOfCampaign(campaign, chapter) : null;
  const SEG = 300;
  const segStage = (i) => {
    const c = CHAPTERS[i % CHAPTERS.length];
    return { place: c.place, floor: "grass", ground: c.ground, tint: c.tint, deco: c.deco, waves: c.waves, bosses: [{ at: 120, id: c.bosses[0].id }, { at: 270, id: c.bosses[1].id, escort: c.bosses[1].escort }] };
  };
  let ST = STORY ? { floor: "grass", deco: ["bush"] } : segStage(0);
  root.innerHTML = `<canvas class="run-canvas"></canvas>
    <div class="run-top"><button class="btn small run-form" aria-label="Change formation"></button><button class="btn small run-pause" aria-label="Pause">⏸</button></div>
    <div class="powers"></div>
    <div class="cut-catch hidden"></div>
    <div class="dlg hidden"><canvas class="dlg-face" width="64" height="64"></canvas><div class="dlg-body"><b class="dlg-who"></b><p class="dlg-text"></p><small class="dlg-more">Tap to continue ▸</small></div></div>
    <div class="cut-title hidden"></div>
    <div class="story-card hidden"></div>
    <button class="btn small cut-skip hidden">Skip ⏭</button>
    <div class="run-overlay hidden"></div>`;
  const canvas = root.querySelector("canvas"), ctx = canvas.getContext("2d");
  const overlay = root.querySelector(".run-overlay");
  overlay.innerHTML = `<div class="card loading-card">Gathering the horde…</div>`; overlay.classList.remove("hidden");

  await loadTiles();
  const monsterSheets = {};
  const used = STORY ? chapterMonsters(CHAP) : new Set(CHAPTERS.flatMap((c) => [...c.waves.flat().map((w) => w[0]), ...c.bosses.flatMap((b) => [b.id, b.escort].filter(Boolean))]));
  await Promise.all(Object.entries(MONSTERS).filter(([id]) => used.has(id)).map(async ([id, m]) => { monsterSheets[id] = m.critter ? await critterSheet(m.critter, m.cscale || m.scale) : await buildSpec({ layers: m.layers, scale: m.scale, build: m.build }); }));
  overlay.classList.add("hidden");

  // The Guild Tree's party-wide bonuses (see progression.js). Each hero adds their own (m.k).
  const T = treeFx(up);
  // ---------- state ----------
  const S = {
    t: 0, kills: 0, gold: 0, xpTotal: 0, level: 1, xp: 0, xpNeed: xpForLevel(1), hp: 0, maxHp: 0,
    relics: {}, left: [], boonT: [], rerolls: T.reroll || 0, revives: T.revive || 0, pets: [], paused: false, over: false, victory: false,
    trail: [], members: [], enemies: [], shots: [], fx: [], zones: [], gems: [], pickups: [], nums: [], parts: [],
    nextSpawn: 0, nextElite: 75, nextRing: STORY ? 150 : 240, st: 0, seg: 0, eventIdx: 0, stageDone: false, afterAt: 0, cutting: 0, actors: [], props: [], eshots: [], formation: FORMATIONS[formation] ? formation : "wedge", fa: Math.PI / 2, bossIdx: 0, pendingLevels: 0, tank: null, tankUntil: 0, shake: 0, banner: null, uid: 1,
  };
  const bench2 = bench.slice();
  // Timed, stacking buffs from Valor picks once a party runs out of upgrades. Each stack has its own timer; at the cap a pick refreshes the oldest.
  const OVER = { dmg: 0.35, cd: 0.15, dur: 30, max: 3 }, BOON = { dmg: 0.2, dr: 0.1, heal: 25, dur: 30, max: 3 };
  const live = (arr) => { if (!arr) return 0; while (arr.length && arr[0] <= S.t) arr.shift(); return arr.length; };
  const stack = (arr, B) => { live(arr); if (arr.length >= B.max) arr.shift(); arr.push(S.t + B.dur); arr.sort((a, b) => a - b); };
  // Difficulty: a story chapter has a fixed level; free play climbs with every place it passes through.
  const diff = () => (STORY ? CHAP.diff : 1.2 + 0.2 * S.seg);
  const local = () => (STORY ? S.st : S.t - S.seg * SEG);
  const loop = () => Math.floor(S.seg / CHAPTERS.length);
  // Monster toughness follows the clock. In a story the clock restarts each fight (plus 1:30 per fight already won), so the chapter's level sets the pace.
  const mt = () => (STORY ? S.st + 90 * Math.max(0, (S.fights || 1) - 1) : S.t);
  // Party auras and party-wide perks from heroes' subclasses and feats (Warlord, War Songs, Fleet of Foot...).
  const team = (k) => S.members.reduce((a, m) => a + (m.down ? 0 : m.k[k] || 0), 0);
  const mods = () => {
    const r = S.relics;
    return {
      dmg: 1 + (T.dmg || 0) + BOON.dmg * live(S.boonT) + 0.1 * (r.might || 0) + team("allyDmg") + (T.numbers || 0) * S.members.length,
      area: (1 + (T.area || 0)) * (1 + 0.1 * (r.tome || 0)),
      cd: Math.pow(0.92, r.haste || 0) * (1 - (T.cd || 0)) * Math.max(0.6, 1 - team("allyCd")),
      speed: 105 * (1 + (T.speed || 0) + team("speed") + 0.1 * (r.boots || 0)),
      magnet: 80 * (1 + (T.magnet || 0) + 0.35 * (r.lode || 0)),
      armor: (T.armor || 0) + (r.shield || 0) + team("allyArmor"),
      regen: (T.regen || 0) + 0.4 * (r.regen || 0),
      gold: 1 + (T.gold || 0) + team("gold") + 0.2 * (r.coin || 0),
      xp: 1 + (T.xp || 0) + team("xp") + 0.1 * (r.wisdom || 0),
      proj: (r.multi || 0) + (T.proj || 0),
      hp: 1.3 + (T.hp || 0) + 0.12 * (r.heart || 0),
      dr: (T.dr || 0) + team("allyDr") + BOON.dr * live(S.boonT),
    };
  };
  let M = mods();
  const memberHp = (m) => CLASS_KIT[m.cls].hp * (m.legend ? LEGENDS[m.legend].hpMul : 1) * (1 + heroBonus(m.level).hp) * Math.max(0.5, 1 + (m.k.hp || 0));
  // How hard a hero's own hits land (subclass, feats, class drills), apart from the party's bonuses.
  const ownDmg = (m, atk = m.atk) => Math.max(0.3, 1 + (m.k.dmg || 0) + (isMelee(atk) ? m.k.melee || 0 : m.k.ranged || 0));
  const powerCd = (m) => pw(m).cd * Math.sqrt(M.cd) * Math.max(0.35, 1 - (T.pcd || 0) - (m.k.pcd || 0));
  const healMul = (m) => 1 + (m.k.healMul || 0);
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
    if (S.tank === m && S.tankUntil > S.t) {
      // He could not take it. His fall buys the party a breath.
      S.tankUntil = 0;
      if (living().length) {
        healEach(40); for (const q of living()) S.fx.push({ kind: "heal", x: q.x, y: q.y, t: 0.8, max: 0.8 });
        near(m.x, m.y, 200, (q) => { if (!q.boss) { const a = Math.atan2(q.y - m.y, q.x - m.x); q.kx += Math.cos(a) * 420; q.ky += Math.sin(a) * 420; } });
        S.banner = { text: `💀 ${m.name} could not take it. The party is healed by his sacrifice.`, t: 3.5 };
      }
    }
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
    // Roster heroes bring their subclass, feats and training; strangers and legends come as they are.
    // Wanderers bring the subclass and feats rolled for them; every class has its role's traits (CLASS_ROLE).
    const k = Lg ? {} : temp ? (h.sub ? heroFx({ ...h, level: Math.max(3, h.level || 1), train: { sub1: 1, sub2: 1 } }) : {}) : heroFx(h);
    for (const src of [CLASS_ROLE[cls]?.k, Lg?.k]) if (src) for (const [kk, v] of Object.entries(src)) k[kk] = (k[kk] || 0) + v;
    const critter = (Lg && Lg.critter) || k.critter || null;
    const m = {
      uid: S.uid++, id: temp ? null : h.id, name: h.name, look, cls, legend: h.legend || null, level: h.level || 1, atk: k.atk || Lg?.atk || CLASS_KIT[cls].atk, k, critter, fury: 0, odT: [],
      alvl: Math.min(8, heroBonus(h.level || 1).startAtk + (T.startAtk || 0) + (k.cstart || 0) + (S.members.length ? T.rally || 0 : 0)), cd: rnd(0.3, 1), sheet: critter ? await critterSheet(critter) : await buildSheet(look),
      x: 0, y: 0, dir: "down", fx: 0, fy: 1, frame: 0, healT: 4, orbit: 0, orbitA: rnd(6), hp: 0, maxHp: 0, down: false, downT: 0, hurt: 0, pcd: (Lg ? Lg.power : POWERS[cls]).cd * (k.charged || T.charged ? 0 : 0.5), guardUntil: 0, rageUntil: 0,
    };
    // A second attack (Magic Initiate, Spellblade...): a shadow of the hero with its own attack and cooldown, at 60% power.
    if (k.atk2 && k.atk2 !== m.atk) {
      const t = Object.create(m); t.owner = m; t.atk = k.atk2; t.mul = 0.6; t.cd = rnd(0.5, 1.5); t.orbit = 0;
      Object.defineProperty(t, "alvl", { get: () => Math.max(1, m.alvl - 1) });
      m.twin = t;
    }
    if (k.pet) S.pets.push({ pet: true, owner: m, x: 0, y: 0, dir: "down", frame: 0, moving: false, hp: 1, maxHp: 1, cd: 0, sheet: await critterSheet(k.pet, 0.85) });
    const lead = S.members.length ? leader() : null;
    if (lead) { m.x = lead.x; m.y = lead.y; }
    for (const p of S.pets) if (p.owner === m) { p.x = m.x - 16; p.y = m.y + 10; }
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
    if (S.cutting) { if (e.type === "keydown" && (k === " " || k === "enter")) { e.preventDefault(); advance(); } if (e.type === "keydown" && k === "escape") flushCut(); return; }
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
    // Veteran parties face tougher regular monsters (see veteranScale), so a leveled party can't just stand still.
    const V = def.boss ? { hp: 1, dmg: 1 } : veteranScale(S.members.map((m) => m.level)), vet = V.hp;
    const hpM = (def.boss ? (STORY ? 1 + S.members.length * 0.2 : (1.5 + S.members.length * 0.25) * (1 + 0.5 * loop())) : (STORY ? hpScale(mt()) : hpScaleOpen(S.t)) * (opts.elite ? 9 : 1)) * diff() * vet;
    const e = {
      id, def, x: (opts.from || lead).x + Math.cos(a) * R, y: (opts.from || lead).y + Math.sin(a) * R, hp: def.hp * hpM, maxHp: def.hp * hpM,
      speed: def.speed * rnd(0.9, 1.1) * (opts.elite ? 1.05 : 1), dmg: def.dmg * 1.25 * (1 + mt() / 420) * (opts.elite ? 1.5 : 1) * (0.5 + diff() / 2) * V.dmg, breathT: 4, castT: 2.5,
      r: 11 * def.scale * (opts.elite ? 1.3 : 1), sheet: monsterSheets[id], zoom: opts.elite ? 1.3 : 1, elite: !!opts.elite, boss: !!def.boss,
      kx: 0, ky: 0, slow: 0, stun: 0, flash: 0, frame: rnd(8), dir: "down", hitAt: new Map(), touch: 0,
    };
    S.enemies.push(e);
    return e;
  }
  function waveFor() {
    const W = ST.waves, i = Math.min(W.length - 1, Math.floor(local() / 30));
    // After the first full night, free play keeps each place's toughest waves and mixes in the dragon's.
    return !STORY && loop() > 0 ? [...W[Math.max(i, 6)], ...CHAPTERS[CHAPTERS.length - 1].waves[9]] : W[i];
  }
  function rollWave() { const w = waveFor(), tot = w.reduce((a, b) => a + b[1], 0); let r = rnd(tot); for (const [id, n] of w) { if ((r -= n) < 0) return id; } return w[0][0]; }

  // CUR is the hero whose attack is landing right now (set around fire(), powers, shots, effects and zones).
  let CUR = null;
  function damage(e, amt, opts = {}) {
    if (e.dead) return;
    const src = CUR, k = src ? src.k : null;
    let crit = false;
    if (k) {
      if (k.bossDmg && (e.boss || e.elite)) amt *= 1 + k.bossDmg;
      const cc = (k.crit || 0) + (T.crit || 0);
      if (cc && Math.random() < cc) { crit = true; amt *= 2 + (k.critDmg || 0) + (T.critDmg || 0); }
      if (k.grab && isMelee(src.atk)) opts = { ...opts, slow: 1, slowK: 0.45 };
      if (isMelee(src.atk)) (src.owner || src).furyHit = S.t;
    }
    amt = Math.max(1, Math.round(amt * rnd(0.9, 1.1)));
    if (k && k.lifesteal) { const h = src.owner || src; if (!h.down) h.hp = Math.min(h.maxHp, h.hp + amt * k.lifesteal); }
    e.hp -= amt; e.flash = 0.1;
    if (opts.kx) { const res = e.boss ? 0.08 : e.elite ? 0.4 : 1; e.kx += opts.kx * res; e.ky += opts.ky * res; }
    if (opts.slow) { e.slow = Math.max(e.slow, opts.slow); e.slowK = opts.slowK || 0.5; }
    if (opts.stun && !e.boss) e.stun = Math.max(e.stun || 0, opts.stun);
    if (S.nums.length < 70) S.nums.push({ x: e.x + rnd(-6, 6), y: e.y - 30 * e.def.scale, v: crit ? amt + "!" : amt, t: crit ? 0.9 : 0.7, big: amt >= 40 || crit });
    if (e.hp <= 0) { kill(e); if (k && k.killHeal) { const h = src.owner || src; if (!h.down) h.hp = Math.min(h.maxHp, h.hp + k.killHeal); } }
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
      if (e.ends && !S.stageDone) { S.stageDone = true; S.banner = { text: `${e.def.name} falls!`, t: 3 }; S.afterAt = S.t + 2.5; }
    }
  }
  function dropGem(x, y, v) {
    if (S.gems.length > 400) { let g = S.gems[0], bd = 9e9; for (const q of S.gems) { const d = (q.x - x) ** 2 + (q.y - y) ** 2; if (d < bd) { bd = d; g = q; } } g.v += v; return; }
    S.gems.push({ x: x + rnd(-4, 4), y: y + rnd(-4, 4), v, pull: false });
  }

  // ---------- attacks ----------
  function stats(m) {
    const s = attackStats(m.atk, m.alvl), k = m.k;
    const h = m.owner || m;
    // Fury (melee heroes in the thick of it), Overdrive (repeatable once an attack is maxed), and Kaew's "cast it, I can take it".
    s.dmg *= M.dmg * (1 + heroBonus(m.level).dmg) * (m.rageUntil > S.t ? 1.6 : 1) * ownDmg(m) * (m.mul || 1) * (1 + 0.02 * (h.fury || 0)) * (1 + OVER.dmg * live(h.odT)) * (spellsUp(h) && !isMelee(m.atk) ? 1.5 : 1);
    if (s.area) s.area *= M.area * (1 + (k.area || 0));
    s.cd *= M.cd * Math.max(0.5, 1 - (k.cd || 0)) * (1 - OVER.cd * live(h.odT));
    if (s.count) s.count += k.count || 0;
    if (PROJECTILE_ATKS.has(m.atk) && s.count) s.count += M.proj;
    if (s.pierce !== undefined) s.pierce += k.pierce || 0;
    if (s.knock) s.knock += k.knock || 0;
    if (s.heal) s.heal *= healMul(m);
    return s;
  }
  const spellsUp = (m) => S.tankUntil > S.t && S.tank && !S.tank.down && m !== S.tank;
  // Kaew stands in the blast. Every time.
  function singe(x, y, r) {
    for (const m of S.members) {
      if (m.down || m.legend !== "kaew" || (m.x - x) ** 2 + (m.y - 14 - y) ** 2 > r * r) continue;
      m.hp = Math.max(1, m.hp - Math.ceil(rnd(1, 3))); m.hurt = 0.2;
      if ((m.singeT || 0) <= S.t) { m.singeT = S.t + 4; say(m, pick(LEGENDS.kaew.say.singe), 2.2); }
    }
  }
  // Fires an attack or a power, so its damage (now, or later from a shot, effect or zone) counts as that hero's.
  function as(m, fn) {
    const b = S.fx.length, c = S.zones.length;
    CUR = m; fn(m); CUR = null;
    for (let i = b; i < S.fx.length; i++) S.fx[i].by = m;
    for (let i = c; i < S.zones.length; i++) S.zones[i].by = m;
  }
  function shoot(m, tx, ty, s, kind, extra = {}) {
    const a = Math.atan2(ty - m.y, tx - m.x) + (extra.spread || 0);
    S.shots.push({ by: m, kind, x: m.x, y: m.y - 16, vx: Math.cos(a) * s.speed, vy: Math.sin(a) * s.speed, dmg: s.dmg, pierce: s.pierce || 0, life: 1.6, hit: new Set(), r: kind === "fireball" ? 9 : 6, a, ...extra });
  }
  function fire(m) {
    const s = stats(m);
    m.cd = s.cd;
    const cx = m.x, cy = m.y - 14;
    switch (m.atk) {
      case "cleave": case "greataxe": {
        const tgt = nearest(cx, cy, s.area + 50);
        const dirs = [tgt ? Math.atan2(tgt.y - cy, tgt.x - cx) : Math.atan2(m.fy, m.fx)]; if (s.back) dirs.push(dirs[0] + Math.PI);
        for (const d of dirs) S.fx.push({ kind: "arc", x: cx, y: cy, a: d, arc: s.full ? Math.PI * 2 : s.arc, r: s.area, t: 0.18, max: 0.18, color: m.atk === "greataxe" ? "#ffb02e" : null });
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
          S.fx.push({ kind: "dash", x: cx, y: cy, tx: e.x, ty: e.y - 14, t: 0.16, max: 0.16 }, { kind: "punch", x: e.x, y: e.y - 14, a, t: 0.22, max: 0.22 });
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
        near(m.x, m.y - 8, s.area, (e) => { damage(e, s.dmg, { slow: 0.6, slowK: 0.3 }); if (S.fx.length < 260) S.fx.push({ kind: "bubble", x: e.x + rnd(-6, 6), y: e.y - 12, t: 0.5, max: 0.5 }); });
        m.gulpT = 0.35;
        break;
    }
  }

  // ---------- class powers ----------
  function powerDmg(m, base) { return base * M.dmg * (1 + heroBonus(m.level).dmg) * (1 + 0.15 * (m.alvl - 1)) * ownDmg(m) * pmul(m) * (1 + OVER.dmg * live(m.odT)) * (spellsUp(m) ? 1.5 : 1); }
  const pmul = (m) => 1 + (T.pmul || 0) + (m.k.pmul || 0);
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
    if (m.down || m.pcd > 0 || S.paused || S.over || S.cutting) return;
    as(m, castPower);
  }
  function castPower(m) {
    const P = pw(m), cx = m.x, cy = m.y - 14;
    if (m.legend) say(m, LEGENDS[m.legend].say.power, 3);
    switch (m.legend || m.cls) {
      case "kaew": S.tank = m; S.tankUntil = S.t + 20; S.fx.push({ kind: "power", x: m.x, y: m.y - 10, r: 80, color: "#ffb02e", t: 0.7, max: 0.7 }); break;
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
      case "fighter": m.hp = Math.min(m.maxHp, m.hp + m.maxHp * Math.min(1, 0.6 * pmul(m))); m.guardUntil = S.t + 6; S.fx.push({ kind: "heal", x: m.x, y: m.y, t: 0.8, max: 0.8 }); break;
      case "barbarian": m.rageUntil = S.t + 8; S.fx.push({ kind: "power", x: m.x, y: m.y - 10, r: 60, color: "#ff5a3c", t: 0.5, max: 0.5 }); break;
      case "paladin": {
        const t = S.members.slice().sort((a, b) => (a.down ? -1 : a.hp / a.maxHp) - (b.down ? -1 : b.hp / b.maxHp))[0];
        if (t.down) { t.down = false; t.downT = 0; } t.hp = t.maxHp; S.fx.push({ kind: "heal", x: t.x, y: t.y, t: 1, max: 1 }); break;
      }
      case "cleric": for (const q of S.members) { if (q.down) { q.down = false; q.downT = 0; q.hp = 0; } q.hp = Math.min(q.maxHp, q.hp + q.maxHp * Math.min(1, 0.35 * pmul(m) * healMul(m))); S.fx.push({ kind: "heal", x: q.x, y: q.y, t: 1, max: 1 }); } break;
      case "wizard": {
        const e = crowdCenter(m, 90); const x = e ? e.x : cx + m.fx * 120, y = e ? e.y : cy + m.fy * 120;
        S.fx.push({ kind: "boom", x, y, r: 115 * M.area, t: 0.5, max: 0.5 }); S.shake = 0.3; singe(x, y, 115 * M.area);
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
    m.pcd = powerCd(m); m.readyT = 0; S.powerLog = S.powerLog || {}; S.powerLog[m.legend || m.cls] = (S.powerLog[m.legend || m.cls] || 0) + 1;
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
      if (m.critter) c.drawImage(m.sheet.canvas, 0, 128, 64, 64, -2, 0, 48, 48);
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
      const k = m.down ? 1 : m.pcd / powerCd(m);
      m.btn.style.setProperty("--p", k.toFixed(3));
      m.btn.classList.toggle("ready", !m.down && m.pcd <= 0); m.btn.classList.toggle("down", m.down);
      m.btn.querySelector(".hpb b").style.width = (m.down ? 0 : (100 * m.hp) / m.maxHp).toFixed(0) + "%";
    }
  }

  // ---------- level-ups ----------
  function choices() {
    const opts = [];
    for (const m of S.members) {
      if (m.alvl < 8) opts.push({ kind: "atk", m, w: 3, icon: ATTACKS[m.atk].icon, title: `${m.name}: ${ATTACKS[m.atk].name} ${m.alvl + 1}`, desc: levelUpText(m.atk, m.alvl + 1) });
      // Once an attack is maxed it can still be pushed further, as often as you like.
      else { const n = live(m.odT); opts.push({ kind: "over", m, w: 1.4, icon: "💥", title: `${m.name}: Overdrive${n ? ` (${n}/${OVER.max} active)` : ""}`, desc: `For ${OVER.dur}s: +${OVER.dmg * 100}% damage and ${OVER.cd * 100}% faster attacks for ${m.name}. Stacks up to ${OVER.max}${n >= OVER.max ? "; at the cap it refreshes the oldest stack" : ""}.` }); }
    }
    { const n = live(S.boonT); opts.push({ kind: "boon", w: 0.5, icon: "🎖️", title: `Heroic Boon${n ? ` (${n}/${BOON.max} active)` : ""}`, desc: `Heals the party ${BOON.heal}%, then for ${BOON.dur}s: +${BOON.dmg * 100}% damage and ${BOON.dr * 100}% less damage taken for everyone. Stacks up to ${BOON.max}${n >= BOON.max ? "; at the cap it refreshes the oldest stack" : ""}.` }); }
    // Legends of Longsaddle: rare on a first meeting, about 5x as common once they have joined your camp.
    // With a full party one can still turn up, and takes the place of a wanderer (or your lowest-level hero).
    const names = new Set(S.members.map((m) => m.name.trim().toLowerCase()));
    const full = S.members.length >= MAX_PARTY;
    const out_ = full ? S.members.filter((m) => !m.legend && !m.npc).sort((a, b) => (!a.id ? -1 : 0) - (!b.id ? -1 : 0) || a.level - b.level)[0] : null;
    for (const [key, Lg] of Object.entries(LEGENDS)) {
      if (names.has(Lg.name.toLowerCase()) || Math.random() >= Lg.chance * (legends[key] ? 5 : 1)) continue;
      if (full && !out_) continue;
      const lvl = legends[key]?.level;
      opts.push({ kind: "recruit", legend: key, replace: out_, swap: full, cls: Lg.cls, w: full ? 4 : S.members.length === 1 ? 1000 : 3.5, icon: "⭐",
        title: `${Lg.name} the ${Lg.title} ${full ? "wants to join!" : "joins!"}`,
        desc: `${lvl ? `Lv ${lvl}, from your camp. ` : "A legend! Find them once and they join your camp. "}${Lg.power.icon} ${Lg.power.name} ${Lg.power.desc}${full ? " Your party is full: choose who heads back to camp (they keep what they earned)." : ""}` });
    }
    if (S.members.length < MAX_PARTY) {
      // Your own camp heroes come first; a wandering stranger is the other option.
      const solo = S.members.length === 1, w = solo ? 1000 : S.members.length <= 2 ? 6 : 3.5;
      const h = bench2[0];
      if (h) { const cls = cleanLook(h.look).cls; opts.push({ kind: "recruit", h, cls, w, icon: "➕", title: `${h.name} joins!`, desc: `Lv ${h.level} ${CLASSES[cls].name}: ${CLASS_KIT[cls].blurb}` }); }
      // Wanderers come trained: a random subclass and feats, so a stranger is worth taking on.
      const cls = pick(Object.keys(CLASSES).filter((c) => !S.members.some((m) => m.cls === c)));
      const subs = Object.entries(SUBCLASSES).filter(([, x]) => x.cls === cls), [sub, SB] = pick(subs);
      const lvl = Math.max(3, Math.round(S.members.reduce((a, m) => a + m.level, 0) / S.members.length) - 1), feats = [];
      FEAT_LEVELS.forEach((L, i) => { if (lvl >= L) { const ok = Object.keys(FEATS).filter((f) => featAllowed(f, i, cls) && (FEATS[f].repeat || !feats.includes(f))); const cf = ok.filter((f) => FEATS[f].cls); feats.push(pick(cf.length && Math.random() < 0.6 ? cf : ok)); } });
      opts.push({ kind: "recruit", cls, sub, feats, lvl, w: h ? (solo ? 500 : 1.5) : w, icon: "🧭", title: `A wandering ${clsName(cls).toLowerCase()} joins!`,
        desc: `${SB.icon} ${SB.name}${feats.length ? ` · ${feats.map((f) => FEATS[f].name).join(", ")}` : ""}. ${CLASS_ROLE[cls].role}: ${CLASS_KIT[cls].blurb} (just for this run)` });
    }
    const owned = Object.keys(S.relics);
    for (const [id, r] of Object.entries(RELICS)) {
      const rank = S.relics[id] || 0;
      if (rank >= r.max || (!rank && owned.length >= 6)) continue;
      opts.push({ kind: "relic", id, w: rank ? 2.2 : 1.5, icon: r.icon, title: `${r.name}${rank ? " " + (rank + 1) : ""}`, desc: r.desc });
    }
    const out = [];
    while (out.length < 3 + (T.choice || 0) && opts.length) {
      const tot = opts.reduce((a, o) => a + o.w, 0); let r = rnd(tot), i = 0;
      for (; i < opts.length - 1; i++) if ((r -= opts[i].w) < 0) break;
      out.push(opts.splice(i, 1)[0]);
    }
    for (const o of [{ kind: "heal", icon: "🍗", title: "A hearty meal", desc: "Heal 40% HP" }, { kind: "gold", icon: "🪙", title: "A purse of gold", desc: "+25 gold" }]) if (out.length < 3) out.push(o);
    return out;
  }
  async function apply(o) {
    if (o.kind === "atk") o.m.alvl++;
    else if (o.kind === "over") { stack(o.m.odT, OVER); S.fx.push({ kind: "power", x: o.m.x, y: o.m.y - 10, r: 50, color: "#ff7a2a", t: 0.6, max: 0.6 }); }
    else if (o.kind === "boon") { stack(S.boonT, BOON); healEach(BOON.heal); M = mods(); for (const q of living()) S.fx.push({ kind: "heal", x: q.x, y: q.y, t: 0.8, max: 0.8 }); }
    else if (o.kind === "recruit" && o.legend) {
      const Lg = LEGENDS[o.legend], known = legends[o.legend];
      if (o.replace && S.members.includes(o.replace)) removeMember(o.replace);
      const m = await addMember({ name: Lg.name, look: Lg.look, legend: o.legend, level: known?.level || Math.max(1, Math.round(S.members.reduce((a, q) => a + q.level, 0) / S.members.length)) }, true);
      m.id = `legend:${o.legend}`;
    }
    else if (o.kind === "relic") { S.relics[o.id] = (S.relics[o.id] || 0) + 1; recomputeHp(); }
    else if (o.kind === "recruit") {
      if (o.h) { bench2.splice(bench2.indexOf(o.h), 1); await addMember(o.h); }
      else await addMember({ name: pick(WANDERER_NAMES.filter((n) => !S.members.some((m) => m.name === n))), look: randomLook(o.cls), level: o.lvl || 1, sub: o.sub, feats: o.feats }, true);
    } else if (o.kind === "gold") S.gold += 25;
    else if (o.kind === "heal") healEach(40, 99);
  }
  // A hero leaving mid-run (a legend took their place) still gets their share at the end.
  function removeMember(m) {
    S.members.splice(S.members.indexOf(m), 1); if (m.id) S.left.push(m.id);
    S.pets = S.pets.filter((p) => p.owner !== m);
    if (S.tank === m) S.tankUntil = 0;
    S.banner = { text: `${m.name} heads back to camp.`, t: 2 };
    recomputeHp(); buildPowerBar();
  }
  async function showLevelUp() {
    if (S.bot) {
      S.paused = true;
      while (S.pendingLevels > 0) {
        const list = choices(), pri = { recruit: 0, atk: 1, over: 2, relic: 2, boon: 3, gold: 4, heal: 4 };
        list.sort((a, b) => pri[a.kind] - pri[b.kind]);
        await apply(list[0]); S.pendingLevels--; if (S.pendingLevels > 0) S.level++;
      }
      S.paused = false; return;
    }
    S.paused = true;
    const choose = async (o) => {
      overlay.querySelectorAll("button").forEach((x) => x.disabled = true);
      await apply(o);
      S.pendingLevels--;
      if (S.pendingLevels > 0) { S.level++; render(); } else { overlay.classList.add("hidden"); S.paused = false; last = performance.now(); }
    };
    // A legend turning up with a full party: you pick who makes room (never a legend or a story ally).
    const pickSwap = (o, list) => {
      const Lg = LEGENDS[o.legend], can = S.members.filter((m) => !m.legend && !m.npc);
      overlay.innerHTML = `<div class="card levelup"><h2>⭐ ${esc(Lg.name)} joins!</h2><p class="muted">Who heads back to camp to make room? They keep the gold and experience earned so far.</p>
        <div class="choices">${can.map((m, i) => `<button class="choice" data-m="${i}"><span class="ci">${ATTACKS[m.atk].icon}</span><span><b>${esc(m.name)}${m.id ? "" : " (wanderer)"}</b><small>Lv ${m.level} ${esc(clsName(m.cls))} · ${ATTACKS[m.atk].name} ${m.alvl}${live(m.odT) ? ` · 💥 Overdrive ×${live(m.odT)}` : ""} · ${Math.round(m.hp)}/${m.maxHp} HP</small></span></button>`).join("")}</div>
        <button class="btn small ghost back">◀ Back</button></div>`;
      overlay.querySelectorAll("[data-m]").forEach((b) => b.onclick = () => choose({ ...o, replace: can[+b.dataset.m] }));
      overlay.querySelector(".back").onclick = () => render(list);
    };
    const render = (keep) => {
      const list = keep || choices();
      overlay.innerHTML = `<div class="card levelup"><h2>Valor ${S.level}!</h2><p class="muted">Choose one</p>
        <div class="choices">${list.map((o, i) => `<button class="choice" data-i="${i}"><span class="ci">${o.icon}</span><span><b>${esc(o.title)}</b><small>${esc(o.desc)}</small></span></button>`).join("")}</div>
        ${S.rerolls ? `<button class="btn small reroll">🎲 Reroll (${S.rerolls})</button>` : ""}</div>`;
      overlay.classList.remove("hidden");
      overlay.querySelectorAll(".choice").forEach((b) => b.onclick = () => { const o = list[+b.dataset.i]; if (o.swap) pickSwap(o, list); else choose(o); });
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
      victory, quit, mode: STORY ? "story" : "endless", campaign: STORY ? CAMP.id : null, chapter: STORY ? CHAP.id : null, seconds: Math.floor(S.t), kills: S.kills, gold: Math.round(S.gold), xp: Math.round(S.xpTotal), level: S.level,
      heroIds: [...S.members.filter((m) => m.id).map((m) => m.id), ...S.left],
      party: S.members.map((m) => ({ name: m.name, cls: m.cls, legend: m.legend, npc: m.npc || null, alvl: m.alvl, temp: !m.id })),
    });
  }
  function cleanup() {
    cancelAnimationFrame(raf);
    window.removeEventListener("keydown", onKey); window.removeEventListener("keyup", onKey);
    window.removeEventListener("resize", resize); window.removeEventListener("blur", blur);
    document.removeEventListener("visibilitychange", vis);
  }

  // ---------- update ----------
  // Moves the leader by the input and the rest of the party into formation. Out of combat (cut scenes) nobody attacks.
  function moveParty(dt, ix, iy, combat) {
    const lead = leader();
    if (ix || iy) {
      const spd = M.speed * (S.dashUntil > S.t ? 2 : 1);
      lead.x += ix * spd * dt; lead.y += iy * spd * dt;
      if (combat) collide(lead, 8);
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
        if (dd > 0.5) { const step = Math.min(dd, Math.max(M.speed * 1.5 * dt, dd * 0.2)); m.x += (dx / dd) * step; m.y += (dy / dd) * step; if (combat && dd < 90) collide(m, 7); /* far-behind heroes slip through to catch up */ if (dd > 3) { m.fx = dx / dd; m.fy = dy / dd; } else { m.fx = lead.fx; m.fy = lead.fy; } m.moving = dd > 2; } else { m.moving = false; m.fx = lead.fx; m.fy = lead.fy; }
      } else m.moving = moving;
      m.hurt = Math.max(0, m.hurt - dt);
      m.hp = Math.min(m.maxHp, m.hp + (M.regen + (m.k.regen || 0)) * dt);
      // Fury: builds while a melee hero keeps landing hits, fades fast once they stop.
      m.fury = S.t - (m.furyHit ?? -9) < 0.7 ? Math.min(15, m.fury + 2 * dt) : Math.max(0, m.fury - 3 * dt);
      if (m.gulpT) m.gulpT = Math.max(0, m.gulpT - dt);
      m.dir = Math.abs(m.fx) > Math.abs(m.fy) ? (m.fx > 0 ? "right" : "left") : (m.fy > 0 ? "down" : "up");
      m.frame = m.moving ? (m.frame + dt * 10) % 8 : 0;
      if (!combat) continue;
      // attacks
      m.cd -= dt * (S.inspireUntil > S.t ? 1.5 : 1);
      m.pcd = Math.max(0, m.pcd - dt);
      if (m.rageUntil > S.t && m.atk === "axes") m.orbit = Math.max(m.orbit, 0.2);
      if (m.pcd <= 0 && (m.autoT = (m.autoT || 0) - dt) <= 0) { m.autoT = 0.25; if (wantsPower(m)) usePower(m); }
      if (m.cd <= 0) as(m, fire);
      if (m.twin) { m.twin.cd -= dt * (S.inspireUntil > S.t ? 1.5 : 1); if (m.twin.cd <= 0) as(m.twin, fire); }
      if (m.orbit > 0) {
        CUR = m;
        m.orbit -= dt; m.orbitA += dt * 4.2;
        const s = stats(m);
        for (let k = 0; k < s.count; k++) {
          const a = m.orbitA + (k / s.count) * Math.PI * 2, ax = m.x + Math.cos(a) * s.area, ay = m.y - 14 + Math.sin(a) * s.area * 0.8;
          near(ax, ay, 14, (e) => { const key = m.uid; if ((e.hitAt.get(key) || 0) <= S.t) { e.hitAt.set(key, S.t + s.hitcd); damage(e, s.dmg, { kx: Math.cos(a) * 60, ky: Math.sin(a) * 60 }); } });
        }
        CUR = null;
      }
      if (m.atk === "flame") { m.healT -= dt; if (m.healT <= 0) { const s = stats(m); m.healT = s.healcd; healEach(s.heal * 2, 5); for (const q of living()) S.fx.push({ kind: "heal", x: q.x, y: q.y, t: 0.6, max: 0.6 }); } }
    }
    movePets(dt, combat);
  }
  // Beast companions (Beastbond): heel beside their hero, and bite whatever comes close.
  function movePets(dt, combat) {
    for (const p of S.pets) {
      const o = p.owner, e = combat && !o.down ? nearest(o.x, o.y, 150) : null;
      const tx = e ? e.x : o.x - (o.fx || 0) * 18 + 14, ty = e ? e.y : o.y - (o.fy || 1) * 14 + 6;
      const dx = tx - p.x, dy = ty - p.y, d = Math.hypot(dx, dy);
      if (d > 420) { p.x = o.x; p.y = o.y; continue; }
      const stop = e ? e.r + 8 : 4;
      if (d > stop) { const st = Math.min(d - stop, (e ? 170 : Math.max(M.speed * 1.3, d * 3)) * dt); p.x += (dx / d) * st; p.y += (dy / d) * st; p.moving = st > 0.3; p.dir = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? "right" : "left") : (dy > 0 ? "down" : "up"); }
      else { p.moving = false; if (e) p.dir = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? "right" : "left") : (dy > 0 ? "down" : "up"); }
      p.frame = p.moving ? (p.frame + dt * 10) % 8 : 0;
      p.cd -= dt;
      if (e && d < e.r + 16 && p.cd <= 0) {
        p.cd = 0.55; const a = Math.atan2(dy, dx);
        CUR = o; damage(e, 13 * M.dmg * (1 + heroBonus(o.level).dmg) * (1 + 0.15 * (o.alvl - 1)) * ownDmg(o), { kx: Math.cos(a) * 60, ky: Math.sin(a) * 60 }); CUR = null;
        S.fx.push({ kind: "claw", x: e.x, y: e.y - 12, t: 0.18, max: 0.18 });
      }
    }
  }
  function update(dt) {
    S.t += dt; if (STORY) S.st += dt;
    if ((S.modT = (S.modT || 0) - dt) <= 0) { S.modT = 0.5; M = mods(); }
    if (!STORY) { const seg = Math.floor(S.t / SEG); if (seg > S.seg) enterSegment(seg); }
    const lead = leader();
    // movement and the formation
    const [ix, iy] = inputVec();
    moveParty(dt, ix, iy, true);
    totals();

    // spawning
    const R = viewR();
    if (S.afterAt && S.t >= S.afterAt) { S.afterAt = 0; stageOver(); return; }
    if (ST.waves && !S.stageDone) {
      S.nextSpawn -= dt * spawnRate(S.t) * (STORY ? CHAP.spawn : 1.05 + 0.04 * S.seg);
      const live = S.enemies.length;
      while (S.nextSpawn <= 0) { S.nextSpawn += 1; if (live < maxMonsters) spawn(rollWave()); }
      // The horde surrounds the party every minute (from 2:30 in a story, 4:00 in free play): no parking in one spot.
      if (S.t >= S.nextRing) {
        S.nextRing += 60;
        const n = Math.round(14 + S.t / 20 + (STORY ? CHAP.id : S.seg) * 2), R0 = viewR() * 0.8, a0 = rnd(6);
        for (let i = 0; i < n; i++) spawn(rollWave(), { angle: a0 + (i / n) * Math.PI * 2, radius: R0 });
        S.banner = { text: "⚠️ They're surrounding you!", t: 2 };
      }
      if (S.t >= S.nextElite) { S.nextElite += 75; spawn(rollWave(), { elite: true }); S.banner = { text: "An elite approaches!", t: 2 }; }
      const b = ST.bosses?.[S.bossIdx];
      if (b && local() >= b.at) {
        S.bossIdx++; const e = spawn(b.id); e.ends = !!b.ends;
        S.banner = { text: `${MONSTERS[b.id].name} has arrived!`, t: 3 }; S.shake = 0.5;
        const n = b.n || 24; if (b.escort) for (let i = 0; i < n; i++) spawn(b.escort, { angle: (i / n) * Math.PI * 2 });
        if (STORY && BOSS_ABOUT[b.id]) { play([{ bossIntro: b.id }]); return; }
      }
      const ev = ST.events?.[S.eventIdx];
      if (ev && local() >= ev.at) { S.eventIdx++; play(ev.steps); return; }
    }

    // enemies
    buildGrid();
    for (const e of S.enemies) {
      if (e.dead) continue;
      // Foes go for the closest hero, but taunting heroes (Defenders, Bruisers) look a lot closer than they are.
      let tgt = lead, bw = 9e9;
      for (const m of S.members) { if (m.down) continue; let w = (m.x - e.x) ** 2 + (m.y - e.y) ** 2; if (m.k.taunt) w *= 0.5 / m.k.taunt; if (w < bw) { bw = w; tgt = m; } }
      const dx = tgt.x - e.x, dy = tgt.y - e.y, d = Math.hypot(dx, dy) || 1;
      if (e.def.regen && e.hp < e.maxHp) e.hp = Math.min(e.maxHp, e.hp + e.maxHp * e.def.regen * dt);
      if (e.def.breath && (e.breathT -= dt) <= 0 && d < 300) {
        e.breathT = rnd(4.5, 6);
        const ba = Math.atan2(dy, dx); // starts at the dragon's head end, not its feet
        // Many-headed foes (def.breaths) breathe each colour in turn, and below half health two heads at once.
        const B = e.def.breaths, heads = B ? (e.hp < e.maxHp * 0.5 && Math.random() < 0.5 ? 2 : 1) : 1;
        for (let i = 0; i < heads; i++) {
          const [hn, colors] = B ? B[(e.breathI = (e.breathI ?? -1) + 1) % B.length] : [null, e.def.breathColor];
          const a = ba + (heads > 1 ? (i ? 0.5 : -0.5) : 0);
          S.fx.push({ kind: "breath", x: e.x + Math.cos(a) * 50, y: e.y - 10 + Math.sin(a) * 25, a, len: 250, arc: 0.6, t: 1.6, max: 1.6, warn: 1.0, dmg: e.dmg * 1.3, struck: false, colors });
          S.banner = { text: B ? `🐉 The ${heads > 1 ? "heads rear" : hn + " head rears"} back… MOVE!` : `${e.def.breathColor ? "☠️" : "🔥"} ${e.def.name.split(/[ ,]/)[0]} breathes deep… MOVE!`, t: 1.2 };
        }
      }
      // Some bosses call help to their side now and then (only monsters this stage already loaded).
      const SM = e.def.summon;
      if (SM && (e.sumT = (e.sumT ?? SM.every * 0.6) - dt) <= 0) {
        e.sumT = SM.every;
        const ids = SM.ids.filter((id) => monsterSheets[id]);
        for (let i = 0; i < SM.n && ids.length; i++) spawn(ids[i % ids.length], { from: e, angle: rnd(Math.PI * 2), radius: 60 });
        if (ids.length) S.banner = { text: `🐉 ${e.def.name} calls her brood!`, t: 1.4 };
      }
      // Casters throw slow, dodgeable bolts at the nearest hero, now and then a ring of them.
      const C = e.def.caster;
      if (C && e.stun <= 0 && (e.castT -= dt) <= 0 && d < 420) {
        e.castT = C.every * rnd(0.85, 1.15);
        const a0 = Math.atan2(dy, dx), ring = C.ring && Math.random() < 0.3, n = ring ? C.ring * 3 : C.count;
        for (let i = 0; i < n; i++) {
          const a = ring ? (i / n) * Math.PI * 2 : a0 + (i - (n - 1) / 2) * C.spread;
          S.eshots.push({ x: e.x, y: e.y - 20 * e.def.scale, vx: Math.cos(a) * C.speed, vy: Math.sin(a) * C.speed, dmg: e.dmg * C.dmg * 0.8, life: 3.5, color: C.color, arrow: C.arrow });
        }
      }
      if (d > R * 2.2 && !e.boss) { const a = Math.atan2(lead.y - e.y, lead.x - e.x) + rnd(-0.5, 0.5); e.x = lead.x + Math.cos(a) * (R + 20); e.y = lead.y + Math.sin(a) * (R + 20); continue; }
      e.stun -= dt;
      const sp = e.stun > 0 ? 0 : e.speed * (e.slow > 0 ? (e.slowK || 0.5) : 1);
      // archers hang back at bow range instead of closing in
      const k = e.def.kite && !S.cutting ? (d < e.def.kite * 0.8 ? -0.6 : d < e.def.kite ? 0 : 1) : 1;
      let vx = (dx / d) * sp * k, vy = (dy / d) * sp * k;
      // separation
      let sx = 0, sy = 0, n = 0;
      near(e.x, e.y, e.r, (o) => { if (o === e || n > 5) return; const ox = e.x - o.x, oy = e.y - o.y, od = Math.hypot(ox, oy) || 0.1; const push = (e.r + o.r - od) / (e.r + o.r); if (push > 0) { sx += (ox / od) * push; sy += (oy / od) * push; n++; } });
      vx += sx * 60; vy += sy * 60;
      e.x += (vx + e.kx) * dt; e.y += (vy + e.ky) * dt;
      // trees and rocks block regular foes (they slide around them); big bosses smash through
      if (!e.boss && collide(e, Math.min(12, e.r * 0.7))) { e.kx *= 0.5; e.ky *= 0.5; }
      e.kx *= Math.pow(0.002, dt); e.ky *= Math.pow(0.002, dt);
      e.slow -= dt; e.flash -= dt; e.touch -= dt;
      e.dir = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? "right" : "left") : (dy > 0 ? "down" : "up");
      e.frame = (e.frame + dt * 8 * (sp / 60)) % 8;
      if (d < e.r + 10 && e.touch <= 0) {
        e.touch = 1.0;
        const dmg = Math.max(1, e.dmg - M.armor);
        if (!e.boss) { e.kx -= (dx / d) * 140; e.ky -= (dy / d) * 140; }
        if (S.dashUntil > S.t) continue;
        const who = hurtHero(tgt, dmg); if (S.over) return;
        // Riposte: the hero who took the hit answers it.
        if (who && who.k.riposte && !who.down) { CUR = who; damage(e, stats(who).dmg * who.k.riposte, { kx: (-dx / d) * 80, ky: (-dy / d) * 80 }); CUR = null; S.fx.push({ kind: "arc", x: who.x, y: who.y - 14, a: Math.atan2(-dy, -dx), arc: 1.2, r: 40, t: 0.15, max: 0.15, color: "#9fd3ff" }); }
      }
    }
    // shots
    for (const p of S.shots) {
      if (p.target) {
        if (p.target.dead) p.target = nearest(p.x, p.y, 300);
        if (p.target) { const a = Math.atan2(p.target.y - 14 - p.y, p.target.x - p.x), cur = Math.atan2(p.vy, p.vx); let da = Math.atan2(Math.sin(a - cur), Math.cos(a - cur)); const na = cur + clamp(da, -7 * dt, 7 * dt), sp = Math.hypot(p.vx, p.vy); p.vx = Math.cos(na) * sp; p.vy = Math.sin(na) * sp; }
      }
      p.x += p.vx * dt; p.y += p.vy * dt; p.life -= dt; p.a = Math.atan2(p.vy, p.vx);
      CUR = p.by || null;
      near(p.x, p.y + 14, p.r, (e) => {
        if (p.life <= 0 || p.hit.has(e)) return;
        p.hit.add(e);
        if (p.kind === "fireball") { explode(p); p.life = 0; return; }
        damage(e, p.dmg, { kx: (p.vx / 400) * 40, ky: (p.vy / 400) * 40 });
        if (p.pierce-- <= 0) p.life = 0;
      });
      if (p.life <= 0 && p.kind === "fireball" && !p.boom) explode(p);
    }
    CUR = null;
    S.shots = S.shots.filter((p) => p.life > 0);
    for (const p of S.eshots) {
      p.x += p.vx * dt; p.y += p.vy * dt; p.life -= dt;
      if (S.dashUntil > S.t) continue;
      for (const m of S.members) if (!m.down && (m.x - p.x) ** 2 + (m.y - 16 - p.y) ** 2 < 13 * 13) { p.life = 0; hurtHero(m, Math.max(1, p.dmg - M.armor)); if (S.over) return; break; }
    }
    S.eshots = S.eshots.filter((p) => p.life > 0);
    function explode(p) {
      if (p.boom) return; p.boom = true;
      S.fx.push({ kind: "boom", x: p.x, y: p.y, r: p.area, t: 0.3, max: 0.3 }); singe(p.x, p.y, p.area);
      near(p.x, p.y + 14, p.area, (e) => damage(e, p.dmg));
    }
    // effects
    for (const f of S.fx) {
      f.t -= dt; CUR = f.by || null;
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
    CUR = null;
    S.fx = S.fx.filter((f) => f.t > 0);
    for (const z of S.zones) {
      z.t -= dt; z.tick -= dt; CUR = z.by || null;
      if (z.tick <= 0) { z.tick = z.tickEvery; near(z.x, z.y, z.r, (e) => damage(e, z.dmg, { slow: z.slowFor || 0.6, slowK: z.slowK, stun: z.stun })); }
    }
    CUR = null;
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
    else if (!tgt.k.defend) {
      // Defenders step in front of hits meant for an ally beside them, while they can stand it.
      for (const q of S.members) if (q !== tgt && !q.down && q.k.defend && q.hp > q.maxHp * 0.25 && (q.x - tgt.x) ** 2 + (q.y - tgt.y) ** 2 < 55 * 55) { tgt = q; q.blockT = 0.25; break; }
    }
    const k = tgt.k;
    if (k.dodge && Math.random() < k.dodge) { if (S.nums.length < 70) S.nums.push({ x: tgt.x, y: tgt.y - 40, v: "miss", t: 0.6 }); return tgt; }
    const dr = Math.min(0.8, M.dr + (k.dr || 0) + 0.01 * (tgt.fury || 0) + (tgt !== leader() ? T.guardDr || 0 : 0));
    dmg = Math.max(1, dmg - (k.armor || 0)) * (1 - dr);
    tgt.hp -= dmg * (tgt.guardUntil > S.t || tgt.rageUntil > S.t ? 0.5 : 1); tgt.hurt = 0.2; if (tgt === leader()) S.hurt = 0.25;
    if (tgt.hp <= 0) knockDown(tgt);
    return tgt;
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
  // Floors: grass and dirt come from the tile sheets; cave rock and flagstones are drawn here.
  let roadPat = null;
  function makeFloor(kind, filter) {
    const c = document.createElement("canvas"); c.width = c.height = 256;
    const x = c.getContext("2d");
    if (kind === "mine") {
      // packed rosy-brown earth of a dug mine, pebbles and cart ruts
      const R = (i, j, k) => hashf(i, j, k);
      x.fillStyle = "#8c5c4a"; x.fillRect(0, 0, 256, 256);
      for (let i = 0; i < 70; i++) { x.fillStyle = R(i, 1, 31) < 0.5 ? "#96654f" : "#7e5040"; x.beginPath(); x.ellipse(R(i, 2, 32) * 256, R(i, 3, 33) * 256, 8 + R(i, 4, 34) * 24, 5 + R(i, 5, 35) * 12, R(i, 6, 36) * 3, 0, 7); x.fill(); }
      for (let i = 0; i < 220; i++) { const v = R(i, 7, 37); x.fillStyle = v < 0.4 ? "#6a4234" : v < 0.8 ? "#a87862" : "#5a5550"; x.fillRect(Math.floor(R(i, 8, 38) * 256), Math.floor(R(i, 9, 39) * 256), v > 0.8 ? 3 : 2, 2); }
      for (let i = 0; i < 14; i++) { const px = Math.floor(R(i, 10, 40) * 250), py = Math.floor(R(i, 11, 41) * 250); x.fillStyle = "#4e4a48"; x.fillRect(px, py, 5, 4); x.fillStyle = "#7a7470"; x.fillRect(px + 1, py, 3, 2); }
      return ctx.createPattern(c, "repeat");
    }
    if (kind === "cave" || kind === "stone") {
      const R = (i, j, k) => hashf(i, j, k);
      if (kind === "cave") {
        x.fillStyle = "#2e2925"; x.fillRect(0, 0, 256, 256);
        for (let i = 0; i < 90; i++) { x.fillStyle = R(i, 1, 1) < 0.5 ? "#38312c" : "#25201d"; x.beginPath(); x.ellipse(R(i, 2, 2) * 256, R(i, 3, 3) * 256, 6 + R(i, 4, 4) * 22, 4 + R(i, 5, 5) * 12, R(i, 6, 6) * 3, 0, 7); x.fill(); }
        for (let i = 0; i < 160; i++) { x.fillStyle = R(i, 7, 7) < 0.5 ? "#4a423b" : "#1c1816"; x.fillRect(Math.floor(R(i, 8, 8) * 256), Math.floor(R(i, 9, 9) * 256), 2, 2); }
        x.strokeStyle = "#191513"; x.lineWidth = 1;
        for (let i = 0; i < 9; i++) { let px = R(i, 10, 10) * 256, py = R(i, 11, 11) * 256; x.beginPath(); x.moveTo(px, py); for (let k = 0; k < 4; k++) { px += (R(i, k, 12) - 0.5) * 30; py += (R(i, k, 13) - 0.5) * 30; x.lineTo(px, py); } x.stroke(); }
      } else {
        x.fillStyle = "#2b2825"; x.fillRect(0, 0, 256, 256);
        for (let j = 0; j < 8; j++) for (let i = -1; i < 8; i++) {
          const ox = (j % 2) * 16, v = R(i, j, 21), g = 78 + Math.floor(v * 22);
          x.fillStyle = `rgb(${g},${g - 4},${g - 10})`; x.fillRect(i * 32 + ox + 1, j * 32 + 1, 30, 30);
          x.fillStyle = `rgba(255,255,255,0.06)`; x.fillRect(i * 32 + ox + 1, j * 32 + 1, 30, 2);
          if (R(i, j, 22) < 0.3) { x.fillStyle = "rgba(0,0,0,0.18)"; x.fillRect(i * 32 + ox + 4 + R(i, j, 23) * 18, j * 32 + 6 + R(i, j, 24) * 18, 5, 3); }
          if (R(i, j, 25) < 0.12) { x.fillStyle = "rgba(70,110,50,0.35)"; x.fillRect(i * 32 + ox + 2, j * 32 + 26, 12, 4); }
        }
      }
    } else {
      const g = tileImg(kind === "dirt" ? "dirt" : "grass"); if (!g) return null;
      if (filter) x.filter = filter; // each place recolors the grass: swamp, ash, night
      for (let i = 0; i < 8; i++) for (let j = 0; j < 8; j++) x.drawImage(g, Math.floor(hashf(i, j) * 3) * 32, 5 * 32, 32, 32, i * 32, j * 32, 32, 32);
    }
    return ctx.createPattern(c, "repeat");
  }
  const makeGround = () => makeFloor(ST.floor || "grass", ST.ground);
  // ---------- scenery you can't walk through ----------
  // Footprint radius (world px at scale 1) of each solid kind; the footprint is an ellipse
  // squashed to 60% tall, like the ground under a 3/4-view sprite. Bushes, flowers, small
  // rocks, tracks and the like stay walkable.
  const SOLID = {
    pine1: 10, pine2: 10, pine3: 10, pine4: 9, pine_big: 15, pine_small: 7, pine_tiny: 5, oak_trunk: 10, dead_tree: 9,
    woodpile: 16, sacks: 14, log: 9, outhouse: 14, well: 20, cart: 24, fountain: 24, hay: 13, hay_stack: 30, barrel: 9,
    wheelbarrow: 16, target: 8, stall: 30, stocks: 28, tent: 38, tent_big: 38, wagon: 36, sign_post: 5, anvil: 12,
    crate: 20, cave: 18, cliff: 26, boulder: 15, rock_big: 11, spikes: 9, lamp: 4,
    minecart: 18, torch: 4, crystal: 9,
  };
  const DECO_CELL = 96, decoCache = new Map(); let decoFor = null;
  // What decoration (if any) sits in a 96px world cell. Drawing and collision both use this.
  function decoAt(gx, gy) {
    if (decoFor !== ST) { decoCache.clear(); decoFor = ST; }
    const key = gx * 100003 + gy;
    if (decoCache.has(key)) return decoCache.get(key);
    let out = null;
    const DECO = ST.deco || ["bush"], dens = ST.decoDensity ?? 0.45, road = ST.road;
    if (hashf(gx, gy, 3) <= dens) {
      const px = gx * DECO_CELL + hashf(gx, gy, 9) * DECO_CELL, py = gy * DECO_CELL + hashf(gx, gy, 11) * DECO_CELL;
      // keep the road, the scene's props and the spot where a scene starts clear
      const clear = (road && Math.abs(py - road.y) < road.w / 2 + 24) || (S.props.length && (px * px + py * py < 260 * 260 || S.props.some((p) => (p[1] - px) ** 2 + (p[2] - py) ** 2 < 120 * 120)));
      if (!clear) { const [k, o] = DECO[Math.floor(hashf(gx, gy, 5) * DECO.length)].split(":"); out = { k, o, x: px, y: py }; }
    }
    decoCache.set(key, out);
    return out;
  }
  // The solid shapes of one scenery item: circles {x, y, r} and boxes {x0, y0, x1, y1}.
  function shapesOf(kind, x, y, opt) {
    const sc = typeof opt === "number" ? opt : 1;
    if (kind === "house") { const b = opt || {}; return [{ x0: x, x1: x + (b.w || 4) * 32, y0: y + (b.wallH || 3) * 32 - 30, y1: y + (b.wallH || 3) * 32 }]; }
    if (kind === "house_ruin") return [{ x0: x - 60, x1: x + 60, y0: y - 14, y1: y }];
    if (kind === "beam") return [{ x: x - 24, y, r: 5 }, { x: x + 24, y, r: 5 }];
    if (kind === "mineentrance") return [-72, -40, 40, 72].map((dx) => ({ x: x + dx, y: y - 4, r: 18 })).concat([{ x0: x - 40, x1: x + 40, y0: y - 16, y1: y }]);
    const r = SOLID[kind];
    return r ? [{ x, y, r: r * sc }] : [];
  }
  let propShapes = [], propShapesFor = null;
  function solidsNear(x, y, out) {
    out.length = 0;
    if (propShapesFor !== S.props) { propShapesFor = S.props; propShapes = S.props.flatMap((p) => shapesOf(p[0], p[1], p[2], p[3])); }
    for (const q of propShapes) out.push(q);
    const gx = Math.floor(x / DECO_CELL), gy = Math.floor(y / DECO_CELL);
    for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) { const d = decoAt(gx + i, gy + j); if (d && (SOLID[d.k] || d.k === "beam")) for (const q of shapesOf(d.k, d.x, d.y, d.o)) out.push(q); }
    return out;
  }
  const solidBuf = [];
  // Push a walker of radius r out of anything solid. Returns true if it bumped something.
  function collide(o, r) {
    let hit = false;
    for (const q of solidsNear(o.x, o.y, solidBuf)) {
      if (q.r !== undefined) {
        const R = q.r + r, dx = o.x - q.x, dy = (o.y - q.y) / 0.6;
        if (Math.abs(dx) > R || Math.abs(dy) > R) continue;
        const d = Math.hypot(dx, dy);
        if (d >= R) continue;
        const ux = d ? dx / d : 0, uy = d ? dy / d : 1;
        o.x = q.x + ux * R; o.y = q.y + uy * R * 0.6; hit = true;
      } else {
        const x0 = q.x0 - r, x1 = q.x1 + r, y0 = q.y0 - r * 0.6, y1 = q.y1 + r * 0.6;
        if (o.x <= x0 || o.x >= x1 || o.y <= y0 || o.y >= y1) continue;
        const l = o.x - x0, rr = x1 - o.x, t = o.y - y0, b = y1 - o.y, m = Math.min(l, rr, t, b);
        if (m === l) o.x = x0; else if (m === rr) o.x = x1; else if (m === t) o.y = y0; else o.y = y1;
        hit = true;
      }
    }
    return hit;
  }
  // Scene props: anything in PROPS, a building, or one of a few small things drawn here.
  function drawScenery(kind, x, y, opt) {
    if (kind === "house") { ctx.save(); ctx.translate(Math.round(x), Math.round(y)); drawBuilding(ctx, { x: 0, y: 0, ...opt }); ctx.restore(); return; }
    if (PROPS[kind]) return drawProp(ctx, kind, x, y, opt || 1);
    ctx.save(); ctx.translate(x, y);
    if (kind === "mapcase") { ctx.rotate(0.5); ctx.fillStyle = "#3a2312"; ctx.fillRect(-11, -4, 22, 8); ctx.fillStyle = "#7a4a22"; ctx.fillRect(-10, -3, 20, 6); ctx.fillStyle = "#c9a24a"; ctx.fillRect(-11, -4, 3, 8); ctx.fillRect(8, -4, 3, 8); ctx.fillStyle = "#e8dcb0"; ctx.fillRect(10, -2, 5, 3); }
    else if (kind === "tracks") { ctx.fillStyle = "rgba(40,25,10,0.55)"; for (let i = 0; i < 4; i++) { const ox = (i % 2) * 8 - 4, oy = -i * 12; ctx.beginPath(); ctx.ellipse(ox, oy, 2.5, 4, 0.6, 0, 7); ctx.fill(); ctx.fillRect(ox - 2, oy - 7, 1, 2); ctx.fillRect(ox, oy - 8, 1, 2); ctx.fillRect(ox + 2, oy - 7, 1, 2); } ctx.fillStyle = "rgba(40,25,10,0.3)"; ctx.fillRect(10, -40, 3, 44); }
    else if (kind === "arrows") { for (let i = 0; i < 3; i++) { ctx.save(); ctx.rotate(-0.7 + i * 0.4); ctx.fillStyle = "#4a2e14"; ctx.fillRect(0, -1, 14, 2); ctx.fillStyle = "#e0e0d0"; ctx.fillRect(11, -2, 4, 4); ctx.restore(); } }
    else if (kind === "stream") { ctx.fillStyle = "rgba(70,130,190,0.55)"; ctx.beginPath(); ctx.moveTo(-8, -20); ctx.quadraticCurveTo(20, 60, -10, 140); ctx.lineTo(14, 140); ctx.quadraticCurveTo(40, 60, 8, -20); ctx.fill(); ctx.fillStyle = "rgba(220,240,255,0.5)"; for (let i = 0; i < 6; i++) ctx.fillRect(6 + Math.sin(S.t * 2 + i) * 4, i * 22 + ((S.t * 30) % 22), 4, 1); }
    else if (kind === "house_ruin") { ctx.fillStyle = "#5a554e"; ctx.fillRect(-60, -40, 14, 40); ctx.fillRect(-60, -10, 120, 10); ctx.fillRect(36, -26, 14, 26); ctx.fillStyle = "#3e3a35"; ctx.fillRect(-60, -40, 14, 4); ctx.fillRect(36, -26, 14, 4); ctx.fillStyle = "#1e1b18"; ctx.fillRect(-20, -14, 30, 4); ctx.fillStyle = "#2a2622"; for (let i = 0; i < 5; i++) ctx.fillRect(-40 + i * 18, -4 + (i % 2) * 3, 8, 5); }
    else if (kind === "forgeglow") { const p = 0.5 + 0.5 * Math.sin(S.t * 2); const g = ctx.createRadialGradient(0, 0, 4, 0, 0, 120); g.addColorStop(0, `rgba(140,255,170,${0.5 + p * 0.3})`); g.addColorStop(1, "rgba(40,160,80,0)"); ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(0, 0, 120, 80, 0, 0, 7); ctx.fill(); ctx.fillStyle = "#3a3632"; ctx.fillRect(-40, -30, 80, 34); ctx.fillStyle = "#24211e"; ctx.fillRect(-30, -20, 60, 14); ctx.fillStyle = `rgba(150,255,170,${0.6 + p * 0.4})`; ctx.fillRect(-24, -17, 48, 8); }
    else if (kind === "rails") { // a straight stretch of mine track, opt = length
      const L = opt || 400; ctx.fillStyle = "#4a2e1a"; for (let i = -L / 2; i < L / 2; i += 14) { ctx.fillRect(i, -9, 8, 18); ctx.fillStyle = "#5e3c22"; ctx.fillRect(i, -9, 8, 3); ctx.fillStyle = "#4a2e1a"; }
      ctx.fillStyle = "#3a3c42"; ctx.fillRect(-L / 2, -7, L, 3); ctx.fillRect(-L / 2, 4, L, 3); ctx.fillStyle = "#9aa0aa"; ctx.fillRect(-L / 2, -7, L, 1); ctx.fillRect(-L / 2, 4, L, 1);
    }
    else if (kind === "lava") { // a glowing channel of molten rock, opt = length
      const L = opt || 300, t = S.t;
      ctx.fillStyle = "#3a2420"; ctx.fillRect(-L / 2 - 4, -16, L + 8, 32);
      ctx.fillStyle = "#c8361a"; ctx.fillRect(-L / 2, -11, L, 22);
      ctx.fillStyle = "#f07a22"; for (let i = 0; i < L / 24; i++) { const ox = ((i * 37 + t * 22) % L) - L / 2; ctx.fillRect(ox, -6 + Math.sin(i + t) * 3, 14, 4); }
      ctx.fillStyle = "#ffd04a"; for (let i = 0; i < L / 40; i++) { const ox = ((i * 53 + t * 30) % L) - L / 2; ctx.fillRect(ox, -2 + Math.cos(i * 2 + t) * 4, 5, 2); }
      ctx.fillStyle = "#5a3a30"; for (let i = -L / 2; i < L / 2; i += 18) { ctx.fillRect(i, -16, 10, 4); ctx.fillRect(i + 8, 12, 10, 4); }
      for (let i = -L / 2 + 40; i < L / 2; i += 120) lights.push([x + i, y, 70, "255,110,40"]);
    }
    else if (kind === "ore") { // a heap of ore: opt "gold", "iron" or "blue"
      const C = { gold: ["#8a5a1a", "#e8a830", "#ffd86a"], iron: ["#3e3c40", "#76747a", "#b0aeb4"], blue: ["#1e3a6a", "#3a7ad8", "#9ad0ff"] }[opt || "gold"];
      ctx.fillStyle = "rgba(0,0,0,0.25)"; ctx.beginPath(); ctx.ellipse(0, 2, 20, 6, 0, 0, 7); ctx.fill();
      const pts = [[-12, 0, 7], [0, -2, 9], [12, 0, 7], [-6, -8, 7], [6, -8, 7], [0, -14, 6]];
      for (const [px, py, r] of pts) { ctx.fillStyle = C[0]; ctx.beginPath(); ctx.moveTo(px - r, py); ctx.lineTo(px - r * 0.4, py - r); ctx.lineTo(px + r * 0.6, py - r * 0.8); ctx.lineTo(px + r, py); ctx.lineTo(px, py + r * 0.4); ctx.fill(); ctx.fillStyle = C[1]; ctx.fillRect(px - r * 0.4, py - r * 0.7, r * 0.8, r * 0.5); ctx.fillStyle = C[2]; ctx.fillRect(px - r * 0.2, py - r * 0.7, 2, 2); }
    }
    else if (kind === "crystal") { // blue crystal cluster with a soft glow
      const p = 0.6 + 0.4 * Math.sin(S.t * 2 + x);
      const sh = [[-7, 0, 5, 20, -0.35], [0, 0, 6, 30, 0], [8, 0, 5, 18, 0.4], [-2, 2, 4, 12, -0.15]];
      for (const [px, py, w, h, a] of sh) { ctx.save(); ctx.translate(px, py); ctx.rotate(a); ctx.fillStyle = "#1e3a7a"; ctx.beginPath(); ctx.moveTo(-w, 0); ctx.lineTo(-w, -h * 0.75); ctx.lineTo(0, -h); ctx.lineTo(w, -h * 0.75); ctx.lineTo(w, 0); ctx.fill(); ctx.fillStyle = "#4a9aef"; ctx.fillRect(-w + 1, -h * 0.72, w - 1, h * 0.7); ctx.fillStyle = `rgba(200,235,255,${0.6 + p * 0.4})`; ctx.fillRect(-w + 2, -h * 0.7, 1.5, h * 0.5); ctx.restore(); }
      lights.push([x, y - 12, 46, "90,160,255", 0.5 * p]);
    }
    else if (kind === "eggs") { // a clutch of dragon eggs in a nest of ash; opt = color
      const C = { blue: ["#1e3a7a", "#3a6ad8", "#a8d0ff"], black: ["#1a1a22", "#3a3a4a", "#8a8aa0"], white: ["#8a9aa8", "#d8e4ee", "#ffffff"], purple: ["#3a1a5a", "#7a3ab0", "#d0a8ff"], red: ["#6a160c", "#c4461e", "#ffb07a"] }[opt || "blue"];
      ctx.fillStyle = "rgba(30,25,20,0.55)"; ctx.beginPath(); ctx.ellipse(0, 1, 22, 7, 0, 0, 7); ctx.fill();
      for (const [px, py, r] of [[-9, -2, 6], [8, -1, 6], [0, -5, 7]]) {
        ctx.fillStyle = C[0]; ctx.beginPath(); ctx.ellipse(px, py - r, r * 0.78, r * 1.1, 0, 0, 7); ctx.fill();
        ctx.fillStyle = C[1]; ctx.beginPath(); ctx.ellipse(px - 1, py - r - 1, r * 0.55, r * 0.9, 0, 0, 7); ctx.fill();
        ctx.fillStyle = C[2]; ctx.fillRect(px - 3, py - r * 1.6, 2, 3); ctx.fillRect(px + 1, py - r * 0.8, 1, 1); ctx.fillRect(px - 2, py - r * 0.5, 1, 1);
      }
      lights.push([x, y - 8, 36, "120,150,255", 0.3]);
    }
    else if (kind === "flames") { // something burning: a raided town
      ctx.fillStyle = "#2a1a12"; ctx.fillRect(-12, -4, 24, 6); ctx.fillStyle = "#4a2a18"; ctx.fillRect(-9, -7, 8, 4); ctx.fillRect(2, -6, 9, 3);
      for (let i = 0; i < 5; i++) { const f = Math.sin(S.t * 9 + i * 1.7 + x) * 3, h = 12 + (i % 3) * 5 + f; ctx.fillStyle = i % 2 ? "#ff8a2a" : "#e8461a"; ctx.beginPath(); ctx.moveTo(-10 + i * 5, -3); ctx.quadraticCurveTo(-12 + i * 5 + f, -h * 0.6, -8 + i * 5, -h); ctx.quadraticCurveTo(-4 + i * 5, -h * 0.5, -5 + i * 5, -3); ctx.fill(); }
      ctx.fillStyle = "#ffd04a"; ctx.fillRect(-3, -8 + Math.sin(S.t * 11 + x) * 2, 4, 5);
      lights.push([x, y - 8, 70, "255,120,40", 0.6]);
    }
    else if (kind === "shroom") { // a little patch of glowing cave mushrooms
      for (const [px, py, r, c] of [[-6, 0, 4, "#c84a8a"], [3, -2, 5, "#e0608a"], [9, 2, 3, "#b03a7a"]]) { ctx.fillStyle = "#e8dcc8"; ctx.fillRect(px - 1, py - r, 2, r); ctx.fillStyle = c; ctx.beginPath(); ctx.ellipse(px, py - r, r, r * 0.6, 0, Math.PI, 0); ctx.fill(); ctx.fillStyle = "#ffd0e8"; ctx.fillRect(px - 1, py - r - 2, 1, 1); }
      lights.push([x, y - 4, 28, "255,110,180", 0.35]);
    }
    else if (kind === "beam") { // a timber support frame holding up the tunnel
      ctx.fillStyle = "rgba(0,0,0,0.3)"; ctx.fillRect(-30, -2, 60, 5);
      for (const px of [-28, 20]) { ctx.fillStyle = "#4a2c16"; ctx.fillRect(px, -58, 9, 58); ctx.fillStyle = "#7a4e2a"; ctx.fillRect(px + 1, -58, 4, 58); ctx.fillStyle = "#3a2010"; ctx.fillRect(px + 2, -40, 4, 1); ctx.fillRect(px + 3, -18, 3, 1); }
      ctx.fillStyle = "#4a2c16"; ctx.fillRect(-34, -66, 68, 10); ctx.fillStyle = "#8a5a30"; ctx.fillRect(-34, -66, 68, 3); ctx.fillStyle = "#9a9aa0"; ctx.fillRect(-26, -62, 2, 2); ctx.fillRect(24, -62, 2, 2);
    }
    else if (kind === "minecart") { // an ore cart; opt picks the ore
      const C = { gold: ["#e8a830", "#ffd86a"], iron: ["#76747a", "#b0aeb4"], blue: ["#3a7ad8", "#9ad0ff"] }[opt || "gold"];
      ctx.fillStyle = "rgba(0,0,0,0.3)"; ctx.beginPath(); ctx.ellipse(0, 1, 22, 5, 0, 0, 7); ctx.fill();
      for (const px of [-13, 13]) { ctx.fillStyle = "#26262a"; ctx.beginPath(); ctx.arc(px, -4, 5, 0, 7); ctx.fill(); ctx.fillStyle = "#6a6a72"; ctx.fillRect(px - 1, -5, 2, 2); }
      ctx.fillStyle = "#3e2a1a"; ctx.beginPath(); ctx.moveTo(-21, -26); ctx.lineTo(21, -26); ctx.lineTo(17, -6); ctx.lineTo(-17, -6); ctx.fill();
      ctx.fillStyle = "#6a4426"; ctx.fillRect(-18, -23, 36, 6); ctx.fillRect(-16, -15, 32, 6);
      ctx.fillStyle = "#4a4c54"; ctx.fillRect(-21, -27, 42, 3); ctx.fillRect(-19, -16, 3, 10); ctx.fillRect(16, -16, 3, 10);
      for (let i = 0; i < 7; i++) { ctx.fillStyle = i % 2 ? C[0] : C[1]; ctx.beginPath(); ctx.arc(-14 + i * 4.6, -28 - (i % 3) * 2, 4, 0, 7); ctx.fill(); }
    }
    else if (kind === "torch") { // a torch on an iron stand, flickering
      const fl = Math.sin(S.t * 13 + x) * 0.5 + Math.sin(S.t * 7.3 + y) * 0.5;
      ctx.fillStyle = "rgba(0,0,0,0.3)"; ctx.beginPath(); ctx.ellipse(0, 1, 8, 3, 0, 0, 7); ctx.fill();
      ctx.fillStyle = "#2c2c30"; ctx.fillRect(-1.5, -34, 3, 34); ctx.fillRect(-7, -2, 14, 3); ctx.fillStyle = "#4a2c16"; ctx.fillRect(-3, -40, 6, 8);
      ctx.fillStyle = "#e85a1a"; ctx.beginPath(); ctx.moveTo(-5, -40); ctx.quadraticCurveTo(-5, -50, fl * 2, -56 - fl * 2); ctx.quadraticCurveTo(5, -50, 5, -40); ctx.fill();
      ctx.fillStyle = "#ffc23a"; ctx.beginPath(); ctx.moveTo(-3, -40); ctx.quadraticCurveTo(-2.5, -47, fl, -50); ctx.quadraticCurveTo(3, -47, 3, -40); ctx.fill();
      lights.push([x, y - 46, 90 + fl * 6, "255,170,70"]);
    }
    else if (kind === "mineentrance") { // a timber-framed mouth into the dark
      ctx.fillStyle = "#4a3a32"; ctx.beginPath(); ctx.moveTo(-90, 0); ctx.lineTo(-70, -90); ctx.lineTo(-20, -110); ctx.lineTo(40, -106); ctx.lineTo(80, -84); ctx.lineTo(95, 0); ctx.fill();
      ctx.fillStyle = "#5e4a40"; ctx.beginPath(); ctx.moveTo(-70, -90); ctx.lineTo(-20, -110); ctx.lineTo(40, -106); ctx.lineTo(10, -96); ctx.lineTo(-40, -90); ctx.fill();
      ctx.fillStyle = "#0c0806"; ctx.fillRect(-36, -74, 72, 74);
      ctx.fillStyle = "#4a2c16"; ctx.fillRect(-44, -76, 10, 76); ctx.fillRect(34, -76, 10, 76); ctx.fillRect(-50, -86, 100, 12);
      ctx.fillStyle = "#8a5a30"; ctx.fillRect(-42, -76, 4, 76); ctx.fillRect(36, -76, 4, 76); ctx.fillRect(-50, -86, 100, 3);
      ctx.fillStyle = "#3a3c42"; ctx.fillRect(-20, -6, 3, 6); ctx.fillRect(17, -6, 3, 6);
    }
    ctx.restore();
  }
  const UPRIGHT = new Set(["house", "house_ruin", "beam", "minecart", "torch", "crystal", "mineentrance"]);
  // Props and buildings stand in the world; things north of their base pass behind them.
  const lights = [];
  // break a line of speech into bubble-width rows (uses the current font)
  function wrapText(text, maxW) {
    const out = []; let cur = "";
    for (const w of text.split(" ")) { const t = cur ? cur + " " + w : w; if (cur && ctx.measureText(t).width > maxW) { out.push(cur); cur = w; } else cur = t; }
    if (cur) out.push(cur);
    return out;
  }
  const sceneryBase = (p) => (p[0] === "house" ? p[2] + (p[3].wallH || 3) * 32 : p[2]);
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
    const road = ST.road;
    if (road) {
      if (!roadPat) roadPat = makeFloor("dirt");
      const y0 = road.y - road.w / 2;
      ctx.fillStyle = roadPat || "#7a5a3a"; ctx.fillRect(camX - vw - 2, y0, vw * 2 + 4, road.w);
      ctx.fillStyle = "rgba(0,0,0,0.12)"; ctx.fillRect(camX - vw - 2, y0, vw * 2 + 4, 3); ctx.fillRect(camX - vw - 2, y0 + road.w - 3, vw * 2 + 4, 3);
    }
    lights.length = 0;
    // flat deco (bushes, small rocks, ore...) under everyone; solid deco stands up with the sprites
    const D = DECO_CELL, decoUp = [];
    for (let gx = Math.floor((camX - vw) / D) - 1; gx <= Math.floor((camX + vw) / D) + 1; gx++) for (let gy = Math.floor((camY - vh) / D) - 1; gy <= Math.floor((camY + vh) / D) + 2; gy++) {
      const d = decoAt(gx, gy); if (!d) continue;
      if (SOLID[d.k] || d.k === "beam") decoUp.push({ scenery: [d.k, d.x, d.y, d.o], y: d.y }); else drawScenery(d.k, d.x, d.y, d.o);
    }
    // flat scenery (tracks, map cases, streams, rails, lava) under everyone's feet
    for (const p of S.props) if (!PROPS[p[0]] && !UPRIGHT.has(p[0])) drawScenery(p[0], p[1], p[2], p[3]);
    // zones
    for (const z of S.zones) { ctx.globalAlpha = Math.min(1, z.t * 2) * 0.55; ctx.fillStyle = z.color || "#2d6a1f"; ctx.beginPath(); ctx.ellipse(z.x, z.y, z.r, z.r * 0.7, 0, 0, 7); ctx.fill(); ctx.strokeStyle = z.edge || "#8bd16a"; ctx.lineWidth = 2; ctx.stroke(); ctx.globalAlpha = 1;
      if (z.dark) continue;
      for (let k = 0; k < 6; k++) { const a = k * 1.05 + z.x, rr = z.r * 0.6; ctx.fillStyle = "#a7e07a"; ctx.fillRect(z.x + Math.cos(a) * rr - 1, z.y + Math.sin(a) * rr * 0.7 - 5, 2, 6); } }
    // auras
    for (const m of S.members) {
      if (m.down) continue;
      if (m.atk === "aura") { const s = stats(m); ctx.globalAlpha = 0.18 + 0.06 * Math.sin(S.t * 5); ctx.fillStyle = "#ffe27a"; ctx.beginPath(); ctx.ellipse(m.x, m.y - 6, s.area, s.area * 0.75, 0, 0, 7); ctx.fill(); ctx.globalAlpha = 1; }
      // Glabbagool's reach: anything inside the green is being digested.
      if (m.atk === "engulf") {
        const s = stats(m), p = 0.5 + 0.5 * Math.sin(S.t * 4), g = m.gulpT ? 1 + m.gulpT : 1;
        ctx.globalAlpha = (0.16 + 0.08 * p) * g; ctx.fillStyle = "#6fe07a"; ctx.beginPath(); ctx.ellipse(m.x, m.y - 6, s.area, s.area * 0.72, 0, 0, 7); ctx.fill();
        ctx.globalAlpha = 0.45 * g; ctx.strokeStyle = "#a8ffb0"; ctx.lineWidth = 2; ctx.setLineDash([6, 5]); ctx.lineDashOffset = -S.t * 20; ctx.stroke(); ctx.setLineDash([]); ctx.globalAlpha = 1;
      }
      // Fury: an ember glow under a melee hero who has been fighting for a while.
      if (m.fury > 2) { ctx.globalAlpha = Math.min(0.55, m.fury / 25) * (0.8 + 0.2 * Math.sin(S.t * 9)); ctx.fillStyle = "#ff7a2a"; ctx.beginPath(); ctx.ellipse(m.x, m.y, 18 + m.fury, 6 + m.fury * 0.35, 0, 0, 7); ctx.fill(); ctx.globalAlpha = 1; }
      // Overdrive: a flickering red-gold ring, thicker per stack.
      const od = live(m.odT); if (od) { ctx.globalAlpha = 0.5 + 0.3 * Math.sin(S.t * 14); ctx.strokeStyle = "#ff4a2a"; ctx.lineWidth = 1 + od; ctx.beginPath(); ctx.ellipse(m.x, m.y, 16, 6, 0, 0, 7); ctx.stroke(); ctx.globalAlpha = 1; }
      // A defender just stepped in front of a hit.
      if (m.blockT > 0) { ctx.globalAlpha = m.blockT * 4; ctx.strokeStyle = "#9fd3ff"; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(m.x, m.y - 18, 20, Math.PI * 1.1, Math.PI * 1.9); ctx.stroke(); ctx.globalAlpha = 1; m.blockT -= 1 / 60; }
    }
    // gems and pickups
    for (const g of S.gems) { const c = g.v >= 25 ? "#e5484d" : g.v >= 5 ? "#3fbf6f" : "#4da3ff"; const s = g.v >= 25 ? 6 : g.v >= 5 ? 5 : 4; ctx.fillStyle = c; ctx.beginPath(); ctx.moveTo(g.x, g.y - s); ctx.lineTo(g.x + s * 0.7, g.y); ctx.lineTo(g.x, g.y + s); ctx.lineTo(g.x - s * 0.7, g.y); ctx.fill(); ctx.fillStyle = "rgba(255,255,255,.7)"; ctx.fillRect(g.x - 1, g.y - s * 0.5, 1.5, 2); }
    const PICK = { gold: "🪙", chicken: "🍗", magnet: "📜", chest: "🎁" };
    for (const p of S.pickups) {
      const bob = Math.sin(S.t * 4 + p.x) * 2;
      if (p.kind === "gold") { drawCoin(p.x, p.y + bob, S.t * 5 + p.x * 0.1); continue; }
      const im = emoji(PICK[p.kind], p.kind === "chest" ? 22 : 14); ctx.drawImage(im, p.x - im.width / 2, p.y - im.height / 2 + bob);
    }
    // sprites, y-sorted
    const upright = S.props.filter((p) => PROPS[p[0]] || UPRIGHT.has(p[0])).map((p) => ({ scenery: p, y: sceneryBase(p) }));
    const list = [...S.enemies, ...S.members, ...S.pets.filter((p) => !p.owner.down), ...S.actors, ...upright, ...decoUp].sort((a, b) => a.y - b.y);
    for (const o of list) {
      if (o.scenery) {
        // see-through when one of your heroes is behind it
        const sx = o.scenery[1], sy = o.y, tall = o.scenery[0] === "house" ? 140 : 110;
        const wide = o.scenery[0] === "house" ? ((o.scenery[3]?.w || 4) * 16) : 30, cx0 = o.scenery[0] === "house" ? sx + wide : sx;
        const behind = S.members.some((m) => !m.down && m.y < sy && m.y > sy - tall && Math.abs(m.x - cx0) < wide + 10);
        if (behind) ctx.globalAlpha = 0.5;
        drawScenery(o.scenery[0], o.scenery[1], o.scenery[2], o.scenery[3]);
        ctx.globalAlpha = 1; continue;
      }
      const isE = !!o.def, sc = (o.sheet.scale || 1) * (o.zoom || 1);
      const fw = o.sheet.foot ? o.sheet.foot / 2 + 2 : 11; // big beasts cast wide shadows
      ctx.fillStyle = "rgba(0,0,0,.28)"; ctx.beginPath(); ctx.ellipse(o.x, o.y, fw * sc, Math.max(4, fw * 0.3) * sc, 0, 0, 7); ctx.fill();
      if (isE && (o.elite || o.boss)) { ctx.strokeStyle = o.boss ? "#e5484d" : "#f5c542"; ctx.lineWidth = 2; ctx.beginPath(); ctx.ellipse(o.x, o.y, 14 * sc, 5 * sc, 0, 0, 7); ctx.stroke(); }
      const sheet = !S.cutting && ((isE && o.flash > 0) || (!isE && o.hurt > 0.1)) ? flashOf(o.sheet) : o.sheet;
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
    // enemy bolts
    for (const p of S.eshots) {
      if (p.arrow) { const a = Math.atan2(p.vy, p.vx); ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(a); ctx.fillStyle = "#6a4420"; ctx.fillRect(-9, -0.8, 14, 1.6); ctx.fillStyle = "#e8e0d0"; ctx.beginPath(); ctx.moveTo(8, 0); ctx.lineTo(4, -2.6); ctx.lineTo(4, 2.6); ctx.fill(); ctx.fillStyle = "#c83a2a"; ctx.fillRect(-10, -2.2, 3, 1.4); ctx.fillRect(-10, 0.8, 3, 1.4); ctx.restore(); continue; }
      ctx.globalAlpha = 0.35; ctx.fillStyle = p.color; ctx.beginPath(); ctx.arc(p.x, p.y, 8, 0, 7); ctx.fill();
      ctx.globalAlpha = 1; ctx.beginPath(); ctx.arc(p.x, p.y, 4.5, 0, 7); ctx.fill(); ctx.fillStyle = "#fff"; ctx.fillRect(p.x - 1.5, p.y - 1.5, 3, 3);
    }
    // effects
    for (const f of S.fx) {
      const k = f.t / f.max;
      if (f.kind === "arc") { ctx.globalAlpha = k; ctx.strokeStyle = f.color || "#fff"; ctx.lineWidth = 6 * k + 2; ctx.beginPath(); ctx.arc(f.x, f.y, f.r * (1.1 - k * 0.3), f.a - f.arc / 2, f.a + f.arc / 2); ctx.stroke(); ctx.globalAlpha = 1; }
      else if (f.kind === "flame") { ctx.globalAlpha = Math.min(1, k * 2); ctx.fillStyle = f.struck ? "#ffcf4a" : "rgba(255,240,180,.5)"; const w = f.struck ? f.r : 6; ctx.fillRect(f.x - w / 2, f.y - 120, w, 120); ctx.beginPath(); ctx.ellipse(f.x, f.y, f.r, f.r * 0.6, 0, 0, 7); ctx.fill(); ctx.globalAlpha = 1; }
      else if (f.kind === "boom") { ctx.globalAlpha = k; ctx.fillStyle = "#ff8a2a"; ctx.beginPath(); ctx.arc(f.x, f.y, f.r * (1.2 - k * 0.5), 0, 7); ctx.fill(); ctx.globalAlpha = 1; }
      else if (f.kind === "wave") { const r = f.r * (1 - k); ctx.globalAlpha = k; ctx.strokeStyle = "#cfe8ff"; ctx.lineWidth = 5; ctx.beginPath(); ctx.ellipse(f.x, f.y, r, r * 0.75, 0, 0, 7); ctx.stroke(); ctx.globalAlpha = 1; }
      else if (f.kind === "bolt") { ctx.globalAlpha = k; ctx.strokeStyle = "#cfe9ff"; ctx.lineWidth = 3; ctx.beginPath(); f.pts.forEach(([x, y], i) => { const jx = i ? rnd(-4, 4) : 0; i ? ctx.lineTo(x + jx, y + jx) : ctx.moveTo(x, y); }); ctx.stroke(); ctx.strokeStyle = "#fff"; ctx.lineWidth = 1; ctx.stroke(); ctx.globalAlpha = 1; }
      else if (f.kind === "power") { ctx.globalAlpha = k; ctx.strokeStyle = f.color; ctx.lineWidth = 4; ctx.beginPath(); ctx.ellipse(f.x, f.y, f.r * (1.2 - k * 0.6), f.r * 0.75 * (1.2 - k * 0.6), 0, 0, 7); ctx.stroke(); ctx.globalAlpha = 1; }
      else if (f.kind === "punch") {
        // An impact star, so each blow of the flurry reads on its own.
        const r = 9 + 10 * (1 - k); ctx.globalAlpha = k; ctx.fillStyle = "#fff7d6"; ctx.strokeStyle = "#ffb02e"; ctx.lineWidth = 2; ctx.beginPath();
        for (let i = 0; i < 10; i++) { const a = (f.a || 0) + (i / 10) * Math.PI * 2, rr = i % 2 ? r * 0.45 : r; i ? ctx.lineTo(f.x + Math.cos(a) * rr, f.y + Math.sin(a) * rr) : ctx.moveTo(f.x + Math.cos(a) * rr, f.y + Math.sin(a) * rr); }
        ctx.closePath(); ctx.fill(); ctx.stroke(); ctx.globalAlpha = 1;
      }
      else if (f.kind === "dash") { ctx.globalAlpha = k * 0.8; ctx.strokeStyle = "#fff"; ctx.lineWidth = 4 * k + 1; ctx.lineCap = "round"; ctx.beginPath(); ctx.moveTo(f.x + (f.tx - f.x) * (1 - k) * 0.6, f.y + (f.ty - f.y) * (1 - k) * 0.6); ctx.lineTo(f.tx, f.ty); ctx.stroke(); ctx.lineCap = "butt"; ctx.globalAlpha = 1; }
      else if (f.kind === "bubble") { const q = 1 - k; ctx.globalAlpha = k * 0.9; ctx.strokeStyle = "#c8ffcf"; ctx.fillStyle = "rgba(111,224,122,.35)"; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(f.x, f.y - q * 18, 2 + q * 4, 0, 7); ctx.fill(); ctx.stroke(); ctx.globalAlpha = 1; }
      else if (f.kind === "breath") {
        const fire = f.max - f.t >= f.warn, len = fire ? f.len : f.len * Math.min(1, (f.max - f.t) / f.warn);
        ctx.globalAlpha = fire ? Math.min(1, f.t * 2) * 0.85 : 0.25 + 0.15 * Math.sin(S.t * 30);
        const bc = f.colors || ["#ff6a1a", "#ffd36b", "#ff2a2a"];
        ctx.fillStyle = fire ? bc[0] : bc[2];
        ctx.beginPath(); ctx.moveTo(f.x, f.y); ctx.arc(f.x, f.y, len, f.a - f.arc / 2, f.a + f.arc / 2); ctx.closePath(); ctx.fill();
        if (fire) { ctx.fillStyle = bc[1]; ctx.beginPath(); ctx.moveTo(f.x, f.y); ctx.arc(f.x, f.y, len * 0.7, f.a - f.arc / 4, f.a + f.arc / 4); ctx.closePath(); ctx.fill(); }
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
    // place tint, cave darkness and glowing lights go under the speech bubbles
    ctx.save(); ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    if (ST.tint) { ctx.fillStyle = ST.tint; ctx.fillRect(0, 0, W, H); }
    // caves and cellars: torchlight around the party, dark at the edges
    if (ST.dark) {
      const cx = W / 2, cy = H / 2 + 20 * zoom, r = Math.max(W, H) * 0.62;
      const g = ctx.createRadialGradient(cx, cy, r * 0.22, cx, cy, r);
      g.addColorStop(0, "rgba(10,6,4,0)"); g.addColorStop(1, `rgba(6,4,3,${ST.dark})`);
      ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    }
    // torches, lava and crystals glow through the gloom
    if (lights.length) {
      ctx.save(); ctx.globalCompositeOperation = "lighter";
      for (const [lx, ly, lr, rgb, a = 0.4] of lights) {
        const sx = (lx - camX) * zoom + W / 2, sy = (ly - camY) * zoom + H / 2, r = lr * zoom;
        if (sx < -r || sy < -r || sx > W + r || sy > H + r) continue;
        const g = ctx.createRadialGradient(sx, sy, 0, sx, sy, r); g.addColorStop(0, `rgba(${rgb},${a})`); g.addColorStop(1, `rgba(${rgb},0)`);
        ctx.fillStyle = g; ctx.fillRect(sx - r, sy - r, r * 2, r * 2);
      }
      ctx.restore();
    }
    ctx.restore();
    // speech bubbles, drawn last so they sit above everything
    ctx.font = "bold 10px system-ui, sans-serif"; ctx.textAlign = "center";
    const placed = [];
    for (const m of [...S.members, ...S.actors]) {
      if (!m.say || m.down) continue;
      const sc = m.sheet.scale || 1, ox = m.x, oy = m.y - 62 * sc - 8;
      // a speaker off screen still gets heard: the bubble waits at the screen edge, with their name
      const off = ox < camX - vw + 20 || ox > camX + vw - 20 || oy < camY - vh + 40 || m.y > camY + vh;
      const lines = off ? (m.say.offLines || (m.say.offLines = wrapText(`${m.name}: ${m.say.text}`, 150))) : (m.say.lines || (m.say.lines = wrapText(m.say.text, 150))), lh = 12;
      const tw = Math.max(...lines.map((t) => ctx.measureText(t).width)) + 14, th = lines.length * lh + 7;
      const bx = clamp(ox, camX - vw + tw / 2 + 6, camX + vw - tw / 2 - 6);
      let by = clamp(oy, camY - vh + th + 46, camY + vh - 70); // the bubble's bottom edge
      // stack bubbles that would overlap
      for (let k = 0; k < 6 && placed.some((q) => Math.abs(q.x - bx) < (q.w + tw) / 2 && by > q.y - q.h - 4 && by - th < q.y + 4); k++) by -= 16;
      placed.push({ x: bx, y: by, w: tw, h: th });
      ctx.globalAlpha = Math.min(1, m.say.t * 3, m.say.max ? (m.say.max - m.say.t) * 6 + 0.2 : 1);
      ctx.fillStyle = "#fffdf4"; ctx.strokeStyle = "#2a1a0a"; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.roundRect(bx - tw / 2, by - th, tw, th, 7); ctx.fill(); ctx.stroke();
      if (!off) {
        ctx.beginPath(); ctx.moveTo(bx - 5, by); ctx.lineTo(bx, by + 7); ctx.lineTo(bx + 5, by); ctx.closePath(); ctx.fill();
        ctx.beginPath(); ctx.moveTo(bx - 5, by); ctx.lineTo(bx, by + 7); ctx.lineTo(bx + 5, by); ctx.stroke();
        ctx.fillStyle = "#fffdf4"; ctx.fillRect(bx - 4, by - 2, 8, 2.5);
      }
      ctx.fillStyle = "#2a1a0a"; lines.forEach((t, k) => ctx.fillText(t, bx, by - th + 12 + k * lh)); ctx.globalAlpha = 1;
    }
    ctx.restore();
    // hurt vignette
    if (S.hurt > 0) { ctx.fillStyle = `rgba(200,0,0,${S.hurt * 0.6})`; ctx.fillRect(0, 0, W, 6); ctx.fillRect(0, H - 6, W, 6); ctx.fillRect(0, 0, 6, H); ctx.fillRect(W - 6, 0, 6, H); }
    // joystick
    if (joy.on) { const r = canvas.getBoundingClientRect(); const sx = joy.sx - r.left, sy = joy.sy - r.top; let dx = joy.x - joy.sx, dy = joy.y - joy.sy; const d = Math.hypot(dx, dy); if (d > 45) { dx *= 45 / d; dy *= 45 / d; }
      ctx.globalAlpha = 0.35; ctx.fillStyle = "#fff"; ctx.beginPath(); ctx.arc(sx, sy, 48, 0, 7); ctx.fill(); ctx.globalAlpha = 0.7; ctx.beginPath(); ctx.arc(sx + dx, sy + dy, 20, 0, 7); ctx.fill(); ctx.globalAlpha = 1; }
    if (S.cutting) {
      // letterbox bars, like an old RPG cut scene
      const bh = Math.round(H * 0.07); ctx.fillStyle = "#000"; ctx.fillRect(0, 0, W, bh); ctx.fillRect(0, H - bh, W, bh);
    } else drawHud();
    if (CUT.fade > 0) { ctx.fillStyle = `rgba(0,0,0,${CUT.fade})`; ctx.fillRect(0, 0, W, H); }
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
    ctx.font = "bold 10px system-ui, sans-serif"; ctx.textAlign = "right"; ctx.fillStyle = "#fff"; ctx.fillText(`VALOR ${S.level}`, W - 6, 9);
    const top = 16;
    ctx.textAlign = "center"; ctx.font = "bold 20px system-ui, sans-serif";
    ctx.fillStyle = "#000"; const clock = fmtTime(S.t);
    ctx.fillText(clock, W / 2 + 1, top + 19); ctx.fillStyle = "#fff"; ctx.fillText(clock, W / 2, top + 18);
    ctx.font = "bold 10px system-ui, sans-serif"; ctx.fillStyle = "rgba(255,255,255,.75)";
    ctx.fillText(STORY ? `Ch. ${CHAP.id} · ${title(ST.place || "")}` : `${fill(ST.place)}${loop() ? ` · Night ${loop() + 1}` : ""}`, W / 2, top + 30);
    if (S.tankUntil > S.t && S.tank && !S.tank.down) { ctx.font = "bold 11px system-ui, sans-serif"; ctx.fillStyle = "#ffcf6a"; ctx.fillText(`🛡️ ${S.tank.name} is taking it · ${Math.ceil(S.tankUntil - S.t)}s`, W / 2, top + 44); }
    { // active timed buffs: shows the stack count and when the next stack runs out
      const buffs = [];
      if (live(S.boonT)) buffs.push(`🎖️ Boon ×${S.boonT.length} · ${Math.ceil(S.boonT[0] - S.t)}s`);
      for (const m of S.members) if (live(m.odT)) buffs.push(`💥 ${m.name} ×${m.odT.length} · ${Math.ceil(m.odT[0] - S.t)}s`);
      if (buffs.length) { ctx.font = "bold 10px system-ui, sans-serif"; ctx.fillStyle = "#ffd38a"; const y = top + (S.tankUntil > S.t ? 58 : 44); ctx.fillText(buffs.join("   "), W / 2, y); }
    }
    ctx.font = "bold 12px system-ui, sans-serif"; ctx.textAlign = "left";
    const hpw = Math.min(220, W * 0.42);
    bar(8, top + 4, hpw, 14, S.hp / S.maxHp, S.hp / S.maxHp < 0.3 ? "#e5484d" : "#3fbf6f");
    ctx.fillStyle = "#fff"; ctx.fillText(`${Math.ceil(S.hp)} / ${S.maxHp}`, 12, top + 15);
    ctx.textAlign = "right";
    const gtxt = `💀 ${S.kills}   🪙 ${Math.round(S.gold)}`;
    ctx.fillStyle = "#000"; ctx.fillText(gtxt, W - 7, top + 55); ctx.fillStyle = "#fff"; ctx.fillText(gtxt, W - 8, top + 54);
    drawQuest(8, top + 24, Math.min(200, W * 0.46));
    if (S.banner) { ctx.font = "bold 15px system-ui, sans-serif"; ctx.textAlign = "center"; const y = H * 0.27; ctx.globalAlpha = Math.min(1, S.banner.t * 2); const w = Math.min(W - 20, ctx.measureText(S.banner.text).width + 30); ctx.fillStyle = "rgba(20,10,5,.75)"; ctx.fillRect(W / 2 - w / 2, y - 18, w, 28); ctx.fillStyle = "#ffe9a8"; ctx.fillText(S.banner.text, W / 2, y + 1, W - 30); ctx.globalAlpha = 1; }
  }

  // ---------- quest log ----------
  // A small see-through list under the health bar: the chapter's fights in order, done, current, or still a mystery.
  const bossName = (id) => MONSTERS[id].name.split(",")[0];
  const FIGHTS = STORY ? (() => {
    const out = []; let script = CHAP.intro;
    for (let g = 0; script && g < 8; g++) {
      const k = script.filter((x) => x.stage).map((x) => x.stage).reverse().find((x) => CHAP.stages[x]?.waves);
      if (!k || out.includes(k)) break;
      out.push(k); script = CHAP.stages[k].after;
    }
    return out;
  })() : [];
  function questLines() {
    if (!STORY) {
      const b = ST.bosses[S.bossIdx], L = [["🌙 Free play: survive the night", 0]];
      L.push([b ? `▸ ${bossName(b.id)} comes in ${fmtTime(Math.max(0, b.at - local()))}` : `▸ Hold out: the road moves on in ${fmtTime(Math.max(0, SEG - local()))}`, 1]);
      if (best) L.push([`${S.t > best ? "✓" : "○"} Beat your longest night (${fmtTime(best)})`, S.t > best ? 2 : 3]);
      return L;
    }
    const L = [[`📜 Ch. ${CHAP.id}: ${title(CHAP.name)}`, 0]], cur = FIGHTS.indexOf(S.stageKey);
    FIGHTS.forEach((k, i) => {
      const st = CHAP.stages[k], end = st.bosses.find((b) => b.ends) || st.bosses[st.bosses.length - 1];
      if (i < cur || (i === cur && S.stageDone)) L.push([`✓ Defeat ${bossName(end.id)}`, 2]);
      else if (i === cur) {
        const up = S.bossIdx > st.bosses.indexOf(end);
        L.push([up ? `▸ Defeat ${bossName(end.id)}` : `▸ ${st.quest ? fill(st.quest) : `Survive ${title(st.place)}`} · ${fmtTime(Math.max(0, end.at - S.st))}`, 1]);
      } else L.push(["○ ???", 3]);
    });
    return L;
  }
  function drawQuest(x, y, w) {
    const L = questLines(), lh = 13;
    ctx.save(); ctx.font = "bold 10px system-ui, sans-serif"; ctx.textAlign = "left";
    ctx.fillStyle = "rgba(15,10,5,0.34)"; ctx.fillRect(x, y, w, L.length * lh + 6);
    L.forEach(([t, kind], i) => {
      ctx.fillStyle = ["#ffe9a8", "#ffffff", "rgba(170,230,170,0.85)", "rgba(255,255,255,0.45)"][kind];
      ctx.fillText(t, x + 5, y + 12 + i * lh, w - 10);
    });
    ctx.restore();
  }

  // ---------- stages and cut scenes ----------
  // A cut scene is a list of steps (see campaigns.js). While one plays, the fight is frozen and the
  // party is walked around by the script; taps (or space) advance the dialogue.
  const CUT = { fade: STORY ? 1 : 0, fadeTo: STORY ? 1 : 0, fadeRes: null, walk: null, wait: null, say: null, skip: false };
  const dlg = root.querySelector(".dlg"), catcher = root.querySelector(".cut-catch"), titleEl = root.querySelector(".cut-title"), skipBtn = root.querySelector(".cut-skip");
  const castOf = (k) => CAMP?.cast[k];
  const G = STORY ? GUIDE[CAMP.id] || {} : {}, roleOf = (k) => G.roles?.[k]?.role;
  const cardEl = root.querySelector(".story-card");
  // A card over the scene (the chapter's map and recap, a boss's introduction). Resolves on a tap or the button.
  function showCard(html, after) {
    return new Promise((res) => {
      if (CUT.skip || S.bot) return res();
      cardEl.innerHTML = html; cardEl.classList.remove("hidden");
      CUT.card = { res };
      after?.(cardEl);
      cardEl.querySelector("[data-go]")?.addEventListener("click", (e) => { e.stopPropagation(); closeCard(); });
    });
  }
  function closeCard() { if (!CUT.card) return; const r = CUT.card.res; CUT.card = null; cardEl.classList.add("hidden"); cardEl.innerHTML = ""; r(); }
  // Before a chapter: where we are on the map, and what happened so far.
  function recapCard() {
    const R = G.chapters?.[CHAP.id]; if (!R) return;
    return showCard(`<div class="card recap"><small class="eyebrow">Chapter ${CHAP.id} of ${CAMP.chapters.length} · ${esc(title(CAMP.name))}</small><h2>${esc(title(CHAP.name))}</h2>
      ${G.map ? `<canvas class="recap-map"></canvas>` : ""}
      <p class="recap-text"><b>${CHAP.id === 1 ? "Our story begins…" : "Previously…"}</b> ${esc(prose(R.recap))}</p>
      <button class="btn primary" data-go>Begin ▸</button></div>`, (el) => { const c = el.querySelector(".recap-map"); if (c) requestAnimationFrame(() => drawMap(c, G.map, { done: CHAP.id - 1, next: CHAP.id })); });
  }
  // A boss arrives: who they are and why you're fighting them.
  function bossCard(id) {
    const about = BOSS_ABOUT[id]; if (!about) return;
    return showCard(`<div class="card boss-intro"><canvas class="boss-face" width="112" height="112"></canvas><div><small class="eyebrow">${MONSTERS[id].final ? "The final foe" : "Boss"}</small>
      <h2>${esc(MONSTERS[id].name)}</h2><p>${esc(prose(about))}</p><button class="btn primary" data-go>Fight! ⚔️</button></div></div>`, (el) => {
      const c = el.querySelector(".boss-face"), x = c.getContext("2d"), sh = monsterSheets[id]; if (!sh) return;
      x.imageSmoothingEnabled = false; x.drawImage(sh.canvas, 0, 2 * 64, 64, 64, 0, 0, 112, 112);
    });
  }
  function enterSegment(seg) {
    S.seg = seg; ST = segStage(seg); S.bossIdx = 0; groundPat = null;
    S.banner = { text: `🌄 ${ST.place}${loop() ? ` · Night ${loop() + 1}` : ""}`, t: 3 };
  }
  function teleport(x, y) { S.members.forEach((m, i) => { m.x = x - (i % 3) * 10; m.y = y + Math.floor(i / 3) * 10 + (i % 3) * 4; }); S.trail = []; }
  function setStage(key, at = [0, 0]) {
    ST = CHAP.stages[key]; S.stageKey = key;
    S.st = 0; S.bossIdx = 0; S.eventIdx = 0; S.stageDone = false; S.afterAt = 0;
    S.enemies = []; S.shots = []; S.eshots = []; S.zones = []; S.fx = []; S.nums = []; S.parts = []; S.gems = []; S.pickups = [];
    S.props = ST.props || []; S.actors = []; groundPat = null;
    S.nextRing = Math.max(S.nextRing, S.t + 75); S.nextElite = Math.max(S.nextElite, S.t + 45);
    if (ST.waves) S.fights = (S.fights || 0) + 1;
    // a breather between scenes: everyone gets back up
    for (const m of S.members) { m.orbit = 0; if (m.down) { m.down = false; m.hp = m.maxHp * 0.5; } m.hurt = 0; }
    totals();
    teleport(at[0], at[1]);
  }
  async function stageOver() {
    for (const g of S.gems) gainXp(g.v);
    for (const p of S.pickups) { if (p.kind === "gold") S.gold += p.v * M.gold; else if (p.kind === "chest") openChest(p.boss); }
    S.gems = []; S.pickups = [];
    const final = ST.final;
    await play(ST.after || []);
    if (final && !S.over) finish(true);
  }
  async function play(steps) {
    S.cutting++; root.classList.add("cutting"); catcher.classList.remove("hidden"); skipBtn.classList.remove("hidden"); keys.clear(); joy.on = false;
    try { let prev = null; for (const st of steps) { if (S.over) break; await step(st, prev); prev = st; } }
    finally {
      if (--S.cutting <= 0) { S.cutting = 0; CUT.skip = false; root.classList.remove("cutting"); catcher.classList.add("hidden"); skipBtn.classList.add("hidden"); last = performance.now(); }
    }
  }
  function pushBack() { const l = leader(); for (const e of S.enemies) { const dx = e.x - l.x, dy = e.y - l.y, d = Math.hypot(dx, dy) || 1; if (d < 320 && !e.boss) { e.kx += (dx / d) * 700; e.ky += (dy / d) * 700; } } }
  const wait = (t) => new Promise((res) => { if (CUT.skip) return res(); CUT.wait = { t, res }; });
  const fadeTo = (v) => new Promise((res) => { CUT.fadeTo = v; if (CUT.skip) { CUT.fade = v; return res(); } CUT.fadeRes = res; });
  const walkTo = (x, y) => new Promise((res) => { if (CUT.skip) { teleport(x, y); return res(); } CUT.walk = { x, y, res }; });
  async function step(st, prev) {
    if (st.stage) { await fadeTo(1); setStage(st.stage, st.at); await fadeTo(0); }
    else if (st.title) {
      titleEl.innerHTML = `<small>${esc(fill(st.title[0]))}</small><b>${esc(title(st.title[1]))}</b>`; titleEl.classList.remove("hidden");
      await wait(2.8); titleEl.classList.add("hidden");
    }
    else if (st.say) await sayCut(st.say[0], st.say[1]);
    else if (st.recap) await recapCard();
    else if (st.bossIntro) await bossCard(st.bossIntro);
    else if (st.walk) await walkTo(st.walk[0], st.walk[1]);
    else if (st.npc) await placeNpc(st, prev);
    else if (st.npcWalk) {
      const a = S.actors.find((q) => q.key === st.npcWalk[0]); if (!a) return;
      const to = { x: a.x + st.npcWalk[1], y: a.y + st.npcWalk[2] };
      await new Promise((res) => { if (CUT.skip) { a.x = to.x; a.y = to.y; return res(); } a.to = { ...to, res }; });
    }
    else if (st.remove) S.actors = S.actors.filter((a) => a.key !== st.remove);
    else if (st.join) await joinNpc(st.join);
    else if (st.banner) S.banner = { text: fill(st.banner).replace(/^(\P{L}*)(\p{Ll})/u, (m, a, b) => a + b.toUpperCase()), t: 3.2 };
    else if (st.wait) await wait(st.wait);
    else if (st.push) pushBack();
    else if (st.buff === "inspire") S.inspireUntil = S.t + (st.t || 20);
  }
  async function placeNpc(st, prev) {
    const c = castOf(st.npc); if (!c) return;
    const l = leader(), [x, y] = st.near ? [l.x + st.near[0], l.y + st.near[1]] : st.at || [0, 0];
    const sheet = await buildSheet(cleanLook(c.look));
    S.actors = S.actors.filter((a) => a.key !== st.npc);
    // Someone the party finds walks in from off screen. Anyone already there when a scene
    // opens (the step right after a stage change) is simply standing in place. `enter` overrides.
    const walkIn = st.enter ?? !prev?.stage;
    if (!walkIn || CUT.skip) { S.actors.push({ key: st.npc, name: fill(c.name), sheet, x, y, dir: st.dir || "down", frame: 0, moving: false }); return; }
    const fromRight = st.from ? st.from === "right" : st.dir === "left", sx = l.x + (fromRight ? 1 : -1) * (W / 2 / zoom + 30);
    const a = { key: st.npc, name: fill(c.name), sheet, x: sx, y, dir: fromRight ? "left" : "right", frame: 0, moving: true };
    S.actors.push(a);
    await new Promise((res) => { a.to = { x, y, res, speed: 120 }; });
    a.dir = st.dir || "down";
  }
  async function joinNpc(key) {
    const c = castOf(key), a = S.actors.find((q) => q.key === key);
    if (!c || S.members.some((m) => m.npc === key)) return;
    const own = S.members.filter((m) => m.id), lvl = Math.max(1, Math.round(own.reduce((t, m) => t + m.level, 0) / Math.max(1, own.length)));
    const m = await addMember({ name: fill(c.name), look: { ...c.look, cls: c.cls || c.look.cls }, level: lvl }, true);
    m.npc = key; m.hp = m.maxHp; totals();
    if (a) { m.x = a.x; m.y = a.y; S.actors = S.actors.filter((q) => q !== a); }
  }
  function sayCut(who, text) {
    return new Promise((res) => {
      if (CUT.skip) return res();
      const l = leader(), speaker = who === "hero" ? l : who ? (S.members.find((m) => m.npc === who) || S.actors.find((a) => a.key === who)) : null;
      const name = who === "hero" ? l.name : who ? fill(castOf(who)?.name || who) : "";
      dlg.classList.toggle("narrator", !who);
      const role = who && who !== "hero" ? roleOf(who) : null;
      dlg.querySelector(".dlg-who").innerHTML = `${esc(name)}${role ? ` <small class="dlg-role">${esc(fill(role))}</small>` : ""}`;
      const fc = dlg.querySelector(".dlg-face"), fx = fc.getContext("2d");
      fx.clearRect(0, 0, 64, 64); fx.imageSmoothingEnabled = false;
      if (speaker?.sheet) drawFrame(fx, { canvas: speaker.sheet.canvas, scale: 1 }, "down", 0, 32, 100, 1.6);
      const el = dlg.querySelector(".dlg-text"); el.textContent = "";
      dlg.classList.remove("hidden");
      CUT.say = { text: prose(text, { hero: l.name }), shown: 0, res, el };
    });
  }
  function advance() {
    if (CUT.card) return closeCard();
    const q = CUT.say;
    if (!q) { if (CUT.wait && !titleEl.classList.contains("hidden")) { const r = CUT.wait.res; CUT.wait = null; r(); } return; }
    if (q.shown < q.text.length) { q.shown = q.text.length; q.el.textContent = q.text; return; }
    CUT.say = null; dlg.classList.add("hidden"); q.res();
  }
  function flushCut() {
    CUT.skip = true;
    if (CUT.say) { const q = CUT.say; CUT.say = null; dlg.classList.add("hidden"); q.res(); }
    if (CUT.walk) { teleport(CUT.walk.x, CUT.walk.y); const r = CUT.walk.res; CUT.walk = null; r(); }
    if (CUT.wait) { const r = CUT.wait.res; CUT.wait = null; r(); }
    if (CUT.fadeRes) { CUT.fade = CUT.fadeTo; const r = CUT.fadeRes; CUT.fadeRes = null; r(); }
    for (const a of S.actors) if (a.to) { a.x = a.to.x; a.y = a.to.y; const r = a.to.res; a.to = null; r(); }
    titleEl.classList.add("hidden");
    closeCard();
  }
  catcher.addEventListener("pointerdown", (e) => { e.preventDefault(); advance(); });
  dlg.addEventListener("pointerdown", (e) => { e.preventDefault(); advance(); });
  skipBtn.onclick = (e) => { e.stopPropagation(); flushCut(); };
  function cutTick(dt) {
    let ix = 0, iy = 0; const l = leader();
    if (CUT.walk) {
      const dx = CUT.walk.x - l.x, dy = CUT.walk.y - l.y, d = Math.hypot(dx, dy);
      if (d < 3) { const r = CUT.walk.res; CUT.walk = null; r(); }
      else { const k = Math.min(0.68, d / (M.speed * dt)); ix = (dx / d) * k; iy = (dy / d) * k; }
    }
    moveParty(dt, ix, iy, false);
    moveActors(dt);
    if (CUT.wait && (CUT.wait.t -= dt) <= 0) { const r = CUT.wait.res; CUT.wait = null; r(); }
    if (CUT.fade !== CUT.fadeTo) { const d = CUT.fadeTo - CUT.fade; CUT.fade += Math.sign(d) * Math.min(Math.abs(d), dt * 2.5); }
    if (CUT.fadeRes && CUT.fade === CUT.fadeTo) { const r = CUT.fadeRes; CUT.fadeRes = null; r(); }
    const q = CUT.say;
    if (q) {
      if (q.shown < q.text.length) { q.shown = Math.min(q.text.length, q.shown + dt * 75); q.el.textContent = q.text.slice(0, Math.floor(q.shown)); }
      if (S.bot) { advance(); advance(); }
    }
    if (CUT.card && S.bot) closeCard();
    for (const n of S.nums) { n.t -= dt; n.y -= 30 * dt; }
    S.nums = S.nums.filter((n) => n.t > 0);
    for (const p of S.parts) { p.t -= dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 200 * dt; }
    S.parts = S.parts.filter((p) => p.t > 0);
    for (const f of S.fx) f.t -= dt;
    S.fx = S.fx.filter((f) => f.t > 0 && f.kind !== "breath");
  }
  function moveActors(dt) {
    for (const a of S.actors) {
      if (!a.to) continue;
      const dx = a.to.x - a.x, dy = a.to.y - a.y, d = Math.hypot(dx, dy), st = Math.min(d, (a.to.speed || 70) * dt);
      a.x += (dx / (d || 1)) * st; a.y += (dy / (d || 1)) * st; a.moving = true; a.frame = (a.frame + dt * 10) % 8;
      a.dir = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? "right" : "left") : (dy > 0 ? "down" : "up");
      if (d < 2) { a.moving = false; a.frame = 0; const r = a.to.res; a.to = null; r(); }
    }
  }

  // ---------- loop ----------
  let last = performance.now(), raf = 0;
  const frame = (now) => {
    raf = requestAnimationFrame(frame);
    const dt = clamp((now - last) / 1000, 0, 1 / 30); last = now;
    for (let i = 0; i < (S.speed || 1); i++) if (!S.paused && !S.over) (S.cutting ? cutTick(dt) : update(dt));
    if (!S.over) { draw(); syncPowerBar(); }
  };
  raf = requestAnimationFrame(frame);
  // test hook
  window.__run = { S, CUT, finish, gainXp, spawn, addMember, usePower, choices, apply, flushCut, play, stageOver, get ST() { return ST; } };
  if (STORY) play([{ recap: true }, ...CHAP.intro]);
  return done;
}
