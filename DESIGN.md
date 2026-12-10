# Harlan's Heroes: Downtime Activities: Design

A cozy, asynchronous town-life game for a D&D group. It's like Animal Crossing for D&D fans. Everyone lives in **Longsaddle**, a frontier town on the Long Road. You run businesses, trade with each other, help the townsfolk, and rise in standing. It is played on phones, a few minutes at a time, on very different schedules.

## Design pillars
1. **Asynchronous by default.** Nobody ever has to be online at the same time as anyone else.
2. **Being away never puts you behind, and grinding never puts you far ahead.** Downtime Days bank up to a cap, and business storage is capped too.
3. **Cooperative.** Players depend on each other's resources and businesses, but there is always an NPC fallback.
4. **Separate from the real campaign.** Your D&D sheet gives your character a flavor and a small head start. Nothing earned here goes back to the table.

## Characters
- Players sign in with the town password and their name. Each player can have up to 3 characters.
- **Heritage** comes from the SRD 5.1/5.2 (CC-BY-4.0): Human, Elf, Half-Elf, Dwarf, Halfling, Gnome, Orc, Half-Orc, Dragonborn, Goliath and Tiefling. It sets the paper doll's head, ears, horns, tail, size and skin options.
- **Class** comes from the 12 SRD classes. It only adds visual flair: a rogue gets a red neck bandana and a dagger, a wizard gets a pointed hat and a staff.
- **Ability scores** are typed in from the real sheet (3–20). They become six downtime skills. The starting bonus is the ability modifier, clamped to −1…+3.

| Ability | Skill | Used for |
|---|---|---|
| STR | Labor | Lumber and mining work, hauling |
| DEX | Craft | Fishing, fine work, odd jobs |
| CON | Stamina | +5% yield per point on any hands-on work |
| INT | Commerce | Better Trading Post prices, bookkeeping jobs |
| WIS | Husbandry | Fishing, foraging, reading the weather |
| CHA | Presence | Tavern socializing, townsfolk, hiring |

- Skills grow with **Standing** (see below). The cap is +10.

## Pacing: Downtime Days
- Each **player** (not each character) earns 1 Day every 12 hours, banked up to 10.
- **Costs 1 Day:** working your own operation by hand, or an odd job in town. Odd jobs pay in coin or in stone, fish and timber, so a one-plot hero can still gather everything.
- **Starter goals** (a checklist on the HUD) teach the loop and pay a little gold and Renown each.
- **Free:** buying and selling, trading, building, hiring, collecting, requests, the daily ale at the tavern, gifts, travel.

## Plots and operations
- **Rural plots:** 10 each in Ivywood Forest, Saddleback Hills and Silverbend River. A player's characters can own up to 2 + Standing level of them, capped at 10.
- **Town lots:** 4 in Longsaddle, at most 2 per character. They hold businesses in Phase 2.
- Plots get more expensive with each one you own.

| Operation | Region | Produces | Rare find |
|---|---|---|---|
| Lumber Camp | Forest | Logs | Heartwood |
| Quarry | Hills | Stone, iron ore | Gemstones |
| Fishery | River | Fish | Pearls |

- **Levels 1–3.** Each level adds a staff slot and boosts output. Upgrades cost gold **plus resources from the other regions**, which is the reason to trade.
- **Hands-on work (1 Day):** a d20 + skill check against DC 12. The tiers are fumble, fail, success, great and crit, and the yield and rare finds scale with the tier.
- **Staffed work is passive.** Workers produce a little every real hour (a full day's output per 24 hours). Wages come out of the owner's purse once a day.
- **Storage caps at 3 days of output.** You collect it for free.

## Staffing
- Longsaddle has a shared pool of named townsfolk. They have families: hiring Marta's son Pell makes Marta like you.
- Each worker has a skill level (1–5), a daily wage, morale (0–100) and one or two **traits**:
  - **Hard Worker:** +25% output.
  - **Green:** −30% output at first, improving with each week of employment. Cheap.
  - **Veteran:** +40% output, at nearly double the wage.
  - **Strong:** +20% at lumber and quarry work.
  - **Angler:** +30% at fisheries.
  - **Honest:** better odds of a rare find; catches thieves.
  - **Sticky Fingers:** sometimes stock goes missing.
  - **Drinker:** sometimes absent.
  - **Superstitious:** won't work one day in seven.
  - **Chatty:** −15% at rural work (a bonus at taverns in Phase 2).
  - **Local Favorite:** +1 Renown per day employed.
- **Unpaid wages** cost morale and Renown, and workers at zero morale quit. Paying fairly slowly raises morale.
- **Incidents** happen about 6% of days per operation and wait in your inbox for a decision. Examples: an injury (pay the healer?), a demand for a raise, a rare find, a caught thief, or a merchant offering a premium for your stock.

## Economy
- **Trading Post (NPC):** always buys and sells every resource at poor rates (it sells at 160% of base value and buys at 60%). Commerce improves the rates, and prices drift daily.
- **Trade Board:** players post offers, and the goods are held in escrow until someone accepts. Completed trades give both sides Renown.
- **Gifts:** send resources or gold to any character.
- **Outfitter:** sells tools that add to hands-on checks: axes for lumber, picks for the quarry, nets for fishing.

## Renown and Standing
- **Renown sources:** townsfolk requests (the main one), hiring locals, upgrading operations, player trades, the daily ale, donations, and keeping staff paid.
- **Standing levels:** Newcomer, Resident, Neighbor, Citizen, Notable, Pillar of the Community, Alderman, Councilor, Elder and Luminary.
- **Each level gives** +1 skill point to spend at the Town Hall and +1 rural plot allowance.

## Adventurers' Lodge (follower missions)
- A garrison-style mission table, personal to each hero. It costs no Downtime Days and pays out over real hours.
- **Recruits:** 3 new hopefuls each day, each with a random heritage, class, paper doll and 1–2 traits. The first recruit is free, then each costs 40 + 25 × company size. Company size is 3 + one per two Standing ranks, up to 8.
- **Missions:** 5 on the board, refreshed every 2 hours, and each leaves the board after 24h. A mission has a level, 1–3 party slots, threats, a setting, a duration of 1–12h, a supply cost, and rewards: gold, sometimes resources or a rare find, Renown and XP.
- **Threats** (Brutes, Wild magic, Traps & locks, Beasts, Undead, Tricky talks, Swarms, Curses): each class counters two, and each adventurer counters one threat per mission.
- **Odds** = 5% + 30% × party fill + 60% split across countered threats, scaled down for adventurers below the mission level, plus traits (Lucky, Lone Wolf, Cheerful, and home-terrain bonuses). The chance is locked in at send time and rolled when the party returns.
- Failure gives half XP, and each non-Hardy adventurer has a 50% chance to rest for 3 hours. Adventurers level up to 10.

## Townsfolk requests
- Three requests are open at a time on the Town Hall board. Each comes from a named NPC, for example "Marta needs 30 logs to rebuild her bakery's roof."
- Deliver the goods or gold for gold, Renown and friendship.
- Requests expire after 5 days, and new ones rotate in.

## Phases
- **Phase 1 (this build):** character creator, Longsaddle and region maps, plots, operations, staffing and incidents, the Trading Post, Trade Board, Outfitter, requests, the tavern, Standing, and the Day bank.
- **Phase 2:** town lot businesses that the owner runs or staffs, such as a general store, quartermaster or tavern. They sell to NPCs and to other players.
- **Phase 3:** the town council. Cooperative seats unlock with Renown and come with policies: the Reeve sets taxes, the Master of Coin funds projects, the Captain of the Watch protects plots, and the High Priest declares festivals. Also town events, decorating, and the shared goal of a town charter.

## Art and licensing
- **Art:** characters and tiles come from the Liberated Pixel Cup (LPC) asset set, under CC-BY-SA 3.0, GPL 3.0, OGA-BY 3.0 and related licenses. Full attribution is on the in-game Credits page and in `public/assets/lpc/CREDITS.md` and `public/credits/`.
- **Rules content:** heritage and class names come from the System Reference Document 5.1/5.2 by Wizards of the Coast, licensed CC-BY-4.0.
- **Setting:** Longsaddle is from the Forgotten Realms, which is Wizards of the Coast's IP. This is a private, non-commercial fan game for one family, and it should not be published publicly as-is.
