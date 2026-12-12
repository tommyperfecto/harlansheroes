# Harlan's Heroes: Night of the Horde: design

## Pitch
A survivors-like (auto-attacks, waves of monsters, pick-one-of-three level-ups) where you build a party instead of one character. The party follows the leader in a chain. Each hero's class is a weapon. Between runs, heroes level up permanently and gold buys camp upgrades. Each family member plays solo runs. The roster, best runs and news are shared.

## A run (10 minutes)
- Drag anywhere (floating joystick) or use WASD to move. Followers trail the leader 24px apart.
- One shared HP pool: the sum of each hero's class HP (×1.06 per hero level), times 1.3, times upgrades. Hits on followers deal 60% damage. Monsters are knocked back when they hit.
- Attacks are automatic. Each class has one attack with 8 levels (`ATTACKS` and `ATTACK_LEVELS` in `content.js`).
- XP gems give level-ups. Each level-up offers 3 weighted choices:
  - upgrade a hero's attack;
  - recruit (a benched roster hero first, else a temporary wanderer; party max 6);
  - a relic (max 6 kinds, 5 ranks each).
- Elites every 75s and bosses drop chests (1 to 3 free upgrades plus gold). The Minotaur comes at 5:00. The Vampire Lord comes at 10:00 with a ring of spawn. Killing him wins the run.
- Monsters by minute: rats and zombies → skeletons and goblins → wolf-men and orcs → lizardfolk and boar-men → vampire spawn and trolls. HP scales +25% per minute. The cap is 300 on screen; far monsters are recycled.

## Between runs (server)
- Rewards: gold = coins + kills/8 + 5 per 30s + 250 for a victory (×Greed). Hero XP = 0.6 × run XP + 0.5/s + 200 for a victory (×Wisdom), given to every roster hero who ended in the party.
- A hero needs 100 × level XP to level up (max 20). Each level gives +4% damage and +6% HP, and the starting attack level is 1 + floor(level/5).
- Camp upgrades are in `UPGRADES`. Runs start with one hero; the first level-up always offers a companion (a benched roster hero or a wanderer).
- The server sanity-caps reported results and dedupes them by runId. It trusts the client otherwise; this is a family game, not a competitive ladder.

## Balance target (bot sim, `scratchpad/sim.cjs`)
- A first run with level-1 heroes dies at around 6 to 7 minutes.
- Veterans (level 8, a few upgrades) should reach or beat the Vampire Lord.
