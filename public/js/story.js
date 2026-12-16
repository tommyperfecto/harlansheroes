// Story guidance: what helps a player who doesn't know the adventure follow along.
// All text here can use {names} from names.js, like everywhere else.
//
// Per campaign:
//   roles    who each cast member is: `role` (a few words, shown under their name when they speak)
//            and `about` (a sentence, for the journal's Who's who)
//   chapters recap (the "Previously…" card before the chapter) and summary (the journal's Story so far,
//            once the chapter is won)
//   wanted   the villains to hunt, shown as a wanted poster in the journal (labels: what to call each one
//            before you've met them; center: the big one)
//   map      the campaign map: where each chapter happens (x, y from 0 to 1), and what to draw around it
// BOSSES: one line per story boss for the intro card when they arrive (and the journal).

export const BOSSES = {
  // ---- The Lost Forge ----
  snagtooth: "A goblin raider who led the ambush on the road. He knows where the prisoners went.",
  grukk: "A bugbear who bosses the goblin cave and keeps the prisoners in it.",
  redd: "Captain of {gang}, the thugs who rule {town} by fear.",
  ashmoor: "The wizard who leads {gang} from the cellars under {manor}, and takes orders from {villainTitle}.",
  gnasher: "A wild owlbear guarding the forest trail to {castle}. Nothing personal: it's just hungry.",
  brakka: "King of the goblins. He's holding {patronShort} prisoner, and sold his map to {villainTitle}.",
  ugrash: "An orc war chief camped in the ruins of {ruins}, between you and the mine.",
  thornjaw: "A young green dragon nesting in {tower}. Its hoard may say where {villainTitle} went.",
  cinderskull: "A burning skull that guards the deep tunnels of {mine} for {villainTitle}.",
  vexa: "{villainTitle}, the mastermind behind it all. She wants {forge} for herself.",
  // ---- Wings over Emberfall ----
  snarlscale: "A kobold warlord leading the cult's raiders through the streets of {town2}.",
  cyrrak: "The cult's half-dragon champion. He wants a duel, and he breathes lightning.",
  kessa: "The cult captain guarding the raiders' trail and their stolen gold.",
  sparkmaw: "The raiders' biggest drake, a young cousin of the blue dragon that burned {town2}.",
  hatchmother: "A huge drake guarding the cult's dragon eggs at {hatchery}.",
  morvanna: "The cult officer who runs {hatchery}. She knows where the hoard is going.",
  zerrik: "A lizardfolk war chief the cult paid to ambush the hoard caravan.",
  sable: "{whiteTitle}: one of the cult's five leaders. She's guarding the hoard on its way north.",
  stormtalon: "The blue dragon that burned {town2}, now guarding {skycastle} for the cult.",
  vorgath: "{blackTitle}: one of the cult's five leaders, half-dragon, and keeper of the whole hoard.",
  // ---- Crown of the Five Wyrms ----
  quill: "The cult's master assassin, sent to kill the war council's leaders before it can meet.",
  ashka: "A half-dragon warlord leading the cult's attack on {hall3}.",
  hrimgar: "A frost giant chief who guards {berg} for the white dragon inside it.",
  rimefang: "An ancient white dragon, sworn to the cult. Her breath freezes everything in a line.",
  sandking: "The undead guardian of {tombHero}'s tomb. He doesn't want visitors.",
  galvessa: "{blueTitle}: one of the cult's last three leaders. She came for a relic in this tomb.",
  nerevain: "{greenTitle}: one of the cult's last two leaders. He's poisoned {mistwood} and chained a silver dragon.",
  cindermaw: "A red dragon the cult sent to burn the metallic dragons' meeting at {peak3}.",
  malakai: "{redTitle}: the last of the five and leader of the whole cult. He's opening the door for {queen}.",
  queen: "{Queen}, the five-headed dragon goddess. Each head breathes a different colour. Watch the ground and keep moving!",
};

export const GUIDE = {
  lostforge: {
    roles: {
      patron: { role: "the dwarf who hired you", about: "A dwarf prospector who hired you to haul his supplies. He and his brother found the way to a lost mine." },
      brother: { role: "{patronShort}'s brother", about: "{patronShort}'s brother. He went into {mine} ahead of everyone and didn't come out." },
      knight: { role: "a knight, {patronShort}'s friend", about: "A knight of {order} who travelled with {patronShort}. Brave, polite, hits hard." },
      innkeeper: { role: "keeps {inn}", about: "The innkeeper in {town}. Knows everything that happens in town." },
      farmer: { role: "a {town} farmer", about: "A farmer whose family was taken by {gang}." },
      captive: { role: "{farmer}'s family", about: "Taken by {gang} and locked in the cellars under {manor}." },
      druid: { role: "a hermit druid", about: "An old druid who lives alone in the ruins of {ruins}." },
    },
    chapters: {
      1: { recap: "{patron}, a dwarf prospector, has hired you to haul his supplies to the frontier town of {town}. He rode on ahead with his friend {knight}. Easy money. Probably.",
        summary: "Goblins ambushed {patronShort} on the road. You tracked them to {lair}, freed {knightShort} and beat {bugbear}. But {patronShort} had been dragged off to {castle}, for someone called {villainTitle}." },
      2: { recap: "Goblins carried {patronShort} off to {castle}, working for someone called {villainTitle}. You freed {knightShort} and brought the wagon on to {town}. Now: why is every door in {town} locked?",
        summary: "You broke {gang}, who ruled {town} by fear, and freed {captives}. Their wizard's papers said {patronShort} is a prisoner at {castle}, and that {villainTitle} wants {forge}." },
      3: { recap: "{town} is free. The papers you found say {patronShort} is a prisoner of {goblinKing} at {castle}, and that {villainTitle} is after {forge}. {knightShort} knows the way.",
        summary: "You stormed {castle}, beat {goblinKing} and freed {patronShort}. But {villainTitle} has his map to {mine}." },
      4: { recap: "{patronShort} is free, but {villainTitle} has his map to {mine}, and {forge} inside it. The fastest way there runs through the haunted ruins of {ruins}.",
        summary: "In {ruins} you broke an orc war band and slew {dragon}. Its hoard held a warning: {villainTitle} is already inside the mine." },
      5: { recap: "{villainTitle} is already in {mine}, and {patronShort}'s brother {brotherShort} is lost somewhere in its tunnels. Find him. Stop her. This is it.",
        summary: "You found {brotherShort}, beat the guardian of the deep tunnels and defeated {villain}, {villainTitle}. {forge} sleeps, and {PatronFamily} have their mine." },
    },
    wanted: { title: "Wanted in {town}", list: ["redd", "ashmoor", "brakka", "thornjaw"], labels: ["{gang}'s captain", "{wizardTitle}", "the goblin king", "the green dragon"], center: "vexa", centerLabel: "{villainTitle}" },
    map: {
      marks: [["forest", 0.18, 0.62], ["forest", 0.26, 0.48], ["forest", 0.42, 0.3], ["hills", 0.62, 0.22], ["hills", 0.78, 0.36], ["hills", 0.86, 0.18], ["river", 0.05, 0.85, 0.5, 0.95], ["road", 0.04, 0.8, 0.36, 0.72]],
      stops: [[0.2, 0.74, "🌲", "{forest}"], [0.38, 0.68, "🏘️", "{town}"], [0.46, 0.34, "🏰", "{castle}"], [0.68, 0.46, "🔥", "{ruins}"], [0.84, 0.26, "⛏️", "{mine}"]],
    },
  },
  emberfall: {
    roles: {
      marshal: { role: "commander of {keep2}", about: "The tough, cheerful soldier who held {keep2} against the cult. Shows up when you need her." },
      monk: { role: "a monk spying on the cult", about: "A monk who spied on {cult}. He knows more about them than anyone alive." },
      townsfolk: { role: "a {town2} local", about: "A frightened local of {town2}." },
      scout: { role: "a caravan scout", about: "A dwarf scout riding with the caravan north." },
    },
    chapters: {
      1: { recap: "Strange news from the south: a cult called {cult} is gathering gold and dragons. You're on your way to the quiet town of {town2}. It is not going to stay quiet.",
        summary: "{cult} burned {town2} with a blue dragon and stole its gold. You held {keep2} beside {marshal} and beat their half-dragon champion, {champion}." },
      2: { recap: "The cult raided {town2} for gold, not blood: they carted away every coin. You're following the carts to find out why.",
        summary: "On the raiders' trail you beat {captain2} and freed {monk}. His news: the cult is building a hoard to pay {queen}, a five-headed dragon goddess, into the world." },
      3: { recap: "{cult} wants to bring back {queen}, the five-headed dragon goddess. Its five leaders are the {speakers}, one for each of her heads. First, though: the dragon eggs they're raising at {hatchery}.",
        summary: "You smashed the eggs at {hatchery} and beat {purple}. Her letters: the hoard goes north on {road2}, and {white}, {whiteTitle}, is waiting for it." },
      4: { recap: "The hoard is heading north. {white}, {whiteTitle} and one of the cult's five leaders, is waiting for it at {lodge}.",
        summary: "You saved the caravan from {lizardChief}'s lizardfolk and defeated {white} at {lodge}. Then you saw where the hoard had gone: onto {skycastle}, a flying castle." },
      5: { recap: "The hoard is aboard {skycastle}, guarded by {blueDragon} and {black}, {blackTitle}. Sink it, and {queen} goes hungry.",
        summary: "You brought down {skycastle}, beat {blueDragon} and {black}, and sent the hoard to the bottom of the sea. Two {speakers} down. Three to go." },
    },
    wanted: { title: "The Five {Speakers}", list: ["sable", "vorgath", "galvessa", "nerevain", "malakai"], labels: ["{whiteTitle}", "{blackTitle}", "{blueTitle}", "{greenTitle}", "{redTitle}"], center: "queen", centerLabel: "{queen}" },
    map: {
      marks: [["sea", 0.0, 0.0, 0.22, 1], ["hills", 0.5, 0.78], ["forest", 0.62, 0.62], ["forest", 0.42, 0.52], ["hills", 0.8, 0.5], ["snow", 0.68, 0.22], ["snow", 0.82, 0.3], ["road", 0.3, 0.9, 0.36, 0.1]],
      stops: [[0.56, 0.86, "🔥", "{town2}"], [0.6, 0.7, "⛺", "{camp2}"], [0.78, 0.6, "🥚", "{hatchery}"], [0.74, 0.32, "❄️", "{lodge}"], [0.4, 0.14, "☁️", "{skycastle}"]],
    },
  },
  fivewyrms: {
    roles: {
      envoy: { role: "leader of the war council", about: "She chairs the council of free cities fighting the cult, and she fights as well as she talks." },
      monk: { role: "a monk who knows the cult", about: "A monk who spied on {cult}. He's been on their trail since {town2} burned." },
      marshal: { role: "an old friend from {keep2}", about: "The soldier who held {keep2}. Now she marches with the council's army." },
      redEnvoy: { role: "a red wizard, not quite a friend", about: "A wizard of {redOrder}. He helps you because he hates the cult, and he'd like a reward for it." },
      silver: { role: "a silver dragon in human shape", about: "A silver dragon who went to spy on the cult and got caught. She can speak for the metallic dragons." },
    },
    chapters: {
      1: { recap: "Two of the cult's five {speakers} are beaten and their hoard is at the bottom of the sea. But {cult} isn't finished. The free cities are meeting in {city3} to finish it first, and you're invited.",
        summary: "You stopped the cult's assassins and saved the war council at {hall3}. Three {speakers} remain: blue, green and red. Next, their ally: {whiteWyrm}, an ancient white dragon." },
      2: { recap: "The war council stands, led by {envoy}. Its first target: {whiteWyrm}, an ancient white dragon who sleeps inside an iceberg called {berg} and has sworn herself to the cult.",
        summary: "You beat {frostJarl} and slew {whiteWyrm}. A letter in her hoard: {blue}, {blueTitle}, is making a deal with {redOrder}, a guild of red wizards." },
      3: { recap: "{blueTitle} is digging in the tomb of an old hero, {tombHero}, out in {waste}. She's after something the cult needs. {redOrder}'s wizards hate the cult too, and will show you the way. For a price.",
        summary: "You beat {tombKing} and {blue}, and kept the relic she wanted: a horn that calls every evil dragon for miles. Only two {speakers} left." },
      4: { recap: "The council has armies but no dragons. The good metallic dragons never take sides. But one of them, {silverDragon}, went missing in {mistwood}, where {greenTitle} rules.",
        summary: "You freed {silverDragon}, beat {green}, {greenTitle}, and threw {redDragon} off {peak3}. The metallic dragons will fight beside you." },
      5: { recap: "One {speaker} is left: {red}, {redTitle}, leader of the whole cult. In {wyrmwell}, a dead volcano, he's opening the door for {queen}. Armies and dragons are with you. This is the end.",
        summary: "You beat {red} and fought {queen} herself until the door slammed shut and dragged her back. {Cult} is finished." },
    },
    wanted: { title: "The Five {Speakers}", list: ["sable", "vorgath", "galvessa", "nerevain", "malakai"], labels: ["{whiteTitle}", "{blackTitle}", "{blueTitle}", "{greenTitle}", "{redTitle}"], center: "queen", centerLabel: "{queen}" },
    map: {
      marks: [["sea", 0.0, 0.0, 0.2, 1], ["snow", 0.24, 0.1], ["snow", 0.38, 0.14], ["sand", 0.74, 0.8], ["sand", 0.86, 0.68], ["forest", 0.54, 0.44], ["forest", 0.64, 0.36], ["hills", 0.82, 0.24], ["hills", 0.7, 0.14], ["volcano", 0.44, 0.6]],
      stops: [[0.24, 0.6, "🏛️", "{city3}"], [0.12, 0.18, "🧊", "{berg}"], [0.8, 0.84, "🏜️", "{waste}"], [0.62, 0.42, "🌫️", "{mistwood}"], [0.56, 0.68, "🌋", "{wyrmwell}"]],
    },
  },
};

// Wanderers met on the road: one line of who they are, picked at random for their class. It stays with them if recruited.
export const WANDERER_TALES = {
  fighter: ["A sellsword whose company took the gold and left her behind.", "Guarded a merchant's caravan for six years. The merchant didn't make it. He did.", "Lost a tournament to a knight who cheated, and has been walking ever since."],
  paladin: ["Swore an oath at a shrine that burned down the next morning. Still keeps it.", "Was sent to bring a runaway noble home. Decided the noble had a point.", "Carries a broken holy symbol and won't say who broke it."],
  barbarian: ["Came down from the mountains to see the sea. Got lost. Hit things.", "The last of a clan that lost a feud. Not looking for revenge. Mostly.", "Wrestles bears for coin at fairs. The bears have formed a union."],
  monk: ["Left the monastery to learn what silence sounds like in a crowd.", "Walks the roads collecting one question from every town.", "Was the monastery's cook. The other monks still miss the soup."],
  cleric: ["A temple healer who got tired of waiting for the hurt to come to her.", "Follows a small god of lost things. Has found a great many of them.", "Buried more travellers on this road than anyone. Would like to stop."],
  druid: ["Speaks to crows. The crows mostly complain about the weather.", "Her grove was cut down for a lord's new hall. She is touring other groves.", "Has been tracking one very old stag for eleven years."],
  bard: ["Owes money in four towns and has a song about each of them.", "Writing an epic. Needs a hero. You'll do.", "Lost a duel of insults to a goose. Seeks redemption."],
  wizard: ["Expelled from a tower academy over a small, mostly contained fire.", "Hunting a spellbook stolen from his master's grave.", "Studies monsters up close. Closer than her teachers would like."],
  sorcerer: ["The magic came with a lightning strike at age nine. So did the hair.", "Fled a family that wanted to marry off her bloodline. Burned the carriage on the way out.", "Doesn't know where the fire comes from. Is trying to find out before it decides for him."],
  warlock: ["Made a bargain with something in a well. Won't say what. Avoids wells.", "His patron sends dreams with directions. They lead here.", "Signed a contract without reading it. Reading it now, slowly."],
  ranger: ["Knows every trail between here and the mountains, and a few that aren't there.", "Tracks poachers for a forest that never paid her.", "Hunting the beast that took his dog. He will know it when he sees it."],
  rogue: ["Picked the wrong pocket in the wrong city. Leaving town for a while.", "Claims to be a retired thief. Keeps checking the exits.", "Stole a map from a dragon cultist. Would like someone tough nearby."],
};
