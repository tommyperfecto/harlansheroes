# The Adventures of Harlan's Heroes

A survivors-style horde game for a D&D family. You build a party of heroes that follow your leader in a line. Two ways to play: **free play** around Longsaddle (no clock, survive as long as you can) and **story campaigns** with cut scenes in tiers (Tier I: *The Lost Forge* and *Wings over Emberfall*, five chapters each). Gold goes into a deep Guild Tree; heroes pick subclasses and feats, and every class has a role (Defenders tank, melee builds Fury). Rare legends join your camp for good once found. Rosters, gold, upgrades, best nights and campaign progress are shared on a family leaderboard. See `DESIGN.md`.

- **To rename story characters and places, edit `public/js/names.js`.** The story scripts are in `public/js/campaigns.js`.

- `npm run dev`: local server on :8888 with an in-memory camp (password `test`)
- Deployed on Netlify: static `public/` plus `netlify/functions/api.mjs` (Netlify Blobs store `hh-horde`). Set `TOWN_CODE` to the camp password.
- Sprites: `node tools/build-sprites.mjs <path to Universal-LPC-Spritesheet-Character-Generator>` rebuilds `public/assets/lpc`.
- The previous game (Downtime Activities) is archived under the git tag `town-game-v1`.
