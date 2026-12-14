// Tile map renderer: autotiled LPC terrain, composed buildings, props.
export const TS = 32;
const SHEETS = {
  grass: "grass.png", dirt: "dirt.png", dirt2: "dirt2.png", water: "watergrass.png", ext: "exterior.png", deco: "deco.png",
  out: "outside.png", con: "conifers.png", house: "house.png", signs: "signs.png", terrain: "terrain.png",
  mtn: "mountains.png", rock: "rock.png", plants: "plants.png",
};
const img = {};
export async function loadTiles() {
  await Promise.all(Object.entries(SHEETS).map(([k, f]) => new Promise((res) => {
    if (img[k]) return res();
    const i = new Image(); i.onload = () => { img[k] = i; res(); }; i.onerror = res; i.src = `/assets/tiles/${f}`;
  })));
}

// ---- props: [sheet, sx, sy, sw, sh, footOffsetY] (anchor = bottom-center of box minus foot) ----
export const PROPS = {
  pine1: ["con", 391, 1, 82, 157, 6], pine2: ["con", 487, 2, 74, 158, 6], pine_big: ["con", 641, 2, 127, 215, 18],
  pine3: ["con", 303, 3, 73, 154, 8], pine4: ["con", 225, 8, 63, 149, 4], pine_small: ["con", 580, 11, 56, 78, 4],
  pine_tiny: ["con", 590, 101, 38, 80, 4], sapling: ["con", 240, 160, 36, 64, 2],
  oak_top: ["out", 194, 0, 94, 80, 0], oak_top2: ["out", 290, 16, 94, 80, 0], oak_trunk: ["out", 17, 448, 64, 73, 6],
  autumn_top: ["out", 194, 224, 94, 80, 0], dead_tree: ["out", 394, 258, 76, 92, 6],
  woodpile: ["out", 487, 453, 52, 55, 2], sacks: ["out", 480, 513, 64, 63, 2], log: ["out", 386, 464, 30, 32, 2],
  ship: ["out", 557, 832, 467, 189, 30], rowboat: ["out", 737, 898, 127, 62, 6], fish: ["out", 586, 801, 48, 28, 0],
  outhouse: ["deco", 360, 356, 47, 88, 2], well: ["deco", 448, 416, 64, 96, 2], cart: ["deco", 196, 514, 82, 62, 2],
  fountain: ["deco", 2, 516, 62, 62, 2], hay: ["deco", 5, 649, 51, 78, 2], hay_stack: ["deco", 96, 686, 128, 50, 2],
  barrel: ["deco", 67, 710, 25, 53, 2], wheelbarrow: ["deco", 224, 656, 64, 50, 2], woodshed: ["deco", 288, 656, 128, 107, 2],
  campfire: ["deco", 256, 1527, 32, 40, 2], target: ["deco", 142, 1517, 34, 48, 2], stall: ["deco", 401, 1352, 91, 81, 2],
  stocks: ["deco", 199, 1408, 116, 71, 2], tent: ["deco", 386, 1733, 124, 150, 4], tent_big: ["deco", 386, 1733, 124, 150, 4] /* the sheet's big tent is loose pieces, so it reuses the whole small one */,
  fence_h: ["deco", 0, 352, 160, 48, 4], lamp: ["deco", 384, 2, 23, 30, 0], wagon: ["deco", 192, 160, 128, 200, 6],
  sign_post: ["deco", 192, 128, 64, 64, 2], banner_red: ["deco", 96, 1050, 32, 72, 0],
  anvil: ["out", 586, 480, 36, 40, 2], crate: ["deco", 369, 457, 64, 48, 2],
  cave: ["mtn", 32, 160, 64, 72, 2], cliff: ["mtn", 176, 16, 62, 124, 4], boulder: ["mtn", 320, 222, 34, 34, 2],
  rock_big: ["rock", 0, 0, 32, 32, 2], rocks: ["rock", 32, 0, 32, 32, 4], spikes: ["mtn", 0, 254, 32, 34, 2],
  cattail: ["plants", 32, 416, 32, 64, 2], cattail2: ["plants", 64, 416, 32, 64, 2], lily: ["plants", 32, 480, 32, 32, 8],
  bush: ["plants", 192, 424, 32, 24, 2], bush2: ["plants", 256, 424, 40, 24, 2],
  flowers1: ["plants", 0, 160, 32, 32, 6], flowers2: ["plants", 96, 160, 32, 32, 6], flowers3: ["plants", 192, 192, 32, 32, 6],
};
// hanging shop signs on the deco sheet (32x32 cells starting at 192,0)
export const SIGNS = { sword: [224, 4], shield: [224, 4], bag: [256, 4], potion: [320, 4], book: [192, 36], ale: [224, 36], inn: [256, 36], tools: [320, 36], coin: [288, 4], anchor: [288, 36] };

// ---- building styles on the exterior sheet: wall 3x3 block and 4-row gable roof block (tile coords) ----
const STYLES = {
  stone: { wall: [0, 2], roof: [0, 5] },
  brick: { wall: [0, 9], roof: [0, 12] },
  brick_flowers: { wall: [12, 16], roof: [0, 12] },
  timber: { wall: [0, 16], roof: [9, 12] },
  stone_slate: { wall: [0, 2], roof: [0, 12] },
};

function hash(x, y, s = 0) { let h = (x * 374761393 + y * 668265263 + s * 2147483647) | 0; h = (h ^ (h >>> 13)) * 1274126177; return ((h ^ (h >>> 16)) >>> 0) / 4294967296; }

// ---- terrain ----
// map.ground: array of strings. '.' grass, 'd' dirt road, 'w' water, 'p' plowed/dark dirt
const TERRAIN = { d: "dirt", w: "water", p: "dirt2" };
function drawAutotile(ctx, sheet, map, ch, x, y) {
  const S = img[sheet]; if (!S) return;
  const same = (cx, cy) => { if (cx < 0 || cy < 0 || cy >= map.h || cx >= map.w) return true; return map.ground[cy][cx] === ch; };
  const H = TS / 2;
  for (const [dx, dy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
    const h = same(x + dx, y), v = same(x, y + dy), d = same(x + dx, y + dy);
    let tc, tr;
    if (h && v && d) { tc = Math.floor(hash(x, y, 7) * 3); tr = 5; }
    else if (h && v) { [tc, tr] = dx > 0 ? (dy > 0 ? [1, 0] : [1, 1]) : (dy > 0 ? [2, 0] : [2, 1]); }
    else if (h) { tc = 1; tr = dy < 0 ? 2 : 4; }
    else if (v) { tc = dx < 0 ? 0 : 2; tr = 3; }
    else { tc = dx < 0 ? 0 : 2; tr = dy < 0 ? 2 : 4; }
    const qx = dx < 0 ? 0 : H, qy = dy < 0 ? 0 : H;
    ctx.drawImage(S, tc * TS + qx, tr * TS + qy, H, H, x * TS + qx, y * TS + qy, H, H);
  }
}
export function renderGround(map) {
  const c = document.createElement("canvas"); c.width = map.w * TS; c.height = map.h * TS;
  const ctx = c.getContext("2d");
  for (let y = 0; y < map.h; y++) for (let x = 0; x < map.w; x++) {
    const v = Math.floor(hash(x, y) * 3);
    ctx.drawImage(img.grass, v * TS, 5 * TS, TS, TS, x * TS, y * TS, TS, TS);
  }
  for (const ch of Object.keys(TERRAIN)) for (let y = 0; y < map.h; y++) for (let x = 0; x < map.w; x++) if (map.ground[y][x] === ch) drawAutotile(ctx, TERRAIN[ch], map, ch, x, y);
  return c;
}

// ---- buildings ----
// b: {x, y (top-left tile of the wall), w (tiles, >=3), wallH (>=3), style, sign}
export function buildingRect(b) { return { x: b.x * TS, y: (b.y - 3) * TS, w: b.w * TS, h: (b.wallH + 3) * TS }; }
export function drawBuilding(ctx, b) {
  const E = img.ext; if (!E) return;
  const st = STYLES[b.style] || STYLES.stone;
  const col = (i, n) => (i === 0 ? 0 : i === n - 1 ? 2 : 1);
  // wall
  for (let r = 0; r < b.wallH; r++) for (let i = 0; i < b.w; i++) {
    const sr = r === 0 ? 0 : r === b.wallH - 1 ? 2 : 1;
    ctx.drawImage(E, (st.wall[0] + col(i, b.w)) * TS, (st.wall[1] + sr) * TS, TS, TS, (b.x + i) * TS, (b.y + r) * TS, TS, TS);
  }
  // windows on middle rows, door at bottom center
  const doorX = b.x + Math.floor(b.w / 2);
  for (let r = 1; r < b.wallH - 2; r++) for (let i = 1; i < b.w - 1; i++) {
    if (Math.abs(b.x + i - doorX) < 1) continue;
    if ((i % 2 === 1)) ctx.drawImage(E, 7 * TS, 9 * TS, TS, TS, (b.x + i) * TS, (b.y + r) * TS, TS, TS);
  }
  for (let i = 1; i < b.w - 1; i++) if (Math.abs(b.x + i - doorX) >= 2 && i % 2 === 0 && b.wallH >= 3) ctx.drawImage(E, 7 * TS, 9 * TS, TS, TS, (b.x + i) * TS, (b.y + b.wallH - 2) * TS, TS, TS);
  ctx.drawImage(E, 3 * TS, 9 * TS, TS, 2 * TS, doorX * TS, (b.y + b.wallH - 2) * TS, TS, 2 * TS);
  // roof: 4 rows, bottom row overlaps wall top
  for (let r = 0; r < 4; r++) for (let i = 0; i < b.w; i++) {
    ctx.drawImage(E, (st.roof[0] + col(i, b.w)) * TS, (st.roof[1] + r) * TS, TS, TS, (b.x + i) * TS, (b.y - 3 + r) * TS, TS, TS);
  }
  if (b.sign && SIGNS[b.sign] && img.deco) {
    const [sx, sy] = SIGNS[b.sign];
    ctx.drawImage(img.deco, sx, sy, 32, 30, (doorX + 1) * TS + 2, (b.y + b.wallH - 3) * TS + 8, 32, 30);
  }
}

export function drawProp(ctx, kind, fx, fy, scale = 1) {
  const p = PROPS[kind]; if (!p || !img[p[0]]) return;
  const [sh, sx, sy, sw, shh, foot] = p;
  const w = sw * scale, h = shh * scale;
  ctx.drawImage(img[sh], sx, sy, sw, shh, Math.round(fx - w / 2), Math.round(fy - h + foot * scale), Math.round(w), Math.round(h));
}
export function propBox(kind, fx, fy, scale = 1) {
  const p = PROPS[kind]; if (!p) return null;
  const w = p[3] * scale, h = p[4] * scale;
  return { x: fx - w / 2, y: fy - h + p[5] * scale, w, h };
}
// a deciduous tree = trunk + canopy
export function drawOak(ctx, fx, fy, variant = "oak_top") {
  drawProp(ctx, "oak_trunk", fx, fy);
  drawProp(ctx, variant, fx, fy - 40);
}
export const tileImg = (k) => img[k];
