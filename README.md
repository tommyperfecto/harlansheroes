# Harlan's Heroes: Downtime Activities

A cozy, asynchronous town-life game in Longsaddle for a D&D group. See `DESIGN.md`.

- `npm run dev`: local server on :8888 with an in-memory town (password `test`)
- `npm test`: headless simulation of the game rules
- Deployed on Netlify: static `public/` + `netlify/functions/api.mjs` (Netlify Blobs). Set `TOWN_CODE` to the town password.
