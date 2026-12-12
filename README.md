# Harlan's Heroes: Night of the Horde

A survivors-style horde game for a D&D family. You build a party of heroes that follow your leader in a line, survive ten minutes of monsters, and slay the Vampire Lord. Rosters, gold, upgrades and best runs are shared on a family board. See `DESIGN.md`.

- `npm run dev`: local server on :8888 with an in-memory camp (password `test`)
- Deployed on Netlify: static `public/` plus `netlify/functions/api.mjs` (Netlify Blobs store `hh-horde`). Set `TOWN_CODE` to the camp password.
- Sprites: `node tools/build-sprites.mjs <path to Universal-LPC-Spritesheet-Character-Generator>` rebuilds `public/assets/lpc`.
- The previous game (Downtime Activities) is archived under the git tag `town-game-v1`.
