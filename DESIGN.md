# The Adventures of Harlan's Heroes: design

## Pitch
A survivors-like (auto-attacks, waves of monsters, pick-one-of-three level-ups) where you build a party instead of one character. The party follows the leader in a chain. Each hero's class is a weapon. Between runs, heroes level up permanently and gold buys camp upgrades. Each family member plays solo runs. The roster, best runs and news are shared.

## A run
- Drag anywhere (floating joystick) or use WASD to move. Followers trail the leader 24px apart.
- Each hero has their own HP: class HP × 1.06 per hero level × 1.3 × upgrades. A hero at 0 is knocked down for 12s (healing shortens it) and gets back up at 35%. The run ends when everyone is down. Monsters target the nearest standing hero and are knocked back when they hit.
- **Party placement before every run** (camp, party tab): choose one of ten formations, then put each hero or camp legend on a spot (tap a hero to fill the next open spot, or tap a spot then a hero; tap two spots to swap). Spot ★ is the leader you steer. Party size is 6 spots (`MAX_PARTY`), +1 per rank of Sworn Companions and +1 for Warband (up to 9). Stored in localStorage `hh-spots`.
- Spots are [side, forward] offsets from the leader, rotated toward the direction of travel (`FORMATIONS[f].slots`, `spotOffset`; the column follows the trail in spot order). Every formation has 12 spots (`MAX_SPOTS`), so anyone joining past the party size (a legend, a story ally) stands in the next spot and keeps formation instead of trailing far behind. You can switch shape mid-run (button or F); everyone keeps their spot.
- **Formation strategy** (`formation.js`, shared by camp and run):
  - **Design rule: every formation has a strength and a cost, and no class is required.** Bonuses scale with what you bring, so each kind of party has a formation made for it and the all-rounders always work. Ten formations in six groups:
    - All-rounder: 🐍 Column (+12% speed; no cost), 🚶 Double Column (+6% speed, 6% less damage taken; no cost).
    - Leader: 🔺 Wedge (leader +20% damage, +5% speed; leader takes 15% more damage).
    - Melee: 🛡️ Battle Line (+1 armor all; 8% slower), 🐗 Boar's Charge (melee +4% damage per melee hero up to +24%, +8% speed; ranged −15% damage, everyone takes 5% more).
    - Ranged: 🏹 Volley Line (ranged attack 3% faster per ranged hero up to +18%; melee −15% damage, −1 armor all).
    - Defensive: ⭕ Ring (leader takes 30% less damage, +10% healing; 6% slower), 🐢 Tortoise (18% less damage taken, healers +20%; 18% slower, −10% damage).
    - Specialist: 🦅 Scatter (spread out: +10% damage and 8% dodge each; no links possible), 🎶 Choir (Guarded and Inspired reach the whole party at 60%; 8% slower, leader −10% damage), 🐺 Hunting Pack (+8% damage and +4% speed per hero short of 6; nothing at 6+).
  - `suited()` marks up to 3 formations with ⭐ for the placed party (most specific first: Hunting Pack, Boar's Charge, Volley Line, Scatter, Choir, Tortoise, Ring, Wedge, Battle Line, Double Column), each with a reason. "✨ Arrange for me" (`autoArrange`) puts every hero on the spot type that suits them (tanks and healers choose first; the leader stays).
  - Spot types (`tags`): 🛡️ Shield (tanks +2 armor and 10% less damage taken, others +1 armor), ⚔️ Blade (melee +15% damage, others +5%), ✨ Sheltered (ranged attack 12% faster, healers heal 25% more, others attack 5% faster). The leader's own spot has no type.
  - Links between neighbours (spots within 38 units; in the Column, just ahead and behind): 🛡️ Guarded (a Defender/Bruiser beside a non-tank: 10% less damage taken), 🎵 Inspired (a Support/Healer/Controller beside anyone: +8% damage), 🤝 Shoulder to shoulder (two melee: +6% damage each). Each link counts once per hero.
  - In the run each hero's effects sit in `m.f` and the party's in `S.formFx` (`refreshForm()` on formation change, join, fall, revive). Fallen heroes give no links.
  - In camp: spot-type badges on the board, a panel of what every hero gets, warnings for poor fits (`formationWarnings`), and with a spot selected each hero card previews what they'd get there and what they'd give their new neighbours.
- Spots left **Open** can be filled by wanderers offered at Valor ranks. Story allies (`join`) take the first open spot, else an extra one. Nobody is ever sent home.
- **Wanderers can be recruited**: the run reports them (`wanderers`), the server keeps the 4 most recent per player (`p.wanderers`), and `recruitWanderer` adds one to the roster at their level (capped at your best hero's), with their look, their one-line backstory (`WANDERER_TALES` in story.js, picked per class when they're offered), the subclass they fought with (still needs Training) and their legal feats. Offered on the results screen and in camp ("Met on the road").
- Class powers (`POWERS` in content.js): each class has one signature move on a 20–50s cooldown (runs start half charged). It fires automatically when its trigger condition is met (wantsPower in run.js), or early with a tap on the hero's button or keys 1–6. Damage scales with hero level and attack level.
- Attacks are automatic. Each class has one attack with 8 levels (`ATTACKS` and `ATTACK_LEVELS` in `content.js`).
- XP gems give **Valor** ranks (the in-run level; it resets every run, so it is not confused with hero levels). Each rank offers at least 3 weighted choices:
  - upgrade a hero's attack (to 8); once maxed, **Overdrive**: a timed buff, +35% damage and 15% faster attacks for that hero for 30s;
  - recruit a wanderer (only while the formation has open spots; random subclass and feats shown on the card; the first rank always offers one if you went out alone);
  - a relic (max 6 kinds, 5 ranks each);
  - **Heroic Boon** (low weight): heals the party 25%, then +20% damage and 10% damage reduction for everyone for 30s;
  - both stack up to 3, each stack with its own timer (a pick at the cap refreshes the oldest), so they are strong bursts that can't scale forever (`OVER`/`BOON` in run.js). Active stacks and the next expiry show under the clock; a hero in Overdrive has a flickering red ring;
  - a legend (see below); a meal or gold only fill out the list.
- **Roles** (`CLASS_ROLE` in content.js) give every class innate knobs and a one-line trait. Defenders (fighter 30% DR, paladin 22%) have `defend` (take hits meant for an ally within 55px while above 25% HP) and `taunt` (foes rank them as half as far away; Kaew has taunt 2). Bruiser barbarian: 20% DR, 3% lifesteal, taunt. Monk: 12% DR, 10% dodge. Casters have none: their damage is the payoff for being fragile.
- **Fury**: a melee hero who keeps landing hits gains up to 15 stacks (2/s, fades 3/s after 0.7s without a hit): +2% damage and +1% DR per stack. Drawn as an ember glow under the hero.
- **Riposte** (fighter/monk feats): the hero who took a contact hit strikes back for 1.5x/1x of their attack.
- Melee base damage was raised (cleave 28, axes 15, aura 8, flurry 15, maul 26) and caster damage trimmed slightly, so a front line pays off for being close.
- Elites every 75s and bosses drop chests (1 to 3 free upgrades plus gold). Bosses arrive with a ring of escorts.
- Monster HP follows `hpScale` (+30% per minute, plus a curve from minute 4), times the mode's difficulty, times the party's veteran scale (`veteranScale` in content.js, regular monsters only, not bosses): monsters gain 90% of the party's average damage advantage over level-1 heroes as health, and 65% of its health advantage as damage. A party of level 20s faces about 2.6x health and 1.7x damage. The cap is 300 on screen; far monsters are recycled.
- Every 60s a ring of monsters spawns around the party, so standing still stops working.
- Dragon breath: every 4.5–6s within 300px, a cone shows on the ground for 1s, then hits every hero inside it. Caster bosses throw slow, dodgeable bolts (`caster` on the monster).

## Two ways to play
### Free play: Longsaddle (`ENDLESS` in campaigns.js, places from `CHAPTERS` in content.js)
No clock and no end. Every 5 minutes the run moves to the next of Longsaddle's five places (ground, tint, decorations and waves change; the fight doesn't stop):

| Place | Boss at +2:00 | Villain at +4:30 |
|---|---|---|
| The Longsaddle Trail | Grizzlenose, Goblin Boss | Grimtooth the Wolf-Chief |
| The Ivy Mansion grounds | Cousin Bidderdoo | The Harpell Flesh Golem |
| The edge of the Evermoors | Old Mother Mudgut (regenerates) | The Bog King (regenerates) |
| The Hanging Tree crossroads | The Hangman | The Vampire Lord |
| The burnt hills | High Priest of the Wyrm | Scorchgullet the Red |

- After all five (25:00) it goes round again as "Night 2": each place's toughest waves mixed with the dragon hills', bosses +50% HP per night.
- Difficulty = 1.2 + 0.2 per place passed; monster HP uses `hpScaleOpen` (the same curve, never leveling off); damage ×(1 + t/420). Death is certain eventually; the goal is the longest night.
- Server: best `p.endless = {seconds, kills, level, at}`; the Leaderboard ranks it.

### Story campaigns (`CAMPAIGNS` in campaigns.js, names in names.js)
Story-driven, like an old RPG. A chapter is one run: an intro cut scene, then fights ("stages") of about 3 minutes, each ending with a boss (`ends: true`, arrives at 2:30 of the stage). Killing it plays the stage's `after` script, which moves to the next scene. Stages can have `events`: cut scenes at a set time that freeze the fight (a prisoner is found and joins, a patron cheers). When the `after` script of a `final` stage ends, the chapter is won.
- All the writing is data: steps `stage`, `title`, `say`, `walk`, `npc`, `npcWalk`, `remove`, `join`, `banner`, `wait`, `push`, `buff` (documented at the top of campaigns.js). Text uses `{key}` names from names.js; `{hero}` is the party leader.
- **names.js is the one file to edit to rename anyone or anywhere.** Monster boss names read from it too.
- Scenes have floors (`grass`, `dirt`, `cave`, `stone`), an optional `road`, `props` (map props, houses, plus a few drawn in code: `mapcase`, `tracks`, `arrows`, `stream`, `house_ruin`, `forgeglow`), `deco`, `tint` and `dark` (torchlight vignette).
- Cut scenes: letterbox bars, a dialogue box with the speaker's portrait, typewriter text, tap/space to advance, Skip button (or Esc). The fight is frozen while one plays.
- Difficulty: the chapter's `diff` (1.0 → 2.2). Monster toughness uses the stage clock plus 1:30 per fight already won, so chapters stay at their level. Story bosses: HP × (1 + 0.2 per party member) × diff.
- Server: `p.story[campaignId] = {cleared, frontier}`; a win needs ≥ 4:00 of fighting. Chapter N+1 unlocks after N. Later chapters pay +15% per chapter; replays pay 80% of the win bonus.

#### The Lost Forge (default names; the beats follow a classic starter adventure, all names and text original)
| # | Chapter | Fights (boss) | Story moment |
|---|---|---|---|
| 1 | Ambush on the Road | Brackenwood (Snagtooth, goblin lieutenant) → Gnashgut Hollow cave (Grukk the Bugbear) | Wrecked cart, empty map case, tracks; at 1:30 in the cave, Ser Aldric is found and joins |
| 2 | Red Cloaks over Thornhollow | Town streets (Hollis Redd) → cellars under Ashmoor Manor (Corwin Ashmoor, caster) | Innkeeper and Wenna in town; captive family freed mid-fight; letter from "V." |
| 3 | Fangspur Keep | North trail (Old Gnasher, wild owlbear) → the keep (King Brakka) | Aldric rejoins; Brumli found in a cell and cheers (party attacks faster) |
| 4 | The Ashes of Ashgrove | Ruins (Ugrash Skullsplitter) → the Broken Tower (Thornjaw the Green, poison breath) | Fennel the druid points the way |
| 5 | The Echoing Mine | Tunnels (Cinderskull, caster) → the Spellforge (Vexa Nightweb, caster with bolt rings) | Durrik found mid-fight and joins |

New monsters: wolf and bear (drawn in `critters.js`), Crimson Cloak cutthroats and thugs, hobgoblins, bugbears, goblin archers, Night Weaver blades, and the bosses above. The green dragon is the red dragon recolored.

Drawn-in-code creatures (`critters.js`, from the inspiration images): goblins, goblin archers (they hang back at bow range and shoot arrows), the goblin lieutenant (Snagtooth, Grizzlenose), bugbears (Grukk), the crowned bugbear king (Brakka), hobgoblins, Night Weaver blades, the drow mage (Vexa), the flaming skull (Cinderskull), and meaner bears and wolves. Most humanoids share one body kit, `humanoid(P)`, with hooks for the head, armor, weapon, offhand and cape. A monster's `critter` names the art; `cscale` sets its drawn size separately from `scale` (the hit size).

Mine scenery (drawn in `run.js` `drawScenery`): the `mine` floor, `rails`, `minecart`, `torch`, `beam`, `ore` (gold, iron or blue), `crystal`, `shroom`, `lava` and `mineentrance`. Torches, lava, crystals and mushrooms glow through cave darkness. Deco lists can name these too, with an option after a colon, e.g. `"ore:blue"`.

To add a campaign: add an entry to `CAMPAIGNS` (chapters, stages, cast) and its names to names.js. The server and camp UI read the list.

#### Wings over Emberfall (Campaign II, Tier I; beats follow a classic dragon-cult campaign, all names and text original)
- 1 Emberfall Burns (streets: Snarlscale; keep: Cyrrak the half-dragon, Marshal Tessa joins). 2 The Raiders' Trail (Kessa; the camp: Sparkmaw, Brother Ivo rescued). 3 The Ashen Hatchery (the Hatchmother; Morvanna of the Violet Hand (a rank, not one of the five)). 4 The Long Road North (Zerrik's lizardfolk; Sable, White Wyrmspeaker at Frostveil Lodge). 5 Castle in the Clouds (Stormtalon the Blue; Vorgath, Black Wyrmspeaker).
- New foes: kobolds (plain, slinger, winged), cultists, dragonclaws, adepts (casters), guard/frost drakes (the dragon critter recolored), dragonsworn half-dragons.
- Diff 1.15 to 2.2 (a touch above The Lost Forge), pays ×1.25.

#### Crown of the Five Wyrms (Campaign III, Tier II; follows the structure of the dragon cult's sequel campaign, all names and text original)
- 1 The War Council (Deepharbor by night: Sereth Quill and her assassins, Lady Ysolde joins; the Hall of Banners: Ashka Redscale, half-dragon). 2 The Frozen Wyrm (the Rimeberg: Jarl Hrimgar, frost giant; the lair: Old Rimefang, ancient white dragon). 3 The Tomb of Kael Dunmar (Magus Corvane of the Scarlet Conclave comes along; the Sand King; Galvessa, Blue Wyrmspeaker). 4 The Silver Oath (the Mistwood: Argentia the silver dragon freed, Nerevain, Green Wyrmspeaker; the Silver Peak: Cindermaw the Red). 5 The Wyrmwell (the caldera: Malakai, Red Wyrmspeaker, the council's army arrives; the temple: the Scaled Queen, the metallic dragons dive in).
- The Scaled Queen (`queen` critter: the red dragon with four more heads) breathes each colour in turn (`breaths`), two heads at once below half health, and calls drakes (`summon`).
- New foes: cult assassins, winter wolves, ice trolls, tomb guards, storm and thorn adepts, venom and fire drakes.
- Diff 2.45 to 3.6, pays ×1.6, recommended power 240 to 540. Balance is a first pass (god-mode runs only).

### Story guidance (`story.js`, `storymap.js`)
Playtest note: the plots were hard to follow for anyone who doesn't know the source adventures. So the game now walks players through them:
- **Recap card** before each chapter (`{recap:true}` step, played before `intro`): the campaign map with the route so far, then "Our story begins…" or "Previously…" from `GUIDE[cid].chapters[n].recap`.
- **Boss intro card** the first time each story boss spawns (`{bossIntro:id}`): a big portrait plus one line saying who this is and why we fight them (`BOSSES` in story.js).
- **Campaign journal** (📖 button under the chosen campaign in camp): the map, a wanted board (lostforge: Thornhollow's wanted list around the Night Weaver; dragon campaigns: the five wyrmspeakers around the Scaled Queen; silhouettes until reached, stamped Defeated once beaten), the story so far (a summary per cleared chapter), what's next, friends met (portrait, role, who they are) and foes beaten.
- **Roles in dialogue**: the speaker box shows a role after the name ("a monk who knows the cult"), from `GUIDE[cid].roles`.
- **Writing rule**: mid-fight bubbles are short calls to action; anything the player must understand (who took whom, where we go next, who the villain is) goes in the `after` script or the recap, when nothing is shooting at them. Name things by role first, proper name second ("the cult's assassin, {assassin}").
- Text through `prose()` (campaigns.js) capitalizes after sentence ends, so `{the…}` names work at the start of a sentence.
- Map data: `GUIDE[cid].map` holds `marks` (forest, hills, snow, sand, volcano, sea, river, road at 0–1 coords) and `stops` (one per chapter: x, y, icon, label). `drawMap(canvas, map, {done, next})` draws the parchment, solid route behind, dashed route ahead.
- To add a campaign, also add its `GUIDE` entry and its bosses to `BOSSES`.

### Tiers
- Every campaign has `tier`, `pay` (gold multiplier) and `power` (recommended guild power per chapter, compared with `powerScore`: invested gold / 100 + 5 × the top three hero levels).
- Tier I is open to all. A tier opens when any campaign of the tier below is finished (checked on the server in `campaignOpen`).
- `UPCOMING` lists campaigns still being written, shown locked: The Lightless Deep (Tier III).

## Guild Tree, subclasses and feats (`progression.js`)
- Gold buys ranks in six branches: Arms (damage, crits, attack speed, +attack levels), Endurance (HP, armor, damage reduction, extra Second Winds), Arcana (area, power recharge and strength, +projectiles), Command (rally, formation drill, Strength in Numbers, Sworn Companions and Warband = more formation spots), Fortune (gold, XP, rerolls, a 4th level-up choice). Party-wide: every hero gets them.
- Each hall is drawn as a Diablo-style talent tree (`talentTree` in app.js): a node's `pos` is [column 0-2, row], lines run from each prerequisite (`req`) to the node, gold when met, and the number on a line is the rank it needs. Tapping a node shows what it does, what it needs (ticked off), what it opens, and the Train button.
- Respec refunds every coin, for one hall or everything; nodes that depended on refunded ones go too.
- **Training is per hero** (`TRAIN`, `trainingOf(cls)`, stored as `hero.train`): Drills (3 ranks, +6% damage and HP), two subclass unlocks, and a Mastery (+1 starting attack level, power recharges 20% faster). Bought with guild gold on the hero's page (🎓), drawn as the same kind of tree, refundable per hero. Legends and wanderers have none (wanderers get their rolled subclass anyway). Class Training used to be one guild purchase per class; `moveClassTraining` refunded those ranks in full once.
- Subclasses at hero level 3: three per class. The first is SRD 5.2 (Champion, Berserker, Devotion, Life, Evoker, Draconic, Fiend, Hunter, Thief, Open Hand, Land, Lore) and open to all; two original ones are unlocked in that hero's Training. Some change how a hero fights entirely: Warlord (buffs the party, hits softer), Spellblade/Blade Pact (melee casters), Weapon Master monk, Duelist rogue, Circle of Fangs (fights as a bear), Beastbond (wolf companion).
- Feats at levels 4, 8, 12, 16 and an Epic Boon at 19. SRD 5.2 names where they exist (Ability Score Improvement, Alert, Savage Attacker, Archery, Defense, Great Weapon Fighting, Two-Weapon Fighting, Magic Initiate, Grappler, Skilled, the Boons), original names for the rest.
- 24 class feats (two per class, `cls` on the feat) are what make a class feel different: Riposte and Shield Wall (fighter), Reckless Attack and Thundering Stomp (barbarian), Divine Smite and Aura of Courage (paladin), Spirit Guardians and Blessed Healer (cleric), Arcane Ward and Sculpt Spells, Twinned/Quickened Spell, Agonizing Blast and Devil's Sight, Volley Master and Favored Foe, Sneak Attack and Uncanny Dodge, Deflect Attacks and Diamond Soul, Wild Growth and Barkskin, Countercharm and Jack of All Trades. The camp shows every feat as a card with its effect, class feats first. The hero creator shows a "handbook" of the chosen class: role, trait, attack, power, all three subclasses and its class feats.
- Everything is a "knob" (`fx`). The run sums tree knobs into `T`/`M` and each hero's into `m.k`: crit chance and damage, boss damage, lifesteal, heal on kill, damage reduction, dodge, healing, power recharge and strength, party auras (allyDmg/allyCd/allyArmor/allyDr), a replacement attack (`atk`), a second attack at 60% (`atk2`, a prototype "twin" of the hero), a shape (`critter`) and a pet. Damage is credited to the hero through `CUR`, so crits and lifesteal work for shots, effects and zones too.

## Names (`names.js`)
- Every proper name, title and card blurb lives in `NAMES`; scripts use `{key}` and go through `fill` (`fillNames`), which resolves names inside names (up to 4 levels) and capitalizes `{Key}`. content.js uses `F()` for monster, free-play and legend names; campaigns.js uses `{key}` in chapter `name`/`blurb`/title cards. A check: replace every value in names.js with a marker and no original name appears in any campaign, chapter, monster, legend or free-play text.

## Camp screens
- Campaign picker is a tree: each campaign is a card (tier, stars, progress); the chosen one opens with its chapters branching beneath it (✅ done, ⚔️ open, 🔒 locked, recommended power).
- The Leaderboard has a board per mode, made of camp-wide top-5 lists (`state.records` on the server; one player can hold several places; ties go to the earlier run). Each entry shows the value, the player, the party and when. Free play: Longest Survival, Highest Valor, Most foes slain. Each campaign: First to finish, then per chapter (chapter chips) Fastest win and Most foes slain in a win, plus everyone's progress. The lists were seeded once from each player's existing bests.

### After a run: level ups
- A pop-up per hero who levelled (what they gained). "Choose a subclass / feat" opens that hero's build screen at the choice.
- A sticky **Level ups** bar on the party and build screens lists every hero who levelled last run (✨ still has choices, ✔ done); tap one to jump to their build, or "Next: <hero> ▶" at the bottom. It persists across reloads (`hh-levelq`) until dismissed.
- Picking a subclass or feat toasts a "Saved" confirmation. Tapping the subclass a hero already has does nothing (it used to clear it, so a double tap undid the pick).

## Quest log
- A small see-through panel under the HP bar. Story: the chapter's fights in order (✓ done, ▸ current with a countdown to the boss, ○ ??? still to come); a stage can set `quest` text. Free play: the next boss and your longest night.

## Battlefield
- Trees, rocks, carts, buildings and other solid scenery block heroes and regular monsters (`SOLID` and `shapesOf` in run.js). Footprints are flat ellipses at the base. Bosses smash through; heroes far behind the party slip through to catch up. Bushes, flowers, small rocks and ore stay walkable.
- Solid scenery is y-sorted with the sprites and turns see-through when one of your heroes is behind it.
- Story conversations always use the dialogue box (mid-fight events pause the battle while they play). Speech bubbles are only for battle cries and quips. Bubbles from a speaker off screen wait at the screen edge with their name.
- NPCs the party finds walk in from off screen (from the side they face). An NPC placed right after a stage change is already standing there when the scene opens; `enter: true/false` and `from: "left"/"right"` on the step override this.

## Art
- Hero outfit color always shows: each class puts it on its shirt or robe plus the layers in `dye` (`CLASSES` in looks.js). Choosing a class suggests its usual color. Pre-colored LPC sheets recolor either from their known ramp or with `"auto"` (their few flat shades mapped by brightness), set in `RECOLOR` in tools/build-sprites.mjs.
- Creatures drawn in code (critters.js) go through a finishing pass so they sit with the LPC art: colors snap to the drawn palette (no muddy blended edges), each frame's feet go on the ground line (y=61), forms at least 3px thick get a lit top and a cooler shaded bottom, and outlines are a dark tint of what they wrap. Ground shadows size to each creature's footprint. The bear is drawn as pixel art from scratch (5-tone fur ramp, strand texture, clawed paws, proper 3/4 front and back views).

## Legends of Longsaddle (`LEGENDS` in content.js)
Preset companions who can appear in a Valor offer, rarely: rolled per offer (Kaew 0.25%, Karna and Glabbagool 0.18%). Once found they live in your camp and you place them before a run like heroes. One who turns up mid-run just joins: the party grows by one (up to 12) and they take an extra formation spot; nobody is sent home. Never two of the same name.
- The first time a legend ends a run in your party, they join the camp for good (`p.legends = {key: {level, xp}}` on the server, starting at the party's average level). They level like heroes, can be picked to start a run (ids `legend:<key>`), and bring their camp level when they turn up on the road.
- They speak when they join, use their power or go down, and their power replaces their class power.
- **Kaew**, orc barbarian (1.9× HP, 25% extra DR, taunt 2, defender, Reckless Greataxe: a full-circle swing). Based on a real table moment: the wizard wanted to fireball the crowd Kaew was fighting, Kaew said "I can take it", and he could not. "I can take it.": for 20s every hit on the party lands on Kaew (at 60%) and every other hero's non-melee attacks and powers hit 50% harder. The party's fireballs and the wizard's blast singe him for 1–3 HP (never lethal) with a grumble. If he goes down during it: "Kaew could not take it.", the party heals 40% and foes around him are thrown back.
- **Karna**, owlbear (Maul: hits the nearest 2+ foes). "HOO-RAWR!": stuns everything within 150px for 2.5s.
- **Glabbagool**, sentient gelatinous cube (Engulf: damage and slow aura, drawn as a pulsing green zone with bubbles on whatever is being digested). "Friends go inside now.": instantly eats up to 10 nearby non-boss monsters and heals 30%.
- The owlbear and cube are drawn in code (`critters.js`) since LPC has no art for them. To add a legend: add an entry to `LEGENDS`, plus a `case` in `usePower` (run.js) if the power is new.

## Between runs (server)
- Rewards: gold = coins + kills/8 + 5 per 30s + 250 for a victory (×Greed). Hero XP = 0.6 × run XP + 0.5/s + 200 for a victory (×Wisdom), given to every roster hero who ended in the party.
- A hero needs 2000 + 400 × level XP to level up (max 20), about 114k XP in all. A hero gains at most one level per run (one per chapter); XP past that is kept up to one short of the next level. After a run, a pop-up per hero that levelled lists what they gained (damage, health, starting attack level, a subclass at 3, feat slots at 4/8/12/16/19) with a button straight to the choice. (Before this it was 100 × level, which put a hero at 20 after one chapter.) Each level gives +4% damage and +6% HP, and the starting attack level is 1 + floor(level/5).
- The Guild Tree, subclasses and feats are in `progression.js` (see below). Runs start with the party you placed (see Party placement).
- The server sanity-caps reported results and dedupes them by runId. It trusts the client otherwise; this is a family game, not a competitive ladder.

## Balance target (bot sims)
- Free play: a first run with level-1 heroes dies at around 6 to 7 minutes; a strong family party should struggle past 20.
- Story: a fresh hero can finish chapter 1; chapter 5 should need a leveled party and upgrades.
