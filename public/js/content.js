// Harlan's Heroes: Night of the Horde: shared game data (client and server).
export const GAME_NAME = "Harlan's Heroes: Night of the Horde";
export const RUN_SECONDS = 600;          // the Vampire Lord rises at 10:00
export const MAX_PARTY = 6;              // including recruits picked up during a run
export const MAX_ROSTER = 8;
export const heroXpNeed = (level) => 100 * level;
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
};

// Base attack stats; per-level changes are in ATTACK_LEVELS (cumulative).
export const ATTACKS = {
  cleave:   { name: "Cleave",          icon: "⚔️", dmg: 20, cd: 1.1, area: 62, arc: 2.1 },
  axes:     { name: "Whirling Axes",   icon: "🪓", dmg: 11, cd: 3.6, area: 58, count: 1, dur: 2.6, hitcd: 0.45 },
  aura:     { name: "Divine Aura",     icon: "✨", dmg: 6,  cd: 0.65, area: 62, heal: 0 },
  flame:    { name: "Sacred Flame",    icon: "🔥", dmg: 26, cd: 1.5, area: 26, count: 1, heal: 3, healcd: 9 },
  missile:  { name: "Magic Missile",   icon: "🔹", dmg: 11, cd: 0.95, count: 2, speed: 300 },
  fireball: { name: "Fireball",        icon: "☄️", dmg: 24, cd: 1.9, area: 46, count: 1, speed: 260 },
  blast:    { name: "Eldritch Blast",  icon: "🟣", dmg: 15, cd: 1.05, count: 1, pierce: 3, speed: 420 },
  volley:   { name: "Volley",          icon: "🏹", dmg: 12, cd: 0.9, count: 1, pierce: 1, speed: 380 },
  knives:   { name: "Knives",          icon: "🗡️", dmg: 8,  cd: 0.4, count: 1, pierce: 1, speed: 440 },
  flurry:   { name: "Flurry",          icon: "👊", dmg: 11, cd: 0.5, area: 56, count: 2, knock: 70 },
  thorns:   { name: "Thorn Patch",     icon: "🌿", dmg: 6,  cd: 2.8, area: 42, count: 1, dur: 3.2, tick: 0.4 },
  wave:     { name: "Thunderwave",     icon: "🎵", dmg: 14, cd: 2.2, area: 115, knock: 90 },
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

// Camp upgrades bought with gold between runs.
export const UPGRADES = {
  rally:     { name: "Rallying Banner", icon: "🚩", desc: "Heroes who join mid-run arrive with +1 attack level", max: 2, cost: (r) => [400, 1500][r] },
  might:     { name: "Might",         icon: "💪", desc: "+5% damage", max: 5, cost: (r) => 150 * (r + 1) },
  toughness: { name: "Toughness",     icon: "❤️", desc: "+8% max HP", max: 5, cost: (r) => 150 * (r + 1) },
  armor:     { name: "Armor",         icon: "🛡️", desc: "+1 armor", max: 3, cost: (r) => 300 * (r + 1) },
  recovery:  { name: "Recovery",      icon: "🧪", desc: "+0.2 HP per second", max: 3, cost: (r) => 250 * (r + 1) },
  swift:     { name: "Swiftness",     icon: "🥾", desc: "+5% move speed", max: 3, cost: (r) => 200 * (r + 1) },
  magnet:    { name: "Magnet",        icon: "🧲", desc: "+20% pickup range", max: 3, cost: (r) => 150 * (r + 1) },
  greed:     { name: "Greed",         icon: "🪙", desc: "+10% gold", max: 5, cost: (r) => 200 * (r + 1) },
  wisdom:    { name: "Wisdom",        icon: "📖", desc: "+8% experience", max: 5, cost: (r) => 200 * (r + 1) },
  reroll:    { name: "Second Thoughts", icon: "🎲", desc: "+1 reroll of level-up choices per run", max: 3, cost: (r) => 300 * (r + 1) },
  revival:   { name: "Second Wind",   icon: "🕊️", desc: "Once per run, revive at half HP", max: 1, cost: () => 2000 },
};

// Monsters: layers for the paper-doll compositor ({id, colors}) plus stats.
const L = (id, colors = {}) => ({ id, colors });
export const MONSTERS = {
  rat:      { name: "Ratfolk",      hp: 7,   speed: 58, dmg: 4,  xp: 1, scale: 0.72, layers: [L("body", { body: "fur_brown" }), L("head_rat", { body: "fur_brown" }), L("pants", { cloth: "walnut" })] },
  zombie:   { name: "Zombie",       hp: 14,  speed: 34, dmg: 6,  xp: 1, scale: 0.9,  layers: [L("body_zombie"), L("head_zombie"), L("pants", { cloth: "slate" }), L("shirt_short", { cloth: "gray" })] },
  skeleton: { name: "Skeleton",     hp: 18,  speed: 48, dmg: 6,  xp: 2, scale: 0.9,  layers: [L("body_skeleton"), L("head_skeleton"), L("longsword")] },
  goblin:   { name: "Goblin",       hp: 11,  speed: 76, dmg: 5,  xp: 2, scale: 0.72, layers: [L("body", { body: "green" }), L("head_goblin", { body: "green" }), L("pants", { cloth: "brown" }), L("dagger")] },
  wolf:     { name: "Wolf-man",     hp: 24,  speed: 86, dmg: 7,  xp: 3, scale: 0.92, layers: [L("body", { body: "fur_grey" }), L("head_wolf", { body: "fur_grey" }), L("tail_wolf"), L("pants", { cloth: "charcoal" })] },
  orc:      { name: "Orc",          hp: 38,  speed: 50, dmg: 9,  xp: 4, scale: 1.0,  layers: [L("body", { body: "dark_green" }), L("head_orc_m", { body: "dark_green" }), L("pants", { cloth: "brown" }), L("armour_leather"), L("waraxe")] },
  boar:     { name: "Boar-man",     hp: 46,  speed: 56, dmg: 10, xp: 5, scale: 1.0,  layers: [L("body", { body: "fur_tan" }), L("head_boar", { body: "fur_tan" }), L("pants", { cloth: "leather" }), L("armour_leather"), L("mace")] },
  lizard:   { name: "Lizardfolk",   hp: 40,  speed: 64, dmg: 9,  xp: 5, scale: 0.95, layers: [L("body", { body: "bright_green" }), L("head_lizard_m", { body: "bright_green" }), L("tail_lizard", { body: "bright_green" }), L("pants", { cloth: "teal" }), L("dagger")] },
  vspawn:   { name: "Vampire Spawn", hp: 52, speed: 92, dmg: 11, xp: 6, scale: 0.95, layers: [L("body", { body: "ivory" }), L("head_vampire", { body: "ivory" }), L("wings_bat"), L("pants", { cloth: "black" }), L("shirt_long", { cloth: "maroon" })] },
  troll:    { name: "Troll",        hp: 140, speed: 38, dmg: 16, xp: 12, scale: 1.3, layers: [L("body", { body: "olive" }), L("head_troll", { body: "olive" }), L("pants", { cloth: "walnut" }), L("belt_leather")] },
  minotaur: { name: "The Minotaur", hp: 1600, speed: 62, dmg: 22, xp: 120, scale: 1.7, boss: true, layers: [L("body", { body: "fur_brown" }), L("head_minotaur", { body: "fur_brown" }), L("pants", { cloth: "maroon" }), L("belt_leather"), L("waraxe")] },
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
export const spawnRate = (t) => 1.2 + t / 45;         // monsters per second
export const hpScale = (t) => 1 + (t / 60) * 0.25;
export const maxMonsters = 300;
export const xpForLevel = (lvl) => Math.round(5 + lvl * 3 + lvl * lvl * 0.3); // in-run levels

// Rewards after a run (computed by the client, sanity-checked by the server).
export function runRewards({ seconds, kills, gold, xp, victory, greed = 0, wisdom = 0 }) {
  return {
    gold: Math.round((gold + Math.floor(kills / 8) + Math.floor(seconds / 30) * 5 + (victory ? 250 : 0)) * (1 + 0.1 * greed)),
    heroXp: Math.round((xp * 0.6 + seconds * 0.5 + (victory ? 200 : 0)) * (1 + 0.08 * wisdom)),
  };
}
// Hero level bonuses (persistent).
export const heroBonus = (level) => ({ dmg: 0.04 * (level - 1), hp: 0.06 * (level - 1), startAtk: 1 + Math.floor(level / 5) });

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
