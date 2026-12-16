// The upgrade tree, subclasses and feats (shared by the client and the server).
//
// Gold buys ranks in the Guild Tree: five halls of party-wide upgrades, each drawn as a talent
// tree (pos = [column 0-2, row]; req = the ranks a node needs in the nodes above it).
// Each hero also has their own Training: drills, the two training nodes that unlock their
// class's other subclasses, and a mastery. Both refund in full at camp, so you can rebuild
// between chapters. Higher-tier campaigns expect a big tree: see CAMPAIGNS[*].power.
//
// Each hero also picks a subclass at level 3 and a feat at levels 4, 8, 12, 16 and 19 (the
// last slot is for an Epic Boon). Both can be changed at camp for free.
//
// Names: SRD 5.2 (CC-BY-4.0) names are used where the SRD has them (Champion, Berserker,
// Life Domain, Alert, Savage Attacker...). Everything else has an original name.
//
// Knobs ("fx"): every effect is a number that adds up (or a word that replaces). Party-wide
// knobs come from the tree; hero knobs come from the hero's subclass and feats.

const geo = (base, k) => (r) => Math.round((base * Math.pow(k, r)) / 10) * 10;

export const BRANCHES = {
  arms:    { name: "Hall of Arms",      icon: "⚔️", desc: "Hit harder, hit more often, and land critical hits." },
  guard:   { name: "Hall of Endurance", icon: "🛡️", desc: "Health, armor and getting back up again." },
  lore:    { name: "Hall of Arcana",    icon: "📜", desc: "Bigger spells, faster powers, more projectiles." },
  command: { name: "Hall of Command",   icon: "🚩", desc: "Formation, recruits, and starting with a bigger party." },
  fortune: { name: "Hall of Fortune",   icon: "🪙", desc: "Gold, experience and better level-up choices." },
};

// The 11 original camp upgrades keep their ids and prices, so old saves carry over.
const N = (id, branch, name, icon, max, cost, fx, desc, req = null, pos = [1, 0]) => ({ id, branch, name, icon, max, cost, fx, desc, req, pos });
const NODES = [
  // ---- Hall of Arms ----
  N("might", "arms", "Might", "💪", 5, (r) => 150 * (r + 1), { dmg: 0.05 }, "+5% damage", null, [1, 0]),
  N("keen", "arms", "Keen Edge", "🎯", 5, geo(400, 1.45), { crit: 0.03 }, "+3% chance to land a critical hit (double damage)", { might: 2 }, [0, 1]),
  N("tempo", "arms", "Battle Tempo", "⏱️", 5, geo(500, 1.45), { cd: 0.04 }, "Attacks 4% faster", { might: 3 }, [2, 1]),
  N("brutal", "arms", "Brutal Critical", "💥", 3, geo(1500, 1.6), { critDmg: 0.25 }, "Critical hits deal +25% more", { keen: 3 }, [0, 2]),
  N("arsenal", "arms", "Arsenal", "🗡️", 2, (r) => [5000, 14000][r], { startAtk: 1 }, "Every hero starts each run with +1 attack level", { tempo: 3, brutal: 1 }, [1, 3]),
  N("extra", "arms", "Extra Attack", "⚔️", 1, () => 30000, { dmg: 0.15, proj: 1 }, "+15% damage, and +1 projectile for every attack", { arsenal: 2 }, [1, 4]),
  // ---- Hall of Endurance ----
  N("toughness", "guard", "Toughness", "❤️", 5, (r) => 150 * (r + 1), { hp: 0.1 }, "+10% max HP", null, [1, 0]),
  N("armor", "guard", "Armor", "🛡️", 3, (r) => 300 * (r + 1), { armor: 1 }, "+1 armor (every hit does 1 less)", { toughness: 1 }, [0, 1]),
  N("recovery", "guard", "Recovery", "🧪", 3, (r) => 250 * (r + 1), { regen: 0.2 }, "+0.2 HP per second", { toughness: 2 }, [2, 1]),
  N("revival", "guard", "Second Wind", "🕊️", 1, () => 2000, { revive: 1 }, "Once per run, the fallen party rises at half HP", { recovery: 1 }, [2, 2]),
  N("bulwark", "guard", "Bulwark", "🧱", 5, geo(600, 1.45), { dr: 0.04 }, "Take 4% less damage", { armor: 2 }, [0, 2]),
  N("deathward", "guard", "Death Ward", "⚰️", 2, (r) => [6000, 15000][r], { revive: 1 }, "+1 Second Wind each run", { revival: 1, bulwark: 3 }, [1, 3]),
  N("indomitable", "guard", "Indomitable", "🗿", 1, () => 30000, { hp: 0.25, regen: 1 }, "+25% max HP and +1 HP per second", { deathward: 2 }, [1, 4]),
  // ---- Hall of Arcana ----
  N("expansion", "lore", "Expansion", "📕", 5, geo(300, 1.4), { area: 0.06 }, "+6% attack area", null, [1, 0]),
  N("focus", "lore", "Focus", "🔮", 5, geo(350, 1.4), { pcd: 0.05 }, "Class powers recharge 5% faster", { expansion: 1 }, [2, 1]),
  N("surge", "lore", "Arcane Surge", "✨", 3, geo(1200, 1.6), { pmul: 0.2 }, "Class powers hit and heal 20% harder", { focus: 3 }, [2, 2]),
  N("plenty", "lore", "Spellbook of Plenty", "📘", 2, (r) => [6000, 16000][r], { proj: 1 }, "+1 projectile for every attack", { expansion: 4, surge: 1 }, [1, 3]),
  N("overchannel", "lore", "Overchannel", "🌀", 1, () => 25000, { charged: 1, pcd: 0.1 }, "Powers start every run fully charged, and recharge 10% faster", { plenty: 2 }, [1, 4]),
  // ---- Hall of Command ----
  N("rally", "command", "Rallying Banner", "🚩", 2, (r) => [400, 1500][r], { rally: 1 }, "Heroes who join mid-run arrive with +1 attack level", null, [0, 0]),
  N("swift", "command", "Swiftness", "🥾", 3, (r) => 200 * (r + 1), { speed: 0.05 }, "+5% move speed", null, [2, 0]),
  N("drill", "command", "Formation Drill", "🔰", 3, geo(800, 1.5), { guardDr: 0.06 }, "Heroes behind the leader take 6% less damage", { swift: 1 }, [2, 1]),
  N("numbers", "command", "Strength in Numbers", "👥", 3, geo(1500, 1.5), { numbers: 0.02 }, "+2% damage for every hero in the party", { rally: 1, drill: 1 }, [1, 2]),
  N("muster", "command", "Sworn Companions", "🤝", 2, (r) => [4000, 15000][r], { muster: 1 }, "One more spot in your formation: start with up to 7, then 8 heroes", { rally: 2, numbers: 1 }, [0, 3]),
  N("warband", "command", "Warband", "🏰", 1, () => 30000, { muster: 1, numbers: 0.03 }, "One more spot (up to 9 heroes), and +3% damage per hero", { muster: 2, numbers: 3 }, [1, 4]),
  // ---- Hall of Fortune ----
  N("greed", "fortune", "Greed", "🪙", 5, (r) => 200 * (r + 1), { gold: 0.1 }, "+10% gold", null, [0, 0]),
  N("wisdom", "fortune", "Wisdom", "📖", 5, (r) => 200 * (r + 1), { xp: 0.08 }, "+8% experience", null, [2, 0]),
  N("magnet", "fortune", "Magnet", "🧲", 3, (r) => 150 * (r + 1), { magnet: 0.2 }, "+20% pickup range", null, [1, 0]),
  N("reroll", "fortune", "Second Thoughts", "🎲", 3, (r) => 300 * (r + 1), { reroll: 1 }, "+1 reroll of level-up choices per run", { wisdom: 1 }, [2, 1]),
  N("choice", "fortune", "Broad Horizons", "🃏", 1, () => 8000, { choice: 1 }, "Level-ups offer 4 choices instead of 3", { reroll: 3, greed: 3 }, [1, 2]),
  N("hoard", "fortune", "Dragon's Hoard", "💰", 1, () => 20000, { gold: 0.3, xp: 0.2 }, "+30% gold and +20% experience", { choice: 1, wisdom: 5, greed: 5 }, [1, 3]),
];

// ---- classes, subclasses ----
export const CLASS_LIST = ["fighter", "barbarian", "paladin", "cleric", "wizard", "sorcerer", "warlock", "ranger", "rogue", "monk", "druid", "bard"];
const CN = { fighter: "Fighter", barbarian: "Barbarian", paladin: "Paladin", cleric: "Cleric", wizard: "Wizard", sorcerer: "Sorcerer", warlock: "Warlock", ranger: "Ranger", rogue: "Rogue", monk: "Monk", druid: "Druid", bard: "Bard" };
const CI = { fighter: "⚔️", barbarian: "🪓", paladin: "✨", cleric: "🔥", wizard: "🔹", sorcerer: "☄️", warlock: "🟣", ranger: "🏹", rogue: "🗡️", monk: "👊", druid: "🌿", bard: "🎵" };

// Subclass knobs (hero): dmg hp cd area count pierce knock crit critDmg armor dr dodge lifesteal killHeal
// healMul pcd pmul bossDmg; party auras allyDmg allyCd allyArmor allyDr; atk (replace the attack),
// atk2 (a second attack at 60% power), critter (shape), pet (a beast companion).
const sub = (cls, id, name, srd, icon, desc, fx, tier = 0) => ({ id, cls, name, srd, icon, desc, fx, tier });
export const SUBCLASSES = Object.fromEntries([
  // Fighter
  sub("fighter", "champion", "Champion", true, "🏆", "Improved Critical: +12% crit chance and +15% HP. Simple and brutal.", { crit: 0.12, hp: 0.15 }),
  sub("fighter", "warlord", "Warlord", false, "📯", "A battlefield commander. Deals 40% less damage, but every hero deals +15% damage, attacks 12% faster and has +1 armor.", { dmg: -0.4, allyDmg: 0.15, allyCd: 0.12, allyArmor: 1 }, 1),
  sub("fighter", "spellguard", "Spellguard", false, "🔰", "Blade and spell: keeps the cleave and also fires Magic Missiles. +1 armor.", { atk2: "missile", armor: 1 }, 2),
  // Barbarian
  sub("barbarian", "berserker", "Path of the Berserker", true, "😤", "Frenzy: +25% damage and attacks 10% faster, but -10% HP.", { dmg: 0.25, cd: 0.1, hp: -0.1 }),
  sub("barbarian", "ironhide", "Path of the Ironhide", false, "🐻", "Takes 30% less damage and has +25% HP. The party's wall.", { dr: 0.3, hp: 0.25 }, 1),
  sub("barbarian", "bloodrage", "Path of the Blood Rage", false, "🩸", "Heals 4% of all damage dealt, and 2 HP for every kill.", { lifesteal: 0.04, killHeal: 2 }, 2),
  // Paladin
  sub("paladin", "devotion", "Oath of Devotion", true, "🕊️", "Aura heals 60% more, and every hero gets +1 armor.", { healMul: 0.6, allyArmor: 1 }),
  sub("paladin", "avenger", "Oath of the Avenger", false, "⚖️", "Smite: the aura burns 40% harder and +30% damage to bosses.", { dmg: 0.4, bossDmg: 0.3 }, 1),
  sub("paladin", "bulwark", "Oath of the Bulwark", false, "🛡️", "The whole party takes 10% less damage, and +20% HP.", { allyDr: 0.1, hp: 0.2 }, 2),
  // Cleric
  sub("cleric", "life", "Life Domain", true, "💖", "Disciple of Life: all healing +60%, Mass Healing Word +40%.", { healMul: 0.6, pmul: 0.4 }),
  sub("cleric", "battle", "Battle Domain", false, "🔨", "A war priest: adds a Cleave in melee, +1 armor and +15% HP.", { atk2: "cleave", armor: 1, hp: 0.15 }, 1),
  sub("cleric", "dawn", "Dawn Domain", false, "🌅", "Radiance: +1 Sacred Flame and 30% bigger flames.", { count: 1, area: 0.3 }, 2),
  // Wizard
  sub("wizard", "evoker", "Evoker", true, "🔥", "Empowered Evocation: +25% damage, Fireball hits 30% harder.", { dmg: 0.25, pmul: 0.3 }),
  sub("wizard", "spellblade", "Spellblade", false, "🗡️", "Melee with magic: an arcane Cleave replaces the missiles (which still fire as a second attack). +30% HP and +2 armor.", { atk: "cleave", atk2: "missile", hp: 0.3, armor: 2 }, 1),
  sub("wizard", "timeweaver", "Timeweaver", false, "⌛", "Bends time: attacks 25% faster and Fireball recharges 30% faster.", { cd: 0.25, pcd: 0.3 }, 2),
  // Sorcerer
  sub("sorcerer", "draconic", "Draconic Sorcery", true, "🐲", "Draconic Resilience: +20% HP, +1 armor, +15% damage.", { hp: 0.2, armor: 1, dmg: 0.15 }),
  sub("sorcerer", "wildsurge", "Wildsurge", false, "🎲", "Wild magic: +20% crit chance and crits deal +100%.", { crit: 0.2, critDmg: 1 }, 1),
  sub("sorcerer", "stormborn", "Stormborn", false, "🌩️", "Adds a Thunderwave around them, and +30% bigger blasts.", { atk2: "wave", area: 0.3 }, 2),
  // Warlock
  sub("warlock", "fiend", "Fiend Patron", true, "😈", "Dark One's Blessing: heals 3 HP for every kill, +10% damage.", { killHeal: 3, dmg: 0.1 }),
  sub("warlock", "bladepact", "Pact of the Blade", false, "⚔️", "A warlock who fights up close: a cursed Cleave replaces the blast (blasts still fire as a second attack). +25% HP.", { atk: "cleave", atk2: "blast", hp: 0.25 }, 1),
  sub("warlock", "feypact", "Fey Pact", false, "🧚", "Blasts pierce 3 more foes and knock them back hard.", { pierce: 3, knock: 80 }, 2),
  // Ranger
  sub("ranger", "hunter", "Hunter", true, "🎯", "Colossus Slayer: +35% damage to bosses and elites, +1 arrow.", { bossDmg: 0.35, count: 1 }),
  sub("ranger", "beastbond", "Beastbond", false, "🐺", "A loyal wolf fights at the ranger's side.", { pet: "wolf" }, 1),
  sub("ranger", "stalker", "Shadow Stalker", false, "🌑", "+15% crit chance and +15% damage. Strikes from the dark.", { crit: 0.15, dmg: 0.15 }, 2),
  // Rogue
  sub("rogue", "thief", "Thief", true, "💰", "Fast Hands: Cunning Action recharges 35% faster, and +15% gold.", { pcd: 0.35, gold: 0.15 }),
  sub("rogue", "shadowblade", "Shadowblade", false, "🗡️", "+25% crit chance; crits deal +100%.", { crit: 0.25, critDmg: 1 }, 1),
  sub("rogue", "duelist", "Duelist", false, "🤺", "Fights up close with a flurry of blade strikes instead of knives. +20% damage, +20% HP.", { atk: "flurry", dmg: 0.2, hp: 0.2 }, 2),
  // Monk
  sub("monk", "openhand", "Warrior of the Open Hand", true, "✋", "Open Hand Technique: knocks foes far back, +20% area.", { knock: 60, area: 0.2 }),
  sub("monk", "weaponmaster", "Weapon Master", false, "🥢", "Fights with a staff (a wide Cleave) and throws darts as a second attack. +15% damage.", { atk: "cleave", atk2: "knives", dmg: 0.15 }, 1),
  sub("monk", "stormfist", "Way of the Storm Fist", false, "🌪️", "Each flurry also sends out a Thunderwave. Attacks 10% faster.", { atk2: "wave", cd: 0.1 }, 2),
  // Druid
  sub("druid", "land", "Circle of the Land", true, "🌳", "Land's Aid: +1 thorn patch, longer and bigger. Entangle +30%.", { count: 1, area: 0.2, pmul: 0.3 }),
  sub("druid", "fangs", "Circle of Fangs", false, "🐻", "Wild Shape: fights as a great bear. Mauls, +60% HP, +2 armor.", { atk: "maul", critter: "bear", hp: 0.6, armor: 2 }, 1),
  sub("druid", "thunder", "Circle of Thunder", false, "⛈️", "Adds a Thunderwave around them, and thorns hit 15% harder.", { atk2: "wave", dmg: 0.15 }, 2),
  // Bard
  sub("bard", "lore", "College of Lore", true, "📚", "Cutting Words: +1 level-up reroll, +10% experience, +10% damage.", { reroll: 1, xp: 0.1, dmg: 0.1 }),
  sub("bard", "warsong", "College of War Songs", false, "🥁", "A song of battle: every hero deals +10% damage and attacks 10% faster.", { allyDmg: 0.1, allyCd: 0.1 }, 1),
  sub("bard", "blades", "College of Blades", false, "🗡️", "Throws knives as a second attack, +15% damage.", { atk2: "knives", dmg: 0.15 }, 2),
].map((s) => [s.id, s]));
export const SUBCLASS_LEVEL = 3;
export const subclassesOf = (cls) => Object.values(SUBCLASSES).filter((s) => s.cls === cls);

// Hero training: every hero trains on their own. A drill root, the two subclass unlocks and a mastery.
const T_ = (id, max, cost, fx, req, pos) => ({ id, max, cost, fx, req, pos });
const TRAIN = [
  T_("drill", 3, (r) => [200, 500, 1200][r], { dmg: 0.06, hp: 0.06 }, null, [1, 0]),
  T_("sub1", 1, () => 1000, {}, { drill: 1 }, [0, 1]),
  T_("sub2", 1, () => 2500, {}, { drill: 2 }, [2, 1]),
  T_("master", 1, () => 6000, { cstart: 1, pcd: 0.2 }, { drill: 3 }, [1, 2]),
];
for (const c of CLASS_LIST) { const [s1, s2] = subclassesOf(c).filter((s) => s.tier); s1.unlock = "sub1"; s2.unlock = "sub2"; }
// The training tree for one class, with names and text filled in.
export function trainingOf(cls) {
  const [s1, s2] = subclassesOf(cls).filter((s) => s.tier);
  const T = {
    drill: { name: `${CN[cls]} Drills`, icon: CI[cls], desc: "+6% damage and +6% HP" },
    sub1: { name: s1.name, icon: s1.icon, desc: `Unlocks the ${s1.name} subclass for this hero`, sub: s1.id },
    sub2: { name: s2.name, icon: s2.icon, desc: `Unlocks the ${s2.name} subclass for this hero`, sub: s2.id },
    master: { name: `${CN[cls]} Mastery`, icon: "🎖️", desc: "Starts each run with +1 attack level, and their power recharges 20% faster" },
  };
  return TRAIN.map((n) => ({ ...n, ...T[n.id] }));
}
const trainNode = (id) => TRAIN.find((n) => n.id === id);
export const trainRank = (h, id) => h?.train?.[id] || 0;
export const trainReqMet = (h, id) => { const n = trainNode(id); return !!n && (!n.req || Object.entries(n.req).every(([k, r]) => trainRank(h, k) >= r)); };
export function trainSpent(h) { let g = 0; for (const n of TRAIN) for (let i = 0; i < Math.min(trainRank(h, n.id), n.max); i++) g += n.cost(i); return g; }
export const trainCost = (h, id) => { const n = trainNode(id); return n && trainRank(h, id) < n.max ? n.cost(trainRank(h, id)) : 0; };
export const trainMax = (id) => trainNode(id)?.max || 0;
export const TREE = Object.fromEntries(NODES.map((n) => [n.id, n]));

// ---- feats ----
const MELEE = new Set(["cleave", "greataxe", "axes", "aura", "flurry", "maul", "engulf"]);
export const isMelee = (atk) => MELEE.has(atk);
const feat = (id, name, srd, icon, desc, fx, opt = {}) => ({ id, name, srd, icon, desc, fx, ...opt });
export const FEATS = Object.fromEntries([
  feat("asi", "Ability Score Improvement", true, "📈", "+6% damage and +6% HP. Can be taken more than once.", { dmg: 0.06, hp: 0.06 }, { repeat: true }),
  feat("alert", "Alert", true, "👁️", "This hero's power starts each run fully charged and recharges 10% faster.", { charged: 1, pcd: 0.1 }),
  feat("savage", "Savage Attacker", true, "🪓", "+6% crit chance and +6% damage.", { crit: 0.06, dmg: 0.06 }),
  feat("archery", "Archery", true, "🏹", "Projectile attacks deal +18% damage.", { ranged: 0.18 }),
  feat("defense", "Defense", true, "🛡️", "+1 armor.", { armor: 1 }),
  feat("gwf", "Great Weapon Fighting", true, "🔨", "Melee attacks deal +18% damage.", { melee: 0.18 }),
  feat("twf", "Two-Weapon Fighting", true, "⚔️", "+1 projectile, punch or axe for this hero's attack.", { count: 1 }),
  feat("initiate", "Magic Initiate", true, "🔹", "Learns a cantrip: fires Magic Missiles as a second attack.", { atk2: "missile" }),
  feat("grappler", "Grappler", true, "🤼", "Melee hits slow foes down, and +10% HP.", { grab: 1, hp: 0.1 }),
  feat("skilled", "Skilled", true, "🧰", "+10% experience and +8% gold for the party.", { xp: 0.1, gold: 0.08 }),
  feat("iron", "Iron Constitution", false, "❤️", "+22% max HP.", { hp: 0.22 }),
  feat("fortune", "Fortune's Favor", false, "🍀", "8% chance to avoid any hit.", { dodge: 0.08 }),
  feat("battlemage", "Battle Mage", false, "🪄", "This hero's power hits and heals 30% harder.", { pmul: 0.3 }),
  feat("steadfast", "Steadfast Guard", false, "🧱", "Takes 10% less damage.", { dr: 0.1 }),
  feat("medic", "Field Medic", false, "🩹", "Heals 40% more.", { healMul: 0.4 }),
  feat("rousing", "Rousing Leader", false, "📣", "Every hero gets +5% damage.", { allyDmg: 0.05 }),
  feat("elemental", "Elemental Focus", false, "🔥", "Spells deal +12% damage and cover 10% more area.", { dmg: 0.12, area: 0.1 }, { casters: true }),
  feat("fleet", "Fleet of Foot", false, "🥾", "The party moves 5% faster.", { speed: 0.05 }),
  // Class feats: only one class can take each. Names follow the SRD 5.2 class features they're based on where it has them.
  feat("riposte", "Riposte", false, "🤺", "Every time a foe hits this fighter, they strike back for 150% of their attack.", { riposte: 1.5 }, { cls: "fighter" }),
  feat("shieldwall", "Shield Wall", false, "🧱", "Every hero in the party takes 8% less damage, and this fighter +1 armor.", { allyDr: 0.08, armor: 1 }, { cls: "fighter" }),
  feat("reckless", "Reckless Attack", true, "😡", "+30% damage, but takes 10% more damage.", { dmg: 0.3, dr: -0.1 }, { cls: "barbarian" }),
  feat("stomp", "Thundering Stomp", false, "🦶", "Every few seconds the ground shakes: a Thunderwave as a second attack.", { atk2: "wave" }, { cls: "barbarian" }),
  feat("smite", "Divine Smite", true, "⚡", "+15% crit chance; crits deal +50%. Bosses take +20%.", { crit: 0.15, critDmg: 0.5, bossDmg: 0.2 }, { cls: "paladin" }),
  feat("courage", "Aura of Courage", true, "🦁", "The aura grows 25% wider and every hero deals +8% damage.", { area: 0.25, allyDmg: 0.08 }, { cls: "paladin" }),
  feat("guardians", "Spirit Guardians", true, "👼", "Radiant spirits circle the cleric: a burning aura as a second attack.", { atk2: "aura" }, { cls: "cleric" }),
  feat("blessed", "Blessed Healer", true, "💗", "All healing +50%, and the cleric regenerates 1 HP a second.", { healMul: 0.5, regen: 1 }, { cls: "cleric" }),
  feat("ward", "Arcane Ward", false, "🔰", "A shimmering ward: takes 18% less damage and +15% HP.", { dr: 0.18, hp: 0.15 }, { cls: "wizard" }),
  feat("sculpt", "Sculpt Spells", false, "🧩", "+20% area, +10% damage, and the Fireball power hits 25% harder.", { area: 0.2, dmg: 0.1, pmul: 0.25 }, { cls: "wizard" }),
  feat("twinned", "Twinned Spell", false, "♊", "+1 fireball every cast.", { count: 1 }, { cls: "sorcerer" }),
  feat("quickened", "Quickened Spell", false, "💨", "Attacks 18% faster.", { cd: 0.18 }, { cls: "sorcerer" }),
  feat("agonizing", "Agonizing Blast", false, "💜", "+20% damage, and blasts knock foes back.", { dmg: 0.2, knock: 50 }, { cls: "warlock" }),
  feat("devilsight", "Devil's Sight", false, "👁️", "+12% crit chance and +25% damage to bosses and elites.", { crit: 0.12, bossDmg: 0.25 }, { cls: "warlock" }),
  feat("volleymaster", "Volley Master", false, "🏹", "+1 arrow and arrows pierce 1 more foe.", { count: 1, pierce: 1 }, { cls: "ranger" }),
  feat("favoredfoe", "Favored Foe", true, "🎯", "+35% damage to bosses and elites.", { bossDmg: 0.35 }, { cls: "ranger" }),
  feat("sneak", "Sneak Attack", true, "🗡️", "+20% crit chance; crits deal +50%.", { crit: 0.2, critDmg: 0.5 }, { cls: "rogue" }),
  feat("uncanny", "Uncanny Dodge", true, "🌀", "Dodges 15% more hits.", { dodge: 0.15 }, { cls: "rogue" }),
  feat("deflect", "Deflect Attacks", true, "🖐️", "Dodges 12% more hits, and strikes back when hit.", { dodge: 0.12, riposte: 1 }, { cls: "monk" }),
  feat("diamond", "Diamond Soul", false, "💎", "Regenerates 1.5 HP a second and takes 8% less damage.", { regen: 1.5, dr: 0.08 }, { cls: "monk" }),
  feat("wildgrowth", "Wild Growth", false, "🌿", "+1 thorn patch, and patches last longer and hit 15% harder.", { count: 1, dmg: 0.15 }, { cls: "druid" }),
  feat("barkskin", "Barkskin", false, "🪵", "+2 armor and regenerates 1 HP a second.", { armor: 2, regen: 1 }, { cls: "druid" }),
  feat("countercharm", "Countercharm", true, "🎼", "Every hero takes 7% less damage.", { allyDr: 0.07 }, { cls: "bard" }),
  feat("jack", "Jack of All Trades", true, "🃏", "+10% experience and gold for the party, and +1 reroll.", { xp: 0.1, gold: 0.1, reroll: 1 }, { cls: "bard" }),
  // Epic Boons (the level 19 slot only)
  feat("boon_prowess", "Boon of Combat Prowess", true, "⚔️", "+15% crit chance.", { crit: 0.15 }, { boon: true }),
  feat("boon_offense", "Boon of Irresistible Offense", true, "💥", "+20% damage and attacks pierce 1 more foe.", { dmg: 0.2, pierce: 1 }, { boon: true }),
  feat("boon_fate", "Boon of Fate", true, "🎲", "10% chance to avoid any hit, and +1 reroll.", { dodge: 0.1, reroll: 1 }, { boon: true }),
  feat("boon_recall", "Boon of Spell Recall", true, "🔁", "This hero's power recharges 30% faster.", { pcd: 0.3 }, { boon: true }),
].map((f) => [f.id, f]));
export const FEAT_LEVELS = [4, 8, 12, 16, 19];
const CASTERS = new Set(["cleric", "wizard", "sorcerer", "warlock", "druid", "bard", "paladin"]);
export const featSlots = (level) => FEAT_LEVELS.filter((l) => level >= l).length;
export function featAllowed(fid, slot, cls) {
  const f = FEATS[fid];
  if (!f) return false;
  if (slot === 4 ? !f.boon : f.boon) return false;
  if (f.casters && !CASTERS.has(cls)) return false;
  if (f.cls && f.cls !== cls) return false;
  return true;
}

// ---- rules ----
export const rankOf = (up, id) => up?.[id] || 0;
export function reqMet(up, id) { const n = TREE[id]; return !n.req || Object.entries(n.req).every(([k, r]) => rankOf(up, k) >= r); }
export function spentOn(up) { let g = 0; for (const [id, r] of Object.entries(up || {})) { const n = TREE[id]; if (n) for (let i = 0; i < Math.min(r, n.max); i++) g += n.cost(i); } return g; }
// A subclass with an unlock needs that training node on this hero.
export const subUnlocked = (hero, s) => !s.unlock || trainRank(hero, s.unlock) >= 1;
// Party-wide knobs from the tree.
export function treeFx(up) {
  const o = {};
  for (const [id, r] of Object.entries(up || {})) { const n = TREE[id]; if (!n) continue; for (const [k, v] of Object.entries(n.fx)) o[k] = (o[k] || 0) + v * Math.min(r, n.max); }
  return o;
}
// A hero's own knobs: subclass, feats and their training.
export function heroFx(hero) {
  const o = {}, add = (fx) => { for (const [k, v] of Object.entries(fx)) o[k] = typeof v === "number" ? (o[k] || 0) + v : v; };
  const cls = hero.look?.cls || hero.cls;
  const s = SUBCLASSES[hero.sub];
  if (s && s.cls === cls && (hero.level || 1) >= SUBCLASS_LEVEL && subUnlocked(hero, s)) add(s.fx);
  (hero.feats || []).slice(0, featSlots(hero.level || 1)).forEach((f, i) => { if (featAllowed(f, i, cls)) add(FEATS[f].fx); });
  for (const n of TRAIN) for (const [k, v] of Object.entries(n.fx)) o[k] = (o[k] || 0) + v * Math.min(trainRank(hero, n.id), n.max);
  return o;
}
// A rough "how strong is this camp" number, for the recommended-power badge on campaigns.
export function powerScore(p) {
  const lv = (p.heroes || []).map((h) => h.level).sort((a, b) => b - a).slice(0, 3);
  const trained = (p.heroes || []).reduce((g, h) => g + trainSpent(h), 0);
  return Math.round((spentOn(p.up) + trained) / 100 + lv.reduce((a, b) => a + b, 0) * 5);
}
