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

export const NAMES = {
  // ---- the campaign ----
  campaign: "The Lost Forge",

  // ---- people ----
  patron: "Brumli Stonebrand",          // dwarf prospector who hires the party
  patronShort: "Brumli",
  brother: "Durrik Stonebrand",         // his brother, held captive in the mine
  brotherShort: "Durrik",
  knight: "Ser Aldric Vane",            // knight travelling with the patron; joins the party in chapter 1
  knightShort: "Aldric",
  order: "the Wardens of the Silver Road", // the knight's order
  innkeeper: "Tobbin Meadhorn",         // keeps the inn in town
  farmer: "Wenna Haybright",            // townsfolk whose family was taken by the gang
  druid: "Fennel Greythorn",            // hermit druid who lives in the ruined village

  // ---- villains ----
  goblinLt: "Snagtooth",                // goblin lieutenant (chapter 1 forest boss)
  goblinTribe: "the Bloodfang goblins",
  bugbear: "Grukk",                     // bugbear in the goblin cave (chapter 1 boss)
  gang: "the Crimson Cloaks",           // bandit gang running the town
  gangCaptain: "Hollis Redd",           // gang captain (chapter 2 street boss)
  wizard: "Corwin Ashmoor",             // gang leader, a wizard (chapter 2 boss)
  wizardTitle: "the Ashen Staff",
  owlbearBoss: "Old Gnasher",           // wild owlbear on the road to the keep (chapter 3)
  goblinKing: "King Brakka",            // bugbear king of the goblins (chapter 3 boss)
  orcChief: "Ugrash Skullsplitter",     // orc war chief in the ruins (chapter 4)
  dragon: "Thornjaw the Green",         // green dragon in the ruined tower (chapter 4 boss)
  wraith: "Cinderskull",                // burning skull that guards the mine (chapter 5)
  villain: "Vexa Nightweb",             // the mastermind (chapter 5 final boss)
  villainTitle: "the Night Weaver",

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
};
