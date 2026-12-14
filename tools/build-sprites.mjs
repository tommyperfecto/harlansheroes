// Pulls a curated set of LPC character layers from a sparse clone of the
// Universal LPC Spritesheet Character Generator and writes them into
// public/assets/lpc, plus a manifest and credits.
// Usage: node tools/build-sprites.mjs <path-to-generator-clone>
import { execFileSync } from "node:child_process";
import { mkdirSync, copyFileSync, writeFileSync, existsSync } from "node:fs";
import { dirname, join } from "node:path";

const GEN = process.argv[2];
const OUT = new URL("../public/assets/lpc/", import.meta.url).pathname;
const BODIES = ["male", "female"];
const ANIM = "walk";
const git = (...a) => execFileSync("git", ["-C", GEN, ...a], { encoding: "utf8", maxBuffer: 64 << 20 });
const def = (p) => JSON.parse(git("show", `HEAD:sheet_definitions/${p}.json`));

// id -> [definition path, variant (for pre-colored sheets)]
export const LAYERS = {
  body: ["body/body"],
  head_human_m: ["head/heads/human/heads_human_male"], head_human_f: ["head/heads/human/heads_human_female"],
  head_orc_m: ["head/heads/fantasy/heads_orc_male"], head_orc_f: ["head/heads/fantasy/heads_orc_female"],
  head_lizard_m: ["head/heads/reptile/heads_lizard_male"], head_lizard_f: ["head/heads/reptile/heads_lizard_female"],
  ears_elven: ["head/ears/head_ears_elven"], ears_medium: ["head/ears/head_ears_medium"], ears_long: ["head/ears/head_ears_long"],
  horns_curled: ["head/appendages/head_horns_curled"], horns_back: ["head/appendages/head_horns_backwards"],
  tail_lizard: ["body/lizard/tail_lizard"],
  hair_plain: ["hair/short/hair_plain"], hair_messy: ["hair/short/hair_messy1"], hair_parted: ["hair/short/hair_parted"],
  hair_pixie: ["hair/short/hair_pixie"], hair_bob: ["hair/bob/hair_bob"], hair_long: ["hair/long/hair_long"],
  hair_long_messy: ["hair/long/hair_long_messy"], hair_xlong: ["hair/xlong/hair_xlong"], hair_ponytail: ["hair/braids/hair_ponytail"],
  hair_braid: ["hair/braids/hair_braid"], hair_topknot: ["hair/braids/hair_topknot_short"], hair_curly: ["hair/curly/hair_curly_short"],
  hair_afro: ["hair/afro/hair_afro"], hair_dreads: ["hair/afro/hair_dreadlocks_short"], hair_buzz: ["hair/bald/hair_buzzcut"],
  hair_balding: ["hair/bald/hair_balding"], hair_mohawk: ["hair/bald/hair_shorthawk"], hair_spiked: ["hair/spiky/hair_spiked"],
  beard_full: ["hair/beards/beards_beard"], beard_medium: ["hair/beards/beards_medium"], beard_trimmed: ["hair/beards/beards_trimmed"],
  beard_winter: ["hair/beards/beards_winter"], mustache: ["hair/mustaches/beards_mustache"], mustache_handlebar: ["hair/mustaches/beards_handlebar"],
  pants: ["legs/pants/legs_pants"], skirt: ["legs/skirts/legs_skirts_plain"],
  boots: ["feet/boots/feet_boots_basic"], shoes: ["feet/shoes/feet_shoes_basic"],
  shirt_long: ["torso/shirts/longsleeve/torso_clothes_longsleeve"], shirt_short: ["torso/shirts/shortsleeve/torso_clothes_shortsleeve"],
  shirt_laced_maroon: ["torso/shirts/longsleeve/torso_clothes_longsleeve_laced", "maroon"],
  shirt_laced_forest: ["torso/shirts/longsleeve/torso_clothes_longsleeve_laced", "forest"],
  tunic_white: ["torso/shirts/torso_clothes_tunic", "white"], tunic_forest: ["torso/shirts/torso_clothes_tunic", "forest"],
  robe_blue: ["torso/shirts/torso_clothes_robe", "blue"], robe_red: ["torso/shirts/torso_clothes_robe", "red"],
  robe_white: ["torso/shirts/torso_clothes_robe", "white"], robe_black: ["torso/shirts/torso_clothes_robe", "black"],
  robe_purple: ["torso/shirts/torso_clothes_robe", "purple"], robe_green: ["torso/shirts/torso_clothes_robe", "forest green"],
  armour_leather: ["torso/armour/torso_armour_leather"], chainmail: ["torso/torso_chainmail"], armour_plate: ["torso/armour/torso_armour_plate"],
  belt_leather: ["torso/waist/belt_leather", "brown"], sash_orange: ["torso/waist/belt_sash", "orange"],
  sash_forest: ["torso/waist/belt_sash", "forest"], sash_purple: ["torso/waist/belt_sash", "purple"],
  scarf: ["headwear/neck/neck_scarf"], amulet_star: ["headwear/neck/charms/neck_amulet_star", "gold_yellow"],
  amulet_purple: ["headwear/neck/charms/neck_amulet_star", "silver_purple"], beads: ["headwear/neck/neck_necklace_beaded_small"],
  cape: ["torso/cape/cape_solid"], bracers: ["arms/wrists/arms_bracers"],
  bandana: ["headwear/coverings/bandana/hat_bandana"], wizard_hat: ["headwear/hats/magic/hat_magic_wizard", "blue"],
  hood: ["headwear/coverings/hoods/hat_hood_cloth"], feather_cap: ["headwear/hats/caps/hat_cap_cavalier", "red"], cap_plume: ["headwear/hats/caps/hat_cap_cavalier_feather", "white"],
  headband: ["headwear/coverings/headbands/hat_headband_tied"],
  tabard: ["torso/jacket/torso_jacket_tabard", "red"],
  dagger: ["weapons/sword/weapon_sword_dagger", "dagger"], longsword: ["weapons/sword/weapon_sword_longsword"],
  rapier: ["weapons/sword/weapon_sword_rapier"], mace: ["weapons/blunt/weapon_blunt_mace"], waraxe: ["weapons/blunt/weapon_blunt_waraxe"],
  staff: ["weapons/magic/weapon_magic_simple", "simple"], gnarled: ["weapons/magic/weapon_magic_gnarled", "medium"],
  crystal: ["weapons/magic/weapon_magic_crystal", "purple"], quiver: ["torso/backpack/quiver"],
  shield_round: ["weapons/shields/shield_round", "brown"], shield_crusader: ["weapons/shields/engrailed/shield_crusader"],
  tool_axe: ["tools/tool_axe"], tool_pickaxe: ["tools/tool_pickaxe"],
  // monsters
  body_skeleton: ["body/special/body_skeleton"], body_zombie: ["body/special/body_zombie", "zombie"],
  head_skeleton: ["head/heads/undead/heads_skeleton"], head_zombie: ["head/heads/undead/heads_zombie"],
  head_goblin: ["head/heads/fantasy/heads_goblin"], head_troll: ["head/heads/fantasy/heads_troll"],
  head_wolf: ["head/heads/beast/heads_wolf_male"], head_rat: ["head/heads/farm/heads_rat"],
  head_boar: ["head/heads/beast/heads_boarman"], head_minotaur: ["head/heads/beast/heads_minotaur"],
  head_vampire: ["head/heads/undead/heads_vampire"], wings_bat: ["body/wings/wings_bat", "black"], tail_wolf: ["body/tails/tail_wolf", "black"],
  wings_dragon: ["body/lizard/wings_lizard"], head_frank: ["head/heads/undead/heads_frankenstein"],
};

// Pre-colored sheets that can still take the player's outfit color: either their
// cloth ramp is a standard one (base names it), or "auto" maps their shades by brightness.
const RECOLOR = {
  shirt_laced_maroon: [{ material: "cloth", base: "maroon" }], shirt_laced_forest: [{ material: "cloth", base: "forest" }],
  tunic_forest: [{ material: "cloth", base: "forest" }], tunic_white: [{ material: "cloth", base: "auto" }],
  robe_blue: [{ material: "cloth", base: "auto" }], robe_red: [{ material: "cloth", base: "auto" }], robe_white: [{ material: "cloth", base: "auto" }],
  robe_black: [{ material: "cloth", base: "auto" }], robe_purple: [{ material: "cloth", base: "auto" }], robe_green: [{ material: "cloth", base: "auto" }],
  sash_orange: [{ material: "cloth", base: "orange" }], sash_forest: [{ material: "cloth", base: "forest" }], sash_purple: [{ material: "cloth", base: "purple" }],
  wizard_hat: [{ material: "cloth", base: "blue" }], feather_cap: [{ material: "cloth", base: "red" }], tabard: [{ material: "cloth", base: "red" }],
};
function treeHas(path) { try { git("cat-file", "-e", `HEAD:spritesheets/${path}`); return true; } catch { return false; } }

const manifest = { layers: {}, palettes: {} };
const credits = new Map();
const files = [];
const report = [];
const variantsSeen = {};
for (const [id, [p, variant]] of Object.entries(LAYERS)) {
  const d = def(p);
  const v = variant || (d.variants ? d.variants[0] : null);
  if (d.variants) variantsSeen[id] = d.variants;
  const layers = [];
  for (const k of Object.keys(d).filter((k) => /^layer_\d+$/.test(k))) {
    const L = d[k]; const fl = {};
    for (const b of BODIES) {
      let base = L[b];
      if (!base) continue;
      if (!base.endsWith("/")) base += "/";
      const rel = v ? `${base}${ANIM}/${v}.png` : `${base}${ANIM}.png`;
      if (treeHas(rel)) { fl[b] = rel; files.push(rel); }
    }
    if (Object.keys(fl).length) layers.push({ z: L.zPos, files: fl });
  }
  // recolor spec
  let recolor = null;
  if (!v && d.recolors) {
    const specs = d.recolors.material ? [d.recolors] : Object.values(d.recolors).filter((x) => x && x.material);
    recolor = specs.map((s) => ({ material: s.material, base: s.base || null }));
  }
  if (RECOLOR[id]) recolor = RECOLOR[id];
  manifest.layers[id] = { name: d.name, layers, recolor, matchBody: !!d.match_body_color };
  const cover = BODIES.map((b) => (layers.some((l) => l.files[b]) ? b[0] : "-")).join("");
  report.push(`${id.padEnd(18)} ${cover} ${layers.length ? "" : "!! NO WALK"}`);
  for (const c of d.credits || []) credits.set(c.file, c);
}
// palettes: ulpc + lpcr per material
for (const m of ["body", "hair", "cloth", "metal", "eye", "wood", "all"]) {
  const meta = JSON.parse(git("show", `HEAD:palette_definitions/${m}/meta_${m}.json`));
  manifest.palettes[m] = { base: meta.base, sets: {} };
  for (const set of ["ulpc", "lpcr"]) {
    try { manifest.palettes[m].sets[set] = JSON.parse(git("show", `HEAD:palette_definitions/${m}/${m}_${set}.json`)); } catch {}
  }
}
// fetch blobs and copy
const uniq = [...new Set(files)];
for (const f of uniq) {
  const dst = join(OUT, f);
  if (existsSync(dst)) continue;
  mkdirSync(dirname(dst), { recursive: true });
  writeFileSync(dst, execFileSync("git", ["-C", GEN, "show", `HEAD:spritesheets/${f}`], { maxBuffer: 64 << 20 }));
}
writeFileSync(join(OUT, "manifest.json"), JSON.stringify(manifest));
const lines = ["# LPC character art credits", "", "Character sprites are from the Liberated Pixel Cup project via the Universal LPC Spritesheet Character Generator (https://github.com/LiberatedPixelCup/Universal-LPC-Spritesheet-Character-Generator). Licensed under the licenses listed per asset (CC-BY-SA 3.0, GPL 3.0, OGA-BY 3.0, CC-BY 3.0/4.0, CC0).", ""];
for (const c of credits.values()) lines.push(`- **${c.file}** by ${[...new Set(c.authors)].join(", ")}. Licenses: ${c.licenses.join(", ")}. ${c.urls?.[0] || ""}${c.notes ? ` (${c.notes})` : ""}`);
writeFileSync(join(OUT, "CREDITS.md"), lines.join("\n"));
console.log(report.join("\n"));
console.log(`${uniq.length} files`);
console.log(JSON.stringify(variantsSeen));
