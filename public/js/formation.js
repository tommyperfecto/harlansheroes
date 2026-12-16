// Formations as strategy. Shared by the camp (placing heroes, hints, previews) and the run (the effects themselves).
//
// Design rules:
//   - Every formation has a strength and a cost (`bonus` / `cost`). None is simply best.
//   - Bonuses scale with what you bring; nothing requires a class. Each kind of party (all melee, all ranged,
//     tank and healer, no tanks or supports, a small band, a big one) has a formation made for it, and the
//     all-rounders always work. `suits()` says which formations fit the party you placed.
//
// Layers, all computed by formationEffects():
//   1. The formation itself: party effects (`party`), the leader's (`lead`), effects by kind of hero (`kinds`),
//      effects that grow with how many of a kind you bring (`per`), or with how few heroes you bring (`small`).
//   2. Spot types (`tags`): 🛡️ Shield (best for tanks), ⚔️ Blade (melee), ✨ Sheltered (ranged and healers).
//   3. Links between neighbours (spots close together): tanks guard, supports inspire, melee fight shoulder to shoulder.
//      `allLinks` (Choir) makes guard and inspire reach everyone at reduced strength; spread-out shapes have none.
// Effect keys: per hero dmg, cd (faster attacks), dr (less damage taken), armor, healMul, dodge; party: speed, dr, armor, healMul.
import { CLASS_ROLE, LEGENDS } from "./content.js";
import { isMelee } from "./progression.js";

export const SPACING = 24;
export const MAX_SPOTS = 12;
const deg = (d) => (d * Math.PI) / 180, R2 = (x) => Math.round(x);
// Spots on an arc behind the leader (forward is +y): radius r, angles in degrees (-90 = straight behind).
const arc = (r, angles) => angles.map((a) => [R2(Math.cos(deg(a)) * r), R2(Math.sin(deg(a)) * r)]);
const ring = () => [[0, 0], ...arc(34, [90, 30, 150, -30, 210, -90]), ...arc(62, [60, 120, 0, 180, -60])];
const pairs = () => [[0, 0], ...Array.from({ length: MAX_SPOTS - 1 }, (_, i) => [i % 2 ? 14 : -14, -24 * Math.ceil((i + 1) / 2)])];
const S_ = "shield", B_ = "blade", H_ = "shelter";

export const FORMATIONS = {
  column: { name: "Column", icon: "🐍", group: "All-rounder", desc: "Single file behind the leader. Easy to steer; neighbours are the heroes just ahead and behind.",
    bonus: "+12% move speed", cost: null, party: { speed: 0.12 }, tags: [] },
  double: { name: "Double Column", icon: "🚶", group: "All-rounder", desc: "Two files side by side. Compact: everyone has three or four neighbours, so links pile up.",
    bonus: "+6% move speed, 6% less damage taken", cost: null, party: { speed: 0.06, dr: 0.06 }, slots: pairs(), tags: [null, S_, S_, H_, H_, H_, H_, H_, H_, B_, B_, B_],
    suits: (c) => (c.n >= 5 && c.tank && c.support ? "a big mixed party: links pile up" : null) },
  wedge: { name: "Wedge", icon: "🔺", group: "Leader", desc: "The leader at the point of the spear; the flanks shield whoever is inside the V.",
    bonus: "The leader deals +20% damage; +5% move speed", cost: "The leader takes 15% more damage", party: { speed: 0.05 }, lead: { dmg: 0.2, dr: -0.15 },
    slots: [[0, 0], [-24, -20], [24, -20], [-46, -40], [46, -40], [0, -36], [-68, -60], [68, -60], [-22, -58], [22, -58], [-44, -78], [44, -78]],
    tags: [null, B_, B_, S_, S_, H_, S_, S_, H_, H_, B_, B_], suits: (c) => (c.lead?.tank ? "a tank in the lead" : null) },
  line: { name: "Battle Line", icon: "🛡️", group: "Melee", desc: "Shoulder to shoulder: a wide front, the ends hold the flanks, a second row stays safe.",
    bonus: "Everyone gets +1 armor", cost: "8% slower", party: { armor: 1, speed: -0.08 },
    slots: [[0, 0], [-26, 0], [26, 0], [-52, 0], [52, 0], [0, -26], [-78, 0], [78, 0], [-26, -26], [26, -26], [-52, -26], [52, -26]],
    tags: [null, B_, B_, S_, S_, H_, S_, S_, H_, H_, H_, H_], suits: (c) => (c.melee >= 3 && c.ranged >= 1 ? `${c.melee} melee heroes to hold the front, ranged behind` : null) },
  charge: { name: "Boar's Charge", icon: "🐗", group: "Melee", desc: "A tight, reckless knot of blades that crashes into the horde. Made for a party with no ranged heroes.",
    bonus: "Melee heroes deal +4% damage for every melee hero (up to +24%); +8% move speed", cost: "Ranged heroes deal 15% less damage; everyone takes 5% more damage",
    party: { speed: 0.08, dr: -0.05 }, kinds: { ranged: { dmg: -0.15 } }, per: { kind: "melee", to: "melee", fx: { dmg: 0.04 }, max: 6 },
    slots: [[0, 0], [-20, -14], [20, -14], [0, -26], [-38, -28], [38, -28], [-20, -40], [20, -40], [0, -52], [-40, -52], [40, -52], [0, -66]],
    tags: [null, B_, B_, B_, S_, S_, B_, B_, H_, S_, S_, H_], suits: (c) => (c.melee >= 4 && c.ranged <= 1 ? `${c.melee} melee heroes${c.ranged ? "" : " and no ranged"}` : null) },
  volley: { name: "Volley Line", icon: "🏹", group: "Ranged", desc: "The leader draws them in; two wide ranks behind fire over their head. Made for a party of archers and casters.",
    bonus: "Ranged heroes attack 3% faster for every ranged hero (up to +18%)", cost: "Melee heroes deal 15% less damage; everyone has 1 less armor",
    party: { armor: -1 }, kinds: { melee: { dmg: -0.15 } }, per: { kind: "ranged", to: "ranged", fx: { cd: 0.03 }, max: 6 },
    slots: [[0, 0], [-30, -36], [30, -36], [0, -36], [-60, -36], [60, -36], [-15, -64], [15, -64], [-45, -64], [45, -64], [-75, -64], [75, -64]],
    tags: [null, H_, H_, H_, S_, S_, H_, H_, H_, H_, H_, H_], suits: (c) => (c.ranged >= 4 && c.melee <= 1 ? `${c.ranged} ranged heroes` : null) },
  ring: { name: "Ring", icon: "⭕", group: "Defensive", desc: "Companions circle the leader and take the hits first; an outer ring fights outward.",
    bonus: "The leader takes 30% less damage; +10% healing", cost: "6% slower", party: { healMul: 0.1, speed: -0.06 }, lead: { dr: 0.3 },
    slots: ring(), tags: [null, S_, S_, S_, S_, S_, S_, B_, B_, B_, B_, B_], suits: (c) => (c.lead?.ranged && c.tank ? "a fragile leader with a tank to circle them" : null) },
  tortoise: { name: "Tortoise", icon: "🐢", group: "Defensive", desc: "A slow, tight box. For hard fights, and for a party built around a tank and a healer.",
    bonus: "Everyone takes 18% less damage; healers heal 20% more", cost: "18% slower; everyone deals 10% less damage",
    party: { dr: 0.18, speed: -0.18 }, kinds: { all: { dmg: -0.1 }, healer: { healMul: 0.2 } },
    slots: [[0, 0], [-22, 0], [22, 0], [-22, -22], [22, -22], [0, -22], [-22, -44], [22, -44], [0, -44], [-44, -22], [44, -22], [0, -66]],
    tags: [null, S_, S_, S_, S_, H_, S_, S_, H_, S_, S_, S_], suits: (c) => (c.tank >= 1 && c.healer >= 1 ? "a tank and a healer" : null) },
  scatter: { name: "Scatter", icon: "🦅", group: "Specialist", desc: "Spread wide so the horde can't catch you all at once. Nobody stands close, so there are no links: for a party with no tanks or supports to share.",
    bonus: "Every hero deals +10% damage and dodges 8% of hits", cost: "No links: nobody is next to anybody", kinds: { all: { dmg: 0.1, dodge: 0.08 } },
    slots: [[0, 0], [-50, -30], [50, -30], [-90, -70], [90, -70], [0, -72], [-45, -112], [45, -112], [-120, -20], [120, -20], [-90, -142], [90, -142]],
    tags: [], suits: (c) => (!c.tank && !c.support ? "no tanks or supports to link" : null) },
  choir: { name: "Choir", icon: "🎶", group: "Specialist", desc: "A half-circle behind the leader, everyone in earshot. Guards and supports reach the whole party, not just their neighbours.",
    bonus: "🛡️ Guarded and 🎵 Inspired reach everyone, at 60% strength", cost: "8% slower; the leader deals 10% less damage", allLinks: 0.6,
    party: { speed: -0.08 }, lead: { dmg: -0.1 }, slots: [[0, 0], ...arc(46, [-90, -60, -120, -30, -150, 0, 180]), ...arc(78, [-75, -105, -45, -135])],
    tags: [null, H_, H_, H_, S_, S_, S_, S_, H_, H_, B_, B_], suits: (c) => (c.support >= 1 && c.n >= 5 ? "a support with a big party to inspire" : null) },
  pack: { name: "Hunting Pack", icon: "🐺", group: "Specialist", desc: "A small band that moves as one. The fewer you are, the harder you hit: for a family member playing with one or two heroes.",
    bonus: "+8% damage and +4% move speed for every hero fewer than 6", cost: "No bonus with 6 or more (wanderers who join shrink it)", small: { dmg: 0.08, speed: 0.04, size: 6 },
    slots: [[0, 0], [-24, -24], [24, -24], [0, -48], [-48, -48], [48, -48], [-24, -72], [24, -72], [0, -96], [-72, -72], [72, -72], [0, -120]],
    tags: [null, B_, B_, H_, S_, S_, B_, B_, H_, S_, S_, H_], suits: (c) => (c.n <= 4 ? `only ${c.n} hero${c.n > 1 ? "es" : ""}` : null) },
};
export const FORMATION_ORDER = Object.keys(FORMATIONS);
export const FORMATION_GROUPS = ["All-rounder", "Leader", "Melee", "Ranged", "Defensive", "Specialist"];
export const bonusText = (f) => { const F = FORMATIONS[f]; return F.cost ? `${F.bonus}. Cost: ${F.cost}` : `${F.bonus}. No drawback`; };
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
// Counts of each kind among members, plus the leader's kind: what suits() reads.
export function partyCounts(members, leadKey) {
  const c = { n: members.length, melee: 0, ranged: 0, tank: 0, healer: 0, support: 0, lead: null };
  const lk = leadKey ?? [...members].sort((a, b) => a.spot - b.spot)[0]?.key;
  for (const m of members) { const k = kindOf(m); for (const x of ["melee", "ranged", "tank", "healer", "support"]) if (k[x]) c[x]++; if (m.key === lk) c.lead = k; }
  return c;
}
// Formations that fit this party, with why: [{ f, why }]. The most specific first (made-for formations, then the rest), at most 3.
const SUIT_ORDER = ["pack", "charge", "volley", "scatter", "choir", "tortoise", "ring", "wedge", "line", "double"];
export function suited(members, leadKey) {
  const c = partyCounts(members, leadKey);
  if (!c.n) return [];
  return SUIT_ORDER.map((f) => ({ f, why: FORMATIONS[f].suits?.(c) || null })).filter((x) => x.why).slice(0, 3);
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

const add = (fx, k, v) => { fx[k] = Math.round(((fx[k] || 0) + v) * 1000) / 1000; };
const pct = (v) => `${v > 0 ? "+" : "−"}${Math.round(Math.abs(v) * 100)}%`;
const FXT = { dmg: (v) => `${pct(v)} damage`, cd: (v) => (v > 0 ? `attacks ${Math.round(v * 100)}% faster` : `attacks ${Math.round(-v * 100)}% slower`), dr: (v) => (v > 0 ? `${Math.round(v * 100)}% less damage taken` : `${Math.round(-v * 100)}% more damage taken`),
  armor: (v) => `${v > 0 ? "+" : "−"}${Math.abs(v)} armor`, healMul: (v) => `heals ${Math.round(Math.abs(v) * 100)}% ${v > 0 ? "more" : "less"}`, dodge: (v) => `dodges ${Math.round(v * 100)}% of hits`, speed: (v) => `${pct(v)} move speed` };
const fxText = (fx) => Object.entries(fx).filter(([, v]) => v).map(([k, v]) => FXT[k](v)).join(", ");
const isBad = (fx) => Object.values(fx).some((v) => v < 0);

// members: [{ key, name, spot, cls, legend?, atk? }]; lead: the key of whoever leads (default: the lowest spot);
// count: how many heroes the party has (default members.length; the run counts fallen heroes too).
// Returns { party: fx, each: Map(key -> { fx, notes: [{icon, text, from?, good?, weak?, bad?}] }) }.
export function formationEffects(f, members, lead, count) {
  const F = FORMATIONS[f] || FORMATIONS.wedge, each = new Map(), party = { ...(F.party || {}) };
  const bySpot = new Map(members.map((m) => [m.spot, m])), nb = neighbours(f, members.map((m) => m.spot));
  const leadKey = lead ?? [...members].sort((a, b) => a.spot - b.spot)[0]?.key, kinds = new Map(members.map((m) => [m.key, kindOf(m)]));
  const n = count ?? members.length;
  for (const m of members) each.set(m.key, { fx: {}, notes: [] });
  const give = (m, fx, icon, text, extra = {}) => { const e = each.get(m.key); for (const [k, v] of Object.entries(fx)) add(e.fx, k, v); e.notes.push({ icon, text, ...(isBad(fx) ? { bad: 1 } : {}), ...extra }); };
  // A bonus and a cost in one rule read better as two notes (green and red).
  const giveSplit = (m, fx, icon, label) => {
    const pos = Object.fromEntries(Object.entries(fx).filter(([, v]) => v > 0)), neg = Object.fromEntries(Object.entries(fx).filter(([, v]) => v < 0));
    if (Object.keys(pos).length) give(m, pos, icon, `${label}${fxText(pos)}`, { good: 1 });
    if (Object.keys(neg).length) give(m, neg, icon, `${label}${fxText(neg)}`);
  };
  // The small-band bonus is the party's, shown on each hero.
  if (F.small) { const short = Math.max(0, F.small.size - n); if (short) { add(party, "speed", F.small.speed * short); } }
  const perN = F.per ? Math.min(F.per.max, members.filter((m) => kinds.get(m.key)[F.per.kind]).length) : 0;
  for (const m of members) {
    const k = kinds.get(m.key), tag = m.key === leadKey ? null : spotTag(f, m.spot);
    // 1. The formation's own effects.
    if (m.key === leadKey && F.lead) giveSplit(m, F.lead, F.icon, `leads the ${F.name}: `);
    for (const [kind, fx] of Object.entries(F.kinds || {})) if (kind === "all" || k[kind]) giveSplit(m, fx, F.icon, `${F.name}: `);
    if (F.per && k[F.per.to] && perN) { const fx = Object.fromEntries(Object.entries(F.per.fx).map(([kk, v]) => [kk, v * perN])); give(m, fx, F.icon, `${F.name}: ${fxText(fx)} (${perN} ${F.per.kind})`, { good: 1 }); }
    if (F.small) { const short = Math.max(0, F.small.size - n); if (short) give(m, { dmg: F.small.dmg * short }, F.icon, `${F.name}: ${pct(F.small.dmg * short)} damage (${n} heroes)`, { good: 1 }); }
    // 2. The spot.
    if (tag === "shield") { if (k.tank) give(m, { armor: 2, dr: 0.1 }, "🛡️", "Shield spot: +2 armor, 10% less damage taken", { good: 1 }); else give(m, { armor: 1 }, "🛡️", "Shield spot: +1 armor", { weak: 1 }); }
    if (tag === "blade") { if (k.melee) give(m, { dmg: 0.15 }, "⚔️", "Blade spot: +15% damage", { good: 1 }); else give(m, { dmg: 0.05 }, "⚔️", "Blade spot: +5% damage", { weak: 1 }); }
    if (tag === "shelter") {
      if (k.healer) give(m, { healMul: 0.25 }, "✨", "Sheltered spot: heals 25% more", { good: 1 });
      if (k.ranged) give(m, { cd: 0.12 }, "✨", "Sheltered spot: attacks 12% faster", { good: 1 });
      if (!k.healer && !k.ranged) give(m, { cd: 0.05 }, "✨", "Sheltered spot: attacks 5% faster", { weak: 1 });
    }
    // 3. Links: each kind counts once per hero, from the first neighbour who gives it (Choir: anyone in the party, weaker).
    const s = F.allLinks || 1, near = F.allLinks ? members.filter((o) => o !== m).map((o) => o.spot) : nb.get(m.spot) || [];
    let guarded = false, inspired = false, shoulder = false;
    for (const sp of near) {
      const o = bySpot.get(sp); if (!o) continue; const ok = kinds.get(o.key);
      if (!guarded && ok.tank && !k.tank) { guarded = true; give(m, { dr: 0.1 * s }, "🛡️", `guarded by ${o.name}: ${fxText({ dr: 0.1 * s })}`, { from: o.key }); }
      if (!inspired && ok.support) { inspired = true; give(m, { dmg: 0.08 * s }, "🎵", `inspired by ${o.name}: ${fxText({ dmg: 0.08 * s })}`, { from: o.key }); }
      if (!F.allLinks && !shoulder && ok.melee && k.melee) { shoulder = true; give(m, { dmg: 0.06 }, "🤝", `shoulder to shoulder with ${o.name}: +6% damage`, { from: o.key }); }
    }
  }
  return { party, each };
}

// How well a hero fits a spot (for "Arrange for me" and warnings).
function fit(k, tag) {
  if (tag === "shield") return k.tank ? 3 : k.melee ? 1 : 0;
  if (tag === "blade") return k.melee ? (k.tank ? 2 : 3) : 0;
  if (tag === "shelter") return k.ranged || k.healer ? 3 : 0;
  return 1;
}
// Put each placed hero on the spot that suits them best (the leader stays). Returns a new spots array.
export function autoArrange(f, spots, memberOf) {
  const out = spots.map(() => null), n = spots.length; out[0] = spots[0];
  const ms = spots.slice(1).filter(Boolean).map((id) => ({ id, k: kindOf(memberOf(id)) }));
  // The pickiest heroes choose first: tanks and healers, then ranged, then melee.
  ms.sort((a, b) => (b.k.tank + b.k.healer * 0.9 + b.k.ranged * 0.5) - (a.k.tank + a.k.healer * 0.9 + a.k.ranged * 0.5));
  for (const m of ms) {
    let best = -1, bs = -1;
    for (let i = 1; i < n; i++) { if (out[i]) continue; const sc = fit(m.k, spotTag(f, i)) - i * 0.01; if (sc > bs) { bs = sc; best = i; } }
    out[best] = m.id;
  }
  return out;
}

// Camp hints: heroes on spots that don't suit them, and what would.
export function formationWarnings(f, members, lead) {
  const leadKey = lead ?? [...members].sort((a, b) => a.spot - b.spot)[0]?.key, out = [], F = FORMATIONS[f];
  // Only suggest spot types this formation has, and only if one of them is free or held by someone who fits it worse.
  const has = (t) => (F.tags || []).includes(t);
  for (const m of members) {
    if (m.key === leadKey) continue;
    const tag = spotTag(f, m.spot), k = kindOf(m);
    if (tag === "shield" && !k.tank) out.push(`${m.name} is on a 🛡️ Shield spot but isn't a tank: only +1 armor.${k.ranged && has("shelter") ? ` A ✨ Sheltered spot gives ${m.name} +12% attack speed.` : !has("shelter") && k.ranged ? ` (${F.name} has no ✨ Sheltered spots: try another formation if ${m.name} matters most.)` : ""}`);
    else if (tag === "blade" && !k.melee) out.push(`${m.name} fights at range, so a ⚔️ Blade spot gives only +5%.${has("shelter") ? " A ✨ Sheltered spot gives +12% attack speed." : ""}`);
    else if (tag === "shelter" && !k.ranged && !k.healer) out.push(`${m.name} is a melee hero on a ✨ Sheltered spot: only +5% attack speed.${has("blade") || has("shield") ? ` A ${has("blade") ? "⚔️ Blade" : "🛡️ Shield"} spot suits them better.` : ""}`);
  }
  // Formation-level costs that hit this party.
  const c = partyCounts(members, leadKey);
  if (F.kinds?.ranged?.dmg < 0 && c.ranged) out.push(`${F.name} costs your ${c.ranged} ranged hero${c.ranged > 1 ? "es" : ""} 15% damage.`);
  if (F.kinds?.melee?.dmg < 0 && c.melee) out.push(`${F.name} costs your ${c.melee} melee hero${c.melee > 1 ? "es" : ""} 15% damage.`);
  if (F.small && c.n >= F.small.size) out.push(`${F.name} gives nothing with ${c.n} heroes: it's for small bands.`);
  return out;
}
