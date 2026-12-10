// Map layouts for Longsaddle and the three outlying regions.
// Plot ids here must match REGIONS in content.js.
// trees: [x, y, kind] in tiles (feet position). kinds: oak, oak2, autumn, pine1..4, pine_small, pine_tiny, sapling, dead
const W = 34, H = 24;
function grid(fill = ".") { return Array.from({ length: H }, () => Array(W).fill(fill)); }
function rect(g, x0, y0, x1, y1, ch) { for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) if (g[y] && x >= 0 && x < W) g[y][x] = ch; }
const rows = (g) => g.map((r) => r.join(""));
function hash(x, y, s = 0) { let h = (Math.round(x * 100) * 374761393 + Math.round(y * 100) * 668265263 + s * 974711) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; }
const T = 32;

function town() {
  const g = grid();
  rect(g, 0, 14, W - 1, 15, "d");         // the Long Road
  rect(g, 16, 0, 17, 14, "d");            // north lane to the hills
  rect(g, 11, 10, 22, 17, "d");           // town square
  rect(g, 16, 17, 17, 23, "d");           // south lane
  rect(g, 26, 19, 33, 23, "w"); rect(g, 29, 17, 33, 18, "w");
  rect(g, 6, 12, 7, 13, "d"); rect(g, 26, 12, 27, 13, "d"); rect(g, 6, 16, 7, 16, "d");
  return {
    id: "town", name: "Longsaddle", w: W, h: H, ground: rows(g),
    buildings: [
      { id: "hall", name: "Town Hall", x: 13, y: 5, w: 8, wallH: 4, style: "stone_slate", sign: "book" },
      { id: "post", name: "Trading Post", x: 3, y: 9, w: 6, wallH: 3, style: "timber", sign: "coin" },
      { id: "tavern", name: "The Gilded Unicorn", x: 24, y: 8, w: 6, wallH: 4, style: "brick_flowers", sign: "ale" },
      { id: "outfitter", name: "Outfitter", x: 4, y: 18, w: 5, wallH: 3, style: "stone", sign: "tools" },
      { id: "mansion", name: "Ivy Mansion", x: 1, y: 3, w: 7, wallH: 3, style: "brick", sign: null },
      { id: "lodge", name: "Adventurers' Lodge", x: 20, y: 19, w: 5, wallH: 3, style: "timber", sign: "sword" },
    ],
    lots: [
      { id: "t1", x: 9, y: 18, w: 4, h: 3 }, { id: "t2", x: 9, y: 21, w: 4, h: 3 },
      { id: "t3", x: 25, y: 2, w: 4, h: 3 }, { id: "t4", x: 9, y: 1, w: 4, h: 3 },
    ],
    exits: [
      { to: "forest", name: "Ivywood Forest", x: 0, y: 14, w: 1, h: 2, arrow: "←" },
      { to: "hills", name: "Saddleback Hills", x: 16, y: 0, w: 2, h: 1, arrow: "↑" },
      { to: "river", name: "Silverbend River", x: 33, y: 14, w: 1, h: 2, arrow: "→" },
    ],
    spawn: { forest: [1.5, 15], hills: [17, 1.5], river: [32.5, 15], default: [17, 16.5] },
    // where townsfolk like to stand (tile coords, feet)
    posts: { dorn: [27, 12.9], halvard: [16, 9.9], fenwick: [4.5, 6.9], briar: [19.5, 12.9], marta: [14.5, 17.4] },
    wander: [11.5, 10.8, 22, 17],
    lodgeYard: [18.5, 22.2, 25.5, 23.6],
    props: [
      ["well", 17.5 * T, 13 * T], ["cart", 12 * T, 12 * T], ["hay", 21.5 * T, 12 * T], ["barrel", 9.4 * T, 12.2 * T], ["barrel", 9.9 * T, 12.4 * T],
      ["stall", 13.5 * T, 17.6 * T], ["woodpile", 13.6 * T, 20.8 * T], ["lamp", 15.2 * T, 9.5 * T], ["lamp", 18.8 * T, 9.5 * T],
      ["outhouse", 31 * T, 12 * T], ["hay_stack", 3 * T, 23.4 * T], ["rowboat", 30 * T, 21.6 * T], ["campfire", 19 * T, 23 * T],
      ["target", 31.5 * T, 7 * T], ["flowers1", 9.5 * T, 8.6 * T], ["flowers2", 23 * T, 7.8 * T], ["bush", 12.4 * T, 9.4 * T],
      ["cattail", 26.3 * T, 19.6 * T], ["lily", 29 * T, 23 * T],
    ],
    trees: [[1, 1, "oak"], [23, 0.8, "pine1"], [31, 1.2, "oak2"], [33, 4, "pine2"], [0.6, 7.5, "oak"], [32.5, 9, "pine3"], [0.8, 12, "oak2"],
      [2, 21.5, "oak"], [0.5, 17, "pine1"], [14.6, 23.8, "oak2"], [20.6, 2.5, "oak"], [22.6, 4.3, "oak2"],
      [11.6, 9, "oak2"], [30.6, 5.5, "oak"], [33, 16, "oak2"], [25.6, 16.2, "oak"], [6.8, 23.8, "oak"], [1.5, 10.5, "pine3"]],
  };
}

function region(id, name, kind) {
  const g = grid();
  const plots = [];
  for (let i = 0; i < 10; i++) {
    const c = i % 5, r = Math.floor(i / 5);
    plots.push({ id: `${id}${i + 1}`, x: 2 + c * 6, y: 4 + r * 9, w: 4, h: 4 });
  }
  if (kind === "river") { rect(g, 0, 10, W - 1, 12, "w"); rect(g, 14, 10, 15, 12, "d"); }
  if (kind === "hills") {
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (hash(Math.floor(x / 3), Math.floor(y / 3), 5) < 0.3) g[y][x] = "p";
  }
  rect(g, 0, 21, W - 1, 21, "d");
  rect(g, 16, 21, 17, 23, "d");
  if (kind === "hills") for (const p of plots) rect(g, p.x - 1, p.y - 1, p.x + p.w, p.y + p.h, ".");
  for (const p of plots) rect(g, p.x + 1, p.y + p.h, p.x + 2, p.y + p.h, "d");

  // free spots for decoration: not near a plot, road or water
  const clear = (x, y, up = 3) => {
    if (x < 0.4 || x > W - 0.4 || y > H - 0.2) return false;
    if (y > 20.3 && y < 22.8) return false;
    if (x > 15 && x < 19 && y > 19) return false;
    if (kind === "river" && y > 9.6 && y < 13.4) return false;
    for (const p of plots) if (x > p.x - 0.35 && x < p.x + p.w + 0.35 && y > p.y - 0.2 && y < p.y + p.h + 1.3 + up * 0.55) return false;
    return true;
  };
  const trees = [], props = [];
  const kinds = {
    forest: ["pine_small", "oak", "pine_tiny", "oak2", "pine3", "sapling", "autumn", "pine4"],
    hills: ["pine_tiny", "dead", "pine_small", "sapling"],
    river: ["oak", "oak2", "sapling", "pine_small", "autumn"],
  }[kind];
  const density = { forest: 0.6, hills: 0.2, river: 0.32 }[kind];
  const step = kind === "forest" ? 1.4 : 1.6;
  for (let gy = 1.6; gy < H; gy += step) for (let gx = 0.8; gx < W; gx += step) {
    const jx = gx + (hash(gx, gy, 1) - 0.5) * 0.9, jy = gy + (hash(gx, gy, 2) - 0.5) * 0.6;
    if (hash(gx, gy, 3) > density) continue;
    let k = kinds[Math.floor(hash(gx, gy, 4) * kinds.length)];
    if (jy < 3.6 && kind === "forest") k = ["pine1", "pine2", "pine3", "oak"][Math.floor(hash(gx, gy, 9) * 4)];
    if (kind === "hills" && jy < 4) continue;
    if (jy > 8.5 && jy < 13.5 && !["pine_small", "pine_tiny", "sapling", "dead"].includes(k)) k = ["pine_small", "pine_tiny", "sapling"][Math.floor(hash(gx, gy, 8) * 3)];
    const up = /^pine\d/.test(k) ? 4.8 : k === "sapling" || k === "pine_tiny" || k === "dead" ? 2 : 3.2;
    if (!clear(jx, jy, up)) continue;
    trees.push([jx, jy, k]);
  }
  const scatter = (list, n, seed) => {
    for (let i = 0, tries = 0; i < n && tries < 400; tries++) {
      const x = 0.8 + hash(tries, seed, 11) * (W - 1.6), y = 1 + hash(tries, seed, 12) * (H - 2);
      if (!clear(x, y, 0.6)) continue;
      if (kind === "hills" && y < 4.2) continue;
      if (trees.some(([tx, ty]) => Math.abs(tx - x) < 1.2 && Math.abs(ty - y) < 1)) continue;
      props.push([list[i % list.length], x * T, y * T]); i++;
    }
  };
  if (kind === "forest") scatter(["bush", "flowers1", "bush2", "log", "flowers3"], 14, 1);
  if (kind === "hills") {
    for (let x = 1; x < W; x += 1.9) if (!(x > 14 && x < 20)) props.push(["cliff", x * T, (3.4 + hash(x, 1, 3) * 0.4) * T]);
    scatter(["boulder", "rocks", "rock_big", "spikes", "rocks", "bush"], 22, 2);
  }
  if (kind === "river") {
    for (let x = 0.5; x < W; x += 1.3) { if (x > 13.2 && x < 16.8) continue; if (hash(x, 3, 3) < 0.45) props.push([hash(x, 4, 4) < 0.5 ? "cattail" : "cattail2", x * T, (hash(x, 5, 5) < 0.5 ? 10.4 : 13.5) * T]); }
    for (let x = 2; x < W; x += 3.3) if (!(x > 12.5 && x < 17)) props.push(["lily", (x + hash(x, 6, 6)) * T, (11.2 + hash(x, 7, 7) * 1.2) * T]);
    props.push(["rowboat", 6 * T, 12.2 * T], ["rowboat", 26 * T, 11.8 * T]);
    scatter(["bush", "flowers2", "flowers1", "bush2"], 10, 3);
  }
  const exits = [{ to: "town", name: "Longsaddle", x: 16, y: 23, w: 2, h: 1, arrow: "↓" }];
  return { id, name, w: W, h: H, ground: rows(g), kind, plots, buildings: [], lots: [], exits, props, trees, spawn: { default: [17, 22.5] } };
}

export const WORLD = {
  town: town(),
  forest: region("forest", "Ivywood Forest", "forest"),
  hills: region("hills", "Saddleback Hills", "hills"),
  river: region("river", "Silverbend River", "river"),
};
