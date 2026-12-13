// Story campaigns: chapters made of scenes (cut scenes) and stages (fights), all written as data.
// Names come from names.js: write {key} in any text and it's filled in. {hero} is the party leader.
//
// A chapter is one run. It plays `intro`, then fights the stage it ends on. Each fighting stage has
// waves (one row per 30 seconds; the last row repeats), a boss that `ends` the stage, optional
// `events` (cut scenes partway through, which freeze the fight), and an `after` script. When the
// `after` script of a `final` stage finishes, the chapter is won.
//
// Script steps:
//   { stage: "key", at: [x, y] }      fade to a stage/scene, party standing at x,y
//   { title: ["small", "big"] }        a title card
//   { say: [who, "text"] }             dialogue; who = "hero", null (narrator) or a cast key
//   { walk: [x, y] }                   the party walks there (scene coordinates)
//   { npc: "key", at: [x, y] | near: [dx, dy], dir }   put a cast member in the scene; they walk in
//                                      from off screen unless it's the scene's opening (enter / from override)
//   { npcWalk: ["key", dx, dy] }       a cast member walks that far from where they stand
//   { remove: "key" }                  a cast member leaves
//   { join: "key", cls }               a cast member joins the party for the rest of the run
//   { banner: "text" }                 a banner over the fight
//   { wait: seconds }
//   { push: true }                     shove nearby monsters back (after a mid-fight scene)
//   { buff: "inspire", t: seconds }    the whole party attacks faster
import { NAMES } from "./names.js";

export const fill = (s, extra = {}) => String(s ?? "").replace(/\{(\w+)\}/g, (m, k) => extra[k] ?? NAMES[k] ?? m);
// For titles: "the Echoing Mine" -> "The Echoing Mine".
export const title = (s, extra) => { const t = fill(s, extra); return t.charAt(0).toUpperCase() + t.slice(1); };

const PINES = ["pine1", "pine2", "pine3", "pine4", "pine_small", "pine_tiny", "bush", "bush2", "sapling", "flowers2"];
const CAVE = ["rocks", "rock_big", "boulder", "rocks", "spikes"];
const TOWN = ["barrel", "crate", "hay", "sacks", "flowers1", "barrel", "lamp", "wheelbarrow", "bush"];
const ASH = ["dead_tree", "rocks", "rock_big", "dead_tree", "boulder", "log"];

// Folk you meet. `look` is a hero look (they can join the party); `cls` is their class if they do.
const CAST = {
  patron: { name: "{patron}", look: { build: "male", heritage: "dwarf", skin: "tan", eyes: "blue", hair: "hair_balding", hairColor: "ginger", beard: "beard_winter", outfit: "brown", cls: "fighter" } },
  brother: { name: "{brother}", cls: "fighter", look: { build: "male", heritage: "dwarf", skin: "peach", eyes: "brown", hair: "hair_braid", hairColor: "raven", beard: "beard_full", outfit: "slate", cls: "fighter" } },
  knight: { name: "{knight}", cls: "paladin", look: { build: "male", heritage: "human", skin: "peach", eyes: "gray", hair: "hair_plain", hairColor: "gray", beard: "beard_trimmed", outfit: "navy", cls: "paladin" } },
  innkeeper: { name: "{innkeeper}", look: { build: "male", heritage: "halfling", skin: "amber", eyes: "brown", hair: "hair_curly", hairColor: "chestnut", beard: "mustache", outfit: "white", cls: "monk" } },
  farmer: { name: "{farmer}", look: { build: "female", heritage: "human", skin: "tan", eyes: "green", hair: "hair_braid", hairColor: "blonde", beard: "none", outfit: "forest", cls: "monk" } },
  captive: { name: "The Haybright family", look: { build: "male", heritage: "human", skin: "tan", eyes: "brown", hair: "hair_messy", hairColor: "sandy", beard: "beard_medium", outfit: "tan", cls: "monk" } },
  druid: { name: "{druid}", look: { build: "male", heritage: "elf", skin: "light", eyes: "green", hair: "hair_long_messy", hairColor: "white", beard: "beard_winter", outfit: "forest", cls: "druid" } },
};

export const CAMPAIGNS = {
  lostforge: {
    id: "lostforge", name: "{campaign}", cast: CAST,
    blurb: "A dwarf hires you to haul his wagon to {town}. It goes wrong almost at once.",
    chapters: [
      // ------------------------------------------------------------------ 1
      {
        id: 1, name: "Ambush on the Road", diff: 1.0, spawn: 1.0,
        blurb: "Goblins hit {patronShort}'s wagon on {road}. Follow the tracks into {forest}.",
        intro: [
          { stage: "road", at: [-380, 8] },
          { title: ["Chapter 1", "Ambush on the Road"] },
          { say: [null, "{patron}, a dwarf with big plans and a bigger beard, hired you to haul a wagon of mining supplies to {town}. He rode on ahead with his old friend {knight}. \"See you there,\" he said. \"Don't be late.\""] },
          { walk: [-70, 8] },
          { say: ["hero", "That's {patronShort}'s horse cart. And those are a lot of goblin arrows."] },
          { walk: [-14, 40] },
          { say: ["hero", "His map case. Empty. Whatever he was carrying, somebody wanted it badly."] },
          { walk: [62, -34] },
          { say: ["hero", "Tracks. Goblins, a lot of them, dragging something heavy into the woods."] },
          { say: [null, "Two somethings, by the look of it. Two somethings that might still be breathing."] },
          { say: ["hero", "Right. Into the woods, then."] },
          { stage: "forest" },
          { banner: "🌲 {forest}: follow the tracks" },
        ],
        stages: {
          road: {
            place: "{road}", floor: "grass", road: { y: 0, w: 70 }, deco: PINES,
            props: [["cart", -40, -16, 1.1], ["arrows", -34, 4], ["arrows", -58, -10], ["mapcase", -14, 34], ["tracks", 40, -20], ["tracks", 70, -70], ["tracks", 100, -120], ["tracks", 126, -172]],
          },
          forest: {
            place: "{forest}", floor: "grass", ground: "saturate(0.85) brightness(0.78)", tint: "rgba(0,30,10,0.14)", deco: PINES, decoDensity: 0.6,
            waves: [[["goblin", 3]], [["goblin", 3], ["wolfb", 1]], [["goblin", 3], ["garcher", 1], ["wolfb", 2]], [["goblin", 2], ["garcher", 1], ["wolfb", 2], ["bear", 1]], [["goblin", 3], ["garcher", 2], ["wolfb", 2], ["bear", 1]], [["goblin", 3], ["garcher", 2], ["wolfb", 3], ["bear", 2]]],
            bosses: [{ at: 150, id: "snagtooth", escort: "goblin", n: 14, ends: true }],
            after: [
              { say: [null, "{goblinLt} hits the dirt, and a crude map falls out of his belt: a cave, marked with a skull. And a smiley face. Goblins."] },
              { stage: "mouth", at: [0, 230] },
              { walk: [0, 40] },
              { say: ["hero", "{lair}. It smells like wet dog and bad decisions."] },
              { say: [null, "A stream trickles out of the cave. From deep inside comes goblin laughter, and the sound of someone being very brave about being tied up."] },
              { stage: "cave" },
              { banner: "🕯️ {lair}" },
            ],
          },
          mouth: { place: "{lair}", floor: "dirt", deco: ["rocks", "rock_big", "bush", "pine4", "boulder"], props: [["cliff", -70, -40, 1.2], ["cave", 0, -30, 1.6], ["cliff", 70, -40, 1.2], ["stream", 0, -10]] },
          cave: {
            place: "{lair}", floor: "cave", dark: 0.72, deco: [...CAVE, "torch", "shroom"], decoDensity: 0.35,
            waves: [[["goblin", 3], ["rat", 1]], [["goblin", 3], ["wolfb", 1]], [["goblin", 3], ["wolfb", 2]], [["goblin", 3], ["wolfb", 2], ["bugbear", 1]], [["goblin", 3], ["garcher", 1], ["wolfb", 3], ["bugbear", 1]], [["goblin", 3], ["garcher", 2], ["wolfb", 3], ["bugbear", 2]]],
            bosses: [{ at: 150, id: "grukk", escort: "wolfb", n: 12, ends: true }],
            events: [{
              at: 90, steps: [
                { npc: "knight", near: [70, -30], dir: "left" },
                { say: ["knight", "Over here! Quickly, before the big one comes back!"] },
                { say: ["hero", "{knightShort}! Where's {patronShort}?"] },
                { say: ["knight", "Gone. They dragged him off to their king at {castle}, map and all. The goblins are working for someone they call {villainTitle}."] },
                { say: ["knight", "Cut me loose and hand me a sword. I owe these goblins a great deal of pain."] },
                { join: "knight" },
                { banner: "🛡️ {knight} joins the party!" },
                { push: true },
              ],
            }],
            final: true,
            after: [
              { say: ["knight", "That's {bugbear} done. {patronShort} isn't here, but I know where they've taken him."] },
              { say: ["hero", "{castle}?"] },
              { say: ["knight", "{castle}. Nobody finds it without a guide, though. Let's get the supplies to {town} first. Someone there will know the way."] },
              { say: [null, "You haul the wagon back onto the road and set out for {town}."] },
            ],
          },
        },
      },
      // ------------------------------------------------------------------ 2
      {
        id: 2, name: "Red Cloaks over {town}", diff: 1.3, spawn: 1.05,
        blurb: "{gang} have {town} by the throat. Their hideout is under {manor}.",
        intro: [
          { stage: "town", at: [-320, 8] },
          { npc: "innkeeper", at: [-10, -26], dir: "left" },
          { title: ["Chapter 2", "Red Cloaks over {town}"] },
          { say: [null, "{town} is a frontier town of crooked fences and stubborn people. Lately it's mostly a town of locked doors."] },
          { walk: [-60, 8] },
          { say: ["innkeeper", "Travellers! Welcome to {inn}. Come in, quick, and keep your voices down."] },
          { say: ["innkeeper", "{gang} run this town now. Thugs in red cloaks. They take what they like and hurt anyone who argues."] },
          { npc: "farmer", at: [60, 40], dir: "left" },
          { npcWalk: ["farmer", -60, -10] },
          { say: ["farmer", "They took my husband and my little ones! Dragged them up to the cellars under old {manor}!"] },
          { say: ["hero", "Where do we find these Cloaks?"] },
          { say: ["innkeeper", "Find them? Love, just step outside. They'll find you."] },
          { remove: "innkeeper" }, { remove: "farmer" },
          { banner: "🔴 Clear the streets of {town}" },
        ],
        stages: {
          town: {
            place: "{town}", floor: "grass", road: { y: 0, w: 76 }, deco: TOWN, decoDensity: 0.3,
            props: [["house", -260, -150, { w: 5, wallH: 3, style: "timber", sign: "inn" }], ["house", -60, -150, { w: 4, wallH: 3, style: "brick" }], ["house", 120, -150, { w: 5, wallH: 3, style: "stone", sign: "tools" }], ["well", 40, 90], ["stall", -160, 100], ["hay_stack", 200, 110]],
            waves: [[["bandit", 3], ["rat", 1]], [["bandit", 3], ["rat", 2]], [["bandit", 3], ["thug", 1]], [["bandit", 2], ["thug", 2]], [["bandit", 3], ["thug", 2], ["wolfb", 1]], [["bandit", 3], ["thug", 3]]],
            bosses: [{ at: 150, id: "redd", escort: "bandit", n: 16, ends: true }],
            after: [
              { say: [null, "{gangCaptain} drops his sword, and a key on a red ribbon. It fits the cellar door under {manor}."] },
              { stage: "cellar" },
              { banner: "🗝️ The cellars under {manor}" },
            ],
          },
          cellar: {
            place: "{manor}", floor: "stone", dark: 0.6, deco: ["crate", "barrel", "sacks", "rocks", "crate"], decoDensity: 0.3,
            waves: [[["bandit", 3], ["rat", 2]], [["bandit", 2], ["skeleton", 2]], [["thug", 2], ["skeleton", 2]], [["thug", 2], ["skeleton", 3], ["bandit", 1]], [["thug", 3], ["skeleton", 3]], [["thug", 3], ["skeleton", 3], ["zombie", 2]]],
            bosses: [{ at: 150, id: "ashmoor", escort: "skeleton", n: 14, ends: true }],
            events: [{
              at: 90, steps: [
                { npc: "captive", near: [-60, -40], dir: "right" },
                { say: ["captive", "You came for us? {farmer} sent you? Bless that stubborn woman."] },
                { say: ["hero", "Up the stairs and run home. Don't stop for anything."] },
                { say: ["captive", "Mind the wizard. He's been shouting at a letter all week."] },
                { npcWalk: ["captive", -220, -170] }, { remove: "captive" },
                { push: true },
              ],
            }],
            final: true,
            after: [
              { say: [null, "Among {wizard}'s papers is a letter, sealed with a little drawn spider."] },
              { say: [null, "\"Keep the dwarf's friends busy. {patronShort} is with {goblinKing} at {castle}. {forge} is nearly mine. — V.\""] },
              { say: ["hero", "V. {villainTitle}. And now we know where {castle} is."] },
            ],
          },
        },
      },
      // ------------------------------------------------------------------ 3
      {
        id: 3, name: "{castle}", diff: 1.6, spawn: 1.1,
        blurb: "Storm the goblin king's keep and get {patronShort} out alive.",
        intro: [
          { stage: "trail", at: [-260, 8] },
          { npc: "knight", at: [-200, 30], dir: "right" },
          { title: ["Chapter 3", "{castle}"] },
          { say: ["knight", "{castle} is two days north, up this old trail. The goblins have been using it for years."] },
          { say: ["knight", "I'm coming with you. {patronShort} would come for me. Grumbling, but he'd come."] },
          { join: "knight" },
          { banner: "🛡️ {knight} joins the party!" },
        ],
        stages: {
          trail: {
            place: "The north trail", floor: "grass", road: { y: 0, w: 60 }, ground: "saturate(0.8) brightness(0.85)", deco: [...PINES, "rocks", "boulder"], decoDensity: 0.45,
            waves: [[["goblin", 3], ["wolfb", 1]], [["goblin", 3], ["wolfb", 2]], [["hobgoblin", 2], ["goblin", 2], ["garcher", 1]], [["hobgoblin", 2], ["garcher", 2], ["wolfb", 2], ["bear", 1]], [["hobgoblin", 3], ["goblin", 2], ["bear", 1]], [["hobgoblin", 3], ["wolfb", 3], ["bear", 2]]],
            bosses: [{ at: 150, id: "gnasher", escort: "wolfb", n: 10, ends: true }],
            after: [
              { say: [null, "{owlbearBoss} gives one last furious HOO and lies still. Over the trees ahead rise the broken towers of {castle}, flying goblin flags. Upside down."] },
              { stage: "keep" },
              { banner: "🏰 Storm {castle}" },
            ],
          },
          keep: {
            place: "{castle}", floor: "stone", ground: "brightness(0.9)", deco: ["rocks", "rock_big", "barrel", "crate", "banner_red", "boulder"], decoDensity: 0.3,
            waves: [[["goblin", 3], ["hobgoblin", 1]], [["goblin", 2], ["garcher", 2], ["hobgoblin", 2]], [["hobgoblin", 3], ["bugbear", 1]], [["hobgoblin", 3], ["wolfb", 2], ["bugbear", 1]], [["hobgoblin", 3], ["bugbear", 2]], [["hobgoblin", 3], ["bugbear", 2], ["wolfb", 2]]],
            bosses: [{ at: 150, id: "brakka", escort: "hobgoblin", n: 16, ends: true }],
            events: [{
              at: 90, steps: [
                { npc: "patron", near: [70, -40], dir: "left" },
                { say: ["patron", "About time! I've been in this cell so long I've named the rats."] },
                { say: ["patron", "Listen. They took my map, and {villainTitle} has it now. She knows where {forge} is. My brother {brotherShort} is already out at the mine."] },
                { say: ["hero", "Can you fight?"] },
                { say: ["patron", "Can I fight? I'm a dwarf! ... No. They've broken my leg. But I can shout. GO ON, LADS! HIT THEM!"] },
                { buff: "inspire", t: 25 },
                { banner: "📣 {patronShort} cheers you on: everyone attacks faster!" },
                { push: true },
              ],
            }],
            final: true,
            after: [
              { say: ["patron", "{goblinKing}! Ha! Look at him. Serves him right."] },
              { say: ["patron", "Now. The mine is past the old ruins of {ruins}. If {villainTitle} gets {forge} burning again, nothing in these hills will be safe."] },
              { say: ["hero", "Then we'd better get there first."] },
            ],
          },
        },
      },
      // ------------------------------------------------------------------ 4
      {
        id: 4, name: "The Ashes of {ruins}", diff: 1.8, spawn: 1.15,
        blurb: "A war band in the ruins, and a green dragon in {tower}.",
        intro: [
          { stage: "ruins", at: [-300, 8] },
          { npc: "druid", at: [-10, -24], dir: "left" },
          { title: ["Chapter 4", "The Ashes of {ruins}"] },
          { say: [null, "{ruins} burned a hundred years ago. Nobody rebuilt it. Something in the ashes made sure of that."] },
          { walk: [-60, 8] },
          { say: ["druid", "Few come here who aren't lost. Or hunting. Which are you?"] },
          { say: ["hero", "We're looking for {mine}."] },
          { say: ["druid", "Then you'll have to go past {tower}. {dragon} nests there. And {orcChief}'s war band is camped in the ashes."] },
          { say: ["druid", "They've smelled you already, I'm afraid. Good luck."] },
          { remove: "druid" },
          { banner: "🔥 Survive {ruins}" },
        ],
        stages: {
          ruins: {
            place: "{ruins}", floor: "grass", ground: "sepia(0.6) saturate(0.5) brightness(0.62)", tint: "rgba(60,40,30,0.15)", deco: ASH, decoDensity: 0.4,
            props: [["house_ruin", -200, -140], ["house_ruin", 160, -170], ["house_ruin", 40, 170]],
            waves: [[["zombie", 3], ["orc", 1]], [["zombie", 2], ["orc", 2]], [["orc", 3], ["skeleton", 2]], [["orc", 3], ["wolfb", 2]], [["orc", 3], ["skeleton", 2], ["bugbear", 1]], [["orc", 4], ["wolfb", 2], ["bugbear", 2]]],
            bosses: [{ at: 150, id: "ugrash", escort: "orc", n: 16, ends: true }],
            after: [
              { say: [null, "The war band scatters. Beyond the ruins, a cracked tower leans over the hill, and from the top of it comes a long, low, unfriendly hiss."] },
              { stage: "tower" },
              { banner: "🐉 {tower}" },
            ],
          },
          tower: {
            place: "{tower}", floor: "stone", ground: "sepia(0.4) hue-rotate(40deg) saturate(0.6) brightness(0.7)", tint: "rgba(20,60,20,0.16)", deco: ["rocks", "rock_big", "boulder", "dead_tree"], decoDensity: 0.3,
            waves: [[["lizard", 2], ["orc", 2]], [["lizard", 3], ["orc", 2]], [["lizard", 3], ["wolfb", 2]], [["lizard", 3], ["orc", 2], ["bugbear", 1]], [["lizard", 3], ["orc", 3], ["troll", 1]], [["lizard", 4], ["orc", 3], ["troll", 1]]],
            bosses: [{ at: 150, id: "thornjaw", escort: "lizard", n: 14, ends: true }],
            final: true,
            after: [
              { say: [null, "{dragon} crashes down into the rubble, and does not get up."] },
              { say: [null, "In its hoard is an old dwarven map of the hills with the mine's door circled. Someone has drawn on top of it: little spiders, all along the tunnels."] },
              { say: ["hero", "She's already inside."] },
            ],
          },
        },
      },
      // ------------------------------------------------------------------ 5
      {
        id: 5, name: "{mine}", diff: 2.0, spawn: 1.2,
        blurb: "Find {brotherShort}. Stop {villainTitle} before {forge} wakes.",
        intro: [
          { stage: "mineMouth", at: [0, 240] },
          { npc: "patron", at: [50, 150], dir: "left" },
          { title: ["Chapter 5", "{mine}"] },
          { walk: [0, 140] },
          { say: ["patron", "There it is. {mine}. My great-great-great-grandfather worked {forge} in there, with wizards! Can you imagine?"] },
          { say: ["patron", "{brotherShort} went in a week ago and hasn't come out. Bring him back to me. And mind {villainTitle}."] },
          { say: ["hero", "We'll bring him back."] },
          { stage: "tunnels" },
          { banner: "⛏️ The tunnels of {mine}" },
        ],
        stages: {
          mineMouth: {
            place: "{mine}", floor: "mine", deco: ["rocks", "rock_big", "boulder", "pine4", "ore:iron"],
            props: [["rails", 0, 50, 700], ["cliff", -150, -50, 1.3], ["mineentrance", 0, -10], ["cliff", 150, -50, 1.3], ["torch", -62, 0], ["torch", 62, 0], ["minecart", 110, 54, "gold"], ["ore", -110, 30, "gold"], ["barrel", -175, 36]],
          },
          tunnels: {
            place: "{mine}", floor: "mine", dark: 0.72, tint: "rgba(40,20,10,0.12)", deco: ["beam", "torch", "ore:gold", "ore:iron", "ore:blue", "crystal", "shroom", "rocks", "barrel", "minecart:iron"], decoDensity: 0.42,
            props: [["rails", 0, 80, 900], ["minecart", -120, 86, "gold"], ["torch", -40, -50], ["beam", 60, -60]],
            waves: [[["zombie", 3], ["skeleton", 1]], [["skeleton", 3], ["zombie", 2]], [["skeleton", 3], ["drow", 1]], [["skeleton", 2], ["drow", 2], ["bugbear", 1]], [["skeleton", 3], ["drow", 2], ["bugbear", 1]], [["drow", 3], ["skeleton", 3], ["bugbear", 2]]],
            bosses: [{ at: 150, id: "cinderskull", escort: "skeleton", n: 14, ends: true }],
            events: [{
              at: 90, steps: [
                { npc: "brother", near: [-70, -36], dir: "right" },
                { say: ["brother", "Is that daylight on your boots? Gods, I'd forgotten what it smelled like."] },
                { say: ["hero", "{brotherShort}? {patronShort} sent us."] },
                { say: ["brother", "Course he did. She's at the forge, the spider woman. She's trying to wake it. Give me an axe, I know the way."] },
                { join: "brother" },
                { banner: "⛏️ {brother} joins the party!" },
                { push: true },
              ],
            }],
            after: [
              { say: [null, "The burning skull cracks and goes dark. Below, a green light pulses through the stone, slow, like a heartbeat."] },
              { stage: "forge" },
              { banner: "✨ {forge}" },
            ],
          },
          forge: {
            place: "{forge}", floor: "cave", dark: 0.55, tint: "rgba(30,120,60,0.14)", deco: ["rocks", "rock_big", "anvil", "crystal", "ore:blue", "torch", "beam", "shroom"], decoDensity: 0.34,
            props: [["forgeglow", 0, -160], ["lava", 0, 120, 700], ["lava", 0, -300, 500], ["torch", -90, -120], ["torch", 90, -120]],
            waves: [[["drow", 3], ["skeleton", 2]], [["drow", 3], ["skeleton", 2], ["bugbear", 1]], [["drow", 3], ["vspawn", 1], ["bugbear", 1]], [["drow", 3], ["vspawn", 2], ["bugbear", 2]], [["drow", 4], ["vspawn", 2], ["troll", 1]], [["drow", 4], ["vspawn", 3], ["troll", 1]]],
            bosses: [{ at: 150, id: "vexa", escort: "drow", n: 18, ends: true }],
            final: true,
            after: [
              { say: [null, "{villain} falls, and her webs come down with her. Deep in the hill, {forge} flickers once... and settles back to sleep."] },
              { say: ["hero", "Is it over?"] },
              { say: [null, "It is. The Stonebrands reopen {mine}, and your names are carved over its door. {town} throws a feast that lasts three days. {patronShort} cries. Nobody mentions it."] },
            ],
          },
        },
      },
    ],
  },
};

export const campaignOf = (id) => CAMPAIGNS[id] || CAMPAIGNS.lostforge;
export const chapterOfCampaign = (cid, n) => { const c = campaignOf(cid); return c.chapters.find((x) => x.id === n) || c.chapters[0]; };
// The monsters a chapter can field, so a run can load their sprites up front.
export function chapterMonsters(ch) {
  const out = new Set();
  for (const s of Object.values(ch.stages)) {
    for (const w of s.waves || []) for (const [id] of w) out.add(id);
    for (const b of s.bosses || []) { out.add(b.id); if (b.escort) out.add(b.escort); }
  }
  return out;
}
// Free play: Longsaddle without a clock. Its five places come round every 5 minutes, harder each time.
export const ENDLESS = { id: "longsaddle", name: "Longsaddle: Free Play", segment: 300, blurb: "No clock and no end: just you, the horde and the roads around Longsaddle. Each place gets its own bosses, and the night only gets worse. Survive as long as you can." };
