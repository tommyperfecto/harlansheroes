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
import { NAMES, fillNames } from "./names.js";

export const fill = (s, extra = {}) => fillNames(s, extra);
// For titles: "the Echoing Mine" -> "The Echoing Mine".
export const title = (s, extra) => { const t = fill(s, extra); return t.charAt(0).toUpperCase() + t.slice(1); };
// For prose: every sentence starts with a capital, even when it starts with a name like "the Scarlet Conclave".
export const prose = (s, extra) => fill(s, extra).replace(/(^|[.!?]["”]?\s+)(\p{Ll})/gu, (m, a, c) => a + c.toUpperCase());
// Where a boss is fought: its campaign and chapter.
export function bossWhere(id) {
  for (const c of Object.values(CAMPAIGNS)) for (const ch of c.chapters) for (const st of Object.values(ch.stages)) if ((st.bosses || []).some((b) => b.id === id)) return { cid: c.id, ch: ch.id };
  return null;
}
// The cast members a chapter brings on stage (anyone who appears, speaks or joins).
export function chapterCast(ch) {
  const out = new Set(), scan = (steps) => { for (const st of steps || []) for (const k of ["npc", "join"]) if (st[k]) out.add(st[k]); for (const st of steps || []) if (st.say && st.say[0] && st.say[0] !== "hero") out.add(st.say[0]); };
  scan(ch.intro);
  for (const s of Object.values(ch.stages)) { scan(s.after); for (const e of s.events || []) scan(e.steps); }
  return [...out];
}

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
  captive: { name: "{Captives}", look: { build: "male", heritage: "human", skin: "tan", eyes: "brown", hair: "hair_messy", hairColor: "sandy", beard: "beard_medium", outfit: "tan", cls: "monk" } },
  druid: { name: "{druid}", look: { build: "male", heritage: "elf", skin: "light", eyes: "green", hair: "hair_long_messy", hairColor: "white", beard: "beard_winter", outfit: "forest", cls: "druid" } },
};

export const CAMPAIGNS = {
  lostforge: {
    id: "lostforge", name: "{campaign}", cast: CAST, tier: 1, pay: 1,
    // recommended guild power per chapter (progression.js powerScore)
    power: [0, 20, 45, 75, 110],
    blurb: "{campaignBlurb}",
    chapters: [
      // ------------------------------------------------------------------ 1
      {
        id: 1, name: "{lf1}", diff: 1.0, spawn: 1.0,
        blurb: "{lf1Blurb}",
        intro: [
          { stage: "road", at: [-380, 8] },
          { title: ["Chapter 1", "{lf1}"] },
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
                { say: ["knight", "Over here! Cut me loose and hand me a sword. I'll explain once these goblins are sorry!"] },
                { join: "knight" },
                { banner: "🛡️ {knight} joins the party!" },
                { push: true },
              ],
            }],
            final: true,
            after: [
              { say: ["knight", "That's {bugbear} done. Now, {patronShort}: they dragged him off to their king at {castle}, map and all."] },
              { say: ["knight", "The goblins aren't working for themselves, either. They take orders from someone they call {villainTitle}. Whoever that is wants {patronShort}'s map very badly."] },
              { say: ["hero", "Then we go to {castle}."] },
              { say: ["knight", "Nobody finds {castle} without a guide, though. Let's get the supplies to {town} first. Someone there will know the way."] },
              { say: [null, "You haul the wagon back onto the road and set out for {town}."] },
            ],
          },
        },
      },
      // ------------------------------------------------------------------ 2
      {
        id: 2, name: "{lf2}", diff: 1.3, spawn: 1.05,
        blurb: "{lf2Blurb}",
        intro: [
          { stage: "town", at: [-320, 8] },
          { npc: "innkeeper", at: [-10, -26], dir: "left" },
          { title: ["Chapter 2", "{lf2}"] },
          { say: [null, "{town} is a frontier town of crooked fences and stubborn people. Lately it's mostly a town of locked doors."] },
          { walk: [-60, 8] },
          { say: ["innkeeper", "Travellers! Welcome to {inn}, I'm the innkeeper here. Come in, quick, and keep your voices down."] },
          { say: ["innkeeper", "{gang} run this town now. Thugs in red cloaks. They take what they like and hurt anyone who argues."] },
          { npc: "farmer", at: [60, 40], dir: "left" },
          { npcWalk: ["farmer", -60, -10] },
          { say: ["farmer", "They took my husband and my little ones! Dragged them up to the cellars under old {manor}!"] },
          { say: ["hero", "Where do we find these {gangShort}?"] },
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
        id: 3, name: "{lf3}", diff: 1.6, spawn: 1.1,
        blurb: "{lf3Blurb}",
        intro: [
          { stage: "trail", at: [-260, 8] },
          { npc: "knight", at: [-200, 30], dir: "right" },
          { title: ["Chapter 3", "{lf3}"] },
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
              { say: ["patron", "Now listen. They took my map, and {villainTitle} has it. It shows the way to {mine}, and to {forge}, a magic forge my ancestors built. And my brother {brotherShort} is already out there."] },
              { say: ["patron", "Now. The mine is past the old ruins of {ruins}. If {villainTitle} gets {forge} burning again, nothing in these hills will be safe."] },
              { say: ["hero", "Then we'd better get there first."] },
            ],
          },
        },
      },
      // ------------------------------------------------------------------ 4
      {
        id: 4, name: "{lf4}", diff: 1.8, spawn: 1.15,
        blurb: "{lf4Blurb}",
        intro: [
          { stage: "ruins", at: [-300, 8] },
          { npc: "druid", at: [-10, -24], dir: "left" },
          { title: ["Chapter 4", "{lf4}"] },
          { say: [null, "{ruins} burned a hundred years ago. Nobody rebuilt it. Something in the ashes made sure of that."] },
          { walk: [-60, 8] },
          { say: ["druid", "Few come here who aren't lost. Or hunting. I'm {druid}; these ruins are my home. Which are you?"] },
          { say: ["hero", "We're looking for {mine}."] },
          { say: ["druid", "Then you'll have to go past {tower}. A green dragon, {dragon}, nests there. And an orc war band is camped in the ashes."] },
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
        id: 5, name: "{lf5}", diff: 2.0, spawn: 1.2,
        blurb: "{lf5Blurb}",
        intro: [
          { stage: "mineMouth", at: [0, 240] },
          { npc: "patron", at: [50, 150], dir: "left" },
          { title: ["Chapter 5", "{lf5}"] },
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
              { say: [null, "It is. {PatronFamily} reopen {mine}, and your names are carved over its door. {town} throws a feast that lasts three days. {patronShort} cries. Nobody mentions it."] },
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
  townsfolk: { name: "{townsfolk2}", look: { build: "male", heritage: "halfling", skin: "light", eyes: "blue", hair: "hair_messy", hairColor: "sandy", beard: "none", outfit: "tan", cls: "bard" } },
  scout: { name: "A dwarf caravan scout", look: { build: "male", heritage: "dwarf", skin: "tan", eyes: "gray", hair: "hair_plain", hairColor: "gray", beard: "beard_full", outfit: "brown", cls: "ranger" } },
};
CAMPAIGNS.emberfall = {
  id: "emberfall", name: "{campaign2}", cast: CAST2, tier: 1, pay: 1.25,
  power: [25, 60, 100, 150, 210],
  blurb: "{campaign2Blurb}",
  chapters: [
    // ------------------------------------------------------------------ 1
    {
      id: 1, name: "{ef1}", diff: 1.15, spawn: 1.05,
      blurb: "{ef1Blurb}",
      intro: [
        { stage: "hill", at: [-300, 40] },
        { title: ["Chapter 1", "{ef1}"] },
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
      id: 2, name: "{ef2}", diff: 1.35, spawn: 1.1,
      blurb: "{ef2Blurb}",
      intro: [
        { stage: "trail", at: [-300, 8] },
        { title: ["Chapter 2", "{ef2}"] },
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
              { say: ["monk", "You're not cult! Wonderful! Cut these ropes, would you? {monk}. I was spying on them. Badly, as you can see. Let me fight, and I'll tell you everything after."] },
              { join: "monk" },
              { banner: "👊 {monk} joins the party!" },
              { push: true },
            ],
          }],
          final: true,
          after: [
            { say: ["monk", "Now, what I learned. The gold isn't the point. {cult} worships {queen}, a dragon goddess with five heads, locked out of our world. They're building her a hoard to pay her way back in."] },
            { say: ["hero", "That sounds bad."] },
            { say: ["monk", "It's the worst thing I've ever heard, and I've heard my abbot sing. The cult has five leaders, the {speakers}, one for each of her heads. Stop them and we stop her."] },
            { say: ["monk", "The carts left before you got here. But the eggs didn't. They keep dragon eggs in a cave up the valley: {hatchery}."] },
            { say: ["hero", "Dragon eggs. Of course they do."] },
          ],
        },
      },
    },
    // ------------------------------------------------------------------ 3
    {
      id: 3, name: "{ef3}", diff: 1.6, spawn: 1.15,
      blurb: "{ef3Blurb}",
      intro: [
        { stage: "cavemouth", at: [0, 230] },
        { npc: "monk", at: [60, 170], dir: "left" },
        { title: ["Chapter 3", "{ef3}"] },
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
            { say: [null, "{Hatchmother} sinks down over her nest with a long hiss. Deeper in, a purple light flickers, and someone is chanting."] },
            { stage: "nest" },
            { banner: "💜 {PurpleTitle}" },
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
            { say: ["monk", "Her letters. 'The hoard goes north on {road2}. {white} waits at {lodge}.' {White} is {whiteTitle}: one of the five {speakers}."] },
            { say: ["hero", "How many of these {speakers} are there?"] },
            { say: ["monk", "Five, one for each of {queen}'s heads: white, black, blue, green and red. She's very... thematic."] },
          ],
        },
      },
    },
    // ------------------------------------------------------------------ 4
    {
      id: 4, name: "{ef4}", diff: 1.85, spawn: 1.2,
      blurb: "{ef4Blurb}",
      intro: [
        { stage: "coast", at: [-300, 8] },
        { title: ["Chapter 4", "{ef4}"] },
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
      id: 5, name: "{ef5}", diff: 2.2, spawn: 1.25,
      blurb: "{ef5Blurb}",
      intro: [
        { stage: "spire", at: [-260, 40] },
        { npc: "monk", at: [-200, 70], dir: "right" },
        { title: ["Chapter 5", "{ef5}"] },
        { say: [null, "Getting onto a flying castle turns out to involve a very long rope, a very short cloud, and screaming. But you're aboard."] },
        { say: ["monk", "The hoard is in the vault at the heart of {skycastle}. {black}, {blackTitle}, is down there with it. Between us and him: the dragon."] },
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
            { say: ["monk", "{Queen} won't get her hoard. Not this one. But there were five {speakers}, and we've only stopped two."] },
            { say: ["hero", "Then this isn't over."] },
            { say: [null, "It isn't. But that's a story for heroes with a much bigger guild. (Tier II campaigns open when you finish a Tier I campaign.)"] },
          ],
        },
      },
    },
  ],
};
// ======================================================================== Tier II
// The cult's last war: three wyrmspeakers left, a war council, and the door to the queen.
const SNOW = ["rocks", "rock_big", "boulder", "crystal", "rocks", "pine_small"];
const SAND = ["rocks", "rock_big", "boulder", "dead_tree", "spikes"];
const CAST3 = {
  envoy: { name: "{envoy}", cls: "paladin", look: { build: "female", heritage: "half_elf", skin: "peach", eyes: "gray", hair: "hair_braid", hairColor: "platinum", beard: "none", outfit: "navy", cls: "paladin" } },
  monk: CAST2.monk,
  marshal: CAST2.marshal,
  redEnvoy: { name: "{redEnvoy}", cls: "wizard", look: { build: "male", heritage: "human", skin: "light", eyes: "brown", hair: "hair_buzz", hairColor: "black", beard: "beard_trimmed", outfit: "red", cls: "wizard" } },
  silver: { name: "{silverDragon}", cls: "cleric", look: { build: "female", heritage: "elf", skin: "light", eyes: "blue", hair: "hair_xlong", hairColor: "silver", beard: "none", outfit: "white", cls: "cleric" } },
};
CAMPAIGNS.fivewyrms = {
  id: "fivewyrms", name: "{campaign3}", cast: CAST3, tier: 2, pay: 1.6,
  power: [240, 300, 370, 450, 540],
  blurb: "{campaign3Blurb}",
  chapters: [
    // ------------------------------------------------------------------ 1
    {
      id: 1, name: "{cw1}", diff: 2.45, spawn: 1.28,
      blurb: "{cw1Blurb}",
      intro: [
        { stage: "gate3", at: [-300, 20] },
        { npc: "monk", at: [-120, 10], dir: "left" },
        { title: ["Chapter 1", "{cw1}"] },
        { walk: [-170, 20] },
        { say: ["monk", "You came! Good. {city3} has called every free city to one table: {hall3}, tomorrow at dawn. A war council against {cult}."] },
        { say: ["monk", "{envoy} leads it. She's asked for you by name. Mostly because of the flying castle. People talk."] },
        { say: ["hero", "And the cult knows about this council?"] },
        { say: ["monk", "The cult knows everything. Which is why I'd keep your hand near your sword tonight."] },
        { join: "monk" },
        { stage: "streets3" },
        { banner: "🗡️ Knives in the dark" },
      ],
      stages: {
        gate3: { place: "The gates of {city3}", floor: "stone", ground: "brightness(0.8)", deco: ["barrel", "crate", "lamp", "sacks", "banner_red"], decoDensity: 0.22, props: [["house", -260, -160, { w: 5, wallH: 4, style: "stone" }], ["house", 120, -160, { w: 6, wallH: 4, style: "stone" }], ["lamp", -40, -60], ["fountain", 60, 70]] },
        streets3: {
          place: "{city3} by night", floor: "stone", road: { y: 0, w: 70 }, ground: "brightness(0.55)", tint: "rgba(20,20,60,0.22)", deco: ["barrel", "crate", "lamp", "sacks", "well", "stall"], decoDensity: 0.26,
          props: [["house", -280, -160, { w: 5, wallH: 4, style: "timber" }], ["house", -40, -160, { w: 4, wallH: 4, style: "brick" }], ["house", 170, -160, { w: 5, wallH: 4, style: "stone" }], ["lamp", -120, -70], ["lamp", 100, -70]],
          waves: [[["assassin", 2], ["cultist", 3]], [["assassin", 3], ["cultist", 2], ["kslinger", 2]], [["assassin", 3], ["dragonclaw", 2], ["adept", 1]], [["assassin", 4], ["dragonclaw", 2], ["adept", 2]], [["assassin", 4], ["scaled", 1], ["adept", 2]], [["assassin", 5], ["dragonclaw", 3], ["scaled", 1], ["adept", 2]]],
          bosses: [{ at: 150, id: "quill", escort: "assassin", n: 14, ends: true }],
          events: [{
            at: 75, steps: [
              { npc: "envoy", near: [80, -30], dir: "left" },
              { say: ["envoy", "Six of them came for me in my own bedroom. Five of them are still there. {envoy}, and I'm guessing you're the heroes I sent for."] },
              { say: ["hero", "You guessed right. Can you fight?"] },
              { say: ["envoy", "I chair a council of forty quarrelling lords. I can do anything."] },
              { join: "envoy" },
              { banner: "🛡️ {envoy} joins the party!" },
              { push: true },
            ],
          }],
          after: [
            { say: [null, "{assassin} drops her blade. With her last breath she laughs: \"You think we came for her? Look at the harbor.\""] },
            { say: ["envoy", "{hall3}! The delegates are sleeping there. Run!"] },
            { stage: "hall3" },
            { banner: "🏛️ Hold {hall3}" },
          ],
        },
        hall3: {
          place: "{hall3}", floor: "stone", ground: "brightness(0.85)", tint: "rgba(120,40,20,0.12)", deco: ["banner_red", "barrel", "crate", "flames", "rocks"], decoDensity: 0.24,
          props: [["house", -120, -190, { w: 9, wallH: 5, style: "stone" }], ["banner_red", -180, -90], ["banner_red", 180, -90], ["flames", -60, -80], ["flames", 80, -90]],
          waves: [[["dragonclaw", 3], ["cultist", 2]], [["dragonclaw", 3], ["rdrake", 1], ["adept", 1]], [["scaled", 1], ["dragonclaw", 3], ["rdrake", 1]], [["scaled", 2], ["dragonclaw", 2], ["rdrake", 2], ["adept", 1]], [["scaled", 2], ["dragonclaw", 3], ["rdrake", 2], ["adept", 2]], [["scaled", 3], ["dragonclaw", 3], ["rdrake", 2], ["adept", 2]]],
          bosses: [{ at: 150, id: "ashka", escort: "scaled", n: 10, ends: true }],
          final: true,
          after: [
            { say: [null, "{brute} crashes down on the council's own table, which, to be fair, was never going to survive the meeting anyway."] },
            { say: ["envoy", "At dawn the council sits, in a hall with no roof. Fitting. Now, what do we know?"] },
            { say: ["monk", "Remember: five {speakers}, one for each head of {queen}. We stopped white and black. Three are left: blue, green and red. {redShort}, {redTitle}, leads them all."] },
            { say: ["monk", "And they have allies. The worst is {whiteWyrm}, the oldest white dragon in the north."] },
            { say: ["hero", "Then we start with the dragon."] },
            { say: ["envoy", "Of course you do."] },
          ],
        },
      },
    },
    // ------------------------------------------------------------------ 2
    {
      id: 2, name: "{cw2}", diff: 2.7, spawn: 1.3,
      blurb: "{cw2Blurb}",
      intro: [
        { stage: "floe", at: [-300, 30] },
        { npc: "marshal", at: [-230, 60], dir: "right" },
        { title: ["Chapter 2", "{cw2}"] },
        { say: [null, "Three days north by ship, the sea turns to slush, then to ice. Then a mountain of it rises out of the fog: {berg}, drifting, with towers carved into its sides."] },
        { say: ["marshal", "{marshal}, reporting for frostbite. The council sent me with the boat. The boat has left. It said it'd be back. I didn't believe it."] },
        { say: ["hero", "Something's coming across the ice."] },
        { say: ["marshal", "Wolves. White ones. And something behind them that's much, much bigger."] },
        { join: "marshal" },
        { banner: "🧊 {berg}" },
      ],
      stages: {
        floe: {
          place: "{berg}", floor: "grass", ground: "saturate(0.1) brightness(1.35)", tint: "rgba(190,220,255,0.18)", deco: SNOW, decoDensity: 0.3,
          props: [["cliff", -200, -150, 1.4], ["cliff", 180, -160, 1.2], ["rowboat", -260, 110], ["crystal", 40, -120]],
          waves: [[["wwolf", 3], ["cultist", 2]], [["wwolf", 3], ["wdrake", 1], ["cultist", 2]], [["wwolf", 3], ["ftroll", 1], ["adept", 1]], [["wwolf", 4], ["ftroll", 1], ["wdrake", 2]], [["wwolf", 4], ["ftroll", 2], ["wdrake", 2], ["adept", 1]], [["wwolf", 5], ["ftroll", 2], ["wdrake", 2], ["scaled", 1]]],
          bosses: [{ at: 150, id: "hrimgar", escort: "wwolf", n: 14, ends: true }],
          after: [
            { say: [null, "{frostJarl} topples like a felled tree, and the ice under him cracks clean through. Below: a blue-lit tunnel, sloping down into the heart of {berg}."] },
            { say: [null, "From somewhere deep inside comes a sound like a glacier yawning."] },
            { say: ["marshal", "That was a snore. Please tell me that was a snore."] },
            { stage: "lair" },
            { banner: "❄️ The lair of {whiteWyrm}" },
          ],
        },
        lair: {
          place: "The heart of {berg}", floor: "cave", dark: 0.4, ground: "saturate(0.2) brightness(1.3)", tint: "rgba(150,200,255,0.2)", deco: ["crystal", "rocks", "crystal", "boulder", "ore:iron"], decoDensity: 0.34,
          waves: [[["wdrake", 2], ["cultist", 3]], [["wdrake", 2], ["ftroll", 1], ["adept", 1]], [["wdrake", 3], ["scaled", 1], ["ftroll", 1]], [["wdrake", 3], ["scaled", 1], ["wwolf", 3]], [["wdrake", 3], ["scaled", 2], ["ftroll", 1], ["adept", 2]], [["wdrake", 4], ["scaled", 2], ["ftroll", 2], ["wwolf", 3]]],
          bosses: [{ at: 150, id: "rimefang", escort: "wdrake", n: 8, ends: true }],
          events: [{
            at: 90, steps: [
              { say: [null, "The ice walls groan. Something vast shifts in the dark ahead. A pale eye, the size of a cart wheel, slides open."] },
              { say: ["hero", "Not a snore, then."] },
              { push: true },
            ],
          }],
          final: true,
          after: [
            { say: [null, "{whiteWyrm} falls with a sound like an avalanche, and the whole iceberg rolls in the water. In her hoard you find a letter sealed with a red claw."] },
            { say: ["marshal", "'The Conclave will deal. Meet their envoy at the edge of {waste}.' Signed, {blue}. That's {blueTitle}."] },
            { say: ["monk", "{redOrder} are red-robed wizards from the east. They serve nobody but themselves."] },
            { say: ["hero", "So the cult is buying wizards now. Let's see if we can outbid them."] },
          ],
        },
      },
    },
    // ------------------------------------------------------------------ 3
    {
      id: 3, name: "{cw3}", diff: 2.95, spawn: 1.32,
      blurb: "{cw3Blurb}",
      intro: [
        { stage: "camp3", at: [-280, 20] },
        { npc: "redEnvoy", at: [-60, -10], dir: "left" },
        { title: ["Chapter 3", "{cw3}"] },
        { say: [null, "At the edge of {waste} the sand has melted into glass, long ago, and the sun bounces off it from every side. A man in red robes waits under a striped awning, drinking something cold."] },
        { walk: [-140, 20] },
        { say: ["redEnvoy", "{redEnvoy}, of {redOrder}. The cult offered us gold. You, I hope, will offer us something better: the cult gone, and no dragon goddess eating my library."] },
        { say: ["redEnvoy", "{blue} is digging into the tomb of {tombHero}. There's a relic in there she wants very badly. I'll take you in. Afterwards, we'll discuss my fee."] },
        { say: ["hero", "We'll discuss it now."] },
        { say: ["redEnvoy", "Afterwards. The dead are already awake."] },
        { join: "redEnvoy" },
        { stage: "dunes" },
        { banner: "🏜️ {waste}" },
      ],
      stages: {
        camp3: { place: "The edge of {waste}", floor: "dirt", ground: "sepia(0.6) saturate(1.3) brightness(1.15)", tint: "rgba(255,200,120,0.12)", deco: SAND, decoDensity: 0.22, props: [["tent", -40, -80], ["campfire", 30, -40], ["crate", -90, -60]] },
        dunes: {
          place: "{waste}", floor: "dirt", ground: "sepia(0.6) saturate(1.3) brightness(1.15)", tint: "rgba(255,200,120,0.14)", deco: SAND, decoDensity: 0.3,
          props: [["cliff", -180, -160, 1.3], ["cliff", 200, -150, 1.1], ["boulder", 40, -110]],
          waves: [[["skeleton", 4], ["mummy", 1]], [["skeleton", 3], ["mummy", 2], ["sadept", 1]], [["mummy", 3], ["skeleton", 3], ["sadept", 1]], [["mummy", 3], ["sadept", 2], ["dragonclaw", 2]], [["mummy", 4], ["sadept", 2], ["dragonclaw", 2], ["skeleton", 3]], [["mummy", 4], ["sadept", 3], ["scaled", 1], ["skeleton", 4]]],
          bosses: [{ at: 150, id: "sandking", escort: "mummy", n: 12, ends: true }],
          after: [
            { say: [null, "{tombKing} crumbles back into the sand he came from. Behind him, a stone door stands open, and blue light crackles somewhere inside."] },
            { say: ["redEnvoy", "She's already in. Hurry, before she finds what she's looking for. Or worse, before she finds it and I don't."] },
            { stage: "tomb" },
            { banner: "⚡ The tomb of {tombHero}" },
          ],
        },
        tomb: {
          place: "The tomb of {tombHero}", floor: "cave", dark: 0.6, ground: "sepia(0.5) brightness(0.9)", tint: "rgba(60,90,160,0.16)", deco: ["torch", "ore:gold", "rocks", "crystal", "spikes"], decoDensity: 0.32,
          props: [["ore", -60, -130, "gold"], ["ore", 70, -130, "gold"], ["torch", -120, -100], ["torch", 120, -100]],
          waves: [[["mummy", 3], ["sadept", 2]], [["mummy", 3], ["drake", 1], ["sadept", 2]], [["dragonclaw", 2], ["sadept", 2], ["drake", 2]], [["scaled", 1], ["sadept", 3], ["drake", 2], ["mummy", 2]], [["scaled", 2], ["sadept", 3], ["drake", 2], ["mummy", 3]], [["scaled", 2], ["sadept", 3], ["drake", 3], ["dragonclaw", 3]]],
          bosses: [{ at: 150, id: "galvessa", escort: "drake", n: 8, ends: true }],
          final: true,
          after: [
            { say: [null, "{blue} falls across the hero's coffin. Clutched in her hand is a horn of black dragon bone, carved with five heads."] },
            { say: ["redEnvoy", "A summoning horn. One blast and every chromatic dragon for a hundred miles comes running. I'll take that, for my fee."] },
            { say: ["hero", "No, you won't."] },
            { say: ["redEnvoy", "No. I suppose I won't. Keep it, then. {redOrder} will remember who did the work today. Good luck, heroes. You'll need a great deal of it."] },
            { remove: "redEnvoy" },
            { say: [null, "The horn hums in your pack all the way home, as if it's listening."] },
          ],
        },
      },
    },
    // ------------------------------------------------------------------ 4
    {
      id: 4, name: "{cw4}", diff: 3.25, spawn: 1.35,
      blurb: "{cw4Blurb}",
      intro: [
        { stage: "mistwood", at: [-300, 20] },
        { npc: "envoy", at: [-230, 50], dir: "right" },
        { title: ["Chapter 4", "{cw4}"] },
        { say: ["envoy", "The council has armies. What it hasn't got is dragons. The metallic dragons have stayed out of every war for a thousand years."] },
        { say: ["envoy", "But one of them, {silverDragon}, went into {mistwood} to see what the cult was doing to it. She hasn't come back."] },
        { say: [null, "Ahead, the trees are grey and dripping. The mist smells of something that would very much like you to stop breathing."] },
        { join: "envoy" },
        { banner: "🌫️ {mistwood}" },
      ],
      stages: {
        mistwood: {
          place: "{mistwood}", floor: "grass", ground: "saturate(0.5) hue-rotate(20deg) brightness(0.62)", tint: "rgba(80,140,60,0.22)", dark: 0.25, deco: ["pine1", "pine2", "dead_tree", "pine_big", "bush2", "shroom", "log"], decoDensity: 0.5,
          waves: [[["gadept", 2], ["wolfb", 3], ["cultist", 2]], [["gadept", 2], ["gdrake", 1], ["wolfb", 3]], [["gadept", 3], ["gdrake", 2], ["dragonclaw", 2]], [["gadept", 3], ["gdrake", 2], ["lizard", 3]], [["gadept", 3], ["gdrake", 3], ["scaled", 1], ["lizard", 2]], [["gadept", 4], ["gdrake", 3], ["scaled", 2], ["wolfb", 4]]],
          bosses: [{ at: 150, id: "nerevain", escort: "gdrake", n: 8, ends: true }],
          events: [{
            at: 80, steps: [
              { npc: "silver", near: [90, -30], dir: "left" },
              { say: ["silver", "Oh, good. Rescuers. I'd stand up, but I've been chained to a tree with silver-forged chains for a week, which is rude, and also ironic."] },
              { say: ["hero", "Hold still."] },
              { say: ["silver", "{silverDragon}. And yes, I'm a dragon. I'm just not wearing it today. Point me at the one who chained me."] },
              { join: "silver" },
              { banner: "🐉 {silverDragon} joins the party!" },
              { push: true },
            ],
          }],
          after: [
            { say: [null, "{green} falls, and the mist begins to thin. Somewhere, a bird sings for the first time in weeks."] },
            { say: ["silver", "Listen to me. The metallic dragons meet tonight at {peak3}, to decide whether to fight. The cult knows. They've sent {redDragon} to burn the meeting to ash."] },
            { say: ["hero", "Can you get us there in time?"] },
            { say: ["silver", "Hold on to something."] },
            { stage: "peak" },
            { banner: "🏔️ {peak3}" },
          ],
        },
        peak: {
          place: "{peak3}", floor: "stone", ground: "saturate(0.4) brightness(1.15)", tint: "rgba(200,210,255,0.14)", deco: ["rocks", "rock_big", "crystal", "boulder", "flames"], decoDensity: 0.26,
          props: [["cliff", -220, -170, 1.4], ["cliff", 200, -170, 1.4], ["flames", -60, -110], ["flames", 70, -120]],
          waves: [[["rdrake", 2], ["dragonclaw", 3]], [["rdrake", 2], ["winged", 4], ["adept", 1]], [["rdrake", 3], ["scaled", 1], ["winged", 3]], [["rdrake", 3], ["scaled", 2], ["dragonclaw", 2]], [["rdrake", 3], ["scaled", 2], ["adept", 2], ["winged", 4]], [["rdrake", 4], ["scaled", 3], ["dragonclaw", 3], ["adept", 2]]],
          bosses: [{ at: 150, id: "cindermaw", escort: "rdrake", n: 8, ends: true }],
          final: true,
          after: [
            { say: [null, "{redDragon} tumbles off the mountain in a long trail of smoke. Around the peak, one by one, great shapes land in the snow: silver, gold, bronze, brass and copper."] },
            { say: ["silver", "The elders have watched you fight. They don't fight for anyone. But they'll fight beside you."] },
            { say: ["envoy", "Then the council marches. We go to {wyrmwell}."] },
          ],
        },
      },
    },
    // ------------------------------------------------------------------ 5
    {
      id: 5, name: "{cw5}", diff: 3.6, spawn: 1.4,
      blurb: "{cw5Blurb}",
      intro: [
        { stage: "rim", at: [-260, 40] },
        { npc: "monk", at: [-200, 70], dir: "right" },
        { npc: "silver", at: [-170, 20], dir: "right" },
        { title: ["Chapter 5", "{cw5}"] },
        { say: [null, "{wyrmwell} is a dead volcano, black and hollow, and the cult has filled it with everything it has left. Behind you, the council's army waits for the signal. Above, the metallic dragons circle in the clouds."] },
        { say: ["monk", "{redShort} is at the bottom, finishing the ritual. If the door opens all the way, {queen} walks through it."] },
        { say: ["hero", "Then we close it. Everyone ready?"] },
        { say: ["silver", "I've been ready for a thousand years. Let's go."] },
        { join: "monk" }, { join: "silver" },
        { stage: "caldera" },
        { banner: "🌋 {Wyrmwell}" },
      ],
      stages: {
        rim: { place: "The rim of {wyrmwell}", floor: "dirt", ground: "saturate(0.4) brightness(0.6)", tint: "rgba(140,40,20,0.18)", deco: ["rocks", "rock_big", "dead_tree", "boulder"], props: [["cliff", -60, -60, 1.3], ["cliff", 80, -60, 1.3], ["banner_red", 0, -40]] },
        caldera: {
          place: "{Wyrmwell}", floor: "dirt", ground: "saturate(0.5) brightness(0.55)", tint: "rgba(160,40,10,0.22)", deco: ["rocks", "flames", "rock_big", "banner_red", "flames", "dead_tree"], decoDensity: 0.3,
          props: [["tent_big", -200, -150], ["tent", 160, -150], ["lava", -40, -110], ["banner_red", -90, -120], ["banner_red", 90, -120]],
          waves: [[["dragonclaw", 3], ["cultist", 3]], [["dragonclaw", 3], ["rdrake", 1], ["adept", 2]], [["scaled", 2], ["dragonclaw", 3], ["sadept", 2]], [["scaled", 2], ["rdrake", 2], ["gadept", 2], ["assassin", 2]], [["scaled", 3], ["rdrake", 2], ["sadept", 2], ["gadept", 2]], [["scaled", 3], ["rdrake", 3], ["dragonclaw", 3], ["adept", 3]]],
          bosses: [{ at: 150, id: "malakai", escort: "scaled", n: 10, ends: true }],
          events: [{
            at: 80, steps: [
              { npc: "marshal", near: [-70, -30], dir: "right" },
              { say: ["marshal", "The gates are down! The council's army is in! {envoy} says go, go, GO!"] },
              { join: "marshal" },
              { banner: "⚔️ The army storms the gates! {marshal} joins!" },
              { buff: "inspire", t: 20 },
              { push: true },
            ],
          }],
          after: [
            { say: [null, "{red} staggers back against the altar, and laughs. \"Too late. The door is open. She's already here.\""] },
            { say: [null, "The ground splits. Light pours up out of the volcano in five colours at once, and the air fills with a sound like five dragons roaring together. Because it is."] },
            { stage: "temple" },
            { banner: "👑 {queen}" },
          ],
        },
        temple: {
          place: "{Temple3}", floor: "stone", dark: 0.35, ground: "brightness(0.7)", tint: "rgba(120,40,140,0.2)", deco: ["crystal", "flames", "eggs:red", "rocks", "crystal", "eggs:black"], decoDensity: 0.28,
          props: [["lava", -150, -120], ["lava", 150, -120], ["crystal", -60, -150], ["crystal", 60, -150]],
          waves: [[["rdrake", 2], ["scaled", 2]], [["rdrake", 2], ["gdrake", 2], ["wdrake", 1]], [["rdrake", 2], ["gdrake", 2], ["wdrake", 2], ["scaled", 1]], [["rdrake", 3], ["gdrake", 2], ["wdrake", 2], ["scaled", 2]], [["rdrake", 3], ["gdrake", 3], ["wdrake", 2], ["scaled", 2]], [["rdrake", 3], ["gdrake", 3], ["wdrake", 3], ["scaled", 3]]],
          bosses: [{ at: 150, id: "queen", escort: "rdrake", n: 8, ends: true }],
          events: [{
            at: 100, steps: [
              { say: [null, "Overhead, the clouds tear open. Silver, gold, bronze, brass and copper: the metallic dragons dive into the crater, breathing fire, frost and lightning into the cult's ranks."] },
              { say: ["silver", "You heard them! Now, while she's distracted!"] },
              { buff: "inspire", t: 25 },
              { push: true },
            ],
          }],
          final: true,
          after: [
            { say: [null, "{Queen} reels. Five heads scream at once, and the light pouring out of the ground begins to fold back in on itself, dragging her with it."] },
            { say: [null, "The door slams shut with a sound you feel in your teeth. Then, for the first time in a very long time, {wyrmwell} is quiet."] },
            { say: ["monk", "Is it over?"] },
            { say: ["silver", "For a thousand years or so. Which, for your kind, means 'yes'."] },
            { say: [null, "The council's army carries you out of the volcano on its shoulders. Every free city sends a medal. {city3} sends six. {cult} is finished."] },
            { say: [null, "But far beneath the world, something else has noticed you. (Tier III campaigns open when you finish a Tier II campaign.)"] },
          ],
        },
      },
    },
  ],
};
// Campaigns still being written, shown locked in the camp so you can see what's coming.
export const UPCOMING = [
  { tier: 3, name: "{tier3Name}", blurb: "{tier3Blurb}" },
].map((c) => ({ ...c, name: fill(c.name), blurb: fill(c.blurb) }));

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
// Free play: the home town (NAMES.home) without a clock. Its five places come round every 5 minutes, harder each time.
export const ENDLESS = { id: "longsaddle", name: fill("{freePlay}"), segment: 300, blurb: fill("{freePlayBlurb}") };
