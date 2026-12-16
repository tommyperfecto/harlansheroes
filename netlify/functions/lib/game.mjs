// Server rules: rosters, gold, camp upgrades and run results. One JSON blob holds every player.
import { cleanLook } from "../../../public/js/looks.js";
import { TREE, SUBCLASSES, SUBCLASS_LEVEL, FEATS, featSlots, featAllowed, reqMet, spentOn, subUnlocked, treeFx, trainMax, trainRank, trainReqMet, trainCost, trainSpent } from "../../../public/js/progression.js";
import { MAX_ROSTER, MAX_HERO_LEVEL, heroXpNeed, runRewards, CLASS_KIT, LEGENDS } from "../../../public/js/content.js";
import { CAMPAIGNS, title, fill } from "../../../public/js/campaigns.js";

export class GameError extends Error {}
const id = () => Math.random().toString(36).slice(2, 10);
const cleanName = (s, max = 20) => String(s || "").replace(/[\u0000-\u001f<>]/g, "").trim().slice(0, max);
const int = (v, lo, hi) => Math.max(lo, Math.min(hi, Math.floor(Number(v) || 0)));

// Bump RESET to wipe every player's hero levels, gold and Guild Tree once (on the next request after deploy).
// Heroes (names and looks), legends found, campaign progress and records are kept.
const RESET = 1;
export function newState(now) { return { v: 2, reset: RESET, created: now, players: {}, tokens: {}, log: [] }; }
// Camp-wide top-5 lists. state.records = { endless: {time, valor, kills}, [campaign]: {first, ch: {[n]: {fast, kills}}} }.
// Entries: { who, party, v, at }. One player can hold several places.
const TOP = 5;
function addRec(list, e, asc = false) {
  list.push(e);
  list.sort((a, b) => (asc ? a.v - b.v : b.v - a.v) || a.at - b.at);
  list.length = Math.min(list.length, TOP);
}
function recsOf(state, key) { state.records = state.records || {}; return (state.records[key] = state.records[key] || (key === "endless" ? { time: [], valor: [], kills: [] } : { first: null, ch: {} })); }
// First time the lists exist: fill them from what players already hold.
function seedRecords(state) {
  state.records = {};
  for (const p of Object.values(state.players)) {
    const E = recsOf(state, "endless");
    if (p.endless) addRec(E.time, { who: p.name, party: [], v: p.endless.seconds, at: p.endless.at });
    const k = p.endlessKills || p.endless; if (k) addRec(E.kills, { who: p.name, party: [], v: k.kills, at: k.at });
    if (p.endlessValor) addRec(E.valor, { who: p.name, party: [], v: p.endlessValor.level, at: p.endlessValor.at });
    for (const [cid, g] of Object.entries(p.story || {})) {
      if (!CAMPAIGNS[cid]) continue;
      const C = recsOf(state, cid);
      if (g.doneAt && (!C.first || g.doneAt < C.first.at)) C.first = { who: p.name, at: g.doneAt };
      for (const [n, r] of Object.entries(g.rec || {})) { const ch = (C.ch[n] = C.ch[n] || { fast: [], kills: [] }); addRec(ch.kills, { who: p.name, party: [], v: r.kills, at: r.at }); addRec(ch.fast, { who: p.name, party: [], v: r.seconds, at: r.at }, true); }
    }
  }
}
export function tick(state, now) {
  let changed = false;
  if (!state.records) { seedRecords(state); changed = true; }
  if ((state.reset || 0) < RESET) {
    for (const p of Object.values(state.players)) {
      p.gold = 0; p.up = {};
      for (const h of p.heroes) { h.level = 1; h.xp = 0; h.sub = null; h.feats = []; h.train = {}; }
      for (const L of Object.values(p.legends || {})) { L.level = 1; L.xp = 0; }
    }
    state.reset = RESET;
    log(state, "A fresh start: every hero is back to level 1, and gold and the Guild Tree are reset.", now);
    changed = true;
  }
  return moveClassTraining(state, now) || changed;
}
// Class Training used to sit in the Guild Tree (one purchase for every hero of a class). It is now
// bought per hero, so the old ranks are refunded in full and any subclass they opened is cleared.
const OLD_TRAIN = { drill: [300, 800, 1800], sub1: [1500], sub2: [4000], master: [9000] };
function moveClassTraining(state, now) {
  let any = false;
  for (const p of Object.values(state.players)) {
    let refund = 0;
    for (const [k, r] of Object.entries(p.up || {})) {
      const m = /^[a-z]+_(drill|sub1|sub2|master)$/.exec(k);
      if (!m) continue;
      refund += OLD_TRAIN[m[1]].slice(0, r).reduce((a, b) => a + b, 0);
      delete p.up[k];
    }
    for (const h of p.heroes) { const s = SUBCLASSES[h.sub]; if (s && !subUnlocked(h, s)) delete h.sub; }
    if (refund) { p.gold += refund; any = true; log(state, `Class Training is now per hero: ${p.name} got ${refund} gold back to train their heroes.`, now); }
  }
  return any;
}

function log(state, text, now) { state.log.unshift({ at: now, text }); state.log.length = Math.min(state.log.length, 40); }

export function join(state, name, token, now) {
  const n = cleanName(name);
  if (!n) throw new GameError("Please enter your name.");
  let p = Object.values(state.players).find((q) => q.name.toLowerCase() === n.toLowerCase());
  if (!p) {
    if (Object.keys(state.players).length >= 30) throw new GameError("This camp is full.");
    p = { id: id(), name: n, joined: now, gold: 0, up: {}, heroes: [], runs: 0, victories: 0, totalKills: 0, best: null, lastRun: null, recentRuns: [], endless: null, story: {} };
    state.players[p.id] = p;
    log(state, `${n} arrived at camp.`, now);
  }
  state.tokens[token] = p.id;
  return p.id;
}

function saveHero(state, p, { hero = {} }) {
  const name = cleanName(hero.name, 18);
  if (!name) throw new GameError("Your hero needs a name.");
  const look = cleanLook(hero.look);
  if (hero.id) {
    const h = p.heroes.find((x) => x.id === hero.id);
    if (!h) throw new GameError("That hero isn't in your roster.");
    h.name = name; h.look = { ...look, cls: h.look.cls }; // class is permanent once made
    return { hero: h.id };
  }
  if (p.heroes.length >= MAX_ROSTER) throw new GameError(`Your roster is full (${MAX_ROSTER} heroes).`);
  const h = { id: id(), name, look, level: 1, xp: 0, runs: 0, kills: 0, created: Date.now() };
  p.heroes.push(h);
  return { hero: h.id };
}

// A wanderer met on the road joins the roster: their level (never above your best hero), look and the subclass they fought with
// (which still needs training like any hero's). Feats keep only what is legal in their slots.
function recruitWanderer(state, p, { name }) {
  const i = (p.wanderers || []).findIndex((w) => w.name === name);
  if (i < 0) throw new GameError("That wanderer has moved on.");
  if (p.heroes.length >= MAX_ROSTER) throw new GameError(`Your roster is full (${MAX_ROSTER} heroes).`);
  const w = p.wanderers[i], cls = w.look.cls, top = Math.max(1, ...p.heroes.map((h) => h.level));
  const level = Math.min(w.level, top, MAX_HERO_LEVEL), seen = new Set();
  const feats = w.feats.slice(0, featSlots(level)).map((f, j) => (FEATS[f] && featAllowed(f, j, cls) && (FEATS[f].repeat || !seen.has(f)) && seen.add(f) ? f : null));
  const h = { id: id(), name: p.heroes.some((x) => x.name === w.name) ? `${w.name} II`.slice(0, 18) : w.name, look: w.look, level, xp: 0, runs: 0, kills: 0, created: Date.now(), feats, ...(w.tale ? { tale: w.tale } : {}) };
  if (w.sub && level >= SUBCLASS_LEVEL && SUBCLASSES[w.sub]?.cls === cls) h.sub = w.sub;
  p.heroes.push(h); p.wanderers.splice(i, 1);
  log(state, `${p.name}'s camp took in ${h.name}, a wandering ${CLASS_KIT[cls] ? cls : "hero"}.`, Date.now());
  return { hero: h.id };
}

function deleteHero(state, p, { heroId }) {
  const i = p.heroes.findIndex((h) => h.id === heroId);
  if (i < 0) throw new GameError("That hero isn't in your roster.");
  p.heroes.splice(i, 1);
  return {};
}

// The Guild Tree: buy a rank (its prerequisites met), or respec for a full refund.
function buy(state, p, { upgrade }) {
  const u = TREE[upgrade];
  if (!u) throw new GameError("Unknown upgrade.");
  const rank = p.up[upgrade] || 0;
  if (rank >= u.max) throw new GameError("Already at max rank.");
  if (!reqMet(p.up, upgrade)) throw new GameError("Train the earlier upgrades in this hall first.");
  const cost = u.cost(rank);
  if (p.gold < cost) throw new GameError(`You need ${cost} gold.`);
  p.gold -= cost; p.up[upgrade] = rank + 1;
  return { rank: rank + 1 };
}
function respec(state, p, { branch } = {}) {
  // Everything, or one hall: a node can only be refunded with the nodes that need it.
  let ids = Object.keys(p.up).filter((id) => !branch || TREE[id]?.branch === branch);
  const keep = { ...p.up }; for (const id of ids) delete keep[id];
  // anything left whose prerequisites are now gone goes too
  let changed = true;
  while (changed) { changed = false; for (const id of Object.keys(keep)) if (TREE[id] && reqMet(p.up, id) && !reqMet(keep, id)) { delete keep[id]; ids.push(id); changed = true; } }
  const refund = spentOn(p.up) - spentOn(keep);
  p.up = keep; p.gold += refund;
  return { refund };
}
// A hero's own training: buy one rank, or refund all of it.
function train(state, p, { heroId, node }) {
  const h = p.heroes.find((x) => x.id === heroId);
  if (!h) throw new GameError("That hero isn't in your roster.");
  const max = trainMax(node);
  if (!max) throw new GameError("Unknown training.");
  if (trainRank(h, node) >= max) throw new GameError("Already fully trained.");
  if (!trainReqMet(h, node)) throw new GameError("Train the drills first.");
  const cost = trainCost(h, node);
  if (p.gold < cost) throw new GameError(`You need ${cost} gold.`);
  p.gold -= cost; h.train = { ...(h.train || {}), [node]: trainRank(h, node) + 1 };
  return { rank: h.train[node] };
}
function untrain(state, p, { heroId }) {
  const h = p.heroes.find((x) => x.id === heroId);
  if (!h) throw new GameError("That hero isn't in your roster.");
  const refund = trainSpent(h);
  h.train = {}; p.gold += refund;
  const s = SUBCLASSES[h.sub]; if (s && !subUnlocked(h, s)) delete h.sub;
  return { refund };
}
function setBuild(state, p, { heroId, sub, feats }) {
  const h = p.heroes.find((x) => x.id === heroId);
  if (!h) throw new GameError("That hero isn't in your roster.");
  const cls = h.look.cls;
  if (sub !== undefined) {
    if (sub === null || sub === "") delete h.sub;
    else {
      const s = SUBCLASSES[sub];
      if (!s || s.cls !== cls) throw new GameError("That subclass isn't for this class.");
      if (h.level < SUBCLASS_LEVEL) throw new GameError(`Subclasses open at hero level ${SUBCLASS_LEVEL}.`);
      if (!subUnlocked(h, s)) throw new GameError(`Train ${s.name} in ${h.name}'s Training first.`);
      h.sub = sub;
    }
  }
  if (feats !== undefined) {
    if (!Array.isArray(feats)) throw new GameError("Bad feats.");
    const n = featSlots(h.level), out = feats.slice(0, n).map((f) => (f && FEATS[f] ? f : null));
    out.forEach((f, i) => { if (f && !featAllowed(f, i, cls)) throw new GameError(`${FEATS[f].name} can't go in that slot.`); });
    const seen = new Set();
    for (const f of out) if (f && !FEATS[f].repeat) { if (seen.has(f)) throw new GameError(`${FEATS[f].name} can only be taken once.`); seen.add(f); }
    h.feats = out;
  }
  return {};
}

// At most one level per run (one per chapter): XP past that waits, up to just short of the next level.
function gainLevel(h) {
  if (h.level < MAX_HERO_LEVEL && h.xp >= heroXpNeed(h.level)) { h.xp -= heroXpNeed(h.level); h.level++; }
  if (h.level >= MAX_HERO_LEVEL) h.xp = 0;
  else h.xp = Math.min(h.xp, heroXpNeed(h.level) - 1);
}
function runEnd(state, p, body, now) {
  const runId = String(body.runId || "").slice(0, 24);
  if (!runId) throw new GameError("Missing run id.");
  if (p.recentRuns.includes(runId)) return { duplicate: true };
  // Two kinds of run: free play (no clock: the longest survival counts) and a story chapter (win by finishing it).
  const story = body.mode === "story";
  const camp = story ? CAMPAIGNS[body.campaign] : null;
  if (story && !camp) throw new GameError("Unknown campaign.");
  const seconds = int(body.seconds, 0, story ? 3600 : 4 * 3600);
  const kills = int(body.kills, 0, seconds * 30 + 50);
  const gold = int(body.gold, 0, story ? 6000 : 30000);
  const xp = int(body.xp, 0, story ? 80000 : 400000);
  p.story = p.story || {};
  const prog = story ? (p.story[camp.id] = p.story[camp.id] || { cleared: 0, frontier: null }) : null;
  const chapter = story ? int(body.chapter, 1, camp.chapters.length) || 1 : null;
  if (story && chapter > prog.cleared + 1) throw new GameError("That chapter isn't unlocked yet.");
  if (story && !campaignOpen(p, camp)) throw new GameError("That campaign isn't unlocked yet.");
  const victory = story && !!body.victory && seconds >= 240;
  const ids = [...new Set(Array.isArray(body.heroIds) ? body.heroIds : [])];
  const heroIds = ids.filter((x) => p.heroes.some((h) => h.id === x)).slice(0, 12);
  // Legends who fought in the party (found this run, or brought from camp) join the camp for good and level up like heroes.
  const legendKeys = [...new Set([...ids.filter((x) => typeof x === "string" && x.startsWith("legend:")).map((x) => x.slice(7)), ...(Array.isArray(body.party) ? body.party : []).map((m) => m?.legend)])].filter((k) => LEGENDS[k]).slice(0, 3);
  if (!heroIds.length && !legendKeys.length) throw new GameError("No heroes from your roster went on that run.");
  const T = treeFx(p.up);
  const r = runRewards({ seconds, kills, gold, xp, victory, goldMul: T.gold || 0, xpMul: T.xp || 0 });
  // Later chapters pay better, and so do higher tiers; replaying a cleared chapter pays a little less for the win.
  const cm = story ? (1 + 0.15 * (chapter - 1)) * (camp.pay || 1) : 1;
  r.gold = Math.round(r.gold * cm * (victory && chapter <= prog.cleared ? 0.8 : 1)); r.heroXp = Math.round(r.heroXp * cm);
  p.gold += r.gold;
  const levelUps = [];
  for (const hid of heroIds) {
    const h = p.heroes.find((x) => x.id === hid);
    h.runs++; h.kills += Math.round(kills / heroIds.length);
    if (h.level >= MAX_HERO_LEVEL) continue;
    h.xp += r.heroXp;
    const before = h.level;
    gainLevel(h);
    if (h.level > before) levelUps.push({ id: h.id, name: h.name, level: h.level });
  }
  p.legends = p.legends || {};
  const newLegends = [];
  for (const key of legendKeys) {
    let L = p.legends[key];
    if (!L) {
      // A legend starts at the level of the party they met.
      const lv = heroIds.map((hid) => p.heroes.find((x) => x.id === hid).level);
      L = p.legends[key] = { level: Math.max(1, Math.round(lv.reduce((a, b) => a + b, 0) / (lv.length || 1))), xp: 0, runs: 0, kills: 0, found: now };
      newLegends.push({ key, name: LEGENDS[key].name });
      log(state, `${LEGENDS[key].name} the ${LEGENDS[key].title} joined ${p.name}'s camp!`, now);
    }
    L.runs++; L.kills += Math.round(kills / (heroIds.length + legendKeys.length));
    if (L.level >= MAX_HERO_LEVEL) continue;
    L.xp += r.heroXp; const before = L.level;
    gainLevel(L);
    if (L.level > before) levelUps.push({ id: `legend:${key}`, name: LEGENDS[key].name, level: L.level });
  }
  p.runs++; p.totalKills += kills; if (victory) p.victories++;
  const party = (Array.isArray(body.party) ? body.party : []).slice(0, 12).map((m) => ({ name: cleanName(m?.name, 18), cls: CLASS_KIT[m?.cls] ? m.cls : "fighter", legend: LEGENDS[m?.legend] ? m.legend : null, alvl: int(m?.alvl, 1, 8), temp: !!m?.temp }));
  const partyNames = party.map((m) => (m.legend ? "⭐" : "") + m.name).slice(0, 12);
  // Wanderers who fought in the party wait at camp to be recruited (the four most recent).
  const top = Math.max(1, ...p.heroes.map((h) => h.level));
  const met = (Array.isArray(body.wanderers) ? body.wanderers : []).slice(0, 12).map((w) => {
    const name = cleanName(w?.name, 18), look = cleanLook(w?.look), sub = SUBCLASSES[w?.sub]?.cls === look.cls ? w.sub : null;
    return name ? { name, look, level: int(w?.level, 1, Math.min(MAX_HERO_LEVEL, top)), sub, feats: Array.isArray(w?.feats) ? w.feats.filter((f) => FEATS[f]).slice(0, 5) : [], tale: cleanName(w?.tale, 160), met: now } : null;
  }).filter(Boolean);
  if (met.length) p.wanderers = [...met, ...(p.wanderers || []).filter((w) => !met.some((m) => m.name === w.name))].slice(0, 4);
  const run = { at: now, mode: story ? "story" : "endless", campaign: story ? camp.id : null, chapter, seconds, kills, victory, level: int(body.level, 1, 400), party };
  p.lastRun = run;
  let newBest = false, unlocked = null;
  const t = `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
  if (story) {
    // Finishing the next chapter unlocks the one after it. Short of that, the best try at the next chapter counts.
    const CH = camp.chapters[chapter - 1];
    if (victory && chapter > prog.cleared) { prog.cleared = chapter; prog.frontier = null; newBest = true; unlocked = camp.chapters[chapter] ? chapter + 1 : null; if (chapter === camp.chapters.length) prog.doneAt = now; }
    // Per-chapter record: the most foes slain in a win.
    if (victory) {
      prog.rec = prog.rec || {}; const r0 = prog.rec[chapter]; if (!r0 || kills > r0.kills) prog.rec[chapter] = { kills, seconds, at: now };
      const C = recsOf(state, camp.id), ch = (C.ch[chapter] = C.ch[chapter] || { fast: [], kills: [] }), e = { who: p.name, party: partyNames, at: now };
      addRec(ch.fast, { ...e, v: seconds }, true); addRec(ch.kills, { ...e, v: kills });
      if (prog.doneAt === now && !C.first) C.first = { who: p.name, party: partyNames, at: now };
    }
    else if (!victory && chapter === prog.cleared + 1) {
      const f = prog.frontier;
      if (!f || seconds > f.seconds) { prog.frontier = { chapter, seconds }; newBest = true; }
    }
    log(state, victory ? `${p.name}'s party finished Chapter ${chapter} of ${title(camp.name)}: ${title(CH.name)}. (${kills} foes)` : `${p.name}'s party fell at ${t} in Chapter ${chapter} of ${title(camp.name)}.`, now);
  } else {
    if (!p.endless || seconds > p.endless.seconds) { p.endless = { seconds, kills, level: run.level, at: now }; newBest = true; }
    if (!p.endlessKills || kills > p.endlessKills.kills) p.endlessKills = { kills, seconds, at: now };
    const E = recsOf(state, "endless"), e = { who: p.name, party: partyNames, at: now };
    addRec(E.time, { ...e, v: seconds }); addRec(E.kills, { ...e, v: kills }); addRec(E.valor, { ...e, v: run.level });
    if (!p.endlessValor || run.level > p.endlessValor.level) p.endlessValor = { level: run.level, at: now };
    log(state, `${p.name}'s party held out for ${t} around ${fill("{home}")} (${kills} foes).${newBest ? " A new personal best!" : ""}`, now);
  }
  p.recentRuns.unshift(runId); p.recentRuns.length = Math.min(p.recentRuns.length, 10);
  return { gold: r.gold, heroXp: r.heroXp, levelUps, newLegends, newBest, unlocked, cleared: prog ? prog.cleared : null, best: p.endless };
}

// Tier 1 campaigns are open to everyone; a higher tier opens when you finish any campaign of the tier below.
export function campaignOpen(p, camp) {
  if (!camp.tier || camp.tier <= 1) return true;
  return Object.values(CAMPAIGNS).some((c) => c.tier === camp.tier - 1 && (p.story?.[c.id]?.cleared || 0) >= c.chapters.length);
}
const ACTIONS = { saveHero, recruitWanderer, deleteHero, buy, respec, train, untrain, setBuild, runEnd };
export function act(state, pid, body, now) {
  const p = state.players[pid];
  if (!p) throw new GameError("Not signed in.");
  const fn = ACTIONS[body?.type];
  if (!fn) throw new GameError("Unknown action.");
  return fn(state, p, body, now);
}

export function view(state, pid, now) {
  const p = state.players[pid];
  const pub = (q) => ({ id: q.id, name: q.name, endless: q.endless || null, endlessKills: q.endlessKills || null, endlessValor: q.endlessValor || null, story: q.story || {}, runs: q.runs, victories: q.victories, totalKills: q.totalKills, best: q.best, lastRun: q.lastRun, heroes: q.heroes.map((h) => ({ name: h.name, look: h.look, level: h.level })) });
  const { recentRuns, ...me } = p; me.story = me.story || {};
  return { now, me, players: Object.values(state.players).map(pub), records: state.records || {}, log: state.log.slice(0, 20) };
}
