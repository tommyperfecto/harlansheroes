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
// Everything here is yours to change: campaign and chapter titles, the blurbs on the chapter cards,
// every person, place and villain, the free-play setting and its bosses, and the legends.

export const NAMES = {
  // ==== Campaign I (Tier I) ====
  campaign: "The Lost Forge",
  campaignBlurb: "A dwarf hires you to haul his wagon to {town}. It goes wrong almost at once.",
  // chapter titles and the line under each on its card
  lf1: "Ambush on the Road",
  lf1Blurb: "Goblins hit {patronShort}'s wagon on {road}. Follow the tracks into {forest}.",
  lf2: "Red Cloaks over {town}",
  lf2Blurb: "{gang} have {town} by the throat. Their hideout is under {manor}.",
  lf3: "{castle}",
  lf3Blurb: "Storm the goblin king's keep and get {patronShort} out alive.",
  lf4: "The Ashes of {ruins}",
  lf4Blurb: "A war band in the ruins, and a green dragon in {tower}.",
  lf5: "{mine}",
  lf5Blurb: "Find {brotherShort}. Stop {villainTitle} before {forge} wakes.",

  // ---- people ----
  patron: "Brumli Stonebrand",          // dwarf prospector who hires the party
  patronShort: "Brumli",
  brother: "Durrik Stonebrand",         // his brother, held captive in the mine
  brotherShort: "Durrik",
  patronFamily: "the Stonebrands",      // the brothers' family
  knight: "Ser Aldric Vane",            // knight travelling with the patron; joins the party in chapter 1
  knightShort: "Aldric",
  order: "the Wardens of the Silver Road", // the knight's order
  innkeeper: "Tobbin Meadhorn",         // keeps the inn in town
  farmer: "Wenna Haybright",            // townsfolk whose family was taken by the gang
  captives: "the Haybright family",     // her family, freed in chapter 2
  druid: "Fennel Greythorn",            // hermit druid who lives in the ruined village

  // ---- villains ----
  goblinLt: "Snagtooth",                // goblin lieutenant (chapter 1 forest boss)
  goblinTribe: "the Bloodfang goblins",
  bugbear: "Grukk",                     // bugbear in the goblin cave (chapter 1 boss)
  gang: "the Crimson Cloaks",           // bandit gang running the town
  gangShort: "Cloaks",                  // what people call them ("these Cloaks")
  gangCaptain: "Hollis Redd",           // gang captain (chapter 2 street boss)
  gangCaptainTitle: "Cloak Captain",
  wizard: "Corwin Ashmoor",             // gang leader, a wizard (chapter 2 boss)
  wizardTitle: "the Ashen Staff",
  owlbearBoss: "Old Gnasher",           // wild owlbear on the road to the keep (chapter 3)
  goblinKing: "King Brakka",            // bugbear king of the goblins (chapter 3 boss)
  orcChief: "Ugrash Skullsplitter",     // orc war chief in the ruins (chapter 4)
  dragon: "Thornjaw the Green",         // green dragon in the ruined tower (chapter 4 boss)
  wraith: "Cinderskull",                // burning skull that guards the mine (chapter 5)
  villain: "Vexa Nightweb",             // the mastermind (chapter 5 final boss)
  villainTitle: "the Night Weaver",
  villainMinion: "Night Weaver Blade",  // the villain's dark elf soldiers

  // ---- places ----
  town: "Thornhollow",                  // frontier town the party is headed to
  inn: "the Sleeping Badger",           // the inn in town
  road: "the Old Quarry Road",
  forest: "the Brackenwood",
  lair: "Gnashgut Hollow",              // the goblins' cave
  manor: "Ashmoor Manor",               // the gang's hideout, under a ruined manor
  castle: "Fangspur Keep",              // the goblin king's castle
  ruins: "Ashgrove",                    // a burned-out village
  tower: "the Broken Tower",            // where the dragon roosts
  mine: "the Echoing Mine",             // the lost mine
  forge: "the Spellforge",              // the legendary forge inside it

  // ==== Campaign II: a dragon cult (Tier I) ====
  campaign2: "Wings over Emberfall",
  campaign2Blurb: "{town2} is burning, and a dragon is circling overhead. Follow the cult that did it all the way to the sky.",
  ef1: "{town2} Burns",
  ef1Blurb: "A blue dragon and a cult's raiders fall on {town2} by night. Hold the streets, then hold {keep2}.",
  ef2: "The Raiders' Trail",
  ef2Blurb: "Track the raiders to their camp. Somewhere in it is a prisoner who knows what the cult is really after.",
  ef3: "{hatchery}",
  ef3Blurb: "A cave full of dragon eggs and the drakes that guard them, and {purpleTitle} who rules it.",
  ef4: "The Long Road North",
  ef4Blurb: "Catch the hoard caravan on {road2}, then corner {whiteTitle} at {lodge}.",
  ef5: "Castle in the Clouds",
  ef5Blurb: "Board {skycastle}, face {blueDragon}, and stop {black} before the hoard reaches {queen}.",
  townsfolk2: "{town2} townsfolk",
  town2: "Emberfall",                   // the town the cult burns in chapter 1
  keep2: "Brightwatch Keep",            // the town's old keep
  marshal: "Marshal Tessa Brightwell",  // holds the keep; joins in chapter 1
  marshalShort: "Tessa",
  monk: "Brother Ivo Calder",           // a monk spying on the cult; rescued in chapter 2
  monkShort: "Ivo",
  cult: "the Cult of the Scaled Crown", // the villains
  cultShort: "the Scaled Crown",
  queen: "the Scaled Queen",            // the five-headed dragon goddess the cult wants to free
  speaker: "wyrmspeaker",               // the cult's five leaders are each a...
  speakers: "wyrmspeakers",
  purpleTitle: "the Purple Wyrmspeaker",
  whiteTitle: "the White Wyrmspeaker",
  blackTitle: "the Black Wyrmspeaker",
  cultRank1: "Dragonclaw",              // cult soldiers
  cultRank2: "Dragonsworn",             // the cult's elite, scaled warriors
  koboldBoss: "Snarlscale",             // kobold warlord (chapter 1 town boss)
  champion: "Cyrrak the Scalebound",    // half-dragon champion (chapter 1 boss)
  championShort: "Cyrrak",
  captain2: "Kessa Dawnhook",           // cult captain on the raiders' trail (chapter 2)
  drakeAlpha: "Sparkmaw",               // the raiders' biggest drake (chapter 2 boss)
  camp2: "the raiders' camp",
  hatchery: "the Ashen Hatchery",       // cave where the cult keeps dragon eggs
  hatchmother: "the Hatchmother",       // a huge drake guarding the eggs (chapter 3)
  purple: "Morvanna Thule",             // the Purple Wyrmspeaker (chapter 3 boss)
  road2: "the Coast Road",
  lizardChief: "Zerrik Mudscale",       // lizardfolk war chief paid by the cult (chapter 4)
  lodge: "Frostveil Lodge",             // a hunting lodge the cult uses
  white: "Sable Frostveil",             // the White Wyrmspeaker (chapter 4 boss)
  skycastle: "the Cloudspire",          // a flying castle carrying the hoard (chapter 5)
  blueDragon: "Stormtalon the Blue",    // the blue dragon (chapter 5)
  black: "Vorgath the Black Hand",      // the Black Wyrmspeaker, half-dragon (chapter 5 final boss)
  blackShort: "Vorgath",
  city2: "Port Halcyon",                // the city the hoard is shipped through

  // ==== Coming later (shown locked) ====
  tier2Name: "Crown of the Five Wyrms",
  tier2Blurb: "The cult's last {speakers} race to open a door for {queen}. Dragons, armies and a war council. A Tier II campaign.",
  tier3Name: "The Lightless Deep",
  tier3Blurb: "Captured, chained and dragged into the world below. Escape, if you can. No new guild should try this. A Tier III campaign.",

  // ==== Free play: the home town and the five places around it ====
  home: "Longsaddle",
  freePlay: "{home}: Free Play",
  freePlayBlurb: "No clock and no end: just you, the horde and the roads around {home}. Each place gets its own bosses, and the night only gets worse. Survive as long as you can.",
  wizardFamily: "the Harpells",         // the eccentric wizard family in town
  wizardFamilyOne: "Harpell",           // one of them ("the Harpell family crypt")
  mansion: "the Ivy Mansion",           // their house
  moor: "the Evermoors",                // the troll bog east of town
  crossroads: "the Hanging Tree",
  fp1: "Trouble on the Trail",          fp1Place: "the {home} Trail",
  fp2: "The {wizardFamilyOne} Incident", fp2Place: "{mansion} grounds",
  fp3: "Bog Trolls of {moor}",          fp3Place: "the edge of {moor}",
  fp4: "Night at {crossroads}",         fp4Place: "{crossroads} crossroads",
  fp5: "Wyrm's End",                    fp5Place: "the burnt hills north of {home}",
  // free-play bosses (a mid-boss and a big villain in each place)
  fpGoblin: "Grizzlenose, Goblin Boss",
  fpWolf: "Grimtooth the Wolf-Chief",
  fpCousin: "Cousin Bidderdoo (a minotaur, this week)",
  fpCousinShort: "Bidderdoo",
  fpGolem: "The {wizardFamilyOne} Flesh Golem",
  fpHag: "Old Mother Mudgut",
  fpBogKing: "The Bog King",
  fpHangman: "The Hangman",
  fpVampire: "The Vampire Lord",
  fpPriest: "High Priest of the Wyrm",
  fpDragon: "Scorchgullet the Red",

  // ==== Legends: rare companions who join your camp once found ====
  legends: "Legends of {home}",
  kaew: "Kaew",           kaewTitle: "Orc Barbarian",
  karna: "Karna",         karnaTitle: "Owlbear",
  glabbagool: "Glabbagool", glabbagoolTitle: "Sentient Gelatinous Cube",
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
