# Harlan's Heroes: Night of the Horde: design

## Pitch
A survivors-like (auto-attacks, waves of monsters, pick-one-of-three level-ups) where you build a party instead of one character. The party follows the leader in a chain. Each hero's class is a weapon. Between runs, heroes level up permanently and gold buys camp upgrades. Each family member plays solo runs. The roster, best runs and news are shared.

## A run (10 minutes)
- Drag anywhere (floating joystick) or use WASD to move. Followers trail the leader 24px apart.
- Each hero has their own HP: class HP × 1.06 per hero level × 1.3 × upgrades. A hero at 0 is knocked down for 12s (healing shortens it) and gets back up at 35%. The run ends when everyone is down. Monsters target the nearest standing hero and are knocked back when they hit.
- Formations (Column, Wedge, Battle Line, Ring) set follower slots relative to the leader, rotated toward the direction of travel. Tougher classes fill the exposed slots first. You can switch mid-run (button or F) and set a default at camp.
- Class powers (`POWERS` in content.js): each class has one signature move on a 20–50s cooldown (runs start half charged). It fires automatically when its trigger condition is met (wantsPower in run.js), or early with a tap on the hero's button or keys 1–6. Damage scales with hero level and attack level.
- Attacks are automatic. Each class has one attack with 8 levels (`ATTACKS` and `ATTACK_LEVELS` in `content.js`).
- XP gems give level-ups. Each level-up offers 3 weighted choices:
  - upgrade a hero's attack;
  - recruit (a benched roster hero first, else a temporary wanderer; party max 6);
  - a relic (max 6 kinds, 5 ranks each).
- Elites every 75s and bosses drop chests (1 to 3 free upgrades plus gold). Each chapter has a mid-boss at 5:00 and a final boss at 10:00 that arrives with a ring of escorts. Killing the final boss clears the chapter.
- Monster HP scales +30% per minute plus a curve from minute 4 that levels off at 8:00 (`hpScale`), times the chapter's `diff`, times +3% per average hero level of the party (regular monsters only, not bosses). The cap is 300 on screen; far monsters are recycled.
- From minute 4, every 60s a ring of monsters spawns around the party, so standing still stops working.

## The campaign (`CHAPTERS` in content.js)
Five chapters around Longsaddle, the family's hometown. Each has its own wave table, bosses, ground filter and tint, decorations, and an intro and outro card (funny, a bit dark).

| # | Chapter | 5:00 | 10:00 |
|---|---|---|---|
| 1 | Trouble on the Trail | Grizzlenose, Goblin Boss | Grimtooth the Wolf-Chief |
| 2 | The Harpell Incident | Cousin Bidderdoo (a minotaur, this week) | The Harpell Flesh Golem |
| 3 | Bog Trolls of the Evermoors | Old Mother Mudgut (regenerates) | The Bog King (regenerates) |
| 4 | Night at the Hanging Tree | The Hangman | The Vampire Lord |
| 5 | Wyrm's End | High Priest of the Wyrm | Scorchgullet the Red (four-legged dragon drawn in `critters.js`, fire breath) |

- Dragon breath: every 4.5–6s within 300px, a red cone shows on the ground for 1s, then hits every hero inside it.
- Progress is per player: clearing chapter N unlocks N+1; cleared chapters can be replayed. Later chapters pay +15% per chapter; replaying a cleared chapter pays 80% of the win bonus.
- The leaderboard ranks by chapters cleared, then the best time on the next chapter, then total foes.

## Legends of Longsaddle (`LEGENDS` in content.js)
Preset companions who can appear in a level-up recruit offer (rolled per level-up offer: Kaew 4%, Karna 2.5%, Glabbagool 2.5%). A legend is never offered if a party member already has that name. They are temporary (like wanderers). They speak only when they join, use their power or go down, and their power replaces their class power.
- **Kaew**, orc barbarian (1.7× HP). "I can take it.": for 60s every hit on the party lands on Kaew instead (at 60%). If he goes down the effect ends: "I... could not take it."
- **Karna**, owlbear (Maul: hits the nearest 2+ foes). "HOO-RAWR!": stuns everything within 150px for 2.5s.
- **Glabbagool**, sentient gelatinous cube (Engulf: damage and slow aura). "Friends go inside now.": instantly eats up to 10 nearby non-boss monsters and heals 30%.
- The owlbear and cube are drawn in code (`critters.js`) since LPC has no art for them. To add a legend: add an entry to `LEGENDS`, plus a `case` in `usePower` (run.js) if the power is new.

## Between runs (server)
- Rewards: gold = coins + kills/8 + 5 per 30s + 250 for a victory (×Greed). Hero XP = 0.6 × run XP + 0.5/s + 200 for a victory (×Wisdom), given to every roster hero who ended in the party.
- A hero needs 100 × level XP to level up (max 20). Each level gives +4% damage and +6% HP, and the starting attack level is 1 + floor(level/5).
- Camp upgrades are in `UPGRADES`. Runs start with one hero; the first level-up always offers a companion (a benched roster hero or a wanderer).
- The server sanity-caps reported results and dedupes them by runId. It trusts the client otherwise; this is a family game, not a competitive ladder.

## Balance target (bot sim, `scratchpad/sim.cjs`)
- A first run with level-1 heroes dies at around 6 to 7 minutes.
- Veterans should clear the early chapters; chapter 5 should need a leveled party and upgrades.
