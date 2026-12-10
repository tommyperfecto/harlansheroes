// Harlan's Heroes: Downtime Activities: server game rules. State is one JSON document.
import * as C from "../../../public/js/content.js";
import { cleanLook, HERITAGES, HAIR, BEARDS, HAIR_COLORS, EYE_COLORS, OUTFIT_COLORS, CLASSES } from "../../../public/js/looks.js";

export class GameError extends Error {}
const fail = (m) => { throw new GameError(m); };
const rid = () => Math.random().toString(36).slice(2, 10);
const d20 = () => 1 + Math.floor(Math.random() * 20);
const pick = (a) => a[Math.floor(Math.random() * a.length)];
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const int = (v) => Math.floor(Number(v) || 0);
const HOUR = 3600e3;
const ALL_PLOTS = [...C.TOWN_LOTS, ...Object.keys(C.REGIONS).flatMap((r) => Array.from({ length: 10 }, (_, i) => `${r}${i + 1}`))];
const RES = Object.keys(C.RESOURCES);

export function newState(now) {
  const s = {
    v: 1, created: now, players: {}, tokens: {}, chars: {}, plots: {}, npcs: {},
    requests: [], nextReqAt: now, trades: [], log: [], drift: {}, driftDay: -1,
  };
  for (const id of Object.keys(C.NPCS)) s.npcs[id] = { employer: null, plot: null, morale: 70, hiredAt: 0, wage: C.NPCS[id].wage || 0, offUntil: 0 };
  return s;
}

function log(state, now, text) {
  state.log.push({ t: now, text });
  if (state.log.length > 80) state.log.splice(0, state.log.length - 80);
}
function notify(ch, now, text, options = null, data = null) {
  ch.inbox.push({ id: rid(), t: now, text, options, data });
  if (ch.inbox.length > 40) ch.inbox.splice(0, ch.inbox.length - 40);
}
const fmtRes = (o) => Object.entries(o).filter(([, n]) => n > 0).map(([k, n]) => k === "gold" ? `${n} gp` : `${n} ${C.RESOURCES[k].name}`).join(", ") || "nothing";

// ---------- Day bank (per player) ----------
function daysOf(p, now) {
  const earned = Math.floor((now - p.dayAt) / C.DAY_BANK.everyMs);
  return Math.min(C.DAY_BANK.cap, p.days + earned);
}
function spendDay(p, now) {
  const have = daysOf(p, now);
  if (have < 1) fail("You're out of Downtime Days. A new one arrives every 12 hours.");
  const earned = Math.floor((now - p.dayAt) / C.DAY_BANK.everyMs);
  p.dayAt = have >= C.DAY_BANK.cap ? now : p.dayAt + earned * C.DAY_BANK.everyMs;
  p.days = have - 1;
}

// ---------- Character helpers ----------
function standing(ch) { return C.standingOf(ch.renown); }
function addRenown(state, ch, n, now) {
  if (!n) return;
  const before = standing(ch).level;
  ch.renown = Math.max(0, ch.renown + n);
  const after = standing(ch).level;
  if (after > before) {
    ch.points += after - before;
    const t = C.STANDING[after][1];
    notify(ch, now, `Your standing in Longsaddle has risen: you are now a ${t}! Visit the Town Hall to spend your skill point.`);
    log(state, now, `${ch.name} is now a ${t} of Longsaddle.`);
  }
}
function befriend(ch, npc, n) {
  if (!C.NPCS[npc]) return;
  ch.friends[npc] = clamp((ch.friends[npc] || 0) + n, 0, 100);
  for (const f of C.NPCS[npc].family || []) ch.friends[f] = clamp((ch.friends[f] || 0) + Math.ceil(n / 2), 0, 100);
}
function has(ch, wants) {
  for (const [k, n] of Object.entries(wants)) if ((k === "gold" ? ch.gold : ch.inv[k] || 0) < n) return false;
  return true;
}
function take(ch, wants) {
  if (!has(ch, wants)) fail(`You need ${fmtRes(wants)}.`);
  for (const [k, n] of Object.entries(wants)) { if (k === "gold") ch.gold -= n; else ch.inv[k] = (ch.inv[k] || 0) - n; }
}
function give(ch, goods) {
  for (const [k, n] of Object.entries(goods)) { if (!n) continue; if (k === "gold") ch.gold += n; else ch.inv[k] = (ch.inv[k] || 0) + n; }
}
function cleanGoods(o, allowGold = true) {
  const out = {};
  for (const [k, v] of Object.entries(o || {})) {
    const n = int(v);
    if (n <= 0) continue;
    if (n > 100000) fail("That's too many.");
    if ((k === "gold" && allowGold) || C.RESOURCES[k]) out[k] = n;
  }
  return out;
}
const toolBonus = (ch, op) => Math.max(0, ...ch.tools.map((t) => C.TOOLS[t]).filter((t) => t.op === op).map((t) => t.bonus)) + (ch.tools.includes("boots") ? 1 : 0);
const ownedBy = (state, pid) => Object.values(state.plots).filter((p) => state.chars[p.owner]?.pid === pid);

// ---------- Ticking ----------
export function tick(state, now) {
  let changed = false;
  // Daily price drift
  const day = Math.floor(now / C.PROD_MS);
  if (state.driftDay !== day) {
    for (const r of RES) {
      const cur = state.drift[r] ?? 1;
      const target = 0.85 + Math.random() * 0.3;
      state.drift[r] = Math.round((cur + (target - cur) * 0.6) * 100) / 100;
    }
    state.driftDay = day;
    changed = true;
  }
  // Requests
  const before = state.requests.length;
  state.requests = state.requests.filter((r) => r.expires > now);
  if (state.requests.length !== before) changed = true;
  while (state.requests.length < 4 && now >= state.nextReqAt) {
    const active = new Set(state.requests.map((r) => r.tpl));
    const choices = C.REQUESTS.map((r, i) => i).filter((i) => !active.has(i) && !state.requests.some((r) => r.npc === C.REQUESTS[i].npc));
    if (choices.length) {
      const i = pick(choices), t = C.REQUESTS[i];
      const wants = {};
      for (const [k, n] of Object.entries(t.wants)) wants[k] = n <= 2 ? n : Math.max(5, Math.round(n * 0.5 / 5) * 5);
      const reward = { gold: Math.round((t.reward.gold || 0) * 0.7), renown: t.reward.renown };
      state.requests.push({ id: rid(), tpl: i, npc: t.npc, text: t.text, wants, reward, posted: now, expires: now + 5 * 24 * HOUR });
    }
    state.nextReqAt += (state.requests.length < 3 ? 2 : 6) * HOUR;
    changed = true;
  }
  if (state.nextReqAt < now) state.nextReqAt = now + 8 * HOUR;
  // Credit starter goals for things heroes did before goals existed
  for (const ch of Object.values(state.chars)) {
    if (ch.goals) continue;
    ch.goals = {};
    const mine = Object.values(state.plots).filter((pl) => pl.owner === ch.id);
    const did = { buyPlot: mine.length, build: mine.some((pl) => pl.level >= 1), upgrade: mine.some((pl) => pl.level >= 2), hire: mine.some((pl) => pl.staff.length), ale: ch.aleAt };
    for (const G of C.GOALS) if (did[G.id]) { ch.goals[G.id] = now; give(ch, { gold: G.reward.gold }); addRenown(state, ch, G.reward.renown, now); }
    changed = true;
  }
  // Adventurers' Lodge
  for (const ch of Object.values(state.chars)) if (lodgeTick(state, ch, now)) changed = true;
  // Staffed production: hourly output, daily wages and events
  for (const [pid, plot] of Object.entries(state.plots)) {
    if (!plot.level || !plot.op) continue;
    if (!plot.hourAt) { plot.hourAt = plot.lastProd || now; plot.dayAt = plot.lastProd || now; plot.frac = {}; changed = true; }
    const hours = Math.floor((now - plot.hourAt) / HOUR);
    if (hours <= 0) continue;
    const skip = Math.max(0, hours - 14 * 24);
    plot.hourAt += skip * HOUR;
    for (let h = skip; h < hours; h++) {
      plot.hourAt += HOUR;
      produceHour(state, plot, plot.hourAt);
      if (plot.hourAt - plot.dayAt >= C.PROD_MS) { plot.dayAt += C.PROD_MS; dailyStaff(state, pid, plot, plot.dayAt); }
    }
    if (now - plot.dayAt > 14 * C.PROD_MS) plot.dayAt = now - C.PROD_MS;
    changed = true;
  }
  return changed;
}

function workerMult(npcId, w, op, now) {
  const N = C.NPCS[npcId], tr = N.traits;
  let m = 0.5 + 0.15 * N.skill;
  if (tr.includes("hardworker")) m *= 1.25;
  if (tr.includes("veteran")) m *= 1.4;
  if (tr.includes("strong") && op !== "fishery") m *= 1.2;
  if (tr.includes("angler") && op === "fishery") m *= 1.3;
  if (tr.includes("chatty")) m *= 0.85;
  if (tr.includes("green")) m *= Math.min(1.1, 0.7 + 0.1 * Math.floor((now - w.hiredAt) / (7 * C.PROD_MS)));
  if (w.morale < 30) m *= 0.7;
  return m;
}
// Daily output of one worker at this plot (fractional), before absences.
export function workerRate(state, n, plot, now) {
  const op = C.OPERATIONS[plot.op], w = state.npcs[n];
  const m = workerMult(n, w, plot.op, now) * C.LEVEL_MULT[plot.level] * C.WORKER_MULT;
  const out = {};
  for (const [r, base] of Object.entries(op.out)) out[r] = base * m;
  return out;
}
const staffOf = (state, plot) => (plot.staff = plot.staff.filter((n) => state.npcs[n]?.employer === plot.owner));
export function plotRates(state, plot, now) {
  const tot = {};
  for (const n of staffOf(state, plot)) for (const [r, v] of Object.entries(workerRate(state, n, plot, now))) tot[r] = (tot[r] || 0) + v;
  return tot;
}
export function storageCap(plot, rates = {}) {
  const op = C.OPERATIONS[plot.op];
  const out = {};
  for (const [r, n] of Object.entries(op.out)) out[r] = Math.ceil(Math.max(n * C.LEVEL_MULT[plot.level] * C.WORKER_MULT * plot.level, rates[r] || 0) * C.STORAGE_DAYS);
  return out;
}
const absent = (state, n, t) => {
  const w = state.npcs[n], tr = C.NPCS[n].traits, day = Math.floor(t / C.PROD_MS);
  return w.offUntil > t || w.absentDay === day || (tr.includes("superstitious") && day % 7 === 0);
};

function produceHour(state, plot, t) {
  if (!state.chars[plot.owner]) return;
  const cap = storageCap(plot, plotRates(state, plot, t));
  plot.frac = plot.frac || {};
  for (const n of staffOf(state, plot)) {
    if (absent(state, n, t)) continue;
    for (const [r, v] of Object.entries(workerRate(state, n, plot, t))) plot.frac[r] = (plot.frac[r] || 0) + v / 24;
  }
  for (const [r, f] of Object.entries(plot.frac)) {
    const whole = Math.floor(f);
    if (whole > 0) { plot.store[r] = Math.min(cap[r] ?? Infinity, (plot.store[r] || 0) + whole); plot.frac[r] = f - whole; }
  }
}

function dailyStaff(state, plotId, plot, now) {
  const owner = state.chars[plot.owner];
  if (!owner) return;
  const op = C.OPERATIONS[plot.op];
  const staff = staffOf(state, plot);
  const day = Math.floor(now / C.PROD_MS) + 1;
  for (const n of staff) {
    const w = state.npcs[n], N = C.NPCS[n], tr = N.traits;
    if (owner.gold >= w.wage) { owner.gold -= w.wage; w.morale = clamp(w.morale + 2, 0, 100); }
    else {
      w.morale = clamp(w.morale - 15, 0, 100);
      addRenown(state, owner, -2, now);
      notify(owner, now, `${N.name} wasn't paid today and is unhappy (morale ${w.morale}).`);
      if (w.morale <= 0) { quit(state, n, now, `${N.name} quit: unpaid wages.`); continue; }
    }
    if (tr.includes("drinker") && Math.random() < 0.15) { w.absentDay = day; notify(owner, now, `${N.name} is nursing a headache and won't be at work tomorrow.`); }
    if (Math.random() < (tr.includes("honest") ? 0.05 : 0.02)) plot.store[op.rare] = (plot.store[op.rare] || 0) + 1;
    if (tr.includes("favorite")) addRenown(state, owner, 1, now);
    if (tr.includes("sticky") && Math.random() < 0.1) {
      const r = Object.keys(op.out)[0];
      const lost = Math.ceil((plot.store[r] || 0) * 0.25);
      if (lost > 0) {
        const catcher = staff.find((x) => x !== n && C.NPCS[x].traits.includes("honest"));
        if (catcher) notify(owner, now, `${C.NPCS[catcher].name} caught ${N.name} pocketing ${lost} ${C.RESOURCES[r].name} at your ${op.name}. What do you do?`,
          [{ id: "forgive", label: "Forgive (morale up)" }, { id: "dismiss", label: "Dismiss them" }], { kind: "thief", npc: n });
        else plot.store[r] -= lost;
      }
    }
  }
  if (staff.length && Math.random() < 0.08) incident(state, owner, plotId, plot, staff, now);
}

function incident(state, owner, plotId, plot, staff, now) {
  const op = C.OPERATIONS[plot.op];
  const n = pick(staff), N = C.NPCS[n];
  const kinds = ["injury", "raise", "find", "merchant", "weather"];
  const k = pick(kinds);
  const where = `your ${op.name} (${plotLabel(plotId)})`;
  if (k === "injury") notify(owner, now, `${N.name} was hurt at ${where}. The healer asks 25 gp.`, [{ id: "pay", label: "Pay the healer (25 gp)" }, { id: "no", label: "They'll walk it off" }], { kind: "injury", npc: n });
  else if (k === "raise") notify(owner, now, `${N.name} asks for a raise from ${state.npcs[n].wage} to ${state.npcs[n].wage + 2} gp a day.`, [{ id: "yes", label: "Grant the raise" }, { id: "no", label: "Refuse" }], { kind: "raise", npc: n });
  else if (k === "find") { plot.store[op.rare] = (plot.store[op.rare] || 0) + 1; notify(owner, now, `${N.name} found a ${C.RESOURCES[op.rare].name} at ${where}! It's waiting in storage.`); }
  else if (k === "merchant") {
    const r = Object.keys(op.out)[0];
    const qty = Math.min(plot.store[r] || 0, 20);
    if (qty >= 5) notify(owner, now, `A merchant from Mirabar offers ${qty * C.RESOURCES[r].value} gp for ${qty} ${C.RESOURCES[r].name} from ${where}. That's full value.`, [{ id: "sell", label: "Sell" }, { id: "no", label: "Decline" }], { kind: "merchant", plot: plotId, res: r, qty });
  } else {
    const r = Object.keys(op.out)[0];
    plot.store[r] = Math.max(0, (plot.store[r] || 0) - 5);
    notify(owner, now, `A storm battered ${where}. ${N.name} saved what they could, but a little stock was lost.`);
  }
}

function quit(state, n, now, why) {
  const w = state.npcs[n];
  const owner = state.chars[w.employer];
  if (owner) notify(owner, now, why);
  const plot = state.plots[w.plot];
  if (plot) plot.staff = plot.staff.filter((x) => x !== n);
  Object.assign(w, { employer: null, plot: null, wage: C.NPCS[n].wage || 0, morale: 60 });
}

const plotLabel = (id) => id.startsWith("t") ? `Town lot ${id.slice(1)}` : `${C.REGIONS[C.regionOfPlot(id)].name} plot ${id.replace(/^\D+/, "")}`;

// ---------- Adventurers' Lodge ----------
function genFollower() {
  const heritage = pick(Object.keys(HERITAGES)), H = HERITAGES[heritage], build = pick(["male", "female"]);
  const cls = pick(Object.keys(CLASSES));
  const look = cleanLook({
    build, heritage, cls, skin: pick(H.skins), eyes: pick(EYE_COLORS), outfit: pick(OUTFIT_COLORS),
    hair: pick(Object.keys(HAIR).filter((h) => h !== "none")), hairColor: pick(HAIR_COLORS.slice(0, 13)),
    beard: H.beardDefault || (build === "male" && Math.random() < 0.3 ? pick(Object.keys(BEARDS).filter((b) => b !== "none")) : "none"),
  });
  const ft = Object.keys(C.FTRAITS), traits = [pick(ft)];
  if (Math.random() < 0.4) { const t = pick(ft.filter((x) => x !== traits[0])); traits.push(t); }
  return { id: rid(), name: `${pick(C.FOLLOWER_NAMES)} ${pick(C.FOLLOWER_EPITHETS)}`, look, cls, level: 1, xp: 0, traits, status: "idle", until: 0 };
}
function shuffle(a) { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
function genMission(ch, now, forceLow = false) {
  const maxL = Math.max(1, ...(ch.followers || []).map((f) => f.level));
  const level = clamp(forceLow ? Math.max(1, maxL - 1) : maxL + pick([-1, 0, 0, 1]), 1, C.MAX_FOLLOWER_LEVEL);
  const T = pick(C.MISSIONS);
  const slots = level <= 2 ? pick([1, 1, 2]) : level <= 5 ? pick([1, 2, 2, 3]) : pick([2, 3, 3]);
  const threats = shuffle(T.threats).slice(0, Math.max(1, Math.min(slots + (level >= 6 ? 1 : 0), T.threats.length)));
  const hours = pick([1, 2, 2, 4, 4, 6, 8, 8, 12]);
  const tmult = 0.5 + hours / 12;
  const reward = { gold: Math.round((10 + 6 * level) * tmult * (1 + 0.3 * (slots - 1))), renown: 1 + Math.floor(level / 2) + (hours >= 8 ? 2 : 0), xp: Math.round((20 + 5 * level) * (0.6 + hours / 6)) };
  if (Math.random() < 0.5) { const r = pick(["logs", "stone", "fish", "ore"]); reward[r] = Math.max(2, Math.round((4 + 2 * level) * tmult * (r === "ore" ? 0.5 : 1))); }
  if (level >= 3 && Math.random() < 0.12) reward[pick(["heartwood", "gem", "pearl"])] = 1;
  return { id: rid(), name: T.name, env: T.env, level, slots, threats, hours, cost: 5 + 2 * level, reward, expires: now + 24 * HOUR };
}
function lodgeTick(state, ch, now) {
  let changed = false;
  if (!ch.followers) { Object.assign(ch, { followers: [], board: [], away: [], recruits: [], boardAt: 0, recruitAt: 0 }); changed = true; }
  const busy = new Set(ch.away.map((a) => a.m.id));
  const n0 = ch.board.length;
  ch.board = ch.board.filter((m) => m.expires > now || busy.has(m.id));
  if (ch.board.length !== n0) changed = true;
  if (!ch.boardAt) { while (ch.board.length < 5) ch.board.push(genMission(ch, now, ch.board.length < 2)); ch.boardAt = now + 2 * HOUR; changed = true; }
  while (ch.board.length < 5 && now >= ch.boardAt) { ch.board.push(genMission(ch, now, !ch.board.some((m) => m.level <= 1 + Math.min(...ch.followers.map((f) => f.level), 9)))); ch.boardAt += 2 * HOUR; changed = true; }
  if (ch.boardAt < now) ch.boardAt = now + 2 * HOUR;
  if (now >= ch.recruitAt) { ch.recruits = [genFollower(), genFollower(), genFollower()]; ch.recruitAt = now + 24 * HOUR; changed = true; }
  for (const f of ch.followers) if (f.status === "hurt" && f.until <= now) { f.status = "idle"; changed = true; }
  for (const a of ch.away) if (!a.result && now >= a.ends) {
    const roll = 1 + Math.floor(Math.random() * 100);
    a.result = { success: roll <= a.chance, roll };
    notify(ch, now, `Your party is back from "${a.m.name}". Visit the Adventurers' Lodge to hear how it went.`);
    changed = true;
  }
  return changed;
}
const TALES_WIN = ["They return dusty, grinning and a little singed, with the job done.", "A clean job. The bards will get the details wrong, as usual.", "It was close at the end, but they pulled it off.", "They come back with the loot and at least one excellent story."];
const TALES_LOSE = ["They limp home empty-handed but wiser.", "Things went sideways fast. Everyone made it back, mostly upright.", "The job was more than they bargained for. Next time, perhaps.", "They retreated in good order. Well, in order."];

// ---------- Join / characters ----------
export function join(state, name, token, now) {
  name = String(name || "").trim().replace(/\s+/g, " ").slice(0, 24);
  if (!name) fail("Please tell us your name.");
  const existing = Object.values(state.players).find((p) => p.name.toLowerCase() === name.toLowerCase());
  if (existing) { state.tokens[token] = existing.id; return existing.id; }
  if (Object.keys(state.players).length >= 12) fail("Longsaddle is full.");
  const pid = rid();
  state.players[pid] = { id: pid, name, days: C.DAY_BANK.start, dayAt: now, chars: [], created: now };
  state.tokens[token] = pid;
  return pid;
}

function myChar(state, pid, cid) {
  const ch = state.chars[cid];
  if (!ch || ch.pid !== pid) fail("Choose one of your characters first.");
  return ch;
}

// ---------- Actions ----------
export function act(state, pid, a, now) {
  const p = state.players[pid];
  if (!p) fail("Not signed in.");
  const type = String(a.type || "");
  if (type === "create") return createChar(state, p, a, now);
  const ch = myChar(state, pid, a.cid);
  const H = ACTIONS[type];
  if (!H) fail("Unknown action.");
  const out = H(state, p, ch, a, now);
  const goal = type === "build" && state.plots[a.plot]?.level >= 2 ? "upgrade" : type === "accept" || type === "gift" ? "trade" : type === "send" ? "mission" : type;
  const G = C.GOALS.find((g) => g.id === goal);
  ch.goals = ch.goals || {};
  if (G && !ch.goals[goal]) {
    ch.goals[goal] = now;
    give(ch, { gold: G.reward.gold });
    addRenown(state, ch, G.reward.renown, now);
    if (out && out.text) out.text += ` ✅ Goal done: ${G.text} (+${G.reward.gold} gp, +${G.reward.renown} Renown)`;
  }
  return out;
}

function createChar(state, p, a, now) {
  if (p.chars.length >= C.MAX_CHARS) fail(`You can have up to ${C.MAX_CHARS} characters.`);
  const name = String(a.name || "").trim().replace(/\s+/g, " ").slice(0, 28);
  if (!name) fail("Your character needs a name.");
  if (Object.values(state.chars).some((c) => c.name.toLowerCase() === name.toLowerCase())) fail("Someone in Longsaddle already goes by that name.");
  const abil = {};
  for (const k of Object.keys(C.ABILITIES)) abil[k] = clamp(int(a.abil?.[k]) || 10, 3, 20);
  const skills = {};
  for (const [k, s] of Object.entries(C.SKILLS)) skills[k] = C.abilityMod(abil[s.ability]);
  const id = rid();
  state.chars[id] = {
    id, pid: p.id, name, look: cleanLook(a.look), abil, skills, points: 0, gold: C.START_GOLD, inv: {}, tools: [],
    renown: 0, goals: {}, friends: {}, inbox: [], at: "town", x: 17, y: 16, aleAt: 0, created: now,
  };
  p.chars.push(id);
  notify(state.chars[id], now, `Welcome to Longsaddle, ${name}! Buy a plot in the forest, hills or river lands, build your first operation, and get to work. The Town Hall board has folk who need help.`);
  log(state, now, `${name} has arrived in Longsaddle.`);
  return { cid: id, text: `${name} arrives in Longsaddle.` };
}

const ACTIONS = {
  move(state, p, ch, a) {
    const at = String(a.at || "");
    if (!["town", ...Object.keys(C.REGIONS)].includes(at)) fail("Unknown place.");
    ch.at = at; ch.x = clamp(int(a.x), 0, 60); ch.y = clamp(int(a.y), 0, 60);
    return { quiet: true };
  },

  buyPlot(state, p, ch, a, now) {
    const id = String(a.plot);
    if (!ALL_PLOTS.includes(id)) fail("No such plot.");
    if (state.plots[id]) fail("Someone already owns that plot.");
    if (id.startsWith("t")) {
      const mine = Object.values(state.plots).filter((x) => x.owner === ch.id && x.region === "town").length;
      if (mine >= 2) fail("A character can own at most 2 town lots.");
      take(ch, { gold: C.TOWN_LOT_PRICE });
      state.plots[id] = { owner: ch.id, region: "town", op: null, level: 0, staff: [], store: {}, bought: now };
      log(state, now, `${ch.name} bought ${plotLabel(id)} in Longsaddle.`);
      return { text: `You bought ${plotLabel(id)}. Town businesses open in a coming update. For now, it's a fine place to stand and look proud.` };
    }
    const rural = ownedBy(state, p.id).filter((x) => x.region !== "town").length;
    const lvl = Math.max(...p.chars.map((c) => standing(state.chars[c]).level));
    const allow = C.plotAllowance(lvl);
    if (rural >= allow) fail(`Your household can hold ${allow} rural plot${allow > 1 ? "s" : ""} at your standing. Earn Renown to hold more (max 10).`);
    const price = C.plotPrice(rural);
    take(ch, { gold: price });
    const region = C.regionOfPlot(id);
    state.plots[id] = { owner: ch.id, region, op: C.REGIONS[region].op, level: 0, staff: [], store: {}, bought: now, lastProd: 0 };
    log(state, now, `${ch.name} bought ${plotLabel(id)}.`);
    return { text: `You bought ${plotLabel(id)} for ${price} gp. Now build a ${C.OPERATIONS[C.REGIONS[region].op].name} on it.` };
  },

  build(state, p, ch, a, now) {
    const plot = state.plots[a.plot];
    if (!plot || plot.owner !== ch.id) fail("That isn't your plot.");
    if (!plot.op) fail("Town businesses are coming in a later update.");
    const op = C.OPERATIONS[plot.op];
    const next = plot.level + 1;
    if (next > 3) fail("That operation is fully upgraded.");
    take(ch, op.levels[next].cost);
    plot.level = next;
    plot.lastProd = plot.lastProd || now;
    addRenown(state, ch, next === 1 ? 5 : 10 * next, now);
    log(state, now, next === 1 ? `${ch.name} built a ${op.name} at ${plotLabel(a.plot)}.` : `${ch.name} upgraded their ${op.name} to level ${next}.`);
    return { text: next === 1 ? `Your ${op.name} is open for business. Work it yourself (1 Day) or hire hands at the Gilded Unicorn.` : `${op.name} upgraded to level ${next}: more output and room for ${next} workers.` };
  },

  work(state, p, ch, a, now) {
    const plot = state.plots[a.plot];
    if (!plot || plot.owner !== ch.id) fail("You can only work your own plots.");
    if (!plot.level) fail("Build an operation here first.");
    spendDay(p, now);
    const op = C.OPERATIONS[plot.op];
    const bonus = ch.skills[op.skill] + toolBonus(ch, plot.op);
    const roll = d20(), total = roll + bonus;
    const tier = C.tierOf(roll, total);
    const stam = 1 + 0.05 * Math.max(0, ch.skills.stamina);
    const got = {};
    for (const [r, n] of Object.entries(op.out)) got[r] = Math.max(1, Math.round(n * C.HANDS_ON_MULT * C.LEVEL_MULT[plot.level] * tier.mult * stam));
    const rareChance = { crit: 1, great: 0.12, success: 0.05, fail: 0, fumble: 0 }[tier.id];
    if (Math.random() < rareChance) got[op.rare] = 1;
    give(ch, got);
    if (tier.id !== "fail" && tier.id !== "fumble") addRenown(state, ch, 1, now);
    if (got[op.rare]) log(state, now, `${ch.name} found a ${C.RESOURCES[op.rare].name} at their ${op.name}!`);
    return { roll, bonus, total, tier: tier.name, got, text: `${pick(op.flavor)} ${tier.name}: you gather ${fmtRes(got)}.` };
  },

  collect(state, p, ch, a) {
    const plot = state.plots[a.plot];
    if (!plot || plot.owner !== ch.id) fail("That isn't your plot.");
    const got = { ...plot.store };
    if (!Object.values(got).some((n) => n > 0)) fail("Nothing in storage yet. Staff produce once a day.");
    give(ch, got);
    plot.store = {};
    return { got, text: `You collect ${fmtRes(got)}.` };
  },

  hire(state, p, ch, a, now) {
    const n = String(a.npc), N = C.NPCS[n], w = state.npcs[n];
    if (!N || !N.hire) fail("They aren't looking for work.");
    if (w.employer) fail(`${N.name} already works for ${state.chars[w.employer]?.name || "someone"}.`);
    const plot = state.plots[a.plot];
    if (!plot || plot.owner !== ch.id || !plot.level) fail("Choose one of your operations.");
    if (plot.staff.length >= plot.level) fail(`A level ${plot.level} operation has room for ${plot.level} worker${plot.level > 1 ? "s" : ""}. Upgrade it for more.`);
    const wage = C.hireWage(N.wage, ch.skills.presence);
    Object.assign(w, { employer: ch.id, plot: a.plot, morale: 70, hiredAt: now, wage, offUntil: 0 });
    plot.staff.push(n);
    befriend(ch, n, 10);
    addRenown(state, ch, 3, now);
    log(state, now, `${ch.name} hired ${N.name} to work their ${C.OPERATIONS[plot.op].name}.`);
    const rate = workerRate(state, n, plot, now);
    return { text: `${N.name} agrees to work for ${wage} gp a day. They'll produce about ${Object.entries(rate).map(([r, v]) => `${Math.round(v)} ${C.RESOURCES[r].name}`).join(" and ")} a day, a little every hour. Check the plot's storage.` };
  },

  fire(state, p, ch, a, now) {
    const n = String(a.npc), w = state.npcs[n];
    if (!w || w.employer !== ch.id) fail("They don't work for you.");
    quit(state, n, now, `${C.NPCS[n].name} has been let go.`);
    befriend(ch, n, -10);
    return { text: `You let ${C.NPCS[n].name} go. They take it with a nod.` };
  },

  answer(state, p, ch, a, now) {
    const i = ch.inbox.findIndex((m) => m.id === a.msg);
    if (i < 0) fail("That message is gone.");
    const m = ch.inbox[i];
    ch.inbox.splice(i, 1);
    if (!m.options) return { quiet: true };
    const d = m.data || {}, w = state.npcs[d.npc], N = C.NPCS[d.npc];
    const choice = String(a.choice);
    if (d.kind === "injury") {
      if (choice === "pay") { if (ch.gold < 25) { ch.inbox.splice(i, 0, m); fail("You don't have 25 gp."); } ch.gold -= 25; w.morale = clamp(w.morale + 15, 0, 100); befriend(ch, d.npc, 5); addRenown(state, ch, 3, now); return { text: `${N.name} is patched up and grateful.` }; }
      w.morale = clamp(w.morale - 25, 0, 100); w.offUntil = now + 2 * C.PROD_MS; return { text: `${N.name} limps home for two days, grumbling.` };
    }
    if (d.kind === "raise") {
      if (choice === "yes") { w.wage += 2; w.morale = clamp(w.morale + 25, 0, 100); return { text: `${N.name} beams. "You won't regret it."` }; }
      w.morale = clamp(w.morale - 20, 0, 100); return { text: `${N.name} goes back to work, sulking.` };
    }
    if (d.kind === "thief") {
      if (w.employer !== ch.id) return { text: "They no longer work for you." };
      if (choice === "dismiss") { quit(state, d.npc, now, `${N.name} was dismissed.`); return { text: `${N.name} is sent packing.` }; }
      w.morale = clamp(w.morale + 15, 0, 100); return { text: `${N.name} swears it won't happen again. Probably.` };
    }
    if (d.kind === "merchant" && choice === "sell") {
      const plot = state.plots[d.plot];
      const qty = Math.min(d.qty, plot?.store[d.res] || 0);
      if (!plot || plot.owner !== ch.id || qty <= 0) return { text: "The stock is gone; the merchant moves on." };
      plot.store[d.res] -= qty;
      ch.gold += qty * C.RESOURCES[d.res].value;
      return { text: `Sold ${qty} ${C.RESOURCES[d.res].name} for ${qty * C.RESOURCES[d.res].value} gp.` };
    }
    return { text: "So be it." };
  },

  sell(state, p, ch, a) {
    const r = String(a.res), n = int(a.n);
    if (!C.RESOURCES[r] || n <= 0) fail("Sell what?");
    if ((ch.inv[r] || 0) < n) fail(`You only have ${ch.inv[r] || 0}.`);
    let gold = 0;
    for (let i = 0; i < n; i++) { gold += C.sellPrice(r, state.drift[r], ch.skills.commerce); state.drift[r] = Math.max(0.6, state.drift[r] - 0.004); }
    ch.inv[r] -= n; ch.gold += gold;
    return { text: `Sold ${n} ${C.RESOURCES[r].name} for ${gold} gp.` };
  },

  buy(state, p, ch, a) {
    const r = String(a.res), n = int(a.n);
    if (!C.RESOURCES[r] || n <= 0) fail("Buy what?");
    let gold = 0;
    let drift = state.drift[r];
    for (let i = 0; i < n; i++) { gold += C.buyPrice(r, drift, ch.skills.commerce); drift = Math.min(1.5, drift + 0.004); }
    if (ch.gold < gold) fail(`That costs ${gold} gp.`);
    ch.gold -= gold; state.drift[r] = drift; give(ch, { [r]: n });
    return { text: `Bought ${n} ${C.RESOURCES[r].name} for ${gold} gp.` };
  },

  buyTool(state, p, ch, a) {
    const t = String(a.tool), T = C.TOOLS[t];
    if (!T) fail("No such item.");
    if (ch.tools.includes(t)) fail("You already own that.");
    take(ch, { gold: T.price, ...(T.needs || {}) });
    ch.tools.push(t);
    return { text: `You buy a ${T.name}. (+${T.bonus} to ${T.op === "*" ? "all hands-on work" : C.OPERATIONS[T.op].name + " work"})` };
  },

  post(state, p, ch, a, now) {
    const g = cleanGoods(a.give), w = cleanGoods(a.want);
    if (!Object.keys(g).length || !Object.keys(w).length) fail("A trade needs something offered and something wanted.");
    if (state.trades.filter((t) => t.from === ch.id).length >= 5) fail("You already have 5 open offers.");
    take(ch, g);
    state.trades.push({ id: rid(), from: ch.id, give: g, want: w, posted: now });
    log(state, now, `${ch.name} posted a trade: ${fmtRes(g)} for ${fmtRes(w)}.`);
    return { text: "Your offer is pinned to the Trade Board. The goods are held in escrow." };
  },

  cancelTrade(state, p, ch, a) {
    const i = state.trades.findIndex((t) => t.id === a.trade && t.from === ch.id);
    if (i < 0) fail("That offer is gone.");
    give(ch, state.trades[i].give);
    state.trades.splice(i, 1);
    return { text: "Offer withdrawn; your goods are returned." };
  },

  accept(state, p, ch, a, now) {
    const i = state.trades.findIndex((t) => t.id === a.trade);
    if (i < 0) fail("That offer was already taken.");
    const t = state.trades[i], from = state.chars[t.from];
    if (!from) fail("That offer is no longer valid.");
    if (from.pid === p.id) fail("You can't trade with your own household.");
    take(ch, t.want);
    give(ch, t.give);
    give(from, t.want);
    state.trades.splice(i, 1);
    addRenown(state, ch, 4, now); addRenown(state, from, 4, now);
    notify(from, now, `${ch.name} accepted your trade. You received ${fmtRes(t.want)}.`);
    log(state, now, `${ch.name} and ${from.name} struck a deal.`);
    return { text: `Deal! You receive ${fmtRes(t.give)}.` };
  },

  gift(state, p, ch, a, now) {
    const to = state.chars[a.to];
    if (!to || to.id === ch.id) fail("Gift to whom?");
    const g = cleanGoods(a.goods);
    if (!Object.keys(g).length) fail("Choose something to give.");
    take(ch, g); give(to, g);
    notify(to, now, `${ch.name} sent you a gift: ${fmtRes(g)}.`);
    if (to.pid !== p.id) addRenown(state, ch, 1, now);
    return { text: `Gift sent to ${to.name}.` };
  },

  fulfill(state, p, ch, a, now) {
    const i = state.requests.findIndex((r) => r.id === a.req);
    if (i < 0) fail("Someone else already helped with that.");
    const r = state.requests[i], N = C.NPCS[r.npc];
    take(ch, r.wants);
    const hearts = Math.floor((ch.friends[r.npc] || 0) / 20);
    const gold = Math.round((r.reward.gold || 0) * (1 + 0.1 * hearts));
    ch.gold += gold;
    addRenown(state, ch, r.reward.renown, now);
    befriend(ch, r.npc, 15);
    state.requests.splice(i, 1);
    state.nextReqAt = Math.min(state.nextReqAt, now + 4 * HOUR);
    log(state, now, `${ch.name} helped ${N.name}. Longsaddle takes note.`);
    return { text: `${N.name} thanks you warmly.${gold ? ` (+${gold} gp)` : ""} +${r.reward.renown} Renown.` };
  },

  ale(state, p, ch, a, now) {
    if (now - ch.aleAt < 20 * HOUR) fail("You've had your ale today. The Unicorn will pour again tomorrow.");
    ch.aleAt = now;
    const roll = d20(), total = roll + ch.skills.presence;
    const npc = pick(Object.keys(C.NPCS));
    const others = Object.values(state.chars).filter((c) => c.pid !== p.id && now - c.aleAt < 24 * HOUR && c.id !== ch.id);
    let text = `You share an ale with ${C.NPCS[npc].name}. "${pick(C.RUMORS)}"`;
    let ren = total >= 15 ? 3 : 1;
    befriend(ch, npc, total >= 15 ? 8 : 4);
    if (others.length) {
      const o = pick(others);
      addRenown(state, o, 2, now);
      notify(o, now, `${ch.name} raised a toast to you at the Gilded Unicorn. (+2 Renown)`);
      text += ` You raise a toast to ${o.name}, who drank here earlier.`;
      ren += 1;
    }
    addRenown(state, ch, ren, now);
    return { roll, total, text: `${text} (+${ren} Renown)` };
  },

  oddjob(state, p, ch, a, now) {
    const J = C.ODD_JOBS[a.job];
    if (!J) fail("No such job.");
    spendDay(p, now);
    const roll = d20(), total = roll + ch.skills[J.skill] + (ch.tools.includes("boots") ? 1 : 0);
    const tier = C.tierOf(roll, total);
    const stam = 1 + 0.05 * Math.max(0, ch.skills.stamina);
    const got = {};
    for (const [k, n] of Object.entries(J.pay)) got[k] = Math.max(1, Math.round(n * tier.mult * stam));
    if (J.bonus && tier.id !== "fail" && tier.id !== "fumble") got[J.bonus] = Math.ceil(got[Object.keys(J.pay)[0]] / 4);
    give(ch, got);
    addRenown(state, ch, tier.id === "fumble" ? 0 : 2 + (J.renown || 0), now);
    return { roll, bonus: total - roll, total, tier: tier.name, got, text: `${J.name}: ${tier.name}. You earn ${fmtRes(got)}.` };
  },

  recruit(state, p, ch, a, now) {
    const i = ch.recruits.findIndex((r) => r.id === a.offer);
    if (i < 0) fail("That adventurer has moved on.");
    const cap = C.rosterCap(standing(ch).level);
    if (ch.followers.length >= cap) fail(`Your Lodge roster is full (${cap}). Rise in Standing for more room, or part ways with someone.`);
    const price = C.recruitPrice(ch.followers.length);
    take(ch, { gold: price });
    const f = ch.recruits.splice(i, 1)[0];
    ch.followers.push(f);
    log(state, now, `${f.name}, a ${HERITAGES[f.look.heritage].name} ${CLASSES[f.cls].name}, joined ${ch.name}'s company.`);
    return { text: `${f.name} signs the Lodge ledger and joins your company${price ? ` for ${price} gp` : " (first recruit on the house)"}.` };
  },

  dismiss(state, p, ch, a) {
    const i = ch.followers.findIndex((f) => f.id === a.f);
    if (i < 0) fail("No such adventurer.");
    if (ch.followers[i].status === "away") fail("They're out on a mission.");
    const f = ch.followers.splice(i, 1)[0];
    return { text: `${f.name} shoulders their pack and heads down the Long Road. Fare well.` };
  },

  send(state, p, ch, a, now) {
    const m = ch.board.find((x) => x.id === a.mission);
    if (!m || ch.away.some((x) => x.m.id === m.id)) fail("That mission is no longer on the board.");
    const ids = [...new Set(Array.isArray(a.party) ? a.party : [])];
    const party = ids.map((id) => ch.followers.find((f) => f.id === id));
    if (!party.length || party.some((f) => !f)) fail("Choose who to send.");
    if (party.length > m.slots) fail(`This mission takes at most ${m.slots}.`);
    if (party.some((f) => f.status !== "idle")) fail("Someone in that party isn't ready.");
    take(ch, { gold: m.cost });
    const chance = C.missionOdds(m, party);
    const hours = C.missionHours(m, party);
    for (const f of party) f.status = "away";
    ch.board = ch.board.filter((x) => x.id !== m.id);
    ch.away.push({ id: rid(), m, party: ids, start: now, ends: now + hours * HOUR, chance });
    return { text: `${party.map((f) => f.name).join(", ")} set out for "${m.name}". Back in ${C.fmtHours(hours)}. Odds: ${chance}%.` };
  },

  debrief(state, p, ch, a, now) {
    const i = ch.away.findIndex((x) => x.id === a.mission);
    if (i < 0) fail("No such mission.");
    const A = ch.away[i];
    if (!A.result) fail("They aren't back yet.");
    ch.away.splice(i, 1);
    const party = A.party.map((id) => ch.followers.find((f) => f.id === id)).filter(Boolean);
    const win = A.result.success, R = A.m.reward;
    const got = {};
    const ups = [];
    if (win) {
      got.gold = Math.round(R.gold * (1 + 0.25 * party.filter((f) => f.traits.includes("greedy")).length));
      for (const k of Object.keys(C.RESOURCES)) if (R[k]) got[k] = R[k];
      give(ch, got);
      addRenown(state, ch, R.renown, now);
    }
    for (const f of party) {
      f.status = "idle";
      f.xp += Math.round(R.xp * (win ? 1 : 0.5) * (f.traits.includes("scholar") ? 1.5 : 1));
      while (f.level < C.MAX_FOLLOWER_LEVEL && f.xp >= C.xpToLevel(f.level)) { f.xp -= C.xpToLevel(f.level); f.level++; ups.push(`${f.name} is now level ${f.level}!`); }
      if (f.level >= C.MAX_FOLLOWER_LEVEL) f.xp = 0;
      if (!win && !f.traits.includes("hardy") && Math.random() < 0.5) { f.status = "hurt"; f.until = now + 3 * HOUR; }
    }
    const hurt = party.filter((f) => f.status === "hurt").map((f) => f.name);
    if (win) log(state, now, `${ch.name}'s adventurers completed "${A.m.name}".`);
    const text = `🎲 ${A.result.roll} vs ${A.chance}%: ${win ? "Success!" : "Failure."} ${pick(win ? TALES_WIN : TALES_LOSE)}` +
      (win ? ` You receive ${fmtRes(got)} and ${R.renown} Renown.` : "") + ` +XP for the party.` + (ups.length ? ` ${ups.join(" ")}` : "") + (hurt.length ? ` ${hurt.join(", ")} will rest for 3 hours.` : "");
    return { win, text };
  },

  train(state, p, ch, a) {
    const s = String(a.skill);
    if (!C.SKILLS[s]) fail("No such skill.");
    if (ch.points < 1) fail("You have no skill points. Earn Renown to rise in standing.");
    if (ch.skills[s] >= C.SKILL_CAP) fail("That skill is already at its peak.");
    ch.points--; ch.skills[s]++;
    return { text: `${C.SKILLS[s].name} rises to +${ch.skills[s]}.` };
  },

  restyle(state, p, ch, a) {
    ch.look = cleanLook({ ...a.look, heritage: ch.look.heritage });
    return { text: "A fresh look!" };
  },

  donate(state, p, ch, a, now) {
    const n = int(a.gold);
    if (n < 10) fail("The poor box takes donations of 10 gp or more.");
    take(ch, { gold: n });
    addRenown(state, ch, Math.floor(n / 10), now);
    log(state, now, `${ch.name} gave ${n} gp to the poor of Longsaddle.`);
    return { text: `Sister Briar blesses your generosity. (+${Math.floor(n / 10)} Renown)` };
  },
};

// ---------- View ----------
export function view(state, pid, now) {
  const p = state.players[pid];
  const pub = (c) => ({ id: c.id, pid: c.pid, player: state.players[c.pid]?.name, name: c.name, look: c.look, at: c.at, x: c.x, y: c.y, renown: c.renown, standing: standing(c) });
  const plots = {};
  for (const [id, pl] of Object.entries(state.plots)) {
    const mine = state.chars[pl.owner]?.pid === pid;
    plots[id] = { id, owner: pl.owner, ownerName: state.chars[pl.owner]?.name, region: pl.region, op: pl.op, level: pl.level, staff: pl.staff,
      store: mine ? pl.store : undefined, cap: mine && pl.level ? storageCap(pl, plotRates(state, pl, now)) : undefined,
      rates: mine && pl.level ? plotRates(state, pl, now) : undefined,
      workerRates: mine && pl.level ? Object.fromEntries(pl.staff.map((n) => [n, workerRate(state, n, pl, now)])) : undefined };
  }
  const npcs = {};
  for (const [id, w] of Object.entries(state.npcs)) {
    const mine = state.chars[w.employer]?.pid === pid;
    npcs[id] = { employer: w.employer, employerName: state.chars[w.employer]?.name, plot: w.plot, wage: w.wage, morale: mine ? w.morale : undefined };
  }
  const rural = ownedBy(state, pid).filter((x) => x.region !== "town").length;
  const lvl = Math.max(0, ...p.chars.map((c) => standing(state.chars[c]).level));
  return {
    now,
    me: {
      id: pid, name: p.name, days: daysOf(p, now), dayCap: C.DAY_BANK.cap,
      nextDayAt: daysOf(p, now) >= C.DAY_BANK.cap ? null : p.dayAt + (Math.floor((now - p.dayAt) / C.DAY_BANK.everyMs) + 1) * C.DAY_BANK.everyMs,
      rural, allowance: C.plotAllowance(lvl), nextPlotPrice: C.plotPrice(rural),
    },
    mine: p.chars.map((c) => { const ch = state.chars[c]; return { ...ch, goals: ch.goals || {}, standing: standing(ch), aleReady: now - ch.aleAt >= 20 * HOUR }; }),
    chars: Object.values(state.chars).map(pub),
    plots, npcs,
    requests: state.requests,
    trades: state.trades.map((t) => ({ ...t, fromName: state.chars[t.from]?.name, fromPid: state.chars[t.from]?.pid })),
    drift: state.drift,
    log: state.log.slice(-30),
  };
}
