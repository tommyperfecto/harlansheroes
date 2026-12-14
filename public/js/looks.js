// Appearance data: heritages (SRD 5.1/5.2, CC-BY-4.0), classes (SRD) and their paper-doll flair.
// Shared by the client renderer and the server (for validation).

const HUMANISH = ["light", "ivory", "porcelain", "peach", "amber", "tan", "olive", "tawny", "honey", "taupe", "bronze", "brown", "coffee", "black"];

export const HERITAGES = {
  human: { name: "Human", head: "human", skins: HUMANISH, desc: "Adaptable and ambitious." },
  elf: { name: "Elf", head: "human", extra: ["ears_elven"], skins: [...HUMANISH, "pale_green", "lavender"], desc: "Long-lived and graceful." },
  half_elf: { name: "Half-Elf", head: "human", extra: ["ears_medium"], skins: HUMANISH, desc: "At home in two worlds." },
  dwarf: { name: "Dwarf", head: "human", scale: 0.86, wide: true, skins: HUMANISH, beardDefault: "beard_full", desc: "Stout, stubborn and skilled." },
  halfling: { name: "Halfling", head: "human", scale: 0.76, skins: HUMANISH, desc: "Small, cheerful and lucky." },
  gnome: { name: "Gnome", head: "human", scale: 0.72, extra: ["ears_long"], skins: HUMANISH, desc: "Curious tinkerers." },
  orc: { name: "Orc", head: "orc", skins: ["green", "pale_green", "dark_green", "olive", "taupe", "fur_grey"], desc: "Strong and enduring." },
  half_orc: { name: "Half-Orc", head: "orc", skins: ["pale_green", "green", "olive", "taupe", "tan", "fur_grey"], desc: "Fierce and resilient." },
  dragonborn: { name: "Dragonborn", head: "lizard", extra: ["tail_lizard", "horns_back"], noHair: true, skins: ["green", "bright_green", "dark_green", "blue", "red", "garnet", "bronze", "fur_copper", "fur_gold", "silver", "black", "white"], desc: "Proud dragon-blooded folk." },
  goliath: { name: "Goliath", head: "human", scale: 1.12, skins: ["fur_grey", "smoke", "light", "taupe", "dove", "shadow"], desc: "Towering mountain folk." },
  tiefling: { name: "Tiefling", head: "human", extra: ["horns_curled"], skins: ["red", "garnet", "wine", "plum", "lavender", "cerise", "light", "taupe", "blue"], desc: "Touched by the infernal." },
};

export const HAIR = {
  none: "Bald", hair_plain: "Short", hair_messy: "Messy", hair_parted: "Parted", hair_pixie: "Pixie", hair_bob: "Bob",
  hair_long: "Long", hair_long_messy: "Long & wild", hair_xlong: "Very long", hair_ponytail: "Ponytail", hair_braid: "Braid",
  hair_topknot: "Topknot", hair_curly: "Curly", hair_afro: "Afro", hair_dreads: "Locs", hair_buzz: "Buzzed",
  hair_balding: "Balding", hair_mohawk: "Mohawk", hair_spiked: "Spiked",
};
export const BEARDS = { none: "None", beard_full: "Full beard", beard_medium: "Medium beard", beard_trimmed: "Trimmed", beard_winter: "Long & grand", mustache: "Mustache", mustache_handlebar: "Handlebar" };
export const HAIR_COLORS = ["black", "raven", "dark_brown", "chestnut", "light_brown", "sandy", "blonde", "platinum", "white", "gray", "ginger", "redhead", "red", "carrot", "strawberry", "pink", "purple", "blue", "green"];
export const EYE_COLORS = ["brown", "blue", "green", "gray", "purple", "red", "orange", "yellow"];
export const OUTFIT_COLORS = ["brown", "leather", "walnut", "tan", "white", "gray", "slate", "charcoal", "black", "red", "maroon", "orange", "yellow", "green", "forest", "teal", "sky", "blue", "navy", "purple", "lavender", "rose"];

// Class flair. The player's outfit color always shows: it goes on the `shirt` (or robe, for the
// feminine build) and on every layer listed in `dye`. `suggest` is the color the creator picks
// when you choose the class (you can change it). Other cloth layers keep `colors` or brown.
export const CLASSES = {
  barbarian: { name: "Barbarian", desc: "Bare-armed, war axe in hand, a headband", layers: ["pants", "boots", "belt_leather", "bracers", "headband", "waraxe"], shirt: null, dye: ["pants", "headband"], suggest: "red" },
  bard: { name: "Bard", desc: "Feathered cap and a rapier", layers: ["pants", "boots", "feather_cap", "cap_plume", "rapier"], shirt: { male: "shirt_laced_maroon", female: "shirt_long" }, dye: ["feather_cap"], colors: { cap_plume: "white" }, suggest: "maroon" },
  cleric: { name: "Cleric", desc: "Holy symbol and a mace", layers: ["pants", "shoes", "amulet_star", "mace"], shirt: { male: "shirt_long", female: "robe_white" }, suggest: "white" },
  druid: { name: "Druid", desc: "Gnarled staff and beads", layers: ["pants", "shoes", "sash_forest", "beads", "gnarled"], shirt: { male: "shirt_laced_forest", female: "tunic_forest" }, colors: { sash_forest: "forest" }, suggest: "green" },
  fighter: { name: "Fighter", desc: "Chainmail, a tabard, sword and shield", layers: ["pants", "boots", "chainmail", "tabard", "belt_leather", "longsword", "shield_round"], shirt: { male: "shirt_long", female: "shirt_long" }, dye: ["tabard", "pants"], suggest: "red" },
  monk: { name: "Monk", desc: "Headband and sash", layers: ["pants", "shoes", "headband", "sash_orange"], shirt: { male: "shirt_short", female: "shirt_short" }, dye: ["headband"], colors: { sash_orange: "orange" }, suggest: "orange" },
  paladin: { name: "Paladin", desc: "Plate armor, cape and holy shield", layers: ["pants", "boots", "cape", "armour_plate", "longsword", "shield_crusader"], shirt: null, dye: ["cape", "pants"], suggest: "navy" },
  ranger: { name: "Ranger", desc: "Hood, quiver and a hunting knife", layers: ["pants", "boots", "armour_leather", "hood", "quiver", "dagger"], shirt: { male: "shirt_long", female: "shirt_long" }, dye: ["hood"], suggest: "forest" },
  rogue: { name: "Rogue", desc: "Red bandana at the neck, dagger at the side", layers: ["pants", "boots", "armour_leather", "scarf", "dagger"], shirt: { male: "shirt_long", female: "shirt_long" }, colors: { scarf: "red", armour_leather: "black" }, suggest: "charcoal" },
  sorcerer: { name: "Sorcerer", desc: "Crackling crystal staff", layers: ["pants", "shoes", "amulet_purple", "crystal"], shirt: { male: "shirt_long", female: "robe_purple" }, suggest: "purple" },
  warlock: { name: "Warlock", desc: "Dark cape and eldritch hood", layers: ["pants", "boots", "cape", "hood", "sash_purple"], shirt: { male: "shirt_long", female: "robe_black" }, dye: ["hood"], colors: { cape: "purple", sash_purple: "purple" }, suggest: "black" },
  wizard: { name: "Wizard", desc: "Pointed hat and a staff", layers: ["pants", "shoes", "wizard_hat", "staff"], shirt: { male: "shirt_long", female: "robe_blue" }, dye: ["wizard_hat"], suggest: "blue" },
};

const HATS = new Set(["wizard_hat", "hood", "feather_cap"]);
const UNDER_HAT = { hair_messy: "hair_plain", hair_pixie: "hair_plain", hair_topknot: "hair_plain", hair_afro: "hair_curly", hair_dreads: "hair_long", hair_spiked: "hair_plain", hair_mohawk: "hair_buzz" };

export const DEFAULT_LOOK = { build: "male", heritage: "human", skin: "light", eyes: "brown", hair: "hair_plain", hairColor: "chestnut", beard: "none", outfit: "brown", cls: "fighter" };

export function cleanLook(l = {}) {
  const h = HERITAGES[l.heritage] ? l.heritage : DEFAULT_LOOK.heritage;
  return {
    build: l.build === "female" ? "female" : "male",
    heritage: h,
    skin: HERITAGES[h].skins.includes(l.skin) ? l.skin : HERITAGES[h].skins[0],
    eyes: EYE_COLORS.includes(l.eyes) ? l.eyes : "brown",
    hair: HAIR[l.hair] ? l.hair : "hair_plain",
    hairColor: HAIR_COLORS.includes(l.hairColor) ? l.hairColor : "chestnut",
    beard: BEARDS[l.beard] ? l.beard : "none",
    outfit: OUTFIT_COLORS.includes(l.outfit) ? l.outfit : "brown",
    cls: CLASSES[l.cls] ? l.cls : "fighter",
  };
}

// Returns [{id, colors:{material: paletteName}}] in draw order (the renderer sorts by z).
export function layersFor(look) {
  const L = cleanLook(look);
  const H = HERITAGES[L.heritage], K = CLASSES[L.cls];
  const sex = L.build === "female" ? "f" : "m";
  const skin = { body: L.skin, eye: L.eyes };
  const out = [{ id: "body", colors: skin }];
  out.push({ id: `head_${H.head}_${sex}`, colors: skin });
  for (const e of H.extra || []) out.push({ id: e, colors: e === "horns_curled" ? { body: "black" } : e === "horns_back" ? { body: "fur_white" } : skin });
  const outfit = L.outfit, shirt = K.shirt?.[L.build];
  if (shirt) out.push({ id: shirt, colors: { cloth: outfit } });
  for (const id of K.layers) {
    const c = K.dye?.includes(id) ? outfit : K.colors?.[id] || (id === "boots" || id === "shoes" ? "leather" : id === "pants" ? (outfit === "brown" ? "walnut" : "brown") : outfit);
    out.push({ id, colors: { cloth: c } });
  }
  // Tall or bushy hair pokes through hats and hoods, so under one it's swapped for a style that fits.
  const hatted = K.layers.some((id) => HATS.has(id));
  const hair = hatted ? UNDER_HAT[L.hair] || L.hair : L.hair;
  if (!H.noHair && hair !== "none") out.push({ id: hair, colors: { hair: L.hairColor } });
  if (!H.noHair && L.beard !== "none") out.push({ id: L.beard, colors: { hair: L.hairColor } });
  return { layers: out, scale: H.scale || 1 };
}
