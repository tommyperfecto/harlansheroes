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
    id: "lostforge", name: "{campaign}", cast: CAST, tier: 1, pay: 1,
    // recommended guild power per chapter (progression.js powerScore)
    power: [0, 20, 45, 75, 110],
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

// ---------------------------------------------------------------------------------------------
// Campaign II (Tier I): a dragon cult raids a town, and the party follows the trail of its stolen
// hoard. Fashioned after the shape of a classic dragon-cult campaign; every name is original.
const SKY = ["rocks", "crystal", "boulder", "rock_big", "banner_red", "crystal"];
const CAST2 = {
  marshal: { name: "{marshal}", cls: "fighter", look: { build: "female", heritage: "human", skin: "tan", eyes: "brown", hair: "hair_ponytail", hairColor: "chestnut", beard: "none", outfit: "navy", cls: "fighter" } },
  monk: { name: "{monk}", cls: "monk", look: { build: "male", heritage: "human", skin: "bronze", eyes: "brown", hair: "hair_buzz", hairColor: "black", beard: "none", outfit: "orange", cls: "monk" } },
  townsfolk: { name: "Emberfall townsfolk", look: { build: "male", heritage: "halfling", skin: "light", eyes: "blue", hair: "hair_messy", hairColor: "sandy", beard: "none", outfit: "tan", cls: "bard" } },
  scout: { name: "A dwarf caravan scout", look: { build: "male", heritage: "dwarf", skin: "tan", eyes: "gray", hair: "hair_plain", hairColor: "gray", beard: "beard_full", outfit: "brown", cls: "ranger" } },
};
CAMPAIGNS.emberfall = {
  id: "emberfall", name: "{campaign2}", cast: CAST2, tier: 1, pay: 1.25,
  power: [25, 60, 100, 150, 210],
  blurb: "{town2} is burning, and a dragon is circling overhead. Follow the cult that did it all the way to the sky.",
  chapters: [
    // ------------------------------------------------------------------ 1
    {
      id: 1, name: "{town2} Burns", diff: 1.15, spawn: 1.05,
      blurb: "A blue dragon and a cult's raiders fall on {town2} by night. Hold the streets, then hold {keep2}.",
      intro: [
        { stage: "hill", at: [-300, 40] },
        { title: ["Chapter 1", "{town2} Burns"] },
        { say: [null, "You crest the last hill before {town2} at dusk, looking forward to a hot meal and a bed. The town is on fire. That's going to complicate things."] },
        { walk: [-60, 20] },
        { say: ["hero", "Something big just flew over the smoke. Something big and blue."] },
        { say: [null, "A dragon. And under it, filling the streets, a horde of kobolds and cultists in purple, looting everything that isn't nailed down and prying up the things that are."] },
        { say: ["hero", "Right. Down the hill. Quickly."] },
        { stage: "streets" },
        { banner: "🔥 Save the streets of {town2}" },
      ],
      stages: {
        hill: { place: "Above {town2}", floor: "grass", ground: "saturate(0.6) brightness(0.62)", tint: "rgba(80,20,10,0.22)", deco: ["flowers2", "bush", "rocks", "pine4", "sapling"], props: [["sign_post", -120, 30], ["flames", 160, -120], ["flames", 220, -60], ["flames", 120, -180]] },
        streets: {
          place: "{town2}", floor: "grass", road: { y: 0, w: 76 }, ground: "saturate(0.55) brightness(0.6)", tint: "rgba(110,30,10,0.2)", deco: ["flames", "barrel", "crate", "hay", "flames", "sacks", "rocks"], decoDensity: 0.3,
          props: [["house", -260, -150, { w: 5, wallH: 3, style: "timber" }], ["house", -40, -150, { w: 4, wallH: 3, style: "brick" }], ["house", 160, -150, { w: 5, wallH: 3, style: "stone" }], ["flames", -200, -90], ["flames", 40, -100], ["well", 40, 90], ["stall", -160, 100]],
          waves: [[["kobold", 4]], [["kobold", 4], ["kslinger", 1]], [["kobold", 3], ["kslinger", 2], ["cultist", 1]], [["kobold", 3], ["winged", 2], ["cultist", 2]], [["kobold", 3], ["winged", 2], ["cultist", 2], ["kslinger", 2]], [["kobold", 4], ["winged", 3], ["cultist", 3]]],
          bosses: [{ at: 150, id: "snarlscale", escort: "kobold", n: 18, ends: true }],
          events: [{
            at: 80, steps: [
              { npc: "townsfolk", near: [70, -30], dir: "left" },
              { say: ["townsfolk", "Heroes! The keep! Everyone who could run went to {keep2}, and the cult is going there next!"] },
              { say: ["hero", "Then that's where we're going. Get inside and bar the door."] },
              { npcWalk: ["townsfolk", 220, -120] }, { remove: "townsfolk" },
              { push: true },
            ],
          }],
          after: [
            { say: [null, "{koboldBoss} falls, and the kobolds scatter into the smoke, squealing. Up the hill, {keep2} is ringed with torches. Purple torches."] },
            { stage: "keep" },
            { banner: "🏰 Hold {keep2}" },
          ],
        },
        keep: {
          place: "{keep2}", floor: "stone", ground: "brightness(0.75)", tint: "rgba(90,30,20,0.18)", deco: ["rocks", "barrel", "crate", "banner_red", "flames", "rock_big"], decoDensity: 0.3,
          waves: [[["cultist", 3], ["kobold", 2]], [["cultist", 3], ["kslinger", 2]], [["cultist", 2], ["dragonclaw", 1], ["kobold", 3]], [["dragonclaw", 2], ["cultist", 3], ["winged", 2]], [["dragonclaw", 2], ["adept", 1], ["cultist", 3]], [["dragonclaw", 3], ["adept", 2], ["winged", 3]]],
          bosses: [{ at: 150, id: "cyrrak", escort: "dragonclaw", n: 12, ends: true }],
          events: [{
            at: 70, steps: [
              { npc: "marshal", near: [-70, -40], dir: "right" },
              { say: ["marshal", "You're no cultists. Good! {marshal}, and this is my keep, for as long as it's still standing."] },
              { say: ["marshal", "Their champion's out there. A half-dragon. He's sworn to burn us out unless we send someone to fight him."] },
              { say: ["hero", "We'll take that fight."] },
              { say: ["marshal", "Not alone, you won't. Shields up!"] },
              { join: "marshal" },
              { banner: "🛡️ {marshal} joins the party!" },
              { push: true },
            ],
          }],
          final: true,
          after: [
            { say: [null, "{champion} crashes to the flagstones. Overhead the blue dragon gives one long, furious screech and wheels away north, and the raiders follow it, dragging their loot."] },
            { say: ["marshal", "They didn't come here to kill us. They came for gold. Every coin in {town2}, packed onto carts."] },
            { say: ["hero", "Then we follow the carts."] },
          ],
        },
      },
    },
    // ------------------------------------------------------------------ 2
    {
      id: 2, name: "The Raiders' Trail", diff: 1.35, spawn: 1.1,
      blurb: "Track the raiders to their camp. Somewhere in it is a prisoner who knows what the cult is really after.",
      intro: [
        { stage: "trail", at: [-300, 8] },
        { title: ["Chapter 2", "The Raiders' Trail"] },
        { say: [null, "The raiders' trail is easy to follow. Nobody hides cart tracks that deep. Or the dropped coins. Or the kobold who fell asleep in a ditch."] },
        { say: ["hero", "They've left a rearguard. Here they come."] },
        { banner: "👣 Follow the raiders" },
      ],
      stages: {
        trail: {
          place: "The raiders' trail", floor: "grass", road: { y: 0, w: 56 }, ground: "saturate(0.8) brightness(0.8)", deco: [...PINES, "rocks"], decoDensity: 0.45,
          props: [["tracks", 40, -20], ["tracks", 70, -70], ["cart", -140, -40, 1.0]],
          waves: [[["kobold", 3], ["cultist", 1]], [["cultist", 3], ["kslinger", 2]], [["cultist", 3], ["dragonclaw", 1], ["wolfb", 2]], [["dragonclaw", 2], ["cultist", 2], ["wolfb", 2]], [["dragonclaw", 2], ["adept", 1], ["kobold", 3]], [["dragonclaw", 3], ["adept", 2], ["wolfb", 3]]],
          bosses: [{ at: 150, id: "kessa", escort: "dragonclaw", n: 12, ends: true }],
          after: [
            { say: [null, "{captain2} goes down. Past the trees, smoke rises from a hundred campfires: {camp2}, sprawled across the valley like a bad rash."] },
            { stage: "camp" },
            { banner: "⛺ {camp2}" },
          ],
        },
        camp: {
          place: "{camp2}", floor: "dirt", ground: "brightness(0.8)", deco: ["tent", "campfire", "crate", "barrel", "sacks", "woodpile", "tent_big"], decoDensity: 0.3,
          props: [["tent_big", -180, -140], ["tent", 120, -150], ["campfire", 0, -60], ["banner_red", -60, -130], ["banner_red", 60, -130]],
          waves: [[["cultist", 3], ["kobold", 2]], [["cultist", 3], ["drake", 1]], [["dragonclaw", 2], ["cultist", 2], ["drake", 1]], [["dragonclaw", 2], ["adept", 1], ["drake", 2]], [["dragonclaw", 3], ["adept", 2], ["drake", 2]], [["dragonclaw", 3], ["adept", 2], ["drake", 3], ["kobold", 2]]],
          bosses: [{ at: 150, id: "sparkmaw", escort: "drake", n: 8, ends: true }],
          events: [{
            at: 80, steps: [
              { npc: "monk", near: [80, -30], dir: "left" },
              { say: ["monk", "You're not cult! Wonderful! Cut these ropes, would you? {monk}. I was spying on them. Badly, as you can see."] },
              { say: ["monk", "Listen: the gold isn't the point. They're gathering a hoard for {queen}. They mean to pay her way into the world with it."] },
              { say: ["hero", "That sounds bad."] },
              { say: ["monk", "It's the worst thing I've ever heard, and I've heard my abbot sing. Let me fight with you."] },
              { join: "monk" },
              { banner: "👊 {monk} joins the party!" },
              { push: true },
            ],
          }],
          final: true,
          after: [
            { say: ["monk", "The carts left before you got here. But the eggs didn't. They keep dragon eggs in a cave up the valley: {hatchery}."] },
            { say: ["hero", "Dragon eggs. Of course they do."] },
          ],
        },
      },
    },
    // ------------------------------------------------------------------ 3
    {
      id: 3, name: "{hatchery}", diff: 1.6, spawn: 1.15,
      blurb: "A cave full of dragon eggs and the drakes that guard them, and the Purple Wyrmspeaker who rules it.",
      intro: [
        { stage: "cavemouth", at: [0, 230] },
        { npc: "monk", at: [60, 170], dir: "left" },
        { title: ["Chapter 3", "{hatchery}"] },
        { walk: [0, 120] },
        { say: ["monk", "{hatchery}. Warm air, the smell of sulfur, and somewhere inside, a nursery of tiny dragons. I hate everything about it."] },
        { say: ["monk", "Find the eggs and smash them, before they hatch into something that remembers you."] },
        { join: "monk" },
        { stage: "cave" },
        { banner: "🥚 Into {hatchery}" },
      ],
      stages: {
        cavemouth: { place: "{hatchery}", floor: "dirt", ground: "sepia(0.4) brightness(0.7)", deco: ["rocks", "rock_big", "dead_tree", "boulder"], props: [["cliff", -70, -40, 1.2], ["cave", 0, -30, 1.6], ["cliff", 70, -40, 1.2]] },
        cave: {
          place: "{hatchery}", floor: "cave", dark: 0.7, tint: "rgba(40,20,60,0.14)", deco: [...CAVE, "eggs:blue", "torch", "crystal"], decoDensity: 0.36,
          waves: [[["kobold", 4], ["kslinger", 1]], [["kobold", 3], ["winged", 2], ["drake", 1]], [["kobold", 3], ["drake", 2], ["cultist", 1]], [["drake", 2], ["winged", 3], ["cultist", 2]], [["drake", 3], ["kslinger", 2], ["adept", 1]], [["drake", 3], ["winged", 3], ["adept", 2]]],
          bosses: [{ at: 150, id: "hatchmother", escort: "drake", n: 8, ends: true }],
          after: [
            { say: [null, "The Hatchmother sinks down over her nest with a long hiss. Deeper in, a purple light flickers, and someone is chanting."] },
            { stage: "nest" },
            { banner: "💜 The Purple Wyrmspeaker" },
          ],
        },
        nest: {
          place: "{hatchery}", floor: "cave", dark: 0.6, tint: "rgba(90,30,140,0.16)", deco: ["eggs:purple", "eggs:blue", "crystal", "rocks", "torch", "shroom"], decoDensity: 0.34,
          props: [["eggs", 0, -120, "purple"], ["eggs", -40, -100, "blue"], ["eggs", 40, -100, "blue"]],
          waves: [[["cultist", 3], ["adept", 1]], [["cultist", 3], ["drake", 1], ["adept", 1]], [["dragonclaw", 2], ["adept", 2], ["drake", 1]], [["dragonclaw", 2], ["adept", 2], ["drake", 2]], [["dragonclaw", 3], ["adept", 2], ["scaled", 1]], [["dragonclaw", 3], ["adept", 3], ["scaled", 1], ["drake", 2]]],
          bosses: [{ at: 150, id: "morvanna", escort: "adept", n: 10, ends: true }],
          final: true,
          after: [
            { say: [null, "{purple} falls, and her chanting stops mid-word. The eggs go cold and quiet."] },
            { say: ["monk", "Her letters. 'The hoard goes north on {road2}. {white} waits at {lodge}.' Another wyrmspeaker."] },
            { say: ["hero", "How many of these wyrmspeakers are there?"] },
            { say: ["monk", "Five, I think. One for each of {queen}'s heads. She's very... thematic."] },
          ],
        },
      },
    },
    // ------------------------------------------------------------------ 4
    {
      id: 4, name: "The Long Road North", diff: 1.85, spawn: 1.2,
      blurb: "Catch the hoard caravan on {road2}, then corner the White Wyrmspeaker at {lodge}.",
      intro: [
        { stage: "coast", at: [-300, 8] },
        { title: ["Chapter 4", "The Long Road North"] },
        { say: [null, "You join a merchant caravan heading north up {road2}. Three of the wagons are much too heavy for what they say they're carrying."] },
        { npc: "scout", near: [80, -10], dir: "left" },
        { say: ["scout", "Lizardfolk in the reeds, a big war band. Somebody's paid them to hit us. Somebody who wants these wagons to 'go missing'."] },
        { say: ["hero", "Then we make sure they don't."] },
        { remove: "scout" },
        { banner: "🛒 Defend the caravan" },
      ],
      stages: {
        coast: {
          place: "{road2}", floor: "grass", road: { y: 0, w: 70 }, ground: "saturate(0.7) hue-rotate(-10deg) brightness(0.78)", tint: "rgba(20,40,60,0.12)", deco: ["cattail", "cattail2", "bush", "rocks", "lily", "pine4"], decoDensity: 0.4,
          props: [["wagon", -140, -40], ["cart", 120, -40, 1.0], ["barrel", -60, -50]],
          waves: [[["lizard", 2], ["cultist", 2]], [["lizard", 3], ["cultist", 2]], [["lizard", 3], ["dragonclaw", 1], ["kslinger", 2]], [["lizard", 3], ["dragonclaw", 2], ["adept", 1]], [["lizard", 4], ["dragonclaw", 2], ["troll", 1]], [["lizard", 4], ["dragonclaw", 3], ["adept", 2], ["troll", 1]]],
          bosses: [{ at: 150, id: "zerrik", escort: "lizard", n: 14, ends: true }],
          after: [
            { say: [null, "{lizardChief} falls. In his pack is a purse of cult gold and a map, with a lodge drawn in the snowy hills to the north."] },
            { stage: "lodge" },
            { banner: "❄️ {lodge}" },
          ],
        },
        lodge: {
          place: "{lodge}", floor: "grass", ground: "saturate(0.15) brightness(1.25)", tint: "rgba(180,210,255,0.14)", deco: ["pine1", "pine2", "pine_small", "rocks", "woodpile", "log"], decoDensity: 0.45,
          props: [["house", -120, -160, { w: 6, wallH: 3, style: "timber" }], ["woodpile", 120, -100], ["campfire", 40, -60]],
          waves: [[["cultist", 3], ["wdrake", 1]], [["cultist", 3], ["adept", 1], ["wdrake", 1]], [["dragonclaw", 2], ["adept", 2], ["wdrake", 1]], [["dragonclaw", 2], ["adept", 2], ["wdrake", 2]], [["dragonclaw", 3], ["scaled", 1], ["wdrake", 2]], [["dragonclaw", 3], ["adept", 2], ["scaled", 2], ["wdrake", 2]]],
          bosses: [{ at: 150, id: "sable", escort: "wdrake", n: 8, ends: true }],
          events: [{
            at: 80, steps: [
              { npc: "marshal", near: [-70, -30], dir: "right" },
              { say: ["marshal", "You didn't think I'd let you have all the fun? {town2} is safe. I came the rest of the way on a borrowed horse. The horse is not happy."] },
              { join: "marshal" },
              { banner: "🛡️ {marshal} rejoins the party!" },
              { push: true },
            ],
          }],
          final: true,
          after: [
            { say: [null, "{white} falls into the snow. Out over the hills, something huge is moving against the clouds: a castle, floating, and blue lightning crawling across its towers."] },
            { say: ["hero", "That's where the hoard went, isn't it?"] },
            { say: [null, "Yes. Yes, it is."] },
          ],
        },
      },
    },
    // ------------------------------------------------------------------ 5
    {
      id: 5, name: "Castle in the Clouds", diff: 2.2, spawn: 1.25,
      blurb: "Board {skycastle}, face {blueDragon}, and stop {black} before the hoard reaches {queen}.",
      intro: [
        { stage: "spire", at: [-260, 40] },
        { npc: "monk", at: [-200, 70], dir: "right" },
        { title: ["Chapter 5", "Castle in the Clouds"] },
        { say: [null, "Getting onto a flying castle turns out to involve a very long rope, a very short cloud, and screaming. But you're aboard."] },
        { say: ["monk", "The hoard is in the vault at the heart of {skycastle}. {black} is down there with it. Between us and him: the dragon."] },
        { say: ["hero", "Of course it is."] },
        { join: "monk" },
        { banner: "☁️ {skycastle}" },
      ],
      stages: {
        spire: {
          place: "{skycastle}", floor: "stone", ground: "saturate(0.3) brightness(1.15)", tint: "rgba(150,190,255,0.16)", deco: SKY, decoDensity: 0.26,
          waves: [[["cultist", 3], ["winged", 2]], [["dragonclaw", 2], ["winged", 2], ["adept", 1]], [["dragonclaw", 2], ["drake", 2], ["adept", 1]], [["dragonclaw", 3], ["scaled", 1], ["drake", 2]], [["dragonclaw", 3], ["scaled", 2], ["adept", 2]], [["scaled", 2], ["dragonclaw", 3], ["drake", 3], ["adept", 2]]],
          bosses: [{ at: 150, id: "stormtalon", escort: "drake", n: 8, ends: true }],
          after: [
            { say: [null, "{blueDragon} crashes into the castle wall hard enough to tilt the whole castle, and does not get up. Below your feet, the floor starts to lean."] },
            { say: ["monk", "The castle is falling! The vault! Quickly!"] },
            { stage: "vault" },
            { banner: "💰 The vault of {skycastle}" },
          ],
        },
        vault: {
          place: "The vault of {skycastle}", floor: "stone", dark: 0.45, tint: "rgba(60,80,30,0.14)", deco: ["ore:gold", "crate", "barrel", "ore:gold", "crystal", "eggs:black"], decoDensity: 0.32,
          props: [["ore", -60, -120, "gold"], ["ore", 60, -120, "gold"], ["ore", 0, -150, "gold"], ["minecart", -130, -60, "gold"]],
          waves: [[["dragonclaw", 3], ["adept", 2]], [["dragonclaw", 3], ["scaled", 1], ["adept", 2]], [["scaled", 2], ["dragonclaw", 2], ["drake", 2]], [["scaled", 2], ["adept", 3], ["drake", 2]], [["scaled", 3], ["dragonclaw", 3], ["adept", 2]], [["scaled", 3], ["dragonclaw", 3], ["drake", 3], ["adept", 3]]],
          bosses: [{ at: 150, id: "vorgath", escort: "scaled", n: 10, ends: true }],
          final: true,
          after: [
            { say: [null, "{black} falls on his own hoard. The castle groans, tips, and begins its long, slow slide out of the sky."] },
            { say: [null, "You ride it down into the sea off {city2}, clinging to a chest of gold the whole way. Most of the hoard sinks. Most of the gold in your chest does not."] },
            { say: ["monk", "{queen} won't get her hoard. Not this one. But there were five wyrmspeakers, and we've only met three."] },
            { say: ["hero", "Then this isn't over."] },
            { say: [null, "It isn't. But that's a story for heroes with a much bigger guild. (Tier II campaigns open when you finish a Tier I campaign.)"] },
          ],
        },
      },
    },
  ],
};
// Campaigns still being written, shown locked in the camp so you can see what's coming.
export const UPCOMING = [
  { tier: 2, name: "Crown of the Five Wyrms", blurb: "The cult's last wyrmspeakers race to open a door for {queen}. Dragons, armies and a war council. A Tier II campaign." },
  { tier: 3, name: "The Lightless Deep", blurb: "Captured, chained and dragged into the world below. Escape, if you can. No new guild should try this. A Tier III campaign." },
].map((c) => ({ ...c, blurb: fill(c.blurb) }));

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
