# The Adventures of Harlan's Heroes

A survivors-style horde game for a D&D family. Before each run you place your party in a formation (open spots can be filled by wanderers you meet, and recruited to camp afterwards). Two ways to play: **free play** around Longsaddle (no clock, survive as long as you can) and **story campaigns** with cut scenes in tiers (Tier I: *The Lost Forge* and *Wings over Emberfall*; Tier II: *Crown of the Five Wyrms*; five chapters each). Gold goes into the Guild Tree (five talent trees that help every hero) and into each hero's own Training; heroes pick subclasses and feats, and every class has a role (Defenders tank, melee builds Fury). Rare legends join your camp for good once found. Rosters, gold, upgrades, best nights and campaign progress are shared on a family leaderboard. See `DESIGN.md`.

- **To make it your table's world, edit `public/js/names.js`.** Every name in the game is there: campaign and chapter titles and their card blurbs, every person, place, villain and boss, the cult's titles and ranks, the locked upcoming campaigns, the free-play home town (Longsaddle by default) with its five places and ten bosses, and the legends (Kaew, Karna, Glabbagool). Names can use other names (`"Red Cloaks over {town}"`), so changing `town` updates every line that mentions it. Commit and redeploy to apply. The story scripts (dialogue, fights) are in `public/js/campaigns.js`; recaps, the journal's who's-who and boss intro lines are in `public/js/story.js`.

- `npm run dev`: local server on :8888 with an in-memory camp (password `test`)
- Deployed on Netlify: static `public/` plus `netlify/functions/api.mjs` (Netlify Blobs store `hh-horde`). Set `TOWN_CODE` to the camp password.
- Sprites: `node tools/build-sprites.mjs <path to Universal-LPC-Spritesheet-Character-Generator>` rebuilds `public/assets/lpc`.
- The previous game (Downtime Activities) is archived under the git tag `town-game-v1`.
