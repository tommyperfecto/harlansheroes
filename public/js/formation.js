// Formations as strategy. Shared by the camp (placing heroes, hints, previews) and the run (the effects themselves).
//
// Three layers:
//   1. Each formation gives the party a bonus (`bonus`), plus one for whoever leads (`lead`).
//   2. Spots have a type (`tags`): 🛡️ Shield (exposed: best for tanks), ⚔️ Blade (where the fighting is: best for melee),
//      ✨ Sheltered (protected: best for ranged heroes and healers). Anyone gets a little from any typed spot.
//   3. Neighbours (spots close together) help each other: a tank guards the one beside them, a support inspires,
//      two melee heroes fight shoulder to shoulder.
// Effects use the run's per-hero keys: dmg, cd (faster attacks), dr (less damage taken), armor, healMul; party: speed, dr.
import { CLASS_ROLE, LEGENDS } from "./content.js";
import { isMelee } from "./progression.js";

export const SPACING = 24;
export const MAX_SPOTS = 12;
const ring = () => [[0, 0], ...Array.from({ length: 6 }, (_, i) => { const a = (i / 6) * Math.PI * 2 + Math.PI / 2; return [Math.round(Math.cos(a) * 34), Math.round(Math.sin(a) * 34)]; }),
  ...Array.from({ length: 5 }, (_, i) => { const a = ((i + 0.5) / 6) * Math.PI * 2 + Math.PI / 2; return [Math.round(Math.cos(a) * 62), Math.round(Math.sin(a) * 62)]; })];
const pairs = () => [[0, 0], ...Array.from({ length: MAX_SPOTS - 1 }, (_, i) => [i % 2 ? 14 : -14, -24 * Math.ceil((i + 1) / 2)])];
const S_ = "shield", B_ = "blade", H_ = "shelter";

// [side, forward] offsets from the leader (spot 0); tags per spot (index 0 is the leader's own spot).
export const FORMATIONS = {
  column: { name: "Column", icon: "🐍", desc: "Single file behind the leader. Easy to steer, quick on the march; neighbours are the heroes just ahead and behind.",
    bonus: { text: "+12% move speed", party: { speed: 0.12 } }, tags: [] },
  double: { name: "Double Column", icon: "🚶", desc: "Two files side by side behind the leader. Compact: everyone has three or four neighbours, so links pile up.",
    bonus: { text: "+6% move speed, 6% less damage taken", party: { speed: 0.06, dr: 0.06 } }, slots: pairs(), tags: [null, S_, S_, H_, H_, H_, H_, H_, H_, B_, B_, B_] },
  wedge: { name: "Wedge", icon: "🔺", desc: "The leader at the point; the flanks take the charge and shield whoever is inside the V.",
    bonus: { text: "The leader deals +20% damage; +5% move speed", party: { speed: 0.05 }, lead: { dmg: 0.2 } },
    slots: [[0, 0], [-24, -20], [24, -20], [-46, -40], [46, -40], [0, -36], [-68, -60], [68, -60], [-22, -58], [22, -58], [-44, -78], [44, -78]],
    tags: [null, B_, B_, S_, S_, H_, S_, S_, H_, H_, B_, B_] },
  line: { name: "Battle Line", icon: "🛡️", desc: "Shoulder to shoulder: a wide front for melee, the ends hold the flanks, the second row stays safe.",
    bonus: { text: "Everyone gets +1 armor", party: { armor: 1 } },
    slots: [[0, 0], [-26, 0], [26, 0], [-52, 0], [52, 0], [0, -26], [-78, 0], [78, 0], [-26, -26], [26, -26], [-52, -26], [52, -26]],
    tags: [null, B_, B_, S_, S_, H_, S_, S_, H_, H_, H_, H_] },
  ring: { name: "Ring", icon: "⭕", desc: "Companions circle the leader and take the hits first; an outer ring fights outward.",
    bonus: { text: "The leader takes 30% less damage; +10% healing", party: { healMul: 0.1 }, lead: { dr: 0.3 } },
    slots: ring(), tags: [null, S_, S_, S_, S_, S_, S_, B_, B_, B_, B_, B_] },
};
export const FORMATION_ORDER = Object.keys(FORMATIONS);
export const spotOffset = (f, i) => FORMATIONS[f]?.slots?.[i] || [0, -SPACING * i];
export const spotTag = (f, i) => FORMATIONS[f]?.tags?.[i] || null;

export const TAGS = {
  shield: { icon: "🛡️", name: "Shield spot", tip: "Exposed. Tanks here get +2 armor and take 10% less damage; anyone else +1 armor." },
  blade: { icon: "⚔️", name: "Blade spot", tip: "Where the fighting is. Melee heroes here deal +15% damage; anyone else +5%." },
  shelter: { icon: "✨", name: "Sheltered spot", tip: "Protected. Ranged heroes here attack 12% faster, healers heal 25% more; anyone else attacks 5% faster." },
};
export const LINKS = {
  guard: { icon: "🛡️", name: "Guarded", tip: "A tank (Defender or Bruiser) next to a hero: that hero takes 10% less damage." },
  inspire: { icon: "🎵", name: "Inspired", tip: "A Support, Healer or Controller next to a hero: that hero deals +8% damage." },
  shoulder: { icon: "🤝", name: "Shoulder to shoulder", tip: "Two melee heroes side by side: each deals +6% damage." },
};

// What kind of hero this is, for spots and links. h: { cls, legend?, atk? }
export function kindOf(h) {
  const cls = h.legend ? LEGENDS[h.legend]?.cls || h.cls : h.cls, R = CLASS_ROLE[cls] || {};
  const atk = h.atk || (h.legend && LEGENDS[h.legend]?.atk) || null;
  const melee = atk ? isMelee(atk) : /Melee/.test(R.tags || "");
  return { tank: R.role === "Defender" || R.role === "Bruiser", melee, ranged: !melee, healer: R.role === "Healer" || /Healer/.test(R.tags || ""), support: ["Healer", "Support", "Controller"].includes(R.role), role: R.role || "" };
}

// Which spots are next to which, among the spots in use (column: just ahead and behind).
export function neighbours(f, spots) {
  const used = [...spots].sort((a, b) => a - b), out = new Map(used.map((s) => [s, []]));
  if (!FORMATIONS[f]?.slots) { used.forEach((s, i) => { if (i) out.get(s).push(used[i - 1]); if (i < used.length - 1) out.get(s).push(used[i + 1]); }); return out; }
  for (const a of used) for (const b of used) {
    if (a >= b) continue;
    const [ax, ay] = spotOffset(f, a), [bx, by] = spotOffset(f, b);
    if (Math.hypot(ax - bx, ay - by) <= 38) { out.get(a).push(b); out.get(b).push(a); }
  }
  return out;
}

const add = (fx, k, v) => { fx[k] = (fx[k] || 0) + v; };
// members: [{ key, name, spot, cls, legend?, atk? }]; lead: the key of whoever leads (default: the lowest spot).
// Returns { party: fx, each: Map(key -> { fx, notes: [{icon, text, from?}] }) }. Notes say what each hero gets and from whom.
export function formationEffects(f, members, lead) {
  const F = FORMATIONS[f] || FORMATIONS.wedge, each = new Map();
  const bySpot = new Map(members.map((m) => [m.spot, m])), nb = neighbours(f, members.map((m) => m.spot));
  const leadKey = lead ?? [...members].sort((a, b) => a.spot - b.spot)[0]?.key;
  for (const m of members) each.set(m.key, { fx: {}, notes: [] });
  for (const m of members) {
    const e = each.get(m.key), k = kindOf(m), tag = m.key === leadKey ? null : spotTag(f, m.spot);
    if (m.key === leadKey && F.bonus.lead) { for (const [kk, v] of Object.entries(F.bonus.lead)) add(e.fx, kk, v); e.notes.push({ icon: F.icon, text: `leads the ${F.name}: ${F.bonus.text.split(";")[0].replace(/^The leader /, "")}` }); }
    if (tag === "shield") { if (k.tank) { add(e.fx, "armor", 2); add(e.fx, "dr", 0.1); e.notes.push({ icon: "🛡️", text: "Shield spot: +2 armor, 10% less damage taken", good: 1 }); } else { add(e.fx, "armor", 1); e.notes.push({ icon: "🛡️", text: "Shield spot: +1 armor", weak: 1 }); } }
    if (tag === "blade") { if (k.melee) { add(e.fx, "dmg", 0.15); e.notes.push({ icon: "⚔️", text: "Blade spot: +15% damage", good: 1 }); } else { add(e.fx, "dmg", 0.05); e.notes.push({ icon: "⚔️", text: "Blade spot: +5% damage", weak: 1 }); } }
    if (tag === "shelter") {
      if (k.healer) { add(e.fx, "healMul", 0.25); e.notes.push({ icon: "✨", text: "Sheltered spot: heals 25% more", good: 1 }); }
      if (k.ranged) { add(e.fx, "cd", 0.12); e.notes.push({ icon: "✨", text: "Sheltered spot: attacks 12% faster", good: 1 }); }
      if (!k.healer && !k.ranged) { add(e.fx, "cd", 0.05); e.notes.push({ icon: "✨", text: "Sheltered spot: attacks 5% faster", weak: 1 }); }
    }
    // Links: each kind counts once per hero, from the first neighbour who gives it.
    let guarded = false, inspired = false, shoulder = false;
    for (const s of nb.get(m.spot) || []) {
      const o = bySpot.get(s); if (!o) continue; const ok = kindOf(o);
      if (!guarded && ok.tank && !k.tank) { guarded = true; add(e.fx, "dr", 0.1); e.notes.push({ icon: "🛡️", text: `guarded by ${o.name}: 10% less damage taken`, from: o.key }); }
      if (!inspired && ok.support) { inspired = true; add(e.fx, "dmg", 0.08); e.notes.push({ icon: "🎵", text: `inspired by ${o.name}: +8% damage`, from: o.key }); }
      if (!shoulder && ok.melee && k.melee) { shoulder = true; add(e.fx, "dmg", 0.06); e.notes.push({ icon: "🤝", text: `shoulder to shoulder with ${o.name}: +6% damage`, from: o.key }); }
    }
  }
  return { party: { ...(F.bonus.party || {}) }, each };
}

// Camp hints: heroes on spots that don't suit them, and what would.
export function formationWarnings(f, members, lead) {
  const leadKey = lead ?? [...members].sort((a, b) => a.spot - b.spot)[0]?.key, out = [];
  for (const m of members) {
    if (m.key === leadKey) continue;
    const tag = spotTag(f, m.spot), k = kindOf(m);
    if (tag === "shield" && !k.tank) out.push(`${m.name} is on a 🛡️ Shield spot but isn't a tank. A Defender or Bruiser gets far more from it${k.ranged ? `; ${m.name} would rather be on a ✨ Sheltered spot` : ""}.`);
    else if (tag === "blade" && !k.melee) out.push(`${m.name} fights at range, so a ⚔️ Blade spot gives only +5%. A ✨ Sheltered spot gives +12% attack speed.`);
    else if (tag === "shelter" && !k.ranged && !k.healer) out.push(`${m.name} is a melee hero on a ✨ Sheltered spot. A ⚔️ Blade or 🛡️ Shield spot suits them better.`);
  }
  return out;
}
