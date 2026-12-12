// Server rules: rosters, gold, camp upgrades and run results. One JSON blob holds every player.
import { cleanLook } from "../../../public/js/looks.js";
import { UPGRADES, MAX_ROSTER, MAX_HERO_LEVEL, heroXpNeed, runRewards, RUN_SECONDS, CHAPTERS, CLASS_KIT, MONSTERS, LEGENDS } from "../../../public/js/content.js";

export class GameError extends Error {}
const id = () => Math.random().toString(36).slice(2, 10);
const cleanName = (s, max = 20) => String(s || "").replace(/[\u0000-\u001f<>]/g, "").trim().slice(0, max);
const int = (v, lo, hi) => Math.max(lo, Math.min(hi, Math.floor(Number(v) || 0)));

export function newState(now) { return { v: 2, created: now, players: {}, tokens: {}, log: [] }; }
export function tick() { return false; }

function log(state, text, now) { state.log.unshift({ at: now, text }); state.log.length = Math.min(state.log.length, 40); }

export function join(state, name, token, now) {
  const n = cleanName(name);
  if (!n) throw new GameError("Please enter your name.");
  let p = Object.values(state.players).find((q) => q.name.toLowerCase() === n.toLowerCase());
  if (!p) {
    if (Object.keys(state.players).length >= 30) throw new GameError("This camp is full.");
    p = { id: id(), name: n, joined: now, gold: 0, up: {}, heroes: [], runs: 0, victories: 0, totalKills: 0, best: null, lastRun: null, recentRuns: [], cleared: 0, frontier: null };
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

function deleteHero(state, p, { heroId }) {
  const i = p.heroes.findIndex((h) => h.id === heroId);
  if (i < 0) throw new GameError("That hero isn't in your roster.");
  p.heroes.splice(i, 1);
  return {};
}

function buy(state, p, { upgrade }) {
  const u = UPGRADES[upgrade];
  if (!u) throw new GameError("Unknown upgrade.");
  const rank = p.up[upgrade] || 0;
  if (rank >= u.max) throw new GameError("Already at max rank.");
  const cost = u.cost(rank);
  if (p.gold < cost) throw new GameError(`You need ${cost} gold.`);
  p.gold -= cost; p.up[upgrade] = rank + 1;
  return { rank: rank + 1 };
}

function runEnd(state, p, body, now) {
  const runId = String(body.runId || "").slice(0, 24);
  if (!runId) throw new GameError("Missing run id.");
  if (p.recentRuns.includes(runId)) return { duplicate: true };
  const seconds = int(body.seconds, 0, RUN_SECONDS * 2);
  const kills = int(body.kills, 0, seconds * 30 + 50);
  const gold = int(body.gold, 0, 4000);
  const xp = int(body.xp, 0, 60000);
  const victory = !!body.victory && seconds >= RUN_SECONDS - 5;
  const chapter = int(body.chapter, 1, CHAPTERS.length) || 1, cleared = p.cleared || 0;
  if (chapter > cleared + 1) throw new GameError("That chapter isn't unlocked yet.");
  const heroIds = [...new Set(Array.isArray(body.heroIds) ? body.heroIds : [])].filter((x) => p.heroes.some((h) => h.id === x)).slice(0, 6);
  if (!heroIds.length) throw new GameError("No heroes from your roster went on that run.");
  const r = runRewards({ seconds, kills, gold, xp, victory, greed: p.up.greed || 0, wisdom: p.up.wisdom || 0 });
  // Later chapters pay better; replaying a cleared chapter pays a little less for the win.
  const cm = 1 + 0.15 * (chapter - 1);
  r.gold = Math.round(r.gold * cm * (victory && chapter <= cleared ? 0.8 : 1)); r.heroXp = Math.round(r.heroXp * cm);
  p.gold += r.gold;
  const levelUps = [];
  for (const hid of heroIds) {
    const h = p.heroes.find((x) => x.id === hid);
    h.runs++; h.kills += Math.round(kills / heroIds.length);
    if (h.level >= MAX_HERO_LEVEL) continue;
    h.xp += r.heroXp;
    const before = h.level;
    while (h.level < MAX_HERO_LEVEL && h.xp >= heroXpNeed(h.level)) { h.xp -= heroXpNeed(h.level); h.level++; }
    if (h.level >= MAX_HERO_LEVEL) h.xp = 0;
    if (h.level > before) levelUps.push({ id: h.id, name: h.name, level: h.level });
  }
  p.runs++; p.totalKills += kills; if (victory) p.victories++;
  const party = (Array.isArray(body.party) ? body.party : []).slice(0, 6).map((m) => ({ name: cleanName(m?.name, 18), cls: CLASS_KIT[m?.cls] ? m.cls : "fighter", legend: LEGENDS[m?.legend] ? m.legend : null, alvl: int(m?.alvl, 1, 8), temp: !!m?.temp }));
  const run = { at: now, chapter, seconds, kills, victory, level: int(body.level, 1, 200), party };
  p.lastRun = run;
  // Progress: clearing the next chapter unlocks the one after it. Short of that, the best try at the next chapter counts.
  let newBest = false, unlocked = null;
  if (victory && chapter > cleared) { p.cleared = chapter; p.frontier = null; newBest = true; unlocked = CHAPTERS[chapter] ? CHAPTERS[chapter].id : null; }
  else if (!victory && chapter === cleared + 1) {
    const f = p.frontier;
    if (!f || seconds > f.seconds || (seconds === f.seconds && kills > f.kills)) { p.frontier = { chapter, seconds, kills }; newBest = true; }
  }
  if (!p.best || chapter > (p.best.chapter || 0) || (chapter === (p.best.chapter || 0) && (victory && !p.best.victory || seconds > p.best.seconds))) p.best = run;
  p.recentRuns.unshift(runId); p.recentRuns.length = Math.min(p.recentRuns.length, 10);
  const t = `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
  const CH = CHAPTERS[chapter - 1], boss = MONSTERS[CH.bosses[CH.bosses.length - 1].id].name;
  log(state, victory ? `${p.name}'s party slew ${boss} and cleared Chapter ${chapter}! (${kills} foes)` : `${p.name}'s party fell at ${t} in Chapter ${chapter}, ${CH.name}.`, now);
  return { gold: r.gold, heroXp: r.heroXp, levelUps, newBest, unlocked, cleared: p.cleared || 0 };
}

const ACTIONS = { saveHero, deleteHero, buy, runEnd };
export function act(state, pid, body, now) {
  const p = state.players[pid];
  if (!p) throw new GameError("Not signed in.");
  const fn = ACTIONS[body?.type];
  if (!fn) throw new GameError("Unknown action.");
  return fn(state, p, body, now);
}

export function view(state, pid, now) {
  const p = state.players[pid];
  const pub = (q) => ({ id: q.id, name: q.name, cleared: q.cleared || 0, frontier: q.frontier || null, runs: q.runs, victories: q.victories, totalKills: q.totalKills, best: q.best, lastRun: q.lastRun, heroes: q.heroes.map((h) => ({ name: h.name, look: h.look, level: h.level })) });
  const { recentRuns, ...me } = p; me.cleared = me.cleared || 0;
  return { now, me, players: Object.values(state.players).map(pub), log: state.log.slice(0, 20) };
}
