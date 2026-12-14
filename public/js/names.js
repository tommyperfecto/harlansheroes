// ✏️  STORY NAMES: edit freely.
//
// Every name in the story campaign comes from this file. Change the text on the right of a
// colon (keep the quotes), save, commit and redeploy, and the whole story uses the new name:
// cut scenes, boss names, chapter titles and the leaderboard.
//
// In the story scripts (campaigns.js) a name is written as {key}, for example "{patron}".
// The hero who leads the party is always {hero}; that one comes from your own roster.
//
// Tip: keep the "Short" versions in step with the full names (they're used in dialogue).
//
// A name can use other names: "Red Cloaks over {town}" follows whatever {town} is.
// Write a key with a capital first letter, {Hatchmother}, to capitalize it at the start of a sentence.
//
// Each comment ends with what the name replaces in the published adventure it follows ("was: ..."),
// or "stands in for: ..." where a new character fills that role, or "new" where there is none.
// Those notes are only a reference for your own prep; the game never shows them.
//
// Everything here is yours to change: campaign and chapter titles, the blurbs on the chapter cards,
// every person, place and villain, the free-play setting and its bosses, and the legends.

export const NAMES = {
  // ==== Campaign I (Tier I) ====
  campaign: "The Lost Forge",  // was: Lost Mine of Phandelver
  campaignBlurb: "A dwarf hires you to haul his wagon to {town}. It goes wrong almost at once.",
  // chapter titles and the line under each on its card
  lf1: "Ambush on the Road",  // was: Goblin Arrows
  lf1Blurb: "Goblins hit {patronShort}'s wagon on {road}. Follow the tracks into {forest}.",
  lf2: "Red Cloaks over {town}",  // was: Phandalin (the Redbrands)
  lf2Blurb: "{gang} have {town} by the throat. Their hideout is under {manor}.",
  lf3: "{castle}",  // was: The Spider's Web / Cragmaw Castle
  lf3Blurb: "Storm the goblin king's keep and get {patronShort} out alive.",
  lf4: "The Ashes of {ruins}",  // stands in for: Thundertree and Wyvern Tor side quests
  lf4Blurb: "A war band in the ruins, and a green dragon in {tower}.",
  lf5: "{mine}",  // was: Wave Echo Cave
  lf5Blurb: "Find {brotherShort}. Stop {villainTitle} before {forge} wakes.",

  // ---- people ----
  patron: "Brumli Stonebrand",          // dwarf prospector who hires the party · was: Gundren Rockseeker
  patronShort: "Brumli",  // was: Gundren
  brother: "Durrik Stonebrand",         // his brother, held captive in the mine · was: Nundro Rockseeker
  brotherShort: "Durrik",  // was: Nundro
  patronFamily: "the Stonebrands",      // the brothers' family · was: the Rockseekers
  knight: "Ser Aldric Vane",            // knight travelling with the patron; joins the party in chapter 1 · was: Sildar Hallwinter
  knightShort: "Aldric",  // was: Sildar
  order: "the Wardens of the Silver Road", // the knight's order · was: the Lords' Alliance
  innkeeper: "Tobbin Meadhorn",         // keeps the inn in town · was: Toblen Stonehill
  farmer: "Wenna Haybright",            // townsfolk whose family was taken by the gang · was: Mirna Dendrar
  captives: "the Haybright family",     // her family, freed in chapter 2 · was: the Dendrar family
  druid: "Fennel Greythorn",            // hermit druid who lives in the ruined village · was: Reidoth

  // ---- villains ----
  goblinLt: "Snagtooth",                // goblin lieutenant (chapter 1 forest boss) · stands in for: Yeemik
  goblinTribe: "the Bloodfang goblins",  // was: the Cragmaw goblins
  bugbear: "Grukk",                     // bugbear in the goblin cave (chapter 1 boss) · was: Klarg
  gang: "the Crimson Cloaks",           // bandit gang running the town · was: the Redbrands
  gangShort: "Cloaks",                  // what people call them ("these Cloaks") · was: Redbrands
  gangCaptain: "Hollis Redd",           // gang captain (chapter 2 street boss) · new; stands in for the Redbrand ruffians' leader
  gangCaptainTitle: "Cloak Captain",  // was: Redbrand
  wizard: "Corwin Ashmoor",             // gang leader, a wizard (chapter 2 boss) · was: Iarno Albrek
  wizardTitle: "the Ashen Staff",  // was: Glasstaff
  owlbearBoss: "Old Gnasher",           // wild owlbear on the road to the keep (chapter 3) · new; stands in for the wilderness owlbear encounter
  goblinKing: "King Brakka",            // bugbear king of the goblins (chapter 3 boss) · was: King Grol
  orcChief: "Ugrash Skullsplitter",     // orc war chief in the ruins (chapter 4) · stands in for: the orcs of Wyvern Tor (Brughor Axe-Biter)
  dragon: "Thornjaw the Green",         // green dragon in the ruined tower (chapter 4 boss) · was: Venomfang
  wraith: "Cinderskull",                // burning skull that guards the mine (chapter 5) · was: the flameskull
  villain: "Vexa Nightweb",             // the mastermind (chapter 5 final boss) · was: Nezznar
  villainTitle: "the Night Weaver",  // was: the Black Spider
  villainMinion: "Night Weaver Blade",  // the villain's dark elf soldiers · stands in for: the Black Spider's drow

  // ---- places ----
  town: "Thornhollow",                  // frontier town the party is headed to · was: Phandalin
  inn: "the Sleeping Badger",           // the inn in town · was: the Stonehill Inn
  road: "the Old Quarry Road",  // was: the Triboar Trail
  forest: "the Brackenwood",  // new; the woods around the goblin trail
  lair: "Gnashgut Hollow",              // the goblins' cave · was: Cragmaw Hideout
  manor: "Ashmoor Manor",               // the gang's hideout, under a ruined manor · was: Tresendar Manor
  castle: "Fangspur Keep",              // the goblin king's castle · was: Cragmaw Castle
  ruins: "Ashgrove",                    // a burned-out village · was: Thundertree
  tower: "the Broken Tower",            // where the dragon roosts · was: the ruined tower in Thundertree
  mine: "the Echoing Mine",             // the lost mine · was: Wave Echo Cave
  forge: "the Spellforge",              // the legendary forge inside it · was: the Forge of Spells

  // ==== Campaign II: a dragon cult (Tier I) ====
  campaign2: "Wings over Emberfall",  // was: Hoard of the Dragon Queen
  campaign2Blurb: "{town2} is burning, and a dragon is circling overhead. Follow the cult that did it all the way to the sky.",
  ef1: "{town2} Burns",  // was: Greenest in Flames
  ef1Blurb: "A blue dragon and a cult's raiders fall on {town2} by night. Hold the streets, then hold {keep2}.",
  ef2: "The Raiders' Trail",  // was: Raiders' Camp
  ef2Blurb: "Track the raiders to their camp. Somewhere in it is a prisoner who knows what the cult is really after.",
  ef3: "{hatchery}",  // was: Dragon Hatchery
  ef3Blurb: "A cave full of dragon eggs and the drakes that guard them, and {purpleTitle} who rules it.",
  ef4: "The Long Road North",  // was: On the Road / Construction Zone
  ef4Blurb: "Catch the hoard caravan on {road2}, then corner {whiteTitle} at {lodge}.",
  ef5: "Castle in the Clouds",  // was: Castle in the Clouds
  ef5Blurb: "Board {skycastle}, face {blueDragon}, and stop {black} before the hoard reaches {queen}.",
  townsfolk2: "{town2} townsfolk",
  town2: "Emberfall",                   // the town the cult burns in chapter 1 · was: Greenest
  keep2: "Brightwatch Keep",            // the town's old keep · was: the keep at Greenest
  marshal: "Marshal Tessa Brightwell",  // holds the keep; joins in chapter 1 · stands in for: Governor Nighthill and Castellan Escobert
  marshalShort: "Tessa",  // see marshal
  monk: "Brother Ivo Calder",           // a monk spying on the cult; rescued in chapter 2 · was: Leosin Erlanthar
  monkShort: "Ivo",  // was: Leosin
  cult: "the Cult of the Scaled Crown", // the villains · was: the Cult of the Dragon
  cultShort: "the Scaled Crown",  // was: the Cult
  queen: "the Scaled Queen",            // the five-headed dragon goddess the cult wants to free · was: Tiamat
  speaker: "wyrmspeaker",               // the cult's five leaders are each a... · WotC term (Cult of the Dragon rank)
  speakers: "wyrmspeakers",  // WotC term
  purpleTitle: "the Purple Wyrmspeaker",  // was: Wearer of Purple (Frulam Mondath's rank)
  whiteTitle: "the White Wyrmspeaker",  // was: Talis the White's title
  blackTitle: "the Black Wyrmspeaker",  // was: the Black Wyrmspeaker (Rezmir)
  cultRank1: "Dragonclaw",              // cult soldiers · WotC name kept (a Hoard of the Dragon Queen monster)
  cultRank2: "Dragonsworn",             // the cult's elite, scaled warriors · new; stands in for: Dragonwing / Dragonsoul
  koboldBoss: "Snarlscale",             // kobold warlord (chapter 1 town boss) · new; stands in for: the kobold raiders at Greenest
  champion: "Cyrrak the Scalebound",    // half-dragon champion (chapter 1 boss) · was: Langdedrosa Cyanwrath
  championShort: "Cyrrak",  // was: Langdedrosa
  captain2: "Kessa Dawnhook",           // cult captain on the raiders' trail (chapter 2) · new; stands in for: the raiders' camp leaders
  drakeAlpha: "Sparkmaw",               // the raiders' biggest drake (chapter 2 boss) · new; stands in for: the camp's guard drakes
  camp2: "the raiders' camp",  // was: the raiders' camp
  hatchery: "the Ashen Hatchery",       // cave where the cult keeps dragon eggs · was: the Dragon Hatchery
  hatchmother: "the Hatchmother",       // a huge drake guarding the eggs (chapter 3) · new; stands in for: the hatchery's guardians
  purple: "Morvanna Thule",             // the Purple Wyrmspeaker (chapter 3 boss) · was: Frulam Mondath
  road2: "the Coast Road",  // was: the Trade Way (the caravan north)
  lizardChief: "Zerrik Mudscale",       // lizardfolk war chief paid by the cult (chapter 4) · stands in for: Snapjaw and the lizardfolk (check)
  lodge: "Frostveil Lodge",             // a hunting lodge the cult uses · was: the hunting lodge
  white: "Sable Frostveil",             // the White Wyrmspeaker (chapter 4 boss) · was: Talis the White
  skycastle: "the Cloudspire",          // a flying castle carrying the hoard (chapter 5) · was: Skyreach Castle
  blueDragon: "Stormtalon the Blue",    // the blue dragon (chapter 5) · stands in for: Lennithon (check)
  black: "Vorgath the Black Hand",      // the Black Wyrmspeaker, half-dragon (chapter 5 final boss) · was: Rezmir
  blackShort: "Vorgath",  // was: Rezmir
  city2: "Port Halcyon",                // the city the hoard is shipped through · stands in for: Baldur's Gate (check)

  // ==== Coming later (shown locked) ====
  tier2Name: "Crown of the Five Wyrms",  // was: The Rise of Tiamat
  tier2Blurb: "The cult's last {speakers} race to open a door for {queen}. Dragons, armies and a war council. A Tier II campaign.",
  tier3Name: "The Lightless Deep",  // stands in for: Out of the Abyss
  tier3Blurb: "Captured, chained and dragged into the world below. Escape, if you can. No new guild should try this. A Tier III campaign.",

  // ==== Free play: the home town and the five places around it ====
  home: "Longsaddle",  // Forgotten Realms name, kept (from your table)
  freePlay: "{home}: Free Play",
  freePlayBlurb: "No clock and no end: just you, the horde and the roads around {home}. Each place gets its own bosses, and the night only gets worse. Survive as long as you can.",
  wizardFamily: "the Harpells",         // the eccentric wizard family in town · Forgotten Realms name, kept
  wizardFamilyOne: "Harpell",           // one of them ("the Harpell family crypt") · Forgotten Realms name, kept
  mansion: "the Ivy Mansion",           // their house · Forgotten Realms name, kept
  moor: "the Evermoors",                // the troll bog east of town · Forgotten Realms name, kept
  crossroads: "the Hanging Tree",
  fp1: "Trouble on the Trail",          fp1Place: "the {home} Trail",
  fp2: "The {wizardFamilyOne} Incident", fp2Place: "{mansion} grounds",
  fp3: "Bog Trolls of {moor}",          fp3Place: "the edge of {moor}",
  fp4: "Night at {crossroads}",         fp4Place: "{crossroads} crossroads",
  fp5: "Wyrm's End",                    fp5Place: "the burnt hills north of {home}",
  // free-play bosses (a mid-boss and a big villain in each place)
  fpGoblin: "Grizzlenose, Goblin Boss",
  fpWolf: "Grimtooth the Wolf-Chief",
  fpCousin: "Cousin Bidderdoo (a minotaur, this week)",  // was: Bidderdoo Harpell (Forgotten Realms)
  fpCousinShort: "Bidderdoo",  // Forgotten Realms name, kept
  fpGolem: "The {wizardFamilyOne} Flesh Golem",
  fpHag: "Old Mother Mudgut",
  fpBogKing: "The Bog King",
  fpHangman: "The Hangman",
  fpVampire: "The Vampire Lord",
  fpPriest: "High Priest of the Wyrm",
  fpDragon: "Scorchgullet the Red",

  // ==== Legends: rare companions who join your camp once found ====
  legends: "Legends of {home}",
  kaew: "Kaew",           kaewTitle: "Orc Barbarian",  // your table's character
  karna: "Karna",         karnaTitle: "Owlbear",  // your table's character
  glabbagool: "Glabbagool", glabbagoolTitle: "Sentient Gelatinous Cube",  // your table's character
};

// Fills {name} placeholders, including names inside names. {Key} capitalizes the name.
export function fillNames(s, extra = {}) {
  let out = String(s ?? "");
  for (let i = 0; i < 4 && out.includes("{"); i++) {
    out = out.replace(/\{(\w+)\}/g, (m, k) => {
      const v = extra[k] ?? NAMES[k];
      if (v != null) return v;
      const lo = k.charAt(0).toLowerCase() + k.slice(1), w = extra[lo] ?? NAMES[lo];
      if (w == null) return m; const f = fillNames(w, extra); return f.charAt(0).toUpperCase() + f.slice(1);
    });
  }
  return out;
}
