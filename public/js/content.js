// Shared game content for Harlan's Heroes: Downtime Activities. Used by server and client.

export const GAME_NAME = "Harlan's Heroes: Downtime Activities";
export const TOWN = "Longsaddle";

export const ABILITIES = { str: "Strength", dex: "Dexterity", con: "Constitution", int: "Intelligence", wis: "Wisdom", cha: "Charisma" };
export const SKILLS = {
  labor: { name: "Labor", ability: "str", icon: "💪", desc: "Felling, digging, hauling." },
  craft: { name: "Craft", ability: "dex", icon: "🪡", desc: "Fine work and nimble hands." },
  stamina: { name: "Stamina", ability: "con", icon: "❤️", desc: "+5% yield per point on hands-on work." },
  commerce: { name: "Commerce", ability: "int", icon: "📒", desc: "Better prices at the Trading Post." },
  husbandry: { name: "Husbandry", ability: "wis", icon: "🌾", desc: "Fish, beasts, weather and the land." },
  presence: { name: "Presence", ability: "cha", icon: "🎭", desc: "Townsfolk, taverns and hiring." },
};
export const SKILL_CAP = 10;

export const RESOURCES = {
  logs: { name: "Logs", icon: "🪵", value: 4 },
  stone: { name: "Stone", icon: "🪨", value: 4 },
  ore: { name: "Iron Ore", icon: "⛓️", value: 9 },
  fish: { name: "Fish", icon: "🐟", value: 5 },
  heartwood: { name: "Heartwood", icon: "🌳", value: 35 },
  gem: { name: "Gemstone", icon: "💎", value: 45 },
  pearl: { name: "Pearl", icon: "🦪", value: 40 },
  ale: { name: "Keg of Ale", icon: "🍺", value: 12 },
  grain: { name: "Sack of Grain", icon: "🌾", value: 6 },
};

export const TOOLS = {
  axe: { name: "Woodsman's Axe", icon: "🪓", price: 60, op: "lumber", bonus: 2 },
  axe2: { name: "Dwarven Felling Axe", icon: "🪓", price: 260, op: "lumber", bonus: 4, needs: { gem: 1 } },
  pick: { name: "Miner's Pick", icon: "⛏️", price: 60, op: "quarry", bonus: 2 },
  pick2: { name: "Mithral-tipped Pick", icon: "⛏️", price: 260, op: "quarry", bonus: 4, needs: { pearl: 1 } },
  net: { name: "Weighted Net", icon: "🥅", price: 60, op: "fishery", bonus: 2 },
  net2: { name: "Silk-spun Net", icon: "🥅", price: 260, op: "fishery", bonus: 4, needs: { heartwood: 1 } },
  boots: { name: "Sturdy Work Boots", icon: "🥾", price: 90, op: "*", bonus: 1 },
};

export const REGIONS = {
  forest: { name: "Ivywood Forest", op: "lumber", plots: 10 },
  hills: { name: "Saddleback Hills", op: "quarry", plots: 10 },
  river: { name: "Silverbend River", op: "fishery", plots: 10 },
};
export const TOWN_LOTS = ["t1", "t2", "t3", "t4"];

export const OPERATIONS = {
  lumber: {
    name: "Lumber Camp", icon: "🪓", region: "forest", skill: "labor",
    out: { logs: 8 }, rare: "heartwood",
    levels: [null, { cost: { gold: 60 } }, { cost: { gold: 200, stone: 30, fish: 15 } }, { cost: { gold: 500, stone: 40, ore: 20, pearl: 1 } }],
    flavor: ["You fell a tall pine and drag it to the stack.", "Sap, sweat and sawdust. A good day's cutting."],
  },
  quarry: {
    name: "Quarry", icon: "⛏️", region: "hills", skill: "labor",
    out: { stone: 6, ore: 2 }, rare: "gem",
    levels: [null, { cost: { gold: 80 } }, { cost: { gold: 220, logs: 40, fish: 15 } }, { cost: { gold: 550, logs: 50, fish: 30, heartwood: 1 } }],
    flavor: ["Hammer, wedge, split. The stone comes away clean.", "You follow a rusty seam of ore into the hillside."],
  },
  fishery: {
    name: "Fishery", icon: "🎣", region: "river", skill: "husbandry",
    out: { fish: 8 }, rare: "pearl",
    levels: [null, { cost: { gold: 60 } }, { cost: { gold: 200, logs: 40, stone: 20 } }, { cost: { gold: 500, logs: 50, ore: 20, gem: 1 } }],
    flavor: ["Nets out at dawn, in by noon. The Silverbend is generous.", "You read the current and cast where the trout gather."],
  },
};
export const LEVEL_MULT = [0, 1, 1.5, 2.2];
export const STORAGE_DAYS = 3;
export const PLOT_PRICE = { base: 90, step: 45 };
export const TOWN_LOT_PRICE = 400;

export const TRAITS = {
  hardworker: { name: "Hard Worker", good: true, desc: "+25% output." },
  green: { name: "Green", good: null, desc: "Weak at first (−30%) but improves every week." },
  veteran: { name: "Veteran", good: true, desc: "+40% output. Expects a higher wage." },
  strong: { name: "Strong", good: true, desc: "+20% at lumber and quarry work." },
  angler: { name: "Angler", good: true, desc: "+30% at a fishery." },
  honest: { name: "Honest", good: true, desc: "More rare finds. Catches thieves." },
  sticky: { name: "Sticky Fingers", good: false, desc: "Stock sometimes goes missing." },
  drinker: { name: "Drinker", good: false, desc: "Sometimes doesn't show up." },
  superstitious: { name: "Superstitious", good: false, desc: "Won't work one day in seven." },
  chatty: { name: "Chatty", good: false, desc: "−15% at rural work. (Great behind a bar.)" },
  favorite: { name: "Local Favorite", good: true, desc: "+1 Renown per day employed." },
};

// Townsfolk. hire: can be employed. family: names of relatives (friendship spreads).
export const NPCS = {
  marta: { name: "Old Marta Vell", role: "Baker", hire: false, family: ["pell"], look: { build: "female", heritage: "human", skin: "peach", hair: "hair_bob", hairColor: "white", outfit: "rose", cls: "cleric" } },
  pell: { name: "Pell Vell", role: "Marta's son", hire: true, skill: 1, wage: 5, traits: ["green", "hardworker"], family: ["marta"], look: { build: "male", heritage: "human", skin: "peach", hair: "hair_messy", hairColor: "sandy", outfit: "tan", cls: "monk" } },
  bram: { name: "Bram Ironhand", role: "Retired miner", hire: true, skill: 5, wage: 18, traits: ["veteran", "strong"], family: [], look: { build: "male", heritage: "dwarf", skin: "tan", hair: "hair_balding", hairColor: "gray", beard: "beard_winter", outfit: "brown", cls: "fighter" } },
  tamsin: { name: "Tamsin Reed", role: "Fisherwoman", hire: true, skill: 3, wage: 10, traits: ["angler", "honest"], family: [], look: { build: "female", heritage: "half_elf", skin: "olive", hair: "hair_braid", hairColor: "black", outfit: "teal", cls: "ranger" } },
  hob: { name: "Old Hob", role: "Woodsman", hire: true, skill: 4, wage: 11, traits: ["veteran", "drinker"], family: [], look: { build: "male", heritage: "human", skin: "light", hair: "hair_long_messy", hairColor: "gray", beard: "beard_full", outfit: "forest", cls: "barbarian" } },
  willa: { name: "Willa Thornbury", role: "Odd-jobber", hire: true, skill: 2, wage: 7, traits: ["chatty", "favorite"], family: ["kip"], look: { build: "female", heritage: "halfling", skin: "amber", hair: "hair_curly", hairColor: "chestnut", outfit: "yellow", cls: "bard" } },
  kip: { name: "Kip Thornbury", role: "Willa's brother", hire: true, skill: 2, wage: 6, traits: ["sticky", "hardworker"], family: ["willa"], look: { build: "male", heritage: "halfling", skin: "amber", hair: "hair_messy", hairColor: "chestnut", outfit: "orange", cls: "rogue" } },
  gus: { name: "Gus Murk", role: "Farmhand", hire: true, skill: 3, wage: 9, traits: ["strong", "superstitious"], family: [], look: { build: "male", heritage: "half_orc", skin: "pale_green", hair: "hair_mohawk", hairColor: "black", outfit: "brown", cls: "barbarian" } },
  essa: { name: "Essa Quill", role: "Clerk", hire: true, skill: 2, wage: 8, traits: ["honest"], family: ["ren"], look: { build: "female", heritage: "elf", skin: "porcelain", hair: "hair_long", hairColor: "platinum", outfit: "sky", cls: "wizard" } },
  ren: { name: "Ren Quill", role: "Essa's nephew", hire: true, skill: 1, wage: 4, traits: ["green", "angler"], family: ["essa"], look: { build: "male", heritage: "elf", skin: "porcelain", hair: "hair_parted", hairColor: "blonde", outfit: "blue", cls: "druid" } },
  sorn: { name: "Sorn Ashblood", role: "Wanderer", hire: true, skill: 4, wage: 13, traits: ["hardworker", "strong"], family: [], look: { build: "male", heritage: "dragonborn", skin: "garnet", outfit: "slate", cls: "paladin" } },
  nell: { name: "Nell Cobble", role: "Tinker", hire: true, skill: 3, wage: 9, traits: ["honest", "chatty"], family: [], look: { build: "female", heritage: "gnome", skin: "light", hair: "hair_pixie", hairColor: "pink", outfit: "purple", cls: "sorcerer" } },
  vex: { name: "Vex", role: "Newcomer", hire: true, skill: 3, wage: 8, traits: ["sticky", "strong"], family: [], look: { build: "female", heritage: "tiefling", skin: "plum", hair: "hair_ponytail", hairColor: "black", outfit: "charcoal", cls: "warlock" } },
  dorn: { name: "Dorn Halfhand", role: "Innkeeper of the Gilded Unicorn", hire: false, family: [], look: { build: "male", heritage: "human", skin: "bronze", hair: "hair_buzz", hairColor: "dark_brown", beard: "mustache_handlebar", outfit: "maroon", cls: "bard" } },
  halvard: { name: "Reeve Halvard Gant", role: "Reeve of Longsaddle", hire: false, family: [], look: { build: "male", heritage: "human", skin: "light", hair: "hair_parted", hairColor: "gray", beard: "beard_trimmed", outfit: "navy", cls: "paladin" } },
  fenwick: { name: "Fenwick Harpell", role: "Wizard of Ivy Mansion", hire: false, family: [], look: { build: "male", heritage: "human", skin: "ivory", hair: "hair_xlong", hairColor: "white", beard: "beard_winter", outfit: "purple", cls: "wizard" } },
  briar: { name: "Sister Briar", role: "Priestess", hire: false, family: [], look: { build: "female", heritage: "human", skin: "honey", hair: "hair_long", hairColor: "redhead", outfit: "white", cls: "cleric" } },
};

export const STANDING = [
  [0, "Newcomer"], [40, "Resident"], [120, "Neighbor"], [250, "Citizen"], [450, "Notable"],
  [700, "Pillar of the Community"], [1000, "Alderman"], [1400, "Councilor"], [1900, "Elder"], [2500, "Luminary of Longsaddle"],
];

// Odd jobs cost 1 Day and pay in coin or in goods from other regions (so a one-plot hero can still gather everything).
export const ODD_JOBS = {
  quarry: { name: "Break rock at the old Saddleback quarry", skill: "labor", pay: { stone: 10 }, bonus: "ore" },
  boats: { name: "Crew a fishing boat on the Silverbend", skill: "husbandry", pay: { fish: 10 } },
  sawyer: { name: "Mend tools for the sawyer (paid in timber)", skill: "craft", pay: { logs: 10 } },
  accounts: { name: "Keep accounts for the Trading Post", skill: "commerce", pay: { gold: 28 } },
  crier: { name: "Cry the news in the square", skill: "presence", pay: { gold: 20 }, renown: 3 },
};

// Starter goals: a checklist that teaches the loop. Each pays a little when first done.
export const GOALS = [
  { id: "buyPlot", text: "Buy a plot in the forest, hills or river lands", reward: { gold: 30, renown: 3 } },
  { id: "build", text: "Build an operation on your plot", reward: { gold: 20, renown: 3 } },
  { id: "work", text: "Work your operation yourself (1 Day)", reward: { gold: 15, renown: 3 } },
  { id: "hire", text: "Hire a worker at the Gilded Unicorn", reward: { gold: 20, renown: 3 } },
  { id: "ale", text: "Share an ale at the Gilded Unicorn", reward: { gold: 10, renown: 2 } },
  { id: "oddjob", text: "Do an odd job from the Town Hall board", reward: { gold: 15, renown: 3 } },
  { id: "collect", text: "Collect what your worker produced", reward: { gold: 15, renown: 3 } },
  { id: "sell", text: "Sell goods at the Trading Post", reward: { gold: 10, renown: 2 } },
  { id: "fulfill", text: "Help a townsperson with a request", reward: { gold: 40, renown: 5 } },
  { id: "trade", text: "Trade with another hero (Trade Board or a gift)", reward: { gold: 30, renown: 5 } },
  { id: "upgrade", text: "Upgrade an operation to level 2", reward: { gold: 60, renown: 8 } },
  { id: "recruit", text: "Recruit an adventurer at the Adventurers' Lodge", reward: { gold: 15, renown: 3 } },
  { id: "mission", text: "Send adventurers on a mission", reward: { gold: 15, renown: 3 } },
  { id: "debrief", text: "Hear the tale of a finished mission", reward: { gold: 20, renown: 3 } },
];

// Request templates: {npc, text, wants:{res|gold: n}, reward:{gold, renown}}. Quantities scale lightly.
export const REQUESTS = [
  { npc: "marta", text: "My bakery roof caved in under the snow. Could you spare some timber?", wants: { logs: 30 }, reward: { gold: 160, renown: 25 } },
  { npc: "marta", text: "I'm baking for the poor this winter. Fish for the pies would feed a dozen families.", wants: { fish: 25 }, reward: { gold: 130, renown: 30 } },
  { npc: "halvard", text: "The bridge on the Long Road needs new footings. We need stone.", wants: { stone: 40 }, reward: { gold: 200, renown: 35 } },
  { npc: "halvard", text: "The town is short on coin to feed the poor this winter. Can you donate?", wants: { gold: 120 }, reward: { renown: 45 } },
  { npc: "dorn", text: "The Unicorn's out of kindling and the hearth is cold. Logs, please!", wants: { logs: 20 }, reward: { gold: 110, renown: 15 } },
  { npc: "dorn", text: "A merchant caravan's due and my larder is bare. Fish, and plenty!", wants: { fish: 30 }, reward: { gold: 180, renown: 20 } },
  { npc: "fenwick", text: "I require iron for an... experiment. Nothing will explode. Probably.", wants: { ore: 15 }, reward: { gold: 200, renown: 20 } },
  { npc: "fenwick", text: "A gemstone for my focus, if you'd be so kind. I pay well.", wants: { gem: 1 }, reward: { gold: 120, renown: 25 } },
  { npc: "briar", text: "The shrine needs a new altar stone. Will you help?", wants: { stone: 25 }, reward: { gold: 90, renown: 35 } },
  { npc: "briar", text: "Help me feed the travelers who sleep at the shrine.", wants: { fish: 15, gold: 40 }, reward: { renown: 40 } },
  { npc: "tamsin", text: "My old boat's rotting through. A few good logs would patch her.", wants: { logs: 25 }, reward: { gold: 120, renown: 20 } },
  { npc: "bram", text: "My knees are done, but my forge isn't. Bring me ore and I'll pay a miner's price.", wants: { ore: 20 }, reward: { gold: 240, renown: 15 } },
  { npc: "nell", text: "I'm building a waterwheel! I need stone and a little iron.", wants: { stone: 20, ore: 8 }, reward: { gold: 200, renown: 25 } },
  { npc: "willa", text: "We're throwing a harvest supper for the whole town. Can you chip in?", wants: { fish: 15, logs: 10 }, reward: { gold: 100, renown: 35 } },
  { npc: "halvard", text: "The Long Road watchtower needs repairs before the winter raids.", wants: { logs: 30, stone: 30 }, reward: { gold: 280, renown: 50 } },
  { npc: "fenwick", text: "Heartwood, freshly cut. Don't ask what it's for. (It's for a chair.)", wants: { heartwood: 1 }, reward: { gold: 110, renown: 20 } },
  { npc: "tamsin", text: "A pearl for my daughter's wedding necklace. I'll pay fair.", wants: { pearl: 1 }, reward: { gold: 100, renown: 30 } },
];

export const RUMORS = [
  "They say a Harpell turned his own cat into a teapot again. The cat seems fine. The tea is not.",
  "Bram Ironhand claims there's still silver in the old Saddleback diggings.",
  "Caravans from Mirabar are paying double for good timber this season.",
  "Somebody's been fishing the Silverbend at night with a lantern. Nobody knows who.",
  "The Reeve's thinking of forming a town council. Folk with standing might get a seat.",
  "Old Hob swears the oldest trees in Ivywood whisper on windless nights.",
  "A tinker gnome is building something with a wheel by the river. Nobody knows what.",
  "Prices at the Trading Post always dip after a good haul. Sell smart.",
];

// ---- Shared rules helpers (client shows the same numbers the server uses) ----
export const DAY_BANK = { everyMs: 12 * 3600e3, cap: 10, start: 3 };
export const PROD_MS = 24 * 3600e3;
export const MAX_CHARS = 3;
export const START_GOLD = 250;
export const HANDS_ON_MULT = 2; // a day of your own hands-on work
export const WORKER_MULT = 2; // a worker's full day, before their skill and traits
export const DC = 12;
export const abilityMod = (score) => Math.max(-1, Math.min(3, Math.floor((Number(score) - 10) / 2)));
export function standingOf(renown) {
  let lvl = 0;
  for (let i = 0; i < STANDING.length; i++) if (renown >= STANDING[i][0]) lvl = i;
  const next = STANDING[lvl + 1];
  return { level: lvl, title: STANDING[lvl][1], next: next ? next[0] : null };
}
export const plotAllowance = (level) => Math.min(10, 2 + level);
export const plotPrice = (owned) => PLOT_PRICE.base + PLOT_PRICE.step * owned;
export const buyPrice = (res, drift = 1, commerce = 0) => Math.max(1, Math.round(RESOURCES[res].value * 1.6 * drift * (1 - 0.03 * commerce)));
export const sellPrice = (res, drift = 1, commerce = 0) => Math.max(1, Math.floor(RESOURCES[res].value * 0.6 * drift * (1 + 0.03 * commerce)));
export const hireWage = (base, presence = 0) => Math.max(1, Math.round(base * Math.max(0.6, 1 - 0.04 * presence)));
export const opOfPlot = (plotId) => plotId.startsWith("t") ? null : OPERATIONS[REGIONS[plotId.replace(/\d+$/, "")].op];
export const regionOfPlot = (plotId) => plotId.startsWith("t") ? "town" : plotId.replace(/\d+$/, "");
export function tierOf(roll, total) {
  if (roll === 1) return { id: "fumble", name: "Fumble", mult: 0.25 };
  if (roll === 20) return { id: "crit", name: "Critical!", mult: 2 };
  if (total >= DC + 5) return { id: "great", name: "Great success", mult: 1.5 };
  if (total >= DC) return { id: "success", name: "Success", mult: 1 };
  return { id: "fail", name: "Fail", mult: 0.5 };
}


// ---------------- Adventurers' Lodge (follower missions) ----------------
export const THREATS = {
  brute: { name: "Brutes", icon: "🪓" },
  magic: { name: "Wild magic", icon: "✨" },
  trap: { name: "Traps & locks", icon: "🪤" },
  beast: { name: "Beasts", icon: "🐺" },
  undead: { name: "Undead", icon: "💀" },
  talk: { name: "Tricky talks", icon: "🗣️" },
  swarm: { name: "Swarms", icon: "🐀" },
  curse: { name: "Curses", icon: "🌑" },
};
// Each class counters two threats.
export const COUNTERS = {
  barbarian: ["brute", "beast"], bard: ["talk", "curse"], cleric: ["undead", "talk"], druid: ["beast", "curse"],
  fighter: ["brute", "swarm"], monk: ["trap", "swarm"], paladin: ["brute", "undead"], ranger: ["trap", "beast"],
  rogue: ["trap", "talk"], sorcerer: ["magic", "swarm"], warlock: ["magic", "undead"], wizard: ["magic", "curse"],
};
export const ENVS = { forest: "🌲 Forest", hills: "⛰️ Hills", river: "🌊 River", road: "🛤️ Road", ruins: "🏚️ Ruins" };
export const FTRAITS = {
  swift: { name: "Swift", desc: "Missions take 30% less time." },
  lucky: { name: "Lucky", desc: "+8% success." },
  greedy: { name: "Greedy", desc: "+25% gold from missions." },
  scholar: { name: "Scholar", desc: "+50% experience." },
  loner: { name: "Lone Wolf", desc: "+12% success when sent alone." },
  cheerful: { name: "Cheerful", desc: "+5% success for each companion." },
  hardy: { name: "Hardy", desc: "Never gets hurt on a failed mission." },
  forest: { name: "Forest-born", desc: "+12% on forest missions.", env: "forest" },
  hills: { name: "Hill-folk", desc: "+12% on hills missions.", env: "hills" },
  river: { name: "River-rat", desc: "+12% on river missions.", env: "river" },
  road: { name: "Wayfarer", desc: "+12% on road missions.", env: "road" },
  ruins: { name: "Tomb-delver", desc: "+12% on ruins missions.", env: "ruins" },
};
export const MISSIONS = [
  { name: "Goblins in the Lurkwood", env: "forest", threats: ["brute", "swarm", "trap"] },
  { name: "The whispering grove of Ivywood", env: "forest", threats: ["curse", "beast", "magic"] },
  { name: "Owlbear on the Neverwinter Wood trail", env: "forest", threats: ["beast", "brute"] },
  { name: "A lost child near the Ardeep", env: "forest", threats: ["beast", "talk", "trap"] },
  { name: "Trolls of the Evermoors", env: "hills", threats: ["brute", "beast", "swarm"] },
  { name: "Collapse in the old Saddleback diggings", env: "hills", threats: ["trap", "swarm", "undead"] },
  { name: "The ogre's toll at Ironford Pass", env: "hills", threats: ["brute", "talk"] },
  { name: "Wyvern eggs on the Sword Mountains", env: "hills", threats: ["beast", "trap", "brute"] },
  { name: "River pirates on the Dessarin", env: "river", threats: ["brute", "talk", "trap"] },
  { name: "The drowned shrine of Silverbend", env: "river", threats: ["undead", "curse", "magic"] },
  { name: "Lost barge below Womford", env: "river", threats: ["swarm", "trap", "beast"] },
  { name: "Escort a caravan to Triboar", env: "road", threats: ["brute", "talk", "beast"] },
  { name: "Bandits on the Long Road", env: "road", threats: ["brute", "trap", "talk"] },
  { name: "Courier run to Mirabar", env: "road", threats: ["beast", "swarm", "talk"] },
  { name: "Crypts of Kryptgarden", env: "ruins", threats: ["undead", "trap", "curse"] },
  { name: "A Harpell experiment gone wrong", env: "ruins", threats: ["magic", "swarm", "curse"] },
  { name: "The haunted tower of Old Owl Well", env: "ruins", threats: ["undead", "magic", "trap"] },
  { name: "Zhentarim agents in Longsaddle's cellars", env: "ruins", threats: ["talk", "trap", "brute"] },
];
export const FOLLOWER_NAMES = ["Aria", "Bastian", "Corwin", "Dagny", "Eldon", "Fenna", "Garrick", "Hilde", "Ilse", "Jory", "Kestrel", "Lisbet", "Marek", "Nim", "Odo", "Perrin",
  "Quilla", "Roderick", "Saffi", "Tobin", "Ulla", "Varis", "Wynn", "Yara", "Zora", "Brindle", "Cobb", "Delphine", "Ember", "Finch", "Grisha", "Hollis", "Imra", "Jessamy", "Korrin", "Lark"];
export const FOLLOWER_EPITHETS = ["the Bold", "Quickfoot", "Ironside", "of the Long Road", "Ashwood", "the Unlucky", "Brightblade", "Stormcrow", "Tallgrass", "the Quiet", "Copperkettle", "Thistledown", "Oakheart", "Saltmarsh", "the Younger", "Greycloak"];

export const MAX_FOLLOWER_LEVEL = 10;
export const xpToLevel = (level) => 60 * level;
export const rosterCap = (standingLevel) => Math.min(8, 3 + Math.floor(standingLevel / 2));
export const recruitPrice = (rosterSize) => (rosterSize === 0 ? 0 : 40 + 25 * rosterSize);
export const missionHours = (m, party) => Math.max(0.5, Math.round(m.hours * (party.some((f) => f.traits.includes("swift")) ? 0.7 : 1) * 4) / 4);
export const fmtHours = (h) => (h < 1 ? `${Math.round(h * 60)}m` : `${Math.floor(h)}h${h % 1 ? ` ${Math.round((h % 1) * 60)}m` : ""}`);

// Success chance (0-100) for a party [{cls, level, traits}] on a mission {level, slots, threats, env}.
export function missionOdds(m, party) {
  if (!party.length || party.length > m.slots) return 0;
  const lf = (f) => Math.max(0.2, Math.min(1, 1 - 0.15 * (m.level - f.level)));
  const avg = party.reduce((a, f) => a + lf(f), 0) / party.length;
  let pct = 5 + 30 * (party.length / m.slots) * avg;
  const used = new Set();
  const covered = [];
  for (const t of m.threats) {
    const i = party.findIndex((f, j) => !used.has(j) && (COUNTERS[f.cls] || []).includes(t));
    if (i >= 0) { used.add(i); covered.push(t); pct += (60 / m.threats.length) * lf(party[i]); }
  }
  for (const f of party) {
    if (f.traits.includes("lucky")) pct += 8;
    if (f.traits.includes("loner") && party.length === 1) pct += 12;
    if (f.traits.includes("cheerful")) pct += 5 * (party.length - 1);
    if (f.traits.some((t) => FTRAITS[t]?.env === m.env)) pct += 12;
  }
  return Math.max(0, Math.min(100, Math.round(pct)));
}
export function coveredThreats(m, party) {
  const used = new Set(), out = [];
  for (const t of m.threats) { const i = party.findIndex((f, j) => !used.has(j) && (COUNTERS[f.cls] || []).includes(t)); if (i >= 0) { used.add(i); out.push(t); } }
  return out;
}
