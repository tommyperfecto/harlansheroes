// The Adventures of Harlan's Heroes: shared game data (client and server).
export const GAME_NAME = "The Adventures of Harlan's Heroes";
export const RUN_SECONDS = 600;          // the Vampire Lord rises at 10:00
export const MAX_PARTY = 6;              // including recruits picked up during a run
export const MAX_ROSTER = 8;
// Hero levels are the long game: roughly one per chapter early on, slower later (about 30 chapter wins to reach 20).
// The levels a party gains during a run are "Valor", and reset every run.
export const heroXpNeed = (level) => 2000 + 400 * level;
export const MAX_HERO_LEVEL = 20;

// Class stats and their automatic attack. Each attack has 8 levels.
export const CLASS_KIT = {
  fighter:   { hp: 110, atk: "cleave",    blurb: "Cleaves in a wide arc at the closest foes." },
  barbarian: { hp: 125, atk: "axes",      blurb: "Axes whirl around them, chopping anything close." },
  paladin:   { hp: 115, atk: "aura",      blurb: "A holy aura burns nearby foes and later heals the party." },
  cleric:    { hp: 95,  atk: "flame",     blurb: "Calls down sacred flame on foes, and heals the party." },
  wizard:    { hp: 75,  atk: "missile",   blurb: "Fires homing magic missiles at the nearest foe." },
  sorcerer:  { hp: 75,  atk: "fireball",  blurb: "Hurls fireballs that explode in a burst." },
  warlock:   { hp: 80,  atk: "blast",     blurb: "Eldritch blasts pierce through lines of foes." },
  ranger:    { hp: 90,  atk: "volley",    blurb: "Looses volleys of arrows at the nearest foes." },
  rogue:     { hp: 85,  atk: "knives",    blurb: "Throws a rapid stream of daggers at the closest foe." },
  monk:      { hp: 95,  atk: "flurry",    blurb: "Punches nearby foes in a flurry, knocking them back." },
  druid:     { hp: 90,  atk: "thorns",    blurb: "Grows patches of thorns that shred and slow foes." },
  bard:      { hp: 85,  atk: "wave",      blurb: "Booming thunderwaves knock back everything around them." },
  owlbear:   { hp: 170, atk: "maul",      blurb: "Mauls whatever is closest. Then the next thing. Then the next." },
  cube:      { hp: 210, atk: "engulf",    blurb: "Slowly digests anything that touches it. Friendly, mostly." },
};
export const CLASS_NAMES = { owlbear: "Owlbear", cube: "Gelatinous Cube" };
// What each class is built to do, and the traits it always has (knobs, see progression.js).
// Defenders step in front of hits meant for allies close by, and foes would rather fight them.
// Melee heroes build Fury while they keep hitting: +2% damage and +1% damage reduction a stack, up to 15.
export const CLASS_ROLE = {
  fighter:   { role: "Defender", tags: "Tank · Melee", k: { dr: 0.3, lifesteal: 0.02, defend: 1, taunt: 1 }, trait: "Takes 30% less damage, steps in front of hits meant for allies close by, and draws foes to them." },
  paladin:   { role: "Defender", tags: "Tank · Healer", k: { dr: 0.22, lifesteal: 0.02, defend: 1, taunt: 1 }, trait: "Takes 22% less damage and protects allies close by. The aura heals the party." },
  barbarian: { role: "Bruiser", tags: "Melee · Damage", k: { dr: 0.2, lifesteal: 0.03, taunt: 1 }, trait: "Takes 20% less damage and heals 3% of the damage dealt. Foes are drawn to them." },
  monk:      { role: "Skirmisher", tags: "Melee · Control", k: { dr: 0.12, dodge: 0.1, lifesteal: 0.02 }, trait: "Takes 12% less damage, dodges 10% of hits, and knocks foes away." },
  cleric:    { role: "Healer", tags: "Support · Caster", k: { dr: 0.1 }, trait: "Takes 10% less damage. Sacred Flame heals the party every few seconds." },
  druid:     { role: "Controller", tags: "Caster · Control", k: {}, trait: "Thorns slow everything that walks through them." },
  bard:      { role: "Support", tags: "Support · Control", k: {}, trait: "Thunderwaves push foes back. Inspiration speeds up the whole party." },
  wizard:    { role: "Artillery", tags: "Ranged · Damage", k: {}, trait: "Homing missiles that never miss. Fragile." },
  sorcerer:  { role: "Artillery", tags: "Ranged · Area", k: {}, trait: "Fireballs that hit whole crowds. Fragile." },
  warlock:   { role: "Striker", tags: "Ranged · Pierce", k: {}, trait: "Blasts that punch through lines of foes." },
  ranger:    { role: "Striker", tags: "Ranged · Damage", k: {}, trait: "Arrows that pierce; strong against big targets." },
  rogue:     { role: "Striker", tags: "Ranged · Speed", k: { dodge: 0.08 }, trait: "Dodges 8% of hits. A blur of knives at whatever is closest." },
};

// Base attack stats; per-level changes are in ATTACK_LEVELS (cumulative).
export const ATTACKS = {
  cleave:   { name: "Cleave",          icon: "⚔️", dmg: 28, cd: 1.1, area: 62, arc: 2.1 },
  axes:     { name: "Whirling Axes",   icon: "🪓", dmg: 15, cd: 3.6, area: 58, count: 1, dur: 2.6, hitcd: 0.45 },
  aura:     { name: "Divine Aura",     icon: "✨", dmg: 8,  cd: 0.65, area: 62, heal: 0 },
  flame:    { name: "Sacred Flame",    icon: "🔥", dmg: 26, cd: 1.5, area: 26, count: 1, heal: 3, healcd: 9 },
  missile:  { name: "Magic Missile",   icon: "🔹", dmg: 10, cd: 0.95, count: 2, speed: 300 },
  fireball: { name: "Fireball",        icon: "☄️", dmg: 22, cd: 1.9, area: 46, count: 1, speed: 260 },
  blast:    { name: "Eldritch Blast",  icon: "🟣", dmg: 14, cd: 1.05, count: 1, pierce: 3, speed: 420 },
  volley:   { name: "Volley",          icon: "🏹", dmg: 12, cd: 0.9, count: 1, pierce: 1, speed: 380 },
  knives:   { name: "Knives",          icon: "🗡️", dmg: 8,  cd: 0.4, count: 1, pierce: 1, speed: 440 },
  flurry:   { name: "Flurry",          icon: "👊", dmg: 15, cd: 0.5, area: 56, count: 2, knock: 70 },
  thorns:   { name: "Thorn Patch",     icon: "🌿", dmg: 6,  cd: 2.8, area: 42, count: 1, dur: 3.2, tick: 0.4 },
  wave:     { name: "Thunderwave",     icon: "🎵", dmg: 14, cd: 2.2, area: 115, knock: 90 },
  maul:     { name: "Maul",            icon: "🐾", dmg: 26, cd: 0.8, area: 58, count: 2, knock: 90 },
  greataxe: { name: "Reckless Greataxe", icon: "🪓", dmg: 32, cd: 1.25, area: 70, arc: 6.3, full: 1 },
  engulf:   { name: "Engulf",          icon: "🟩", dmg: 11, cd: 0.5, area: 40 },
};
// Levels 2..8: each entry is added to the base (numbers add; "x" fields multiply).
export const ATTACK_LEVELS = {
  cleave:   [{ dmg: 6 }, { area: 12 }, { back: 1 }, { dmg: 8 }, { cdx: 0.85 }, { area: 16, dmg: 6 }, { full: 1 }],
  axes:     [{ count: 1 }, { dmg: 5 }, { area: 10, dur: 0.6 }, { count: 1 }, { dmg: 6 }, { dur: 1.2, area: 10 }, { count: 1, perm: 1 }],
  aura:     [{ area: 10 }, { dmg: 3 }, { heal: 0.4 }, { area: 12 }, { dmg: 4, cdx: 0.9 }, { heal: 0.4, area: 12 }, { dmg: 6 }],
  flame:    [{ count: 1 }, { dmg: 10 }, { area: 10, heal: 2 }, { count: 1 }, { dmg: 14, cdx: 0.9 }, { count: 1, area: 10 }, { dmg: 20, heal: 3 }],
  missile:  [{ count: 1 }, { dmg: 4 }, { cdx: 0.85 }, { count: 1 }, { dmg: 5 }, { count: 1 }, { dmg: 8, cdx: 0.85 }],
  fireball: [{ dmg: 8 }, { area: 12 }, { count: 1 }, { dmg: 10 }, { cdx: 0.85, area: 10 }, { count: 1 }, { dmg: 18, area: 16 }],
  blast:    [{ dmg: 5 }, { count: 1 }, { pierce: 3 }, { dmg: 6 }, { count: 1, cdx: 0.9 }, { pierce: 10 }, { dmg: 12, count: 1 }],
  volley:   [{ count: 1 }, { dmg: 4 }, { pierce: 1 }, { count: 1 }, { cdx: 0.85 }, { count: 1, dmg: 4 }, { count: 2, pierce: 2 }],
  knives:   [{ dmg: 3 }, { count: 1 }, { cdx: 0.85 }, { pierce: 2 }, { count: 1 }, { dmg: 4 }, { count: 1, cdx: 0.8 }],
  flurry:   [{ dmg: 4 }, { count: 1 }, { area: 12 }, { dmg: 5, cdx: 0.9 }, { count: 1 }, { knock: 40, area: 10 }, { dmg: 9, count: 2 }],
  thorns:   [{ count: 1 }, { dmg: 3 }, { area: 10, dur: 0.8 }, { count: 1 }, { dmg: 4, cdx: 0.85 }, { count: 1, area: 10 }, { dmg: 6, dur: 1.5 }],
  wave:     [{ dmg: 5 }, { area: 15 }, { cdx: 0.85 }, { dmg: 6, knock: 30 }, { area: 20 }, { dmg: 8, cdx: 0.85 }, { dmg: 12, area: 25 }],
  maul:     [{ dmg: 6 }, { count: 1 }, { area: 10 }, { dmg: 8, cdx: 0.9 }, { count: 1 }, { dmg: 10 }, { count: 2, area: 12 }],
  greataxe: [{ dmg: 8 }, { area: 10 }, { dmg: 10 }, { cdx: 0.88 }, { dmg: 12, area: 10 }, { cdx: 0.88 }, { dmg: 18, area: 14 }],
  engulf:   [{ dmg: 3 }, { area: 8 }, { dmg: 4 }, { area: 8, cdx: 0.9 }, { dmg: 5 }, { area: 10 }, { dmg: 8 }],
};
export const LEVEL_TEXT = {
  dmg: (v) => `+${v} damage`, area: () => `bigger area`, count: (v) => `+${v} ${v > 1 ? "projectiles" : "projectile"}`, cdx: () => `attacks faster`,
  pierce: (v) => `pierces ${v} more`, dur: () => `lasts longer`, heal: () => `heals more`, knock: () => `stronger knockback`,
  back: () => `also cleaves behind`, full: () => `cleaves all around`, perm: () => `axes never stop`,
};
export function attackStats(atk, level) {
  const s = { ...ATTACKS[atk] };
  for (const up of ATTACK_LEVELS[atk].slice(0, level - 1)) for (const [k, v] of Object.entries(up)) {
    if (k === "cdx") s.cd *= v; else s[k] = (s[k] || 0) + v;
  }
  return s;
}
export const levelUpText = (atk, toLevel) => Object.entries(ATTACK_LEVELS[atk][toLevel - 2]).map(([k, v]) => LEVEL_TEXT[k](v)).join(", ");

// Passive relics picked during a run (max 6 kinds, 5 ranks each).
export const RELICS = {
  boots:   { name: "Boots of Striding", icon: "🥾", desc: "+10% move speed", max: 5 },
  shield:  { name: "Tower Shield",      icon: "🛡️", desc: "+1 armor (less damage taken)", max: 5 },
  haste:   { name: "Ring of Haste",     icon: "💍", desc: "Attacks 8% faster", max: 5 },
  tome:    { name: "Tome of Expansion", icon: "📕", desc: "+10% attack area", max: 5 },
  might:   { name: "Amulet of Might",   icon: "📿", desc: "+10% damage", max: 5 },
  lode:    { name: "Lodestone",         icon: "🧲", desc: "+35% pickup range", max: 5 },
  heart:   { name: "Troll Heart",       icon: "❤️", desc: "+12% max HP", max: 5 },
  regen:   { name: "Potion Belt",       icon: "🧪", desc: "+0.4 HP per second", max: 5 },
  coin:    { name: "Lucky Coin",        icon: "🪙", desc: "+20% gold", max: 5 },
  multi:   { name: "Spellbook of Plenty", icon: "📘", desc: "+1 projectile for every attack", max: 2 },
  wisdom:  { name: "Crown of Wisdom",   icon: "👑", desc: "+10% experience", max: 5 },
};

// Camp upgrades (the Guild Tree), subclasses and feats live in progression.js.

import { NAMES } from "./names.js";
// Monsters: layers for the paper-doll compositor ({id, colors}) plus stats.
const L = (id, colors = {}) => ({ id, colors });
export const MONSTERS = {
  rat:      { name: "Ratfolk",      hp: 7,   speed: 58, dmg: 4,  xp: 1, scale: 0.72, layers: [L("body", { body: "fur_brown" }), L("head_rat", { body: "fur_brown" }), L("pants", { cloth: "walnut" })] },
  zombie:   { name: "Zombie",       hp: 14,  speed: 34, dmg: 6,  xp: 1, scale: 0.9,  layers: [L("body_zombie"), L("head_zombie"), L("pants", { cloth: "slate" }), L("shirt_short", { cloth: "gray" })] },
  skeleton: { name: "Skeleton",     hp: 18,  speed: 48, dmg: 6,  xp: 2, scale: 0.9,  layers: [L("body_skeleton"), L("head_skeleton"), L("longsword")] },
  goblin:   { name: "Goblin",       hp: 11,  speed: 76, dmg: 5,  xp: 2, scale: 0.72, critter: "goblin", cscale: 1.0, layers: [] },
  wolf:     { name: "Wolf-man",     hp: 24,  speed: 86, dmg: 7,  xp: 3, scale: 0.92, layers: [L("body", { body: "fur_grey" }), L("head_wolf", { body: "fur_grey" }), L("tail_wolf"), L("pants", { cloth: "charcoal" })] },
  orc:      { name: "Orc",          hp: 38,  speed: 50, dmg: 9,  xp: 4, scale: 1.0,  layers: [L("body", { body: "dark_green" }), L("head_orc_m", { body: "dark_green" }), L("pants", { cloth: "brown" }), L("armour_leather"), L("waraxe")] },
  boar:     { name: "Boar-man",     hp: 46,  speed: 56, dmg: 10, xp: 5, scale: 1.0,  layers: [L("body", { body: "fur_tan" }), L("head_boar", { body: "fur_tan" }), L("pants", { cloth: "leather" }), L("armour_leather"), L("mace")] },
  lizard:   { name: "Lizardfolk",   hp: 40,  speed: 64, dmg: 9,  xp: 5, scale: 0.95, layers: [L("body", { body: "bright_green" }), L("head_lizard_m", { body: "bright_green" }), L("tail_lizard", { body: "bright_green" }), L("pants", { cloth: "teal" }), L("dagger")] },
  vspawn:   { name: "Vampire Spawn", hp: 52, speed: 92, dmg: 11, xp: 6, scale: 0.95, layers: [L("body", { body: "ivory" }), L("head_vampire", { body: "ivory" }), L("wings_bat"), L("pants", { cloth: "black" }), L("shirt_long", { cloth: "maroon" })] },
  troll:    { name: "Troll",        hp: 140, speed: 38, dmg: 16, xp: 12, scale: 1.3, layers: [L("body", { body: "olive" }), L("head_troll", { body: "olive" }), L("pants", { cloth: "walnut" }), L("belt_leather")] },
  minotaur: { name: "The Minotaur", hp: 1600, speed: 62, dmg: 22, xp: 120, scale: 1.7, boss: true, layers: [L("body", { body: "fur_brown" }), L("head_minotaur", { body: "fur_brown" }), L("pants", { cloth: "maroon" }), L("belt_leather"), L("waraxe")] },
  goblinboss: { name: "Grizzlenose, Goblin Boss", hp: 1300, speed: 70, dmg: 16, xp: 80, scale: 1.5, boss: true, critter: "goblin_lt", cscale: 1.85, layers: [] },
  wolfchief: { name: "Grimtooth the Wolf-Chief", hp: 3200, speed: 80, dmg: 20, xp: 200, scale: 1.7, boss: true, final: true, layers: [L("body", { body: "fur_black" }), L("head_wolf", { body: "fur_black" }), L("tail_wolf"), L("pants", { cloth: "charcoal" }), L("bracers")] },
  bidderdoo: { name: "Cousin Bidderdoo (a minotaur, this week)", hp: 1700, speed: 64, dmg: 20, xp: 120, scale: 1.6, boss: true, layers: [L("body", { body: "fur_brown" }), L("head_minotaur", { body: "fur_brown" }), L("pants", { cloth: "purple" }), L("wizard_hat", { cloth: "purple" })] },
  golem:    { name: "The Harpell Flesh Golem", hp: 4200, speed: 48, dmg: 26, xp: 250, scale: 1.9, boss: true, final: true, layers: [L("body", { body: "zombie_green" }), L("head_frank", { body: "zombie_green" }), L("pants", { cloth: "slate" }), L("bracers")] },
  mudgut:   { name: "Old Mother Mudgut", hp: 2200, speed: 44, dmg: 24, xp: 150, scale: 1.7, boss: true, regen: 0.004, layers: [L("body", { body: "olive" }), L("head_troll", { body: "olive" }), L("pants", { cloth: "walnut" }), L("beads")] },
  bogking:  { name: "The Bog King", hp: 5200, speed: 46, dmg: 30, xp: 300, scale: 2.0, boss: true, final: true, regen: 0.005, layers: [L("body", { body: "dark_green" }), L("head_troll", { body: "dark_green" }), L("pants", { cloth: "forest" }), L("belt_leather"), L("cape", { cloth: "forest" }), L("mace")] },
  hangman:  { name: "The Hangman", hp: 2400, speed: 66, dmg: 24, xp: 160, scale: 1.7, boss: true, layers: [L("body_skeleton"), L("head_skeleton"), L("hood", { cloth: "black" }), L("cape", { cloth: "black" }), L("tool_axe")] },
  priest:   { name: "High Priest of the Wyrm", hp: 2800, speed: 58, dmg: 26, xp: 180, scale: 1.6, boss: true, layers: [L("body", { body: "dark_green" }), L("head_orc_m", { body: "dark_green" }), L("pants", { cloth: "red" }), L("cape", { cloth: "red" }), L("hood", { cloth: "red" }), L("crystal")] },
  dragon:   { name: "Scorchgullet the Red", hp: 7500, speed: 60, dmg: 28, xp: 600, scale: 2.3, boss: true, final: true, breath: true, critter: "dragon", layers: [] },
  // ---- story campaign foes (boss names come from names.js) ----
  wolfb:    { name: "Wolf",         hp: 16,  speed: 96, dmg: 6,  xp: 2, scale: 0.9, critter: "wolf", layers: [] },
  bear:     { name: "Brown Bear",   hp: 70,  speed: 54, dmg: 12, xp: 6, scale: 1.0, critter: "bear", layers: [] },
  bandit:   { name: NAMES.gang.replace(/^the /, "") + " Cutthroat", hp: 20, speed: 72, dmg: 6, xp: 2, scale: 0.92, layers: [L("body", { body: "tan" }), L("head_human_m", { body: "tan" }), L("pants", { cloth: "charcoal" }), L("shirt_long", { cloth: "black" }), L("hood", { cloth: "red" }), L("dagger")] },
  thug:     { name: NAMES.gang.replace(/^the /, "") + " Thug", hp: 36, speed: 58, dmg: 9, xp: 3, scale: 1.0, layers: [L("body", { body: "peach" }), L("head_human_m", { body: "peach" }), L("pants", { cloth: "brown" }), L("armour_leather"), L("cape", { cloth: "red" }), L("hair_buzz", { hair: "black" }), L("longsword")] },
  garcher:  { name: "Goblin Archer", hp: 9, speed: 70, dmg: 5, xp: 2, scale: 0.72, critter: "goblin_archer", cscale: 1.0, kite: 150, caster: { every: 2.8, count: 1, spread: 0, speed: 190, color: "#e8dcc0", dmg: 1.0, arrow: true }, layers: [] },
  hobgoblin: { name: "Hobgoblin",   hp: 42,  speed: 60, dmg: 9, xp: 4, scale: 1.0, critter: "hobgoblin", cscale: 1.15, layers: [] },
  bugbear:  { name: "Bugbear",      hp: 75,  speed: 50, dmg: 13, xp: 6, scale: 1.25, critter: "bugbear", cscale: 1.3, layers: [] },
  drow:     { name: "Night Weaver Blade", hp: 34, speed: 82, dmg: 9, xp: 4, scale: 0.95, critter: "drow", cscale: 1.05, layers: [] },
  snagtooth: { name: `${NAMES.goblinLt}, Goblin Lieutenant`, hp: 1100, speed: 74, dmg: 14, xp: 80, scale: 1.45, boss: true, critter: "goblin_lt", cscale: 1.75, layers: [] },
  grukk:    { name: `${NAMES.bugbear} the Bugbear`, hp: 2000, speed: 58, dmg: 20, xp: 150, scale: 1.8, boss: true, critter: "bugbear", cscale: 1.85, layers: [] },
  redd:     { name: `${NAMES.gangCaptain}, Cloak Captain`, hp: 1500, speed: 66, dmg: 16, xp: 100, scale: 1.45, boss: true, layers: [L("body", { body: "light" }), L("head_human_m", { body: "light" }), L("pants", { cloth: "black" }), L("chainmail"), L("cape", { cloth: "red" }), L("hair_parted", { hair: "red" }), L("beard_trimmed", { hair: "red" }), L("longsword")] },
  ashmoor:  { name: `${NAMES.wizard}, ${NAMES.wizardTitle}`, hp: 2600, speed: 54, dmg: 18, xp: 170, scale: 1.5, boss: true, caster: { every: 2.4, count: 3, spread: 0.32, speed: 150, color: "#c08cff", dmg: 1.0 }, layers: [L("body", { body: "porcelain" }), L("head_human_m", { body: "porcelain" }), L("pants", { cloth: "black" }), L("shirt_long", { cloth: "gray" }), L("cape", { cloth: "charcoal" }), L("hair_long", { hair: "gray" }), L("beard_medium", { hair: "gray" }), L("staff")] },
  gnasher:  { name: `${NAMES.owlbearBoss}, a wild owlbear`, hp: 2300, speed: 72, dmg: 20, xp: 160, scale: 1.7, boss: true, critter: "owlbear", layers: [] },
  brakka:   { name: `${NAMES.goblinKing}`, hp: 3600, speed: 60, dmg: 24, xp: 250, scale: 2.0, boss: true, critter: "bugbear_king", cscale: 2.05, layers: [] },
  ugrash:   { name: `${NAMES.orcChief}, Orc War Chief`, hp: 3200, speed: 60, dmg: 24, xp: 200, scale: 1.8, boss: true, layers: [L("body", { body: "dark_green" }), L("head_orc_m", { body: "dark_green" }), L("pants", { cloth: "black" }), L("armour_plate"), L("cape", { cloth: "red" }), L("hair_mohawk", { hair: "black" }), L("waraxe")] },
  thornjaw: { name: NAMES.dragon, hp: 6200, speed: 58, dmg: 26, xp: 500, scale: 2.2, boss: true, breath: true, breathColor: ["#2fbf3a", "#c8f56a", "#60ff60"], critter: "dragon_green", layers: [] },
  cinderskull: { name: NAMES.wraith, hp: 3600, speed: 56, dmg: 22, xp: 220, scale: 1.6, boss: true, caster: { every: 1.8, count: 5, spread: 0.26, speed: 160, color: "#ff8a2a", dmg: 0.9 }, critter: "flameskull", cscale: 1.7, layers: [] },
  vexa:     { name: `${NAMES.villain}, ${NAMES.villainTitle}`, hp: 7000, speed: 70, dmg: 26, xp: 600, scale: 1.7, boss: true, caster: { every: 1.6, count: 7, spread: 0.22, speed: 170, color: "#b04cff", dmg: 1.0, ring: 5 }, critter: "drow_mage", cscale: 1.7, layers: [] },
  // ---- Campaign II: the dragon cult ----
  kobold:   { name: "Kobold",       hp: 9,   speed: 82, dmg: 4,  xp: 1, scale: 0.66, layers: [L("body", { body: "amber" }), L("head_lizard_m", { body: "amber" }), L("tail_lizard", { body: "amber" }), L("pants", { cloth: "brown" }), L("dagger")] },
  kslinger: { name: "Kobold Slinger", hp: 8, speed: 74, dmg: 4, xp: 2, scale: 0.66, kite: 140, caster: { every: 2.6, count: 1, spread: 0, speed: 200, color: "#b8a888", dmg: 0.9 }, layers: [L("body", { body: "taupe" }), L("head_lizard_m", { body: "taupe" }), L("tail_lizard", { body: "taupe" }), L("pants", { cloth: "leather" }), L("shirt_short", { cloth: "tan" })] },
  winged:   { name: "Winged Kobold", hp: 10, speed: 104, dmg: 5, xp: 2, scale: 0.68, layers: [L("body", { body: "bronze" }), L("head_lizard_m", { body: "bronze" }), L("wings_dragon", { body: "bronze" }), L("tail_lizard", { body: "bronze" }), L("pants", { cloth: "brown" })] },
  cultist:  { name: "Cultist",      hp: 22,  speed: 70, dmg: 6,  xp: 2, scale: 0.92, layers: [L("body", { body: "light" }), L("head_human_m", { body: "light" }), L("pants", { cloth: "black" }), L("shirt_long", { cloth: "purple" }), L("hood", { cloth: "purple" }), L("dagger")] },
  dragonclaw: { name: "Dragonclaw", hp: 44, speed: 76, dmg: 10, xp: 4, scale: 1.0, layers: [L("body", { body: "bronze" }), L("head_human_m", { body: "bronze" }), L("pants", { cloth: "black" }), L("chainmail"), L("cape", { cloth: "purple" }), L("hair_buzz", { hair: "black" }), L("longsword")] },
  adept:    { name: "Cult Adept",   hp: 26,  speed: 62, dmg: 7,  xp: 4, scale: 0.92, build: "female", kite: 170, caster: { every: 2.4, count: 2, spread: 0.3, speed: 160, color: "#b070ff", dmg: 0.9 }, layers: [L("body", { body: "light" }), L("head_human_f", { body: "light" }), L("robe_purple", { cloth: "purple" }), L("hood", { cloth: "black" }), L("staff")] },
  drake:    { name: "Guard Drake",  hp: 62,  speed: 68, dmg: 12, xp: 6, scale: 1.0, critter: "drake", cscale: 0.58, layers: [] },
  wdrake:   { name: "Frost Drake",  hp: 70,  speed: 66, dmg: 12, xp: 6, scale: 1.0, critter: "drake_white", cscale: 0.6, layers: [] },
  scaled:   { name: "Dragonsworn",  hp: 90,  speed: 60, dmg: 15, xp: 8, scale: 1.15, layers: [L("body", { body: "blue" }), L("head_lizard_m", { body: "blue" }), L("horns_curled", { body: "blue" }), L("tail_lizard", { body: "blue" }), L("pants", { cloth: "navy" }), L("armour_plate"), L("waraxe")] },
  snarlscale: { name: `${NAMES.koboldBoss}, Kobold Warlord`, hp: 1200, speed: 80, dmg: 14, xp: 80, scale: 1.25, boss: true, layers: [L("body", { body: "amber" }), L("head_lizard_m", { body: "amber" }), L("horns_curled", { body: "amber" }), L("tail_lizard", { body: "amber" }), L("pants", { cloth: "maroon" }), L("armour_leather"), L("cape", { cloth: "red" }), L("mace")] },
  cyrrak:   { name: `${NAMES.champion}, half-dragon champion`, hp: 2200, speed: 66, dmg: 20, xp: 160, scale: 1.6, boss: true, breath: true, breathColor: ["#3a7ad8", "#bfe0ff", "#7ab8ff"], layers: [L("body", { body: "blue" }), L("head_lizard_m", { body: "blue" }), L("horns_back", { body: "blue" }), L("wings_dragon", { body: "blue" }), L("tail_lizard", { body: "blue" }), L("pants", { cloth: "navy" }), L("armour_plate"), L("waraxe")] },
  kessa:    { name: `${NAMES.captain2}, Cult Captain`, hp: 1800, speed: 72, dmg: 17, xp: 120, scale: 1.45, boss: true, layers: [L("body", { body: "taupe" }), L("head_human_m", { body: "taupe" }), L("pants", { cloth: "black" }), L("chainmail"), L("cape", { cloth: "purple" }), L("hair_parted", { hair: "black" }), L("longsword")] },
  sparkmaw: { name: `${NAMES.drakeAlpha}, the raiders' drake`, hp: 2600, speed: 70, dmg: 22, xp: 200, scale: 1.6, boss: true, breath: true, breathColor: ["#3a7ad8", "#bfe0ff", "#7ab8ff"], critter: "drake_big", cscale: 1.05, layers: [] },
  hatchmother: { name: `${NAMES.hatchmother}`, hp: 2800, speed: 58, dmg: 22, xp: 200, scale: 1.7, boss: true, breath: true, breathColor: ["#3a7ad8", "#bfe0ff", "#7ab8ff"], critter: "drake_big", cscale: 1.2, layers: [] },
  morvanna: { name: `${NAMES.purple}, the Purple Wyrmspeaker`, hp: 3600, speed: 60, dmg: 22, xp: 260, scale: 1.5, boss: true, build: "female", caster: { every: 1.9, count: 5, spread: 0.28, speed: 160, color: "#c070ff", dmg: 1.0 }, layers: [L("body", { body: "light" }), L("head_human_f", { body: "light" }), L("robe_purple", { cloth: "purple" }), L("cape", { cloth: "black" }), L("hair_long", { hair: "black" }), L("crystal")] },
  zerrik:   { name: `${NAMES.lizardChief}, Lizardfolk War Chief`, hp: 3200, speed: 64, dmg: 24, xp: 220, scale: 1.8, boss: true, regen: 0.003, layers: [L("body", { body: "dark_green" }), L("head_lizard_m", { body: "dark_green" }), L("tail_lizard", { body: "dark_green" }), L("pants", { cloth: "teal" }), L("armour_leather"), L("cape", { cloth: "forest" }), L("waraxe")] },
  sable:    { name: `${NAMES.white}, the White Wyrmspeaker`, hp: 4800, speed: 62, dmg: 24, xp: 330, scale: 1.55, boss: true, build: "female", caster: { every: 1.7, count: 6, spread: 0.24, speed: 170, color: "#cfeaff", dmg: 1.0, ring: 4 }, layers: [L("body", { body: "light" }), L("head_human_f", { body: "light" }), L("robe_white", { cloth: "white" }), L("cape", { cloth: "sky" }), L("hair_long", { hair: "white" }), L("staff")] },
  stormtalon: { name: NAMES.blueDragon, hp: 7800, speed: 62, dmg: 28, xp: 550, scale: 2.3, boss: true, breath: true, breathColor: ["#3a7ad8", "#e8f4ff", "#9ad0ff"], critter: "dragon_blue", layers: [] },
  vorgath:  { name: `${NAMES.black}, the Black Wyrmspeaker`, hp: 8600, speed: 68, dmg: 28, xp: 650, scale: 1.8, boss: true, breath: true, breathColor: ["#3a5a1a", "#b8e05a", "#6aa02a"], caster: { every: 2.2, count: 6, spread: 0.26, speed: 170, color: "#8ad040", dmg: 1.0 }, layers: [L("body", { body: "black" }), L("head_lizard_m", { body: "black" }), L("horns_curled", { body: "black" }), L("wings_dragon", { body: "black" }), L("tail_lizard", { body: "black" }), L("pants", { cloth: "black" }), L("armour_plate"), L("cape", { cloth: "purple" }), L("waraxe")] },
  vlord:    { name: "The Vampire Lord", hp: 6000, speed: 70, dmg: 30, xp: 400, scale: 1.8, boss: true, final: true, layers: [L("body", { body: "porcelain" }), L("head_vampire", { body: "porcelain" }), L("wings_bat"), L("cape", { cloth: "maroon" }), L("pants", { cloth: "black" }), L("shirt_long", { cloth: "black" }), L("amulet_star")] },
};
// Spawn table by minute: [monster, weight]. Elites appear every 75s, bosses at fixed times.
export const WAVES = [
  [["rat", 3], ["zombie", 2]],
  [["rat", 2], ["zombie", 2], ["goblin", 2]],
  [["zombie", 2], ["skeleton", 3], ["goblin", 2]],
  [["skeleton", 3], ["goblin", 2], ["wolf", 2]],
  [["skeleton", 2], ["wolf", 3], ["orc", 2]],
  [["wolf", 2], ["orc", 3], ["lizard", 2]],
  [["orc", 2], ["lizard", 3], ["boar", 2]],
  [["lizard", 2], ["boar", 3], ["vspawn", 2], ["troll", 1]],
  [["boar", 2], ["vspawn", 3], ["troll", 1]],
  [["vspawn", 3], ["troll", 2], ["orc", 2]],
];
export const BOSSES = [{ at: 300, id: "minotaur" }, { at: 600, id: "vlord" }];
export const spawnRate = (t) => 1.4 + t / 36;         // monsters per second
// Monster HP: +30% per minute, plus a curve from minute 4 so the late run keeps up with a strong build. Levels off at 8:00.
export const hpScale = (t) => { const m = Math.min(8, t / 60); return 1 + m * 0.3 + 0.1 * Math.max(0, m - 4) ** 2; };
// Free play has no ceiling: the same curve, never leveling off.
export const hpScaleOpen = (t) => { const m = t / 60; return 1 + m * 0.3 + 0.1 * Math.max(0, m - 4) ** 2; };
export const maxMonsters = 300;
export const xpForLevel = (lvl) => Math.round(5 + lvl * 4 + lvl * lvl * 0.45); // in-run levels

// Rewards after a run (computed by the client, sanity-checked by the server).
// goldMul/xpMul are the Guild Tree's bonuses (0.1 = +10%).
export function runRewards({ seconds, kills, gold, xp, victory, goldMul = 0, xpMul = 0 }) {
  return {
    gold: Math.round((gold + Math.floor(kills / 8) + Math.floor(seconds / 30) * 5 + (victory ? 250 : 0)) * (1 + goldMul)),
    heroXp: Math.round((xp * 0.6 + seconds * 0.5 + (victory ? 200 : 0)) * (1 + xpMul)),
  };
}
// Hero level bonuses (persistent).
export const heroBonus = (level) => ({ dmg: 0.04 * (level - 1), hp: 0.06 * (level - 1), startAtk: 1 + Math.floor(level / 5) });
// Veteran parties face tougher regular monsters (bosses scale on their own). A hero's power over
// a level-1 hero is its damage bonus times its head start on attack level; monsters gain 90% of
// that as health, and 65% of the party's health bonus as damage. Leveling still helps, but a
// party of 20s has to fight for it.
export function veteranScale(levels) {
  if (!levels.length) return { hp: 1, dmg: 1 };
  let dps = 0, hp = 0;
  for (const L of levels) { const b = heroBonus(L); dps += (1 + b.dmg) * (1 + 0.15 * (b.startAtk - 1)); hp += 1 + b.hp; }
  return { hp: 1 + 0.9 * (dps / levels.length - 1), dmg: 1 + 0.65 * (hp / levels.length - 1) };
}

// Class powers: tap a hero's button (or keys 1-6) when charged. cd in seconds; runs start half charged.
export const POWERS = {
  fighter:   { name: "Second Wind",     icon: "💨", cd: 35, desc: "Heals the Fighter 60% and halves damage they take for 6s." },
  barbarian: { name: "Rage",            icon: "😤", cd: 45, desc: "8s of fury: +60% damage, half damage taken, axes never stop." },
  paladin:   { name: "Lay on Hands",    icon: "🤲", cd: 45, desc: "Fully heals the most wounded hero, even one who is down." },
  cleric:    { name: "Mass Healing Word", icon: "🙏", cd: 50, desc: "Heals every hero 35% and gets downed heroes back up." },
  wizard:    { name: "Fireball",        icon: "🔥", cd: 30, desc: "A huge explosion on the biggest crowd nearby." },
  sorcerer:  { name: "Chain Lightning", icon: "⚡", cd: 28, desc: "Lightning leaps between up to 14 foes." },
  warlock:   { name: "Hunger of Hadar", icon: "🌑", cd: 40, desc: "A sphere of darkness: foes inside crawl and take damage for 6s." },
  ranger:    { name: "Hail of Arrows",  icon: "🎯", cd: 30, desc: "Arrows rain down on up to 20 nearby foes." },
  rogue:     { name: "Cunning Action",  icon: "🌀", cd: 20, desc: "The party dashes at double speed and can't be hit for 2s." },
  monk:      { name: "Stunning Strike", icon: "💫", cd: 30, desc: "Stuns every foe close by for 3s." },
  druid:     { name: "Entangle",        icon: "🌱", cd: 35, desc: "Vines root every foe in a wide circle for 4s." },
  bard:      { name: "Inspiration",     icon: "🎶", cd: 40, desc: "Every hero attacks 50% faster for 8s." },
};

// ---------- the campaign ----------
// Each chapter is a 10-minute run: its own place, monsters, a mid-boss at 5:00 and a final boss at 10:00.
export const CHAPTERS = [
  {
    id: 1, name: "Trouble on the Trail", place: "The Longsaddle Trail", diff: 1.2, spawn: 1.05,
    tint: null, deco: ["flowers1", "flowers2", "flowers3", "bush", "bush2", "rocks", "flowers1"],
    waves: [[["rat", 3], ["goblin", 2]], [["rat", 2], ["goblin", 3]], [["goblin", 3], ["zombie", 1]], [["goblin", 3], ["wolf", 1]], [["goblin", 2], ["wolf", 2]],
            [["goblin", 2], ["wolf", 3]], [["wolf", 3], ["orc", 1]], [["wolf", 3], ["orc", 2]], [["wolf", 2], ["orc", 3]], [["wolf", 3], ["orc", 3]]],
    bosses: [{ at: 300, id: "goblinboss" }, { at: 600, id: "wolfchief", escort: "wolf" }],
    intro: "The only road out of Longsaddle is choked with goblins. Again. The mayor is offering a reward of \"gratitude, and a coupon.\" You accepted mostly because the goblins ate your horse.",
    outro: "The trail is clear. The coupon turns out to be for the goblins' own stew, which is now under new management. You do not ask what's in it. You can guess.",
  },
  {
    id: 2, name: "The Harpell Incident", place: "The Ivy Mansion grounds", diff: 1.55, spawn: 1.1,
    tint: "rgba(90,30,140,0.16)", ground: "hue-rotate(35deg) saturate(0.7) brightness(0.8)", deco: ["flowers3", "bush", "dead_tree", "rocks", "flowers2", "barrel"],
    waves: [[["zombie", 3], ["rat", 2]], [["zombie", 3], ["skeleton", 1]], [["zombie", 2], ["skeleton", 2]], [["skeleton", 3], ["rat", 2]], [["skeleton", 3], ["zombie", 2]],
            [["skeleton", 3], ["wolf", 1]], [["skeleton", 2], ["vspawn", 1], ["zombie", 2]], [["skeleton", 3], ["vspawn", 2]], [["vspawn", 2], ["skeleton", 3]], [["vspawn", 3], ["skeleton", 3]]],
    bosses: [{ at: 300, id: "bidderdoo" }, { at: 600, id: "golem", escort: "zombie" }],
    intro: "An experiment at the Ivy Mansion has \"gotten slightly out of hand.\" The Harpell family crypt is emptying itself onto the lawn, and Cousin Bidderdoo has been turned into a minotaur. The Harpells assure you all of this is \"mostly reversible.\"",
    outro: "Bidderdoo is a dog again, which the family considers an improvement. The flesh golem is in pieces, which the family considers \"a setback.\" As thanks, you are given a spoon that is always slightly warm. You keep it. You're not proud.",
  },
  {
    id: 3, name: "Bog Trolls of the Evermoors", place: "The edge of the Evermoors", diff: 1.9, spawn: 1.15,
    tint: "rgba(30,50,20,0.25)", ground: "hue-rotate(-25deg) saturate(0.55) brightness(0.62)", deco: ["cattail", "cattail2", "lily", "bush", "dead_tree", "rocks"],
    waves: [[["lizard", 2], ["rat", 2]], [["lizard", 3], ["boar", 1]], [["lizard", 3], ["boar", 2]], [["boar", 3], ["lizard", 2]], [["boar", 3], ["troll", 1]],
            [["lizard", 3], ["troll", 1]], [["boar", 2], ["troll", 2]], [["lizard", 3], ["troll", 2]], [["boar", 3], ["troll", 2]], [["troll", 3], ["lizard", 3]]],
    bosses: [{ at: 300, id: "mudgut" }, { at: 600, id: "bogking", escort: "troll" }],
    intro: "Trolls from the Evermoors are raiding the farms east of town. Trolls regenerate, so the plan is simple: hit them until they stop moving. Then keep hitting them for a while, to be polite.",
    outro: "The trolls have fled back into the bog. One of them was still regenerating when you left. It might be the Bog King again by now. Best not to think about it.",
  },
  {
    id: 4, name: "Night at the Hanging Tree", place: "The Hanging Tree crossroads", diff: 2.3, spawn: 1.2,
    tint: "rgba(10,12,50,0.38)", ground: "saturate(0.5) brightness(0.55)", deco: ["dead_tree", "rocks", "bush2", "dead_tree", "rock_big"],
    waves: [[["zombie", 2], ["skeleton", 2]], [["skeleton", 3], ["wolf", 1]], [["wolf", 3], ["skeleton", 2]], [["wolf", 3], ["vspawn", 1]], [["vspawn", 2], ["wolf", 2]],
            [["vspawn", 3], ["skeleton", 2]], [["vspawn", 3], ["wolf", 2]], [["vspawn", 3], ["troll", 1]], [["vspawn", 3], ["wolf", 2], ["troll", 1]], [["vspawn", 4], ["troll", 2]]],
    bosses: [{ at: 300, id: "hangman" }, { at: 600, id: "vlord", escort: "vspawn" }],
    intro: "Folk keep vanishing at the Hanging Tree crossroads. The tree insists it had nothing to do with it, which is exactly what a guilty tree would say. It is, in fact, vampires.",
    outro: "The Vampire Lord crumbles to ash. You scatter it into three different rivers, just to be safe, and burn the tree too, for the attitude.",
  },
  {
    id: 5, name: "Wyrm's End", place: "The burnt hills north of Longsaddle", diff: 2.7, spawn: 1.25,
    tint: "rgba(120,40,10,0.18)", ground: "sepia(0.85) saturate(0.6) hue-rotate(-15deg) brightness(0.6)", deco: ["rocks", "rock_big", "boulder", "dead_tree", "rocks", "campfire"],
    waves: [[["orc", 2], ["goblin", 2]], [["orc", 3], ["goblin", 1]], [["orc", 3], ["boar", 1]], [["orc", 3], ["lizard", 2]], [["orc", 2], ["troll", 1], ["lizard", 2]],
            [["orc", 3], ["vspawn", 1], ["troll", 1]], [["orc", 3], ["troll", 2]], [["lizard", 3], ["troll", 2], ["orc", 2]], [["orc", 3], ["troll", 3]], [["troll", 3], ["orc", 3], ["vspawn", 2]]],
    bosses: [{ at: 300, id: "priest" }, { at: 600, id: "dragon", escort: "orc" }],
    intro: "Something enormous has been eating the sheep north of Longsaddle, leaving only the bells. A cult of orcs has started worshipping it. The dragon has not started worshipping them back. Last stop, heroes.",
    outro: "Scorchgullet the Red is dead. Longsaddle throws a feast in your honor, and the Harpells immediately ask if they can try to resurrect the dragon, \"just to see.\" Something tells you you'll be needed again.",
  },
];

// ---------- legendary companions ----------
// Very rarely one turns up in a level-up recruit offer (never twice in the same party). The first time
// you meet one, they join your camp for good: they level up like heroes, can start runs with you,
// and turn up about five times as often from then on. Once the party is full they can take a spot.
export const LEGENDS = {
  kaew: {
    // The party's wizard once wanted to drop a fireball on the crowd Kaew was fighting. "Do it. I can take it." He could not take it.
    name: "Kaew", title: "Orc Barbarian", cls: "barbarian", chance: 0.0025, hpMul: 1.9, atk: "greataxe",
    k: { dr: 0.25, taunt: 2, defend: 1 },
    look: { build: "male", heritage: "orc", skin: "green", eyes: "red", hair: "hair_mohawk", hairColor: "black", beard: "none", outfit: "brown", cls: "barbarian" },
    power: { name: "I can take it.", icon: "🛡️", cd: 45, desc: "For 20s every hit on the party lands on Kaew, and the party's spells hit 50% harder (cast it, he can take it). If he falls, the party is healed by his sacrifice." },
    say: { join: "Let me at 'em. I can take it.", power: "Cast it! I can take it.", down: "I... could not take it.", singe: ["...I can take it.", "Fine. I'm fine.", "Was that on purpose?", "Still taking it."] },
  },
  karna: {
    name: "Karna", title: "Owlbear", cls: "owlbear", chance: 0.0018, hpMul: 1, critter: "owlbear",
    power: { name: "HOO-RAWR!", icon: "🦉", cd: 30, desc: "A terrible roar stuns everything nearby for 2.5s, then Karna pounces." },
    say: { join: "Rooarhoo hoo!", power: "HOO-RAWR!", down: "...rooarhoo." },
  },
  glabbagool: {
    name: "Glabbagool", title: "Sentient Gelatinous Cube", cls: "cube", chance: 0.0018, hpMul: 1, critter: "cube",
    power: { name: "Glabbagool is friend.", icon: "🟩", cd: 32, desc: "Engulfs up to 10 nearby monsters whole. Bosses are too big. For now." },
    say: { join: "Glabbagool is friend.", power: "Friends go inside now.", down: "Glabbagool... is puddle." },
  },
};
