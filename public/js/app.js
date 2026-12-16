// The Adventures of Harlan's Heroes: camp UI, roster, shop, family board.
import { HERITAGES, HAIR, BEARDS, HAIR_COLORS, EYE_COLORS, OUTFIT_COLORS, CLASSES, DEFAULT_LOOK, cleanLook } from "./looks.js";
import { loadManifest, buildSheet, buildSpec, drawFrame, portrait, swatch } from "./sprites.js";
import { loadTiles, drawProp } from "./map.js";
import { CLASS_KIT, CLASS_NAMES, CLASS_ROLE, ATTACKS, POWERS, MAX_ROSTER, MAX_PARTY, heroXpNeed, heroBonus, MAX_HERO_LEVEL, LEGENDS, MONSTERS, CHAPTERS } from "./content.js";
import { CAMPAIGNS, ENDLESS, UPCOMING, fill, title, prose, bossWhere, chapterCast } from "./campaigns.js";
import { GUIDE, BOSSES as BOSS_ABOUT } from "./story.js";
import { drawMap } from "./storymap.js";
import { BRANCHES, TREE, SUBCLASSES, SUBCLASS_LEVEL, FEATS, FEAT_LEVELS, subclassesOf, featSlots, featAllowed, reqMet, spentOn, subUnlocked, treeFx, heroFx, powerScore, trainingOf, trainRank, trainReqMet, trainCost, trainSpent } from "./progression.js";
import { startRun, randomLook } from "./run.js";
import { FORMATIONS, FORMATION_GROUPS, spotOffset, spotTag, TAGS, LINKS, formationEffects, formationWarnings, suited, autoArrange, bonusText } from "./formation.js";
import { critterPortrait } from "./critters.js";

const $ = (s, el = document) => el.querySelector(s);
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const fmtTime = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;
const ago = (t) => { const m = Math.round((Date.now() - t) / 60000); return m < 1 ? "just now" : m < 60 ? `${m}m ago` : m < 1440 ? `${Math.round(m / 60)}h ago` : `${Math.round(m / 1440)}d ago`; };
const S = { token: localStorage.getItem("hh-token"), view: null, tab: "party", levelQueue: JSON.parse(localStorage.getItem("hh-levelq") || "[]"), spots: JSON.parse(localStorage.getItem("hh-spots") || "null") || JSON.parse(localStorage.getItem("hh-party") || "[]"), sel: null, formation: localStorage.getItem("hh-formation") || "wedge" };
const me = () => S.view.me;
// Two ways to play: Longsaddle free play (endless), or a story campaign chapter by chapter.
S.mode = localStorage.getItem("hh-mode") === "story" ? "story" : "endless";
S.campaign = CAMPAIGNS[localStorage.getItem("hh-campaign")] ? localStorage.getItem("hh-campaign") : "lostforge";
S.branch = "arms";
S.chapter = +localStorage.getItem("hh-chapter") || 0;
const CAMP = () => CAMPAIGNS[S.campaign];
const progOf = (p, cid = S.campaign) => p.story?.[cid] || { cleared: 0, frontier: null };
const unlockedUpTo = () => Math.min(CAMP().chapters.length, progOf(me()).cleared + 1);
const chapterOf = (id) => CAMP().chapters.find((c) => c.id === id) || CAMP().chapters[0];
const endlessText = (p) => (p.endless ? `Longest night: ${fmtTime(p.endless.seconds)} (${p.endless.kills} foes)` : "No free play yet");
const storyText = (p, cid = S.campaign) => { const g = progOf(p, cid), n = CAMPAIGNS[cid].chapters.length; return g.cleared >= n ? "📜 Campaign complete!" : g.cleared ? `Chapter ${g.cleared} of ${n} done${g.frontier ? ` · best try at Ch. ${g.frontier.chapter}: ${fmtTime(g.frontier.seconds)}` : ""}` : g.frontier ? `Chapter 1: best ${fmtTime(g.frontier.seconds)}` : "Not started"; };

// ---------- API ----------
async function api(path, body) {
  const r = await fetch("/api/" + path, { method: body ? "POST" : "GET", headers: { "content-type": "application/json", ...(S.token ? { "x-token": S.token } : {}) }, body: body ? JSON.stringify(body) : undefined });
  const j = await r.json().catch(() => ({ error: "The camp messenger got lost. Try again." }));
  if (r.status === 401) { signOut(); throw new Error(j.error); }
  if (!r.ok) throw new Error(j.error || "Something went wrong.");
  return j;
}
async function act(type, params = {}) {
  const j = await api("act", { type, ...params });
  S.view = j.view;
  return j.result;
}
let toastTimer;
function toast(msg, err = false) {
  const t = $("#toast"); t.textContent = msg; t.className = err ? "err" : ""; clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.add("hidden"), Math.min(9000, 2500 + msg.length * 45));
  t.onclick = () => t.classList.add("hidden");
}
function show(id) { for (const s of document.querySelectorAll(".screen")) s.classList.toggle("hidden", s.id !== id); }
function signOut() { localStorage.removeItem("hh-token"); S.token = null; show("screen-login"); }
async function portraitInto(el, look, size = 64) { if (!el) return; const c = await portrait(look, size, "down", el.hasAttribute("data-face")); el.replaceWith(c); }

// ---------- boot ----------
$("#login-form").addEventListener("submit", async (e) => {
  e.preventDefault();
  try {
    const j = await api("join", { code: $("#login-code").value, name: $("#login-name").value });
    S.token = j.token; localStorage.setItem("hh-token", j.token);
    S.view = await api("state"); openCamp();
  } catch (err) { toast(err.message, true); }
});
$("#signout").onclick = signOut;
async function start() {
  await Promise.all([loadManifest(), loadTiles()]);
  if (!S.token) return show("screen-login");
  try { S.view = await api("state"); } catch { return show("screen-login"); }
  await flushPending();
  openCamp();
}
document.addEventListener("visibilitychange", async () => {
  if (!document.hidden && S.token && !$("#screen-camp").classList.contains("hidden")) { try { S.view = await api("state"); renderCamp(); } catch {} }
});

// ---------- camp ----------
// Formation spots you fill before a run: 6, plus one per rank of Sworn Companions / Warband (Guild Tree).
const partySize = () => MAX_PARTY + (treeFx(me().up).muster || 0);
const placed = () => S.spots.filter(Boolean);
const saveSpots = () => localStorage.setItem("hh-spots", JSON.stringify(S.spots));
// Tier 1 is open to all; a tier opens when any campaign of the tier below is finished (the server checks too).
const campOpen = (c) => !c.tier || c.tier <= 1 || Object.values(CAMPAIGNS).some((d) => d.tier === c.tier - 1 && progOf(me(), d.id).cleared >= d.chapters.length);
const TIER = ["", "Tier I", "Tier II", "Tier III"];
// Legends who joined your camp can head out like heroes. Their ids are "legend:<key>".
const campLegends = () => Object.entries(me().legends || {}).filter(([k]) => LEGENDS[k]).map(([key, L]) => ({ id: `legend:${key}`, key, legend: key, name: LEGENDS[key].name, look: LEGENDS[key].look, level: L.level, xp: L.xp }));
const pickable = (id) => me().heroes.find((h) => h.id === id) || campLegends().find((l) => l.id === id);
function validSpots() {
  const ids = new Set([...me().heroes.map((h) => h.id), ...campLegends().map((l) => l.id)]);
  const n = partySize(), seen = new Set();
  S.spots = Array.from({ length: n }, (_, i) => { const id = S.spots[i]; if (!id || !ids.has(id) || seen.has(id)) return null; seen.add(id); return id; });
  // A first visit (nobody placed): your best heroes take the spots, best in the lead.
  if (!placed().length && me().heroes.length) me().heroes.slice().sort((a, b) => b.level - a.level).slice(0, n).forEach((h, i) => S.spots[i] = h.id);
  if (S.sel !== null && S.sel >= n) S.sel = null;
  saveSpots();
}
function openCamp() {
  show("screen-camp");
  if (!me().heroes.length) { toast("Welcome to camp! Make your first hero to begin."); return openCreator(); }
  renderCamp();
  campfireLoop();
}
$("#camp-tabs").onclick = (e) => { const b = e.target.closest("[data-tab]"); if (!b) return; S.tab = b.dataset.tab; renderCamp(); };
function renderCamp() {
  if (!FORMATIONS[S.formation]) S.formation = "wedge";
  validSpots();
  $("#camp-who").textContent = me().name;
  $("#camp-gold").textContent = `🪙 ${me().gold}`;
  document.querySelectorAll("#camp-tabs .chip").forEach((c) => c.classList.toggle("on", c.dataset.tab === S.tab));
  const body = $("#camp-body");
  if (S.tab === "build" && !me().heroes.some((h) => h.id === S.buildHero)) S.tab = "party";
  if (S.tab === "journal" && !CAMPAIGNS[S.journal]) S.tab = "party";
  document.querySelectorAll("#camp-tabs .chip").forEach((c) => c.classList.toggle("on", c.dataset.tab === S.tab || ((S.tab === "build" || S.tab === "journal") && c.dataset.tab === "party")));
  body.innerHTML = ({ party: partyTab, shop: shopTab, family: familyTab, guide: guideTab, build: buildTab, journal: journalTab })[S.tab]();
  if (S.tab === "journal") wireJournal(body);
  if (S.tab === "party") wireParty(body);
  if (S.tab === "party" || S.tab === "build") wireLevelBar(body);
  if (S.tab === "shop") wireShop(body);
  if (S.tab === "build") wireBuild(body);
  if (S.tab === "family") { body.querySelectorAll("[data-board]").forEach((b) => b.onclick = () => { S.board = b.dataset.board; S.boardCh = 1; renderCamp(); }); body.querySelectorAll("[data-bch]").forEach((b) => b.onclick = () => { S.boardCh = +b.dataset.bch; renderCamp(); }); }
  body.querySelectorAll("canvas[data-look]").forEach((c) => portraitInto(c, JSON.parse(c.dataset.look), +c.dataset.size || 56));
  body.querySelectorAll("canvas[data-monster]").forEach(async (c) => { const p = await monsterPortrait(c.dataset.monster, +c.dataset.size || 64); p.className = c.className; c.replaceWith(p); });
  body.querySelectorAll("canvas[data-critter]").forEach(async (c) => { const src = await critterPortrait(c.dataset.critter, 56); const x = c.getContext("2d"); x.imageSmoothingEnabled = false; x.drawImage(src, 0, 0, c.width, c.height); });
}

// What a hero's build looks like: subclass (if active) and how many feat slots are filled or waiting.
function buildLine(h) {
  const s = SUBCLASSES[h.sub], ok = s && h.level >= SUBCLASS_LEVEL && subUnlocked(h, s);
  const slots = featSlots(h.level), taken = (h.feats || []).slice(0, slots).filter(Boolean).length;
  const parts = [];
  if (ok) parts.push(`${s.icon} ${s.name}`);
  else if (h.level >= SUBCLASS_LEVEL) parts.push(`<span class="todo">✨ Choose a subclass</span>`);
  if (taken) parts.push(`🎖️ ${(h.feats || []).slice(0, slots).filter(Boolean).map((f) => FEATS[f].name).join(", ")}`);
  if (slots > taken) parts.push(`<span class="todo">✨ ${slots - taken} feat${slots - taken > 1 ? "s" : ""} to choose</span>`);
  return parts.join(" · ");
}
// What a hero still has to choose: a subclass (from SUBCLASS_LEVEL) and empty feat slots.
// The camp screen itself scrolls (not the window): read or set its scroll position.
function campScroll(y) { const el = $("#screen-camp"); if (y !== undefined) el.scrollTop = y; return el.scrollTop; }
function heroTodo(h) {
  const s = SUBCLASSES[h.sub], sub = h.level >= SUBCLASS_LEVEL && !(s && subUnlocked(h, s));
  const feats = featSlots(h.level) - (h.feats || []).slice(0, featSlots(h.level)).filter(Boolean).length;
  return { sub, feats, any: sub || feats > 0 };
}
// Heroes who levelled in the last run: a bar on the party and build screens to hop between them until every choice is made.
function levelBar() {
  const q = (S.levelQueue || []).map((id) => me().heroes.find((h) => h.id === id)).filter(Boolean);
  if (!q.length) return "";
  const left = q.filter((h) => heroTodo(h).any).length;
  return `<div class="lvl-bar"><div class="row gap"><b class="grow">⬆️ Level ups${left ? ` · ${left} to finish` : " · all done!"}</b><button class="btn small ghost" data-lvl-done>${left ? "Later" : "Done"}</button></div>
    <div class="lvl-chips">${q.map((h) => { const t = heroTodo(h); return `<button class="chip ${S.tab === "build" && S.buildHero === h.id ? "on" : ""}" data-lvlhero="${h.id}">${t.any ? "✨" : "✔"} ${esc(h.name)} <small>Lv ${h.level}${t.sub ? " · subclass" : ""}${t.feats ? ` · ${t.feats} feat${t.feats > 1 ? "s" : ""}` : ""}</small></button>`; }).join("")}</div></div>`;
}
// Open a hero's build at the first thing they still have to choose.
function openBuildAt(id) {
  S.buildHero = id; S.tab = "build"; S.featOpen = null; renderCamp(); campScroll(0);
  const h = me().heroes.find((x) => x.id === id), t = h && heroTodo(h), el = t && (t.sub ? $("#h-sub") : t.feats ? $("#h-feats") : null);
  if (el) el.scrollIntoView({ block: "start" });
}
function wireLevelBar(body) {
  body.querySelectorAll("[data-lvlhero]").forEach((b) => b.onclick = () => openBuildAt(b.dataset.lvlhero));
  const d = body.querySelector("[data-lvl-done]"); if (d) d.onclick = () => { S.levelQueue = []; localStorage.removeItem("hh-levelq"); renderCamp(); };
}
function legendRow(l) {
  const i = S.spots.indexOf(l.id), Lg = LEGENDS[l.key], A = ATTACKS[Lg.atk || CLASS_KIT[Lg.cls].atk];
  const need = heroXpNeed(l.level), pct = l.level >= MAX_HERO_LEVEL ? 100 : Math.round((l.xp / need) * 100);
  return `<div class="hero-card legend ${i >= 0 ? "on" : ""}" data-pick="${l.id}">
    ${Lg.critter ? `<canvas data-critter="${Lg.critter}" width="56" height="56"></canvas>` : `<canvas data-look='${esc(JSON.stringify(Lg.look))}' data-size="56"></canvas>`}
    <div class="grow"><h3>⭐ ${esc(l.name)} <span class="lvl">Lv ${l.level}</span>${i === 0 ? ` <span class="pill lead">★ Leads</span>` : i > 0 ? ` <span class="pill lead">Spot ${i + 1}</span>` : ` <span class="pill">Waits at camp</span>`}</h3>
      <div class="small muted">${esc(Lg.title)} · ${A.icon} ${A.name} · ${Lg.power.icon} ${esc(Lg.power.name)}</div>
      <div class="bar" title="${l.xp}/${need} XP"><i style="width:${pct}%"></i></div>${placePreview(l.id)}</div></div>`;
}
function heroRow(h) {
  const i = S.spots.indexOf(h.id), K = CLASS_KIT[h.look.cls], A = ATTACKS[K.atk];
  const need = heroXpNeed(h.level), pct = h.level >= MAX_HERO_LEVEL ? 100 : Math.round((h.xp / need) * 100);
  const b = heroBonus(h.level), bl = buildLine(h);
  return `<div class="hero-card ${i >= 0 ? "on" : ""}" data-pick="${h.id}">
    <canvas data-look='${esc(JSON.stringify(h.look))}' data-size="56"></canvas>
    <div class="grow"><h3>${esc(h.name)} <span class="lvl">Lv ${h.level}</span>${i === 0 ? ` <span class="pill lead">★ Leads</span>` : i > 0 ? ` <span class="pill lead">Spot ${i + 1}</span>` : ` <span class="pill">Waits at camp</span>`}</h3>
      <div class="small muted">${HERITAGES[h.look.heritage].name} ${CLASSES[h.look.cls].name} · ${A.icon} ${A.name}${b.startAtk > 1 ? ` (starts at ${b.startAtk})` : ""} · ${POWERS[h.look.cls].icon} ${POWERS[h.look.cls].name}</div>
      ${bl ? `<div class="small build-line">${bl}</div>` : ""}
      <div class="bar" title="${h.xp}/${need} XP"><i style="width:${pct}%"></i></div>${placePreview(h.id)}</div>
    <div class="col"><button class="btn small edit" data-edit="${h.id}" aria-label="Edit ${esc(h.name)}">✎</button><button class="btn small" data-build="${h.id}" aria-label="Training, subclass and feats for ${esc(h.name)}" title="Training, subclass and feats">🎓</button></div>
  </div>`;
}
// Who stands where, in the shape formation.js wants: { key, name, spot, cls, legend, atk }.
function campMember(id, spot) {
  const h = pickable(id); if (!h) return null;
  const cls = h.legend ? LEGENDS[h.legend].cls : h.look.cls;
  return { key: id, name: h.name, spot, cls, legend: h.legend || null, atk: h.legend ? LEGENDS[h.legend].atk || CLASS_KIT[cls].atk : heroFx(h).atk || CLASS_KIT[cls].atk };
}
const campMembers = (spots = S.spots) => spots.map((id, i) => id && campMember(id, i)).filter(Boolean);
const noteHtml = (n) => `<span class="fxn ${n.bad ? "bad" : n.good ? "good" : n.weak ? "weak" : ""}">${n.icon} ${esc(n.text)}</span>`;
// With a spot selected: what putting this hero there would do, for them and for their new neighbours.
function placePreview(id) {
  if (S.sel === null || S.spots[S.sel] === id) return "";
  const spots = S.spots.slice(), at = spots.indexOf(id), old = spots[S.sel];
  if (at >= 0) spots[at] = old; spots[S.sel] = id;
  const r = formationEffects(S.formation, campMembers(spots), spots[0] || undefined), mine = r.each.get(id)?.notes || [];
  const given = [...r.each.entries()].filter(([k]) => k !== id).flatMap(([k, e]) => e.notes.filter((n) => n.from === id).map((n) => ({ ...n, text: `${pickable(k).name}: ${n.text.split(": ").slice(1).join(": ")}` })));
  if (!mine.length && !given.length) return `<div class="preview small muted">In spot ${S.sel + 1}: no bonus there.</div>`;
  return `<div class="preview small">In spot ${S.sel + 1}: ${mine.map(noteHtml).join("")}${given.length ? ` <span class="gives">gives</span> ${given.map(noteHtml).join("")}` : ""}</div>`;
}
// What the formation does right now: the party bonus, each hero's spot and links, and spots that don't suit who's on them.
function formationPanel() {
  const F = FORMATIONS[S.formation], ms = campMembers(), r = formationEffects(S.formation, ms, S.spots[0] || undefined), warn = formationWarnings(S.formation, ms, S.spots[0] || undefined);
  return `<div class="form-fx"><div><b>${F.icon} ${esc(F.name)}</b>: <span class="fx-bonus">✅ ${esc(F.bonus)}</span>${F.cost ? ` <span class="fx-cost">⚠️ ${esc(F.cost)}</span>` : ` <span class="muted">No drawback.</span>`}</div>
    ${ms.length ? `<ul>${ms.map((m) => { const n = r.each.get(m.key).notes; return `<li><b>${esc(m.name)}</b> ${n.length ? n.map(noteHtml).join("") : `<span class="muted">no bonus</span>`}</li>`; }).join("")}</ul>` : ""}
    ${warn.map((w) => `<p class="warn small">⚠ ${esc(w)}</p>`).join("")}
    <details class="small"><summary>How spots and links work</summary><ul>${Object.values(TAGS).map((t) => `<li>${t.icon} <b>${t.name}</b>: ${t.tip}</li>`).join("")}${Object.values(LINKS).map((t) => `<li>${t.icon} <b>${t.name}</b>: ${t.tip}</li>`).join("")}
      <li>Each formation also gives the party a bonus. Change shape mid-run and the spots, bonus and links change with it.</li></ul></details></div>`;
}
// The formation board: each spot as the party will stand (forward is up). Tap a spot, then a hero; or tap two spots to swap.
function formationBoard() {
  const n = partySize(), f = S.formation, R = 24;
  const raw = Array.from({ length: n }, (_, i) => spotOffset(f, i)), span = Math.max(1, ...raw.map(([x]) => Math.abs(x))) * 2;
  // As big as fits a phone screen (about 320px across), never so small the spots touch; the column is drawn spaced out.
  const sc = f === "column" ? 2.6 : f === "double" ? 2.7 : Math.min(2.4, Math.max(1.1, 280 / span));
  const pts = raw.map(([x, fw]) => [x * sc, -fw * sc]);
  const ys = pts.map((p) => p[1]), minY = Math.min(...ys), h = Math.max(...ys) - minY + 2 * R + 34;
  const spot = (id, i) => {
    const who = id && pickable(id), [x, y] = pts[i];
    const face = !who ? `<span class="open-mark">＋</span>` : who.legend && LEGENDS[who.legend].critter ? `<canvas data-critter="${LEGENDS[who.legend].critter}" width="44" height="44"></canvas>` : `<canvas data-look='${esc(JSON.stringify(who.look))}' data-size="80" data-face></canvas>`;
    return `<button class="spot ${who ? "" : "open"} ${S.sel === i ? "sel" : ""} ${i === 0 ? "lead" : ""}" data-spot="${i}" style="left:calc(50% + ${x - R}px);top:${y - minY + 24}px" aria-label="Spot ${i + 1}${who ? `: ${esc(who.name)}` : ", open"}">
      ${face}<span class="spot-n">${i === 0 ? "★" : i + 1}</span>${spotTag(f, i) && i ? `<span class="spot-tag" title="${TAGS[spotTag(f, i)].name}">${TAGS[spotTag(f, i)].icon}</span>` : ""}<small>${who ? esc(who.name.split(" ")[0]) : "Open"}</small></button>`;
  };
  return `<div class="form-board" style="height:${Math.round(h + 14)}px"><span class="fwd">▲ forward</span>${S.spots.map(spot).join("")}</div>`;
}
function partyTab() {
  if (!S.chapter || S.chapter > unlockedUpTo()) S.chapter = unlockedUpTo();
  const heroes = me().heroes, n = partySize();
  const lead = pickable(S.spots[0]), legs = campLegends(), open = S.spots.filter((x) => !x).length, W = me().wanderers || [];
  const selWho = S.sel !== null && pickable(S.spots[S.sel]);
  const fits = new Map(suited(campMembers(), S.spots[0] || undefined).map((x) => [x.f, x.why]));
  return `${levelBar()}<h2>Your party</h2>
    <h3>Formation</h3>
    <p class="small muted">Every formation has a strength and a cost, and each kind of party has one made for it. ⭐ marks the ones that suit the heroes you've placed.</p>
    <div class="form-groups">${FORMATION_GROUPS.map((g) => `<div class="form-group"><small>${g}</small><div class="forms">${Object.entries(FORMATIONS).filter(([, F]) => F.group === g).map(([f, F]) => { const why = fits.get(f); return `<button class="chip ${S.formation === f ? "on" : ""} ${why ? "fits" : ""}" data-form="${f}" ${why ? `title="Suits your party: ${esc(why)}"` : ""}>${why ? "⭐ " : ""}${F.icon} ${F.name}</button>`; }).join("")}</div></div>`).join("")}</div>
    <p class="small muted">${FORMATIONS[S.formation].desc}${fits.get(S.formation) ? ` <b>⭐ Suits your party: ${esc(fits.get(S.formation))}.</b>` : ""} You can switch shape during a run with the ${FORMATIONS[S.formation].icon} button (or F); everyone keeps their spot.</p>
    ${formationBoard()}
    <div class="row gap"><button class="btn small" id="arrange" ${placed().length > 1 ? "" : "disabled"}>✨ Arrange for me</button><span class="small muted">Puts each hero on the spot that suits them; the leader stays.</span></div>
    <p class="small spot-help">${S.sel !== null ? `Spot ${S.sel + 1} selected${S.sel && spotTag(S.formation, S.sel) ? ` (${TAGS[spotTag(S.formation, S.sel)].icon} ${TAGS[spotTag(S.formation, S.sel)].name}: ${TAGS[spotTag(S.formation, S.sel)].tip})` : S.sel === 0 ? " (★ the leader)" : ""}. Each hero below shows what they'd get there. Tap one to put them there, or tap another spot to swap.${selWho ? ` <button class="btn small ghost" id="spot-clear">Leave spot ${S.sel + 1} open</button>` : ""}` : `Tap a hero to place them, or tap a spot first to choose where. ★ is the leader you steer.`}
      ${open ? `<br><b>${open} open spot${open > 1 ? "s" : ""}</b>: wanderers met on the road can fill ${open > 1 ? "them" : "it"}, and you can recruit them to camp afterwards.` : ""}
      Legends and story allies who join mid-run stand in extra spots behind; nobody is sent home.</p>
    ${formationPanel()}
    <h3>Heroes</h3>
    <div class="roster">${heroes.map(heroRow).join("")}
      ${heroes.length < MAX_ROSTER ? `<button class="hero-card new" id="new-hero">＋ Make a new hero <span class="small muted">(${heroes.length}/${MAX_ROSTER})</span></button>` : ""}</div>
    ${legs.length ? `<h3>⭐ Legends in your camp</h3><p class="small muted">They joined for good when you found them. Place them like heroes.</p><div class="roster">${legs.map(legendRow).join("")}</div>` : ""}
    ${W.length ? `<h3>🧭 Met on the road</h3><p class="small muted">Wanderers who fought beside you. Recruit one and they join your roster at their level (never above your best hero), with the subclass they fought with (it still needs Training).</p>
      <div class="roster">${W.map((w) => `<div class="hero-card wanderer"><canvas data-look='${esc(JSON.stringify(w.look))}' data-size="56"></canvas><div class="grow"><h3>${esc(w.name)} <span class="lvl">Lv ${w.level}</span></h3><div class="small muted">${esc(CLASSES[w.look.cls]?.name || "")}${w.sub && SUBCLASSES[w.sub] ? ` · ${SUBCLASSES[w.sub].icon} ${esc(SUBCLASSES[w.sub].name)}` : ""}</div>${w.tale ? `<div class="small tale">“${esc(w.tale)}”</div>` : ""}</div>
        <button class="btn small" data-recruit="${esc(w.name)}" ${heroes.length >= MAX_ROSTER ? `disabled title="Roster full"` : ""}>Recruit</button></div>`).join("")}</div>` : ""}
    <h3>Choose your adventure</h3>
    <div class="modes">
      <button class="mode ${S.mode === "endless" ? "on" : ""}" data-mode="endless"><span class="mi">🌙</span><span><b>${esc(ENDLESS.name)}</b><small>Survive as long as you can. No clock, no end.</small><small class="muted">${esc(endlessText(me()))}</small></span></button>
      <button class="mode ${S.mode === "story" ? "on" : ""}" data-mode="story"><span class="mi">📜</span><span><b>A campaign</b><small>Story adventures, chapter by chapter. Higher tiers need a strong guild.</small></span></button>
    </div>
    ${S.mode === "story" ? campaignPicker() : ""}
    ${S.mode === "story" ? "" : `<p class="small muted">${esc(ENDLESS.blurb)}</p>`}
    <button class="btn primary big" id="go" ${lead ? "" : "disabled"}>${S.mode === "story" ? `📜 Play Chapter ${S.chapter}${lead ? ` with ${esc(lead.name)}` : ""}` : `🌙 Into the night${lead ? ` with ${esc(lead.name)}` : ""}`}</button>
    ${lead ? "" : `<p class="small muted center">Put someone in the ★ leader spot to head out.</p>`}`;
}
function wireParty(body) {
  const redraw = () => { saveSpots(); const y = campScroll(); renderCamp(); campScroll(y); };
  body.querySelectorAll("[data-pick]").forEach((el) => el.onclick = (e) => {
    if (e.target.closest("[data-edit],[data-build]")) return;
    const id = el.dataset.pick, at = S.spots.indexOf(id);
    if (S.sel !== null) { const old = S.spots[S.sel]; if (at >= 0) S.spots[at] = old; S.spots[S.sel] = id; S.sel = null; }
    else if (at >= 0) S.spots[at] = null;
    else { const free = S.spots.indexOf(null); if (free < 0) return toast("Every spot is taken: tap a spot first, then the hero to put there."); S.spots[free] = id; }
    redraw();
  });
  body.querySelectorAll("[data-spot]").forEach((el) => el.onclick = () => {
    const i = +el.dataset.spot;
    if (S.sel === null) S.sel = i;
    else if (S.sel === i) S.sel = null;
    else { [S.spots[S.sel], S.spots[i]] = [S.spots[i], S.spots[S.sel]]; S.sel = null; }
    redraw();
  });
  const sc = $("#spot-clear"); if (sc) sc.onclick = () => { S.spots[S.sel] = null; S.sel = null; redraw(); };
  body.querySelectorAll("[data-recruit]").forEach((b) => b.onclick = async () => {
    b.disabled = true;
    try { const r = await act("recruitWanderer", { name: b.dataset.recruit }); const free = S.spots.indexOf(null); if (free >= 0) S.spots[free] = r.hero; toast(`${b.dataset.recruit} joins your roster!`); redraw(); }
    catch (e) { toast(e.message, true); b.disabled = false; }
  });
  body.querySelectorAll("[data-edit]").forEach((b) => b.onclick = () => openCreator(me().heroes.find((h) => h.id === b.dataset.edit)));
  body.querySelectorAll("[data-build]").forEach((b) => b.onclick = (e) => { e.stopPropagation(); S.buildHero = b.dataset.build; S.tab = "build"; renderCamp(); });
  body.querySelectorAll("[data-camp]").forEach((b) => b.onclick = () => { S.campaign = b.dataset.camp; S.chapter = 0; localStorage.setItem("hh-campaign", S.campaign); renderCamp(); });
  const nh = $("#new-hero"); if (nh) nh.onclick = () => openCreator();
  body.querySelectorAll("[data-form]").forEach((b) => b.onclick = () => { S.formation = b.dataset.form; localStorage.setItem("hh-formation", S.formation); S.sel = null; const y = campScroll(); renderCamp(); campScroll(y); });
  const ar = $("#arrange"); if (ar) ar.onclick = () => { S.spots = autoArrange(S.formation, S.spots, (id) => campMember(id, 0)); S.sel = null; redraw(); toast("Arranged: everyone is on a spot that suits them."); };
  body.querySelectorAll("[data-ch]").forEach((b) => b.onclick = () => { S.chapter = +b.dataset.ch; localStorage.setItem("hh-chapter", S.chapter); renderCamp(); });
  body.querySelectorAll("[data-mode]").forEach((b) => b.onclick = () => { S.mode = b.dataset.mode; localStorage.setItem("hh-mode", S.mode); renderCamp(); });
  body.querySelectorAll("[data-journal]").forEach((b) => b.onclick = (e) => { e.stopPropagation(); S.journal = b.dataset.journal; S.tab = "journal"; renderCamp(); campScroll(0); });
  $("#go").onclick = beginRun;
}
// Recommended guild power for a chapter, against yours.
function powerBadge(rec) {
  if (!rec) return "";
  const mine = powerScore(me()), cls = mine >= rec ? "ok" : mine >= rec * 0.6 ? "warn" : "bad";
  return `<small class="power ${cls}">💪 Recommended guild power ${rec} (yours: ${mine})</small>`;
}
function campaignPicker() {
  const list = Object.values(CAMPAIGNS).sort((a, b) => (a.tier || 1) - (b.tier || 1));
  // A tree: each campaign is a card; the chosen one opens, its chapters branching beneath it.
  return `<div class="camps">${list.map((c) => {
    const open = campOpen(c), g = progOf(me(), c.id), on = S.campaign === c.id && open;
    const chapters = on ? `<div class="branch"><button class="btn small journal-btn" data-journal="${c.id}">📖 Campaign journal · map, story so far, who's who</button>${c.chapters.map((ch) => {
      const ok = ch.id <= g.cleared + 1, done = ch.id <= g.cleared;
      return `<button class="chapter ${S.chapter === ch.id ? "on" : ""} ${ok ? "" : "locked"} ${done ? "done" : ""}" data-ch="${ch.id}" ${ok ? "" : "disabled"}>
        <span class="chn">${done ? "✅" : ok ? "⚔️" : "🔒"}<small>Ch. ${ch.id}</small></span><span class="grow"><b>${esc(title(ch.name))}</b><small>${ok ? esc(fill(ch.blurb)) : "Finish the chapter before to unlock"}</small>${ok ? powerBadge(c.power?.[ch.id - 1]) : ""}</span></button>`;
    }).join("")}</div>` : "";
    return `<div class="camp-node ${on ? "open" : ""}"><button class="camp-pick ${on ? "on" : ""} ${open ? "" : "locked"}" data-camp="${c.id}" ${open ? "" : "disabled"}>
      <span class="row gap"><span class="tier t${c.tier || 1}">${TIER[c.tier || 1]}</span><b class="grow">${open ? "" : "🔒 "}${esc(title(c.name))}</b><span class="pips">${"★".repeat(g.cleared)}${"☆".repeat(c.chapters.length - g.cleared)}</span>${open ? `<span class="caret">${on ? "▾" : "▸"}</span>` : ""}</span>
      <small>${esc(fill(c.blurb))}</small><small class="muted">${open ? esc(storyText(me(), c.id)) : `Finish a ${TIER[(c.tier || 1) - 1]} campaign to unlock`}</small></button>${chapters}</div>`;
  }).join("")}${UPCOMING.map((c) => `<div class="camp-pick locked soon"><span class="tier t${c.tier}">${TIER[c.tier]}</span><b>🔒 ${esc(c.name)}</b><small>${esc(c.blurb)}</small><small class="muted">Coming in a later update</small></div>`).join("")}</div>`;
}
// ---- talent trees: the Guild Tree halls and each hero's Training are drawn the same way ----
// nodes: [{ id, name, icon, desc, max, req: {id: rank}, pos: [column 0-2, row] }]. rank(id) -> ranks bought.
// state(n): "maxed" (done), "can" (open and affordable), "open" (open, short of gold), "locked" (needs more first).
const ROW = 104;
function talentTree(nodes, rank, state, sel, key) {
  const rows = Math.max(...nodes.map((n) => n.pos[1])) + 1, H = rows * ROW;
  const at = (n) => [n.pos[0] * 100 + 50, n.pos[1] * ROW + 34];
  const byId = Object.fromEntries(nodes.map((n) => [n.id, n]));
  let lines = "", tags = "";
  for (const n of nodes) for (const [pid, need] of Object.entries(n.req || {})) {
    const p = byId[pid]; if (!p) continue;
    const [x1, y1] = at(p), [x2, y2] = at(n), lit = rank(pid) >= need;
    lines += `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" class="${lit ? "lit" : ""}" vector-effect="non-scaling-stroke"/>`;
    // The number on a path is the rank it needs (only for skills with more than one rank).
    if (p.max > 1) tags += `<span class="ttag ${lit ? "lit" : ""}" style="left:${(x1 + x2) / 6}%;top:${(y1 + y2) / 2}px" title="Needs ${esc(p.name)} rank ${need}">${need}</span>`;
  }
  const node = (n) => { const r = rank(n.id); return `<button class="tnode ${state(n)} ${sel === n.id ? "sel" : ""}" data-${key}="${n.id}" style="left:${(n.pos[0] + 0.5) * 100 / 3}%;top:${n.pos[1] * ROW}px">
    <span class="ticon">${n.icon}<i>${r}/${n.max}</i></span><small>${esc(n.name)}</small></button>`; };
  return `<div class="ttree" style="height:${H}px"><svg class="tlines" viewBox="0 0 300 ${H}" preserveAspectRatio="none">${lines}</svg>${tags}${nodes.map(node).join("")}</div>`;
}
// The panel under a tree: what the chosen skill does, what it needs (ticked off), what it opens, and the button.
function talentInfo(n, nodes, rank, cost, attr, extra = "") {
  const r = rank(n.id), maxed = r >= n.max, gold = me().gold;
  const reqs = Object.entries(n.req || {}).map(([k, v]) => { const p = nodes.find((x) => x.id === k), ok = rank(k) >= v; return { ok, t: `${ok ? "✅" : "🔒"} ${p.icon} ${esc(p.name)}${p.max > 1 ? ` rank ${v}` : ""}${ok ? "" : ` <span class="muted">(has ${rank(k)})</span>`}` }; });
  const open = reqs.every((x) => x.ok);
  const opens = nodes.filter((x) => x.req && n.id in x.req).map((x) => `${x.icon} ${esc(x.name)}${n.max > 1 ? ` <span class="muted">(at rank ${x.req[n.id]})</span>` : ""}`);
  const btn = maxed ? `<button class="btn small" disabled>✔ Fully trained</button>`
    : !open ? `<button class="btn small" disabled>🔒 Locked</button>`
    : gold < cost ? `<button class="btn small" disabled>🪙 ${cost} · you have ${gold}</button>`
    : `<button class="btn primary" ${attr}>Train rank ${r + 1} · 🪙 ${cost}</button>`;
  return `<div class="tinfo"><div class="row gap"><span class="ci">${n.icon}</span><b class="grow">${esc(n.name)}</b><span class="pips">${"●".repeat(r)}${"○".repeat(n.max - r)}</span></div>
    <div class="small">${esc(n.desc)}${n.max > 1 ? `, per rank (up to ${n.max})` : ""}.${extra}</div>
    <div class="small treq">${reqs.length ? `<b>Needs</b> ${reqs.map((x) => `<span class="${x.ok ? "ok" : "no"}">${x.t}</span>`).join(" ")}` : `<span class="muted">A starting skill: nothing needed first.</span>`}</div>
    ${opens.length ? `<div class="small treq"><b>Opens</b> ${opens.join(" · ")}</div>` : ""}${btn}</div>`;
}
function shopTab() {
  const up = me().up, spent = spentOn(up);
  if (!BRANCHES[S.branch]) S.branch = "arms";
  const B = S.branch, nodes = Object.values(TREE).filter((n) => n.branch === B), rank = (id) => up[id] || 0;
  const state = (n) => rank(n.id) >= n.max ? "maxed" : !reqMet(up, n.id) ? "locked" : me().gold >= n.cost(rank(n.id)) ? "can" : "open";
  if (!nodes.some((n) => n.id === S.gnode)) S.gnode = (nodes.find((n) => state(n) === "can") || nodes[0]).id;
  const n = TREE[S.gnode], ranksIn = (b) => Object.entries(up).filter(([id]) => TREE[id]?.branch === b).reduce((a, [, r]) => a + r, 0);
  return `<h2>The Guild Tree</h2>
    <p class="small muted">Gold buys upgrades for <b>every</b> hero in your guild. Tap a skill to see what it does, what it needs and what it opens. Gold lines are paths you've opened; the number on a line is the rank it needs. Changed your mind? Refund any time for <b>every coin back</b>.
    Each hero's own training (and the subclasses it unlocks) is on their page: tap 🎓 on a hero.</p>
    <div class="row gap guild-sum"><span>💪 Guild power <b>${powerScore(me())}</b></span><span>🪙 In the tree <b>${spent}</b></span>
      <button class="btn small ghost" id="respec-branch" ${ranksIn(B) ? "" : "disabled"}>↺ Refund this hall</button>
      <button class="btn small ghost" id="respec-all" ${spent ? "" : "disabled"}>↺ Refund the whole tree</button></div>
    <div class="chips branches">${Object.entries(BRANCHES).map(([id, b]) => `<button class="chip ${B === id ? "on" : ""}" data-branch="${id}">${b.icon} ${esc(b.name.replace("Hall of ", ""))}${ranksIn(id) ? ` <b class="cnt">${ranksIn(id)}</b>` : ""}</button>`).join("")}</div>
    <p class="small"><b>${esc(BRANCHES[B].name)}</b>: ${esc(BRANCHES[B].desc)}</p>
    <div class="tree-wrap">${talentTree(nodes, rank, state, S.gnode, "gnode")}${talentInfo(n, nodes, rank, rank(n.id) < n.max ? n.cost(rank(n.id)) : 0, `data-buy="${n.id}"`)}</div>`;
}
function wireShop(body) {
  body.querySelectorAll("[data-gnode]").forEach((b) => b.onclick = () => { S.gnode = b.dataset.gnode; renderCamp(); });
  body.querySelectorAll("[data-buy]").forEach((b) => b.onclick = async () => {
    b.disabled = true;
    try { await act("buy", { upgrade: b.dataset.buy }); const n = TREE[b.dataset.buy]; toast(`${n.icon} ${n.name} ${me().up[n.id]}/${n.max}`); } catch (e) { toast(e.message, true); }
    renderCamp();
  });
  body.querySelectorAll("[data-branch]").forEach((b) => b.onclick = () => { S.branch = b.dataset.branch; S.gnode = null; renderCamp(); });
  const respec = async (branch) => {
    if (!confirm(branch ? `Refund every rank in ${BRANCHES[branch].name} (and anything that needs it)?` : "Refund the whole Guild Tree? You get every coin back.")) return;
    try { const r = await act("respec", branch ? { branch } : {}); toast(`↺ Refunded ${r.refund} gold.`); } catch (e) { toast(e.message, true); }
    renderCamp();
  };
  $("#respec-branch").onclick = () => respec(S.branch);
  $("#respec-all").onclick = () => respec(null);
}
// A hero's own page: their Training (bought with gold, per hero), subclass and feats.
function buildTab() {
  const h = me().heroes.find((x) => x.id === S.buildHero), cls = h.look.cls;
  const tnodes = trainingOf(cls), trank = (id) => trainRank(h, id);
  const tstate = (n) => trank(n.id) >= n.max ? "maxed" : !trainReqMet(h, n.id) ? "locked" : me().gold >= trainCost(h, n.id) ? "can" : "open";
  if (!tnodes.some((n) => n.id === S.tnode)) S.tnode = (tnodes.find((n) => tstate(n) === "can") || tnodes[0]).id;
  const tn = tnodes.find((n) => n.id === S.tnode), spentT = trainSpent(h);
  const subNote = tn.sub ? ` Then pick it under Subclass below${h.level < SUBCLASS_LEVEL ? ` (from hero level ${SUBCLASS_LEVEL})` : ""}.` : "";
  const slots = featSlots(h.level), feats = (h.feats || []).slice();
  const subs = subclassesOf(cls).map((x) => {
    const open = subUnlocked(h, x), on = h.sub === x.id, early = h.level < SUBCLASS_LEVEL;
    const why = !open ? `<small class="req">🔒 Unlock it in ${esc(h.name)}'s Training above (🪙 ${trainCost(h, x.unlock)}). Tap to see it.</small>` : early ? `<small class="req">Opens at hero level ${SUBCLASS_LEVEL}</small>` : "";
    return `<button class="subc ${on ? "on" : ""} ${open && !early ? "" : "locked"}" ${open ? `data-sub="${x.id}"` : `data-tsel="${x.unlock}"`} ${open && early ? "disabled" : ""}><b>${x.icon} ${esc(x.name)}</b><small>${esc(x.desc)}</small>${why}</button>`;
  }).join("");
  const slot = (i) => {
    const lvl = FEAT_LEVELS[i], open = i < slots, cur = feats[i] || "";
    if (!open) return `<div class="feat-slot locked"><b>Level ${lvl}${i === 4 ? " · Epic Boon" : ""}</b><small class="muted">Opens at hero level ${lvl}</small></div>`;
    const taken = new Set(feats.filter((f, j) => f && j !== i && !FEATS[f].repeat));
    const opts = Object.values(FEATS).filter((f) => featAllowed(f.id, i, cls) && !taken.has(f.id));
    // Every choice shows what it does. Class feats first: they are what makes this class play differently.
    const card = (f) => `<button class="featc ${cur === f.id ? "on" : ""} ${f.cls ? "mine" : ""}" data-slot="${i}" data-feat="${f.id}"><b>${f.icon} ${esc(f.name)}</b><small>${esc(f.desc)}</small></button>`;
    const mine = opts.filter((f) => f.cls), any = opts.filter((f) => !f.cls);
    const open_ = S.featOpen === i || !cur;
    return `<div class="feat-slot"><div class="row gap"><b class="grow">Level ${lvl}${i === 4 ? " · Epic Boon" : ""}</b>${cur ? `<button class="btn small ghost" data-toggle="${i}">${open_ ? "Close" : "Change"}</button>` : ""}</div>
      ${cur ? `<div class="featc on cur"><b>${FEATS[cur].icon} ${esc(FEATS[cur].name)}</b><small>${esc(FEATS[cur].desc)}</small></div>` : ""}
      ${open_ ? `${mine.length ? `<small class="fgrp">${CLASSES[cls].name} feats</small><div class="featgrid">${mine.map(card).join("")}</div>` : ""}<small class="fgrp">${i === 4 ? "Epic boons" : "Any class"}</small><div class="featgrid">${any.map(card).join("")}</div>${cur ? `<button class="btn small ghost" data-slot="${i}" data-feat="">Clear this slot</button>` : ""}` : ""}</div>`;
  };
  const nextUp = (S.levelQueue || []).map((id) => me().heroes.find((x) => x.id === id)).find((x) => x && x.id !== h.id && heroTodo(x).any);
  return `${levelBar()}<button class="btn small ghost" id="build-back">◀ Back to the party</button>
    <div class="row gap build-head"><canvas data-look='${esc(JSON.stringify(h.look))}' data-size="64"></canvas><div><h2>${esc(h.name)}</h2><div class="small muted">Level ${h.level} ${HERITAGES[h.look.heritage].name} ${CLASSES[cls].name}</div>${h.tale ? `<div class="small tale">“${esc(h.tale)}”</div>` : ""}</div></div>
    <h3>Training</h3><p class="small muted">${esc(h.name)}'s own training, bought with guild gold. It's for this hero only, and it's where ${esc(CLASSES[cls].name.toLowerCase())} subclasses are unlocked. Refund any time for every coin back.</p>
    <div class="tree-wrap">${talentTree(tnodes, trank, tstate, S.tnode, "tnode")}${talentInfo(tn, tnodes, trank, trainCost(h, tn.id), `data-train="${tn.id}"`, subNote)}
      <div class="row gap guild-sum"><span>🪙 Trained <b>${spentT}</b></span><button class="btn small ghost" id="untrain" ${spentT ? "" : "disabled"}>↺ Refund ${esc(h.name)}'s training</button></div></div>
    <h3 id="h-sub">Subclass</h3><p class="small muted">${h.level >= SUBCLASS_LEVEL ? "Pick one. You can swap it any time at camp." : `Opens at hero level ${SUBCLASS_LEVEL}.`} The first is open to every hero; the other two are unlocked in Training.</p>
    <div class="subs">${subs}</div>
    <h3 id="h-feats">Feats</h3><p class="small muted">One at levels 4, 8, 12, 16, and an Epic Boon at 19. Swap them any time at camp.</p>
    <div class="feats">${FEAT_LEVELS.map((_, i) => slot(i)).join("")}</div>
    ${nextUp ? `<button class="btn primary big" data-lvlhero="${nextUp.id}">Next: ${esc(nextUp.name)} ▶</button>` : ""}`;
}
function wireBuild(body) {
  const h = me().heroes.find((x) => x.id === S.buildHero);
  $("#build-back").onclick = () => { S.tab = "party"; renderCamp(); };
  body.querySelectorAll("[data-tnode]").forEach((b) => b.onclick = () => { S.tnode = b.dataset.tnode; renderCamp(); });
  body.querySelectorAll("[data-tsel]").forEach((b) => b.onclick = () => { S.tnode = b.dataset.tsel; renderCamp(); body.querySelector(".tree-wrap")?.scrollIntoView({ behavior: "smooth", block: "center" }); });
  body.querySelectorAll("[data-train]").forEach((b) => b.onclick = async () => {
    b.disabled = true;
    try { await act("train", { heroId: h.id, node: b.dataset.train }); const n = trainingOf(h.look.cls).find((x) => x.id === b.dataset.train); toast(`${n.icon} ${h.name}: ${n.name} ${trainRank(me().heroes.find((x) => x.id === h.id), n.id)}/${n.max}`); } catch (e) { toast(e.message, true); }
    renderCamp();
  });
  $("#untrain").onclick = async () => {
    if (!confirm(`Refund all of ${h.name}'s training? You get every coin back${h.sub && SUBCLASSES[h.sub].unlock ? `, and ${SUBCLASSES[h.sub].name} goes back to locked` : ""}.`)) return;
    try { const r = await act("untrain", { heroId: h.id }); toast(`↺ Refunded ${r.refund} gold.`); } catch (e) { toast(e.message, true); }
    renderCamp();
  };
  // Tapping the subclass you already have does nothing (it used to clear it, and a double tap undid the choice).
  body.querySelectorAll("[data-sub]").forEach((b) => b.onclick = async () => {
    const id = b.dataset.sub, x = SUBCLASSES[id];
    if (h.sub === id) return toast(`${h.name} is already ${x.icon} ${x.name}.`);
    body.querySelectorAll("[data-sub]").forEach((q) => q.disabled = true);
    try { await act("setBuild", { heroId: h.id, sub: id }); toast(`✔ ${h.name} is now ${x.icon} ${x.name}. Saved; it's active in every run.`); } catch (e) { toast(e.message, true); }
    const y = campScroll(); renderCamp(); campScroll(y);
  });
  body.querySelectorAll("[data-toggle]").forEach((b) => b.onclick = () => { S.featOpen = S.featOpen === +b.dataset.toggle ? null : +b.dataset.toggle; renderCamp(); });
  body.querySelectorAll("[data-feat]").forEach((sel) => sel.onclick = async () => {
    const feats = Array.from({ length: featSlots(h.level) }, (_, i) => (h.feats || [])[i] || null);
    feats[+sel.dataset.slot] = sel.dataset.feat || null; S.featOpen = null;
    try { await act("setBuild", { heroId: h.id, feats }); if (sel.dataset.feat) toast(`✔ ${h.name} took ${FEATS[sel.dataset.feat].name}. Saved.`); } catch (e) { toast(e.message, true); }
    const y = campScroll(); renderCamp(); campScroll(y);
  });
}
// A boss's face for the camp screens.
async function monsterPortrait(id, size = 64) {
  const m = MONSTERS[id];
  if (m.critter) return critterPortrait(m.critter, size);
  const sh = await buildSpec({ layers: m.layers, scale: 1, build: m.build });
  const c = document.createElement("canvas"); c.width = size; c.height = size; c.className = "portrait";
  const x = c.getContext("2d"); x.imageSmoothingEnabled = false; x.drawImage(sh.canvas, 0, 2 * 64, 64, 64, 0, 0, size, size);
  return c;
}
// The campaign journal: the map, the wanted poster, the story so far and everyone you've met.
function journalTab() {
  const C = CAMPAIGNS[S.journal], G = GUIDE[C.id] || {}, g = progOf(me(), C.id), done = Math.min(g.cleared, C.chapters.length), n = C.chapters.length;
  const beaten = (id) => { const w = bossWhere(id); return w && progOf(me(), w.cid).cleared >= w.ch; };
  const seen = (id) => { const w = bossWhere(id); return w && progOf(me(), w.cid).cleared >= w.ch - 1 && campOpen(CAMPAIGNS[w.cid]); };
  const W = G.wanted, poster = (id, label, big) => {
    const known = seen(id) || beaten(id), dead = beaten(id);
    return `<div class="wanted ${big ? "big" : ""} ${dead ? "dead" : ""} ${known ? "" : "unknown"}"><canvas data-monster="${id}" data-size="${big ? 96 : 64}" class="wface"></canvas>
      <b>${known ? esc(MONSTERS[id].name.split(",")[0]) : "???"}</b><small>${esc(title(label || ""))}</small>${dead ? `<span class="stamp">Defeated</span>` : ""}</div>`;
  };
  const wanted = W ? `<h3>📜 ${esc(title(W.title))}</h3><div class="wanted-board">${W.list.map((id, i) => poster(id, W.labels?.[i])).join("")}${W.center ? poster(W.center, W.centerLabel, true) : ""}</div>` : "";
  const story = C.chapters.slice(0, done).map((ch) => `<li class="small"><b>${esc(title(ch.name))}.</b> ${esc(prose(G.chapters?.[ch.id]?.summary || ""))}</li>`).join("");
  const next = done < n ? C.chapters[done] : null;
  const met = new Map(); C.chapters.slice(0, Math.max(done, 0)).forEach((ch) => chapterCast(ch).forEach((k) => met.set(k, ch.id)));
  const allies = [...met.keys()].filter((k) => C.cast[k]).map((k) => { const c = C.cast[k], R = G.roles?.[k] || {}; return `<div class="who"><canvas data-look='${esc(JSON.stringify(cleanLook(c.look)))}' data-size="56"></canvas><div><b>${esc(fill(c.name))}</b> <small class="muted">${esc(fill(R.role || ""))}</small><p class="small">${esc(prose(R.about || ""))}</p></div></div>`; }).join("");
  const foes = C.chapters.slice(0, done).flatMap((ch) => Object.values(ch.stages).flatMap((s) => (s.bosses || []).map((b) => b.id))).map((id) => `<div class="who foe"><canvas data-monster="${id}" data-size="56"></canvas><div><b>${esc(MONSTERS[id].name)}</b> <span class="pill">Defeated</span><p class="small">${esc(prose(BOSS_ABOUT[id] || ""))}</p></div></div>`).join("");
  return `<button class="btn small ghost" id="journal-back">◀ Back to the party</button>
    <h2>📖 ${esc(title(C.name))}</h2><p class="small muted">${esc(prose(C.blurb))}</p>
    ${G.map ? `<canvas class="journal-map"></canvas>` : ""}
    ${wanted}
    <h3>📜 The story so far</h3>
    ${story ? `<ol class="story-so-far">${story}</ol>` : `<p class="small muted">Nothing yet. Every tale starts somewhere.</p>`}
    ${next ? `<div class="next-up"><b>Next: Chapter ${next.id}, ${esc(title(next.name))}</b><p class="small">${esc(prose(G.chapters?.[next.id]?.recap || next.blurb))}</p></div>` : `<p class="small"><b>🏆 Campaign complete!</b></p>`}
    <h3>🤝 Friends</h3>${allies ? `<div class="who-list">${allies}</div>` : `<p class="small muted">You'll meet people as you go.</p>`}
    <h3>💀 Foes</h3>${foes ? `<div class="who-list">${foes}</div>` : `<p class="small muted">None defeated yet.</p>`}`;
}
function wireJournal(body) {
  $("#journal-back").onclick = () => { S.tab = "party"; renderCamp(); };
  const C = CAMPAIGNS[S.journal], G = GUIDE[C.id], c = body.querySelector(".journal-map"), done = progOf(me(), C.id).cleared;
  if (c && G?.map) requestAnimationFrame(() => drawMap(c, G.map, { done, next: done < C.chapters.length ? done + 1 : 0 }));
}
// The Leaderboard: one board for free play and one per campaign, each made of camp-wide top-5 lists.
function familyTab() {
  const medal = ["🥇", "🥈", "🥉", "4", "5"], REC = S.view.records || {};
  const boards = [["endless", "🌙 Free play"], ...Object.values(CAMPAIGNS).sort((a, b) => (a.tier || 1) - (b.tier || 1)).map((c) => [c.id, `📜 ${title(c.name)}`])];
  if (!boards.some(([id]) => id === S.board)) S.board = "endless";
  const chips = (list, key, cur) => `<div class="chips boards">${list.map(([id, name]) => `<button class="chip ${cur === id ? "on" : ""}" data-${key}="${id}">${esc(name)}</button>`).join("")}</div>`;
  const top = (icon, name, list, fmt) => `<div class="top5"><h3>${icon} ${name}</h3>${list?.length ? `<ol>${list.map((e, i) => `<li class="${i === 0 ? "first" : ""}"><b class="rk">${medal[i]}</b><span class="grow"><b>${fmt(e.v)}</b> <span>${esc(e.who)}</span><small class="muted">${e.party?.length ? esc(e.party.join(", ")) + " · " : ""}${ago(e.at)}</small></span></li>`).join("")}</ol>` : `<p class="small muted">No runs yet. Be the first!</p>`}</div>`;
  let body;
  if (S.board === "endless") {
    const E = REC.endless || {};
    body = `<p class="small muted">The camp's best nights around ${esc(fill("{home}"))}. Anyone can hold more than one place.</p>
      ${top("🌙", "Longest Survival", E.time, fmtTime)}${top("⚡", "Highest Valor", E.valor, (v) => `Valor ${v}`)}${top("💀", "Most foes slain", E.kills, (v) => `${v} foes`)}`;
  } else {
    const C = CAMPAIGNS[S.board], R0 = REC[C.id] || { ch: {} }, n = C.chapters.length;
    if (!(S.boardCh >= 1 && S.boardCh <= n)) S.boardCh = 1;
    const ch = R0.ch?.[S.boardCh] || {}, CH = C.chapters[S.boardCh - 1];
    const prog = S.view.players.map((p) => ({ p, g: progOf(p, C.id) })).filter((x) => x.g.cleared).sort((a, b) => b.g.cleared - a.g.cleared || (a.g.doneAt || 9e15) - (b.g.doneAt || 9e15));
    body = `<div class="rec first-finish"><span class="ri">🏁</span><span><small>First to finish ${esc(title(C.name))}</small><b>${R0.first ? `👑 ${esc(R0.first.who)}` : "Nobody yet"}</b><small class="muted">${R0.first ? `${R0.first.party?.length ? esc(R0.first.party.join(", ")) + " · " : ""}${ago(R0.first.at)}` : "Finish all " + n + " chapters to claim it"}</small></span></div>
      ${chips(C.chapters.map((c) => [String(c.id), `Ch. ${c.id}`]), "bch", String(S.boardCh))}
      <p class="small"><b>${esc(title(CH.name))}</b> <span class="muted">· wins only</span></p>
      ${top("⏱️", "Fastest", ch.fast, fmtTime)}${top("💀", "Most foes slain", ch.kills, (v) => `${v} foes`)}
      ${prog.length ? `<h3>Progress</h3><div class="list">${prog.map(({ p, g }) => `<div class="item small"><b>${esc(p.name)}</b> <span class="pips">${"★".repeat(g.cleared)}${"☆".repeat(n - g.cleared)}</span> <span class="muted">${esc(storyText(p, C.id))}</span></div>`).join("")}</div>` : ""}`;
  }
  const log = S.view.log.map((l) => `<p><time>${ago(l.at)}</time>${esc(l.text)}</p>`).join("") || "<p class='muted'>Quiet so far.</p>";
  return `<h2>Leaderboard</h2>${chips(boards, "board", S.board)}${body}
    <h3>Camp news</h3><div class="log">${log}</div><p class="small muted">⭐ ${esc(fill("{legends}").replace(/^Legends/, "a legend"))}</p>`;
}
function guideTab() {
  return `<h2>How to play</h2>
  <ul class="guide">
    <li>Before each run you <b>place your party</b> in a formation: up to 6 heroes and legends (more with Sworn Companions), each on the spot you choose. ★ is the leader you steer. Formations are strategy: each gives a bonus, spots are 🛡️ Shield, ⚔️ Blade or ✨ Sheltered (best for tanks, melee and ranged/healers), and neighbours help each other (tanks guard, supports inspire, melee fight shoulder to shoulder). The party screen shows what everyone gets. Leave spots <b>open</b> and wanderers met on the road can fill them; afterwards you can recruit them to your camp. A legend who turns up, or a story ally, just joins: the party grows and keeps formation.</li>
    <li><b>Move</b> by dragging anywhere on the screen (or WASD / arrow keys).</li>
    <li><b>Class powers:</b> each hero has a signature move. Powers fire on their own when the moment suits them: heals when someone's hurt, big blasts when a crowd closes in. A glowing button along the bottom means a power is charged; tap it (or press 1 to 6) to fire it early.</li>
    <li><b>Attacks are automatic.</b> Each hero's class has its own attack. Your job is positioning: kite the horde, grab gems, don't get surrounded.</li>
    <li>Every hero has their own <b>health</b>. A hero who drops to 0 is knocked down for 12 seconds, then gets back up. Healing speeds that up. The run ends only when the whole party is down.</li>
    <li><b>Formations</b> decide who takes the hits. Tough heroes go in the most exposed spots. Ring keeps your leader in the middle; Battle Line makes a wide front. Switch with the formation button or F.</li>
    <li>Collect <b>experience gems</b> to build the party's <b>Valor</b> for this run. Each Valor rank lets you pick one: upgrade a hero's attack (up to 8), take a wanderer into an open spot, or take a relic. Once attacks are maxed you also get two short, strong buffs: Overdrive (one hero) and Heroic Boon (the whole party). Each lasts 30s and stacks up to 3. Valor resets every run; hero levels (below) are what you keep.</li>
    <li><b>Roles matter.</b> Fighters and paladins are Defenders: they take much less damage, step in front of hits on allies beside them, and foes go for them first. Melee heroes build <b>Fury</b> (an ember glow) while they keep hitting: up to +30% damage and +15% damage resistance. Casters hit hard from range but are fragile. Put your tanks on the flanks and keep the casters behind them.</li>
    <li><b>Free play (${esc(fill("{home}"))}):</b> no clock and no end. Every 5 minutes the road takes you somewhere new and nastier: ${esc(CHAPTERS.map((c) => c.place.charAt(0).toLowerCase() + c.place.slice(1)).join(", "))}, then round again, harder. Each place sends a boss at 2:00 and its big villain at 4:30. The Leaderboard ranks the longest night.</li>
    <li><b>Campaigns:</b> each is a story in five chapters. Each chapter is a short adventure: cut scenes, then two fights of about three minutes, each ending with a boss. Partway through a fight the story can stop for a moment: you might free a prisoner, who then fights at your side. Tap (or press space) to move the story along, or Skip. Finish a chapter to unlock the next.</li>
    <li><b>Elites</b> (gold ring) and <b>bosses</b> drop 🎁 chests. Watch for a red cone on the ground near a dragon: that's where its breath is about to land. Some villains throw glowing bolts: step out of the way.</li>
    <li><b>${esc(fill("{legends}"))}</b> ⭐ very rarely turn up in a Valor offer, even when the party is full (you choose who makes room): ${Object.values(LEGENDS).map((L) => `${esc(L.name)} the ${esc(L.title.toLowerCase())}`).join(", ").replace(/, ([^,]*)$/, " and $1")}. Find one once and they join your camp for good: they level up, can start runs, and turn up about five times as often.</li>
    <li>After a run, everyone in your party gains <b>hero experience</b> and you keep the gold. Heroes gain <b>at most one level per chapter</b> (or per free-play run); extra experience carries over toward the next one. After the run a pop-up shows what each hero gained and anything new to choose. Up to level 20. Higher-level heroes hit harder, add more health, start with stronger attacks, and open subclasses and feats.</li>
    <li>Spend gold in the <b>Guild Tree</b>: five halls (Arms, Endurance, Arcana, Command, Fortune), each a talent tree that helps every hero. Early skills open the stronger ones below them. Each hero also has their own <b>Training</b> (tap 🎓 on a hero): drills, a mastery, and the training that unlocks their other subclasses. You can refund either at camp and rebuild, so try things out.</li>
    <li><b>Subclasses</b> (hero level 3) and <b>feats</b> (levels 4, 8, 12, 16, and an Epic Boon at 19) change how a hero fights: a Warlord fighter who leads instead of hitting, a Spellblade wizard who fights in melee, a druid who becomes a bear, a ranger with a wolf. Tap 🎓 on a hero card. The first subclass of each class is open to all; the other two are unlocked in that hero's Training.</li>
    <li><b>Campaigns come in tiers.</b> Tier I campaigns are open to everyone. A higher tier opens when you finish a campaign of the tier below, and expects a much stronger guild: watch the 💪 recommended power on each chapter. Higher tiers pay more gold.</li>
    <li>Heroes waiting at camp still earn experience when they join you mid-run, so make a few!</li>
  </ul>
  <h3>Legends</h3><div class="list">${Object.values(LEGENDS).map((L) => `<div class="item small"><b>⭐ ${esc(L.name)}</b>, ${esc(L.title)} · ${ATTACKS[L.atk || CLASS_KIT[L.cls].atk].icon} ${ATTACKS[L.atk || CLASS_KIT[L.cls].atk].name}<br>${L.power.icon} <b>${esc(L.power.name)}</b> <span class="muted">(every ${L.power.cd}s): ${esc(L.power.desc)}</span></div>`).join("")}</div>
  <h3>The classes</h3><div class="list">${Object.entries(CLASS_KIT).filter(([c]) => CLASSES[c]).map(([c, k]) => `<div class="item small"><b>${CLASSES[c].name}</b> <span class="pill">${CLASS_ROLE[c].role}</span> · ${ATTACKS[k.atk].icon} ${ATTACKS[k.atk].name} · ${k.hp} HP<br><span class="muted">${k.blurb} ${CLASS_ROLE[c].trait}</span><br>${POWERS[c].icon} <b>${POWERS[c].name}</b> <span class="muted">(every ${POWERS[c].cd}s): ${POWERS[c].desc}</span></div>`).join("")}</div>`;
}

// little campfire scene with the chosen party
let campRaf = 0;
async function campfireLoop() {
  cancelAnimationFrame(campRaf);
  const cv = $("#campfire"), ctx = cv.getContext("2d");
  const t0 = performance.now();
  const draw = async () => {
    if ($("#screen-camp").classList.contains("hidden")) return;
    const w = cv.clientWidth, h = cv.clientHeight, dpr = Math.min(2, devicePixelRatio || 1);
    if (cv.width !== Math.round(w * dpr)) { cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr); }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.imageSmoothingEnabled = false;
    const g = ctx.createRadialGradient(w / 2, h * 0.7, 10, w / 2, h * 0.7, w * 0.6); g.addColorStop(0, "#5a4426"); g.addColorStop(0.35, "#2b3a1f"); g.addColorStop(1, "#0d130b");
    ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
    const t = (performance.now() - t0) / 1000;
    for (let i = 0; i < 7; i++) drawProp(ctx, i % 2 ? "pine3" : "pine2", (i + 0.5) * (w / 7), h * 0.38, 0.55);
    ctx.globalAlpha = 0.9 + Math.sin(t * 9) * 0.1; drawProp(ctx, "campfire", w / 2, h * 0.78, 1.3); ctx.globalAlpha = 1;
    const heroes = [...placed().map((id) => me().heroes.find((x) => x.id === id)), ...me().heroes.filter((x) => !S.spots.includes(x.id))].filter(Boolean).slice(0, 4);
    const spots = [[-80, 0, "right"], [80, 0, "left"], [-140, 6, "right"], [140, 6, "left"]];
    for (let i = 0; i < heroes.length; i++) {
      const sheet = await buildSheet(heroes[i].look), [dx, dy, dir] = spots[i];
      drawFrame(ctx, sheet, dir, 0, w / 2 + dx, h * 0.86 + dy, 1);
    }
    for (let i = 0; i < 8; i++) { const p = (t * 0.6 + i / 8) % 1; ctx.fillStyle = `rgba(255,${150 + i * 10},60,${1 - p})`; ctx.fillRect(w / 2 + Math.sin(t * 2 + i * 2) * 8 * p, h * 0.7 - p * 60, 2, 2); }
    campRaf = requestAnimationFrame(draw);
  };
  draw();
}

// ---------- creator ----------
let draft = null, previewTimer = null;
function openCreator(hero = null) {
  show("screen-creator");
  draft = hero ? { id: hero.id, name: hero.name, look: { ...hero.look } } : { name: "", look: { ...randomLook(), cls: "fighter", outfit: CLASSES.fighter.suggest } };
  $("#creator-title").textContent = hero ? `Edit ${hero.name}` : "New hero";
  $("#creator-save").textContent = hero ? "Save changes" : "Recruit hero";
  $("#creator-cancel").onclick = () => (me().heroes.length ? openCamp() : signOut());
  $("#creator-cancel").textContent = me().heroes.length ? "Cancel" : "Sign out";
  $("#creator-save").onclick = saveCreator;
  const del = $("#creator-delete"); del.classList.toggle("hidden", !hero);
  del.onclick = async () => {
    if (!confirm(`Dismiss ${hero.name} forever? Their levels are lost.`)) return;
    try { await act("deleteHero", { heroId: hero.id }); openCamp(); } catch (e) { toast(e.message, true); }
  };
  renderCreator();
  clearInterval(previewTimer);
  let f = 0; const dirs = ["down", "left", "up", "right"];
  previewTimer = setInterval(async () => {
    if ($("#screen-creator").classList.contains("hidden")) return clearInterval(previewTimer);
    const sheet = await buildSheet(cleanLook(draft.look));
    const cv = $("#preview"), x = cv.getContext("2d"); x.imageSmoothingEnabled = false; x.clearRect(0, 0, 192, 192);
    f++; drawFrame(x, sheet, dirs[Math.floor(f / 24) % 4], 1 + (f % 8), 96, 186, 2.6);
  }, 110);
}
function renderCreator() {
  const L = draft.look, H = HERITAGES[L.heritage];
  if (!H.skins.includes(L.skin)) L.skin = H.skins[0];
  const chips = (key, opts, labels) => `<div class="chips">${opts.map((o) => `<button class="chip ${L[key] === o ? "on" : ""}" data-k="${key}" data-v="${o}">${esc(labels ? labels[o]?.name || labels[o] : o)}</button>`).join("")}</div>`;
  const sws = (key, mat, opts) => `<div class="chips">${opts.map((o) => `<button class="sw ${L[key] === o ? "on" : ""}" style="background:${swatch(mat, o)}" title="${o.replace(/_/g, " ")}" data-k="${key}" data-v="${o}"></button>`).join("")}</div>`;
  const K = CLASSES[L.cls], kit = CLASS_KIT[L.cls], A = ATTACKS[kit.atk];
  let h = `<div class="opt"><b>Name</b><input id="cr-name" maxlength="18" value="${esc(draft.name)}" placeholder="e.g. Brannoc"></div>`;
  if (!draft.id) h += `<div class="opt"><b>Class</b>${chips("cls", Object.keys(CLASSES), CLASSES)}${handbook(L.cls)}<div class="small muted">Class can't be changed later.</div></div>`;
  else h += `<div class="opt"><b>Class</b><div class="classbox"><b>${K.name}: ${A.icon} ${A.name}</b><br>${esc(kit.blurb)}<br><b>${POWERS[L.cls].icon} Power: ${POWERS[L.cls].name}</b><br>${esc(POWERS[L.cls].desc)}</div></div>`;
  h += `<div class="opt"><b>Heritage</b>${chips("heritage", Object.keys(HERITAGES), HERITAGES)}</div>`;
  h += `<div class="opt"><b>Build</b>${chips("build", ["male", "female"], { male: "Broad", female: "Slender" })}</div>`;
  h += `<div class="opt"><b>Skin</b>${sws("skin", "body", H.skins)}</div>`;
  if (!H.noHair) {
    h += `<div class="opt"><b>Hair</b>${chips("hair", Object.keys(HAIR), HAIR)}</div>`;
    h += `<div class="opt"><b>Hair color</b>${sws("hairColor", "hair", HAIR_COLORS)}</div>`;
    h += `<div class="opt"><b>Beard</b>${chips("beard", Object.keys(BEARDS), BEARDS)}</div>`;
  }
  h += `<div class="opt"><b>Eyes</b>${sws("eyes", "eye", EYE_COLORS)}</div>`;
  h += `<div class="opt"><b>Outfit color</b>${sws("outfit", "cloth", OUTFIT_COLORS)}</div>`;
  h += `<button class="btn small" id="cr-random">🎲 Random look</button>`;
  const opts = $("#creator-opts"); opts.innerHTML = h;
  $("#preview-caption").textContent = `${HERITAGES[L.heritage].name} ${K.name}`;
  opts.querySelectorAll("[data-k]").forEach((b) => b.onclick = () => {
    L[b.dataset.k] = b.dataset.v;
    if (b.dataset.k === "outfit") draft.dyed = true;
    // a new class suggests its usual colors, unless you've already picked one
    if (b.dataset.k === "cls" && !draft.dyed) L.outfit = CLASSES[L.cls].suggest || L.outfit;
    if (b.dataset.k === "heritage") L.beard = HERITAGES[L.heritage].beardDefault || (L.beard === "beard_full" ? "none" : L.beard);
    renderCreator();
  });
  $("#cr-random").onclick = () => { draft.look = { ...randomLook(L.cls) }; renderCreator(); };
  const nm = $("#cr-name"); nm.oninput = () => (draft.name = nm.value);
}
// The class "handbook" page: what a class is for and everything it can grow into, before you commit to it.
function handbook(cls) {
  const kit = CLASS_KIT[cls], A = ATTACKS[kit.atk], P = POWERS[cls], R0 = CLASS_ROLE[cls];
  const subs = subclassesOf(cls).map((x) => `<li><b>${x.icon} ${esc(x.name)}</b>${x.tier ? ` <span class="muted">(unlocked in the hero's Training)</span>` : ""}: ${esc(x.desc)}</li>`).join("");
  const feats = Object.values(FEATS).filter((f) => f.cls === cls).map((f) => `<li><b>${f.icon} ${esc(f.name)}</b>: ${esc(f.desc)}</li>`).join("");
  return `<div class="classbox handbook"><div class="row gap"><b class="grow">${CLASSES[cls].name}</b><span class="pill">${R0.role}</span></div>
    <small class="muted">${R0.tags} · ${kit.hp} HP</small>
    <p><b>${A.icon} ${A.name}</b>: ${esc(kit.blurb)}</p>
    <p><b>🎯 Trait</b>: ${esc(R0.trait)}</p>
    <p><b>${P.icon} Power: ${P.name}</b> <span class="muted">(every ${P.cd}s)</span>: ${esc(P.desc)}</p>
    <b>Subclasses</b> <small class="muted">(from hero level ${SUBCLASS_LEVEL})</small><ul>${subs}</ul>
    <b>Class feats</b> <small class="muted">(levels ${FEAT_LEVELS.slice(0, 4).join(", ")})</small><ul>${feats}</ul></div>`;
}
async function saveCreator() {
  try {
    const r = await act("saveHero", { hero: { id: draft.id, name: draft.name, look: cleanLook(draft.look) } });
    if (!draft.id) { const free = S.spots.indexOf(null); if (free >= 0) { S.spots[free] = r.hero; saveSpots(); } }
    toast(draft.id ? "Saved." : `${draft.name} joins your roster!`);
    openCamp();
  } catch (e) { toast(e.message, true); }
}

// ---------- runs ----------
async function beginRun() {
  validSpots();
  if (!S.spots[0]) return toast("Put someone in the ★ leader spot first.", true);
  const party = S.spots.map((id, spot) => { const h = id && pickable(id); return h ? { ...h, spot } : null; }).filter(Boolean);
  cancelAnimationFrame(campRaf);
  show("screen-run");
  const runId = Math.random().toString(36).slice(2, 12);
  let result;
  try { result = await startRun({ root: $("#screen-run"), party, size: partySize(), legends: me().legends || {}, up: me().up, formation: S.formation, mode: S.mode, campaign: S.campaign, chapter: S.chapter, best: me().endless?.seconds || 0 }); }
  catch (e) { console.error(e); toast("The run broke: " + e.message, true); return openCamp(); }
  const payload = { type: "runEnd", runId, ...result };
  localStorage.setItem("hh-pending", JSON.stringify(payload));
  let reward = null;
  try { reward = await act("runEnd", payload); localStorage.removeItem("hh-pending"); }
  catch (e) { toast(`Couldn't reach camp (${e.message}). Your run is saved and will be sent next time.`, true); }
  showResults(result, reward);
}
async function flushPending() {
  const p = localStorage.getItem("hh-pending"); if (!p) return;
  try { const r = await act("runEnd", JSON.parse(p)); localStorage.removeItem("hh-pending"); if (!r.duplicate) toast(`Your last run was delivered: +${r.gold} gold.`); }
  catch (e) { if (!/network|fetch|messenger/i.test(e.message)) localStorage.removeItem("hh-pending"); }
}
function showResults(r, reward) {
  show("screen-results");
  const story = r.mode === "story", c = story ? chapterOf(r.chapter) : null;
  const head = r.victory ? "🏆 Chapter complete!" : r.quit ? "Retreat" : story ? "The party has fallen" : "The night is over";
  const nextCh = reward?.unlocked ? chapterOf(reward.unlocked) : null;
  const sub = story
    ? (r.victory ? `Chapter ${c.id}, ${title(c.name)}: done.${nextCh ? ` Unlocked: Chapter ${nextCh.id}, ${title(nextCh.name)}.` : c.id === CAMP().chapters.length ? ` ${title(CAMP().name)} is complete!` : ""}` : r.quit ? "You fell back to camp to fight another day." : `Chapter ${c.id}: the horde overwhelmed you at ${fmtTime(r.seconds)}.`)
    : `You held out around ${fill("{home}")} for ${fmtTime(r.seconds)}.${reward?.newBest ? " Your longest night yet!" : me().endless ? ` (Your best: ${fmtTime(me().endless.seconds)}.)` : ""}`;
  if (nextCh) { S.chapter = nextCh.id; localStorage.setItem("hh-chapter", S.chapter); }
  $("#results").innerHTML = `<h1>${head}</h1><p class="muted">${sub}</p>
    <div class="stats"><div><b>${fmtTime(r.seconds)}</b><small>survived</small></div><div><b>${r.kills}</b><small>foes slain</small></div><div><b>${r.level}</b><small>valor</small></div></div>
    ${reward ? `<div class="rewards"><p>🪙 <b>+${reward.gold}</b> gold &nbsp; ✨ <b>+${reward.heroXp}</b> experience for each hero</p>
      ${(reward.newLegends || []).map((l) => `<p class="lvlup">⭐ ${esc(l.name)} joined your camp for good! Pick them from the party tab.</p>`).join("")}
      ${reward.levelUps.map((l) => `<p class="lvlup">⬆️ ${esc(l.name)} reached level ${l.level}!</p>`).join("")}
      ${(reward.levelUps.length ? "" : `<p class="small muted">No one levelled up this time: heroes gain at most one level per chapter, and the XP carries over.</p>`)}
      ${reward.newBest && story && !r.victory ? `<p class="lvlup">⭐ Your best try at this chapter yet!</p>` : ""}${reward.newBest && !story ? `<p class="lvlup">🌙 A new personal best!</p>` : ""}</div>` : `<p class="small muted">Rewards will be added when the camp can be reached.</p>`}
    <h3>Your party</h3><ul class="small">${r.party.map((m) => `<li>${m.legend ? "⭐ " : ""}${esc(m.name)}${m.legend ? ` (${esc(LEGENDS[m.legend].title)})` : m.npc ? " (ally)" : m.temp ? " (wanderer)" : ""}: ${ATTACKS[(m.legend && LEGENDS[m.legend].atk) || CLASS_KIT[m.cls].atk].icon} ${ATTACKS[(m.legend && LEGENDS[m.legend].atk) || CLASS_KIT[m.cls].atk].name} level ${m.alvl}</li>`).join("")}</ul>
    ${reward && (me().wanderers || []).some((w) => (r.wanderers || []).some((x) => x.name === w.name)) ? `<h3>🧭 Wanderers who fought with you</h3><p class="small muted">Recruit them to your camp now, or later from the party screen.</p>
      <div class="recruits">${(me().wanderers || []).filter((w) => (r.wanderers || []).some((x) => x.name === w.name)).map((w) => `<button class="btn recruit-btn" data-recruit="${esc(w.name)}" ${me().heroes.length >= MAX_ROSTER ? "disabled" : ""}>➕ ${esc(w.name)} <small>Lv ${w.level} ${esc(CLASSES[w.look.cls]?.name || "")}</small>${w.tale ? `<small class="tale">“${esc(w.tale)}”</small>` : ""}</button>`).join("")}</div>
      ${me().heroes.length >= MAX_ROSTER ? `<p class="small muted">Your roster is full (${MAX_ROSTER}).</p>` : ""}` : ""}
    <button class="btn primary big" id="to-camp">Back to camp</button>`;
  $("#results").querySelectorAll("[data-recruit]").forEach((b) => b.onclick = async () => {
    b.disabled = true;
    try { const x = await act("recruitWanderer", { name: b.dataset.recruit }); const free = S.spots.indexOf(null); if (free >= 0) { S.spots[free] = x.hero; saveSpots(); } b.textContent = `✔ ${b.dataset.recruit} joined your camp`; }
    catch (e) { toast(e.message, true); b.disabled = false; }
  });
  $("#to-camp").onclick = () => { S.tab = "party"; openCamp(); };
  S.levelQueue = (reward?.levelUps || []).filter((l) => !l.id.startsWith("legend:")).map((l) => l.id);
  localStorage.setItem("hh-levelq", JSON.stringify(S.levelQueue));
  if (reward?.levelUps?.length) levelPops(reward.levelUps.slice());
}
// One pop-up per hero who levelled after a run: what the level gave them, and a shortcut to anything new to choose.
function levelPops(queue) {
  document.querySelector(".lvl-pop")?.remove();
  const l = queue.shift(); if (!l) return;
  const legend = l.id.startsWith("legend:"), Lg = legend ? LEGENDS[l.id.slice(7)] : null;
  const h = legend ? null : me().heroes.find((x) => x.id === l.id);
  if (!legend && !h) return levelPops(queue);
  const lv = l.level, b = heroBonus(lv), b0 = heroBonus(lv - 1), cls = legend ? Lg.cls : h.look.cls;
  const gains = [`⚔️ +4% damage (now +${Math.round(b.dmg * 100)}%)`, `❤️ +6% health (now +${Math.round(b.hp * 100)}%)`];
  if (b.startAtk > b0.startAtk) gains.push(`⭐ ${ATTACKS[(Lg && Lg.atk) || CLASS_KIT[cls].atk].name} now starts every run at level ${b.startAtk}`);
  let todo = null;
  if (!legend && lv === SUBCLASS_LEVEL) { todo = "subclass"; gains.push(`✨ <b>Subclass unlocked!</b> Choose how ${esc(h.name)} fights.`); }
  const fi = FEAT_LEVELS.indexOf(lv);
  if (!legend && fi >= 0) { todo = todo || "feat"; gains.push(`🎖️ <b>New ${fi === 4 ? "Epic Boon" : "feat"} slot!</b>`); }
  const pop = document.createElement("div"); pop.className = "lvl-pop";
  pop.innerHTML = `<div class="card"><div class="lp-face">${legend && Lg.critter ? `<canvas data-critter="${Lg.critter}" width="72" height="72"></canvas>` : `<canvas data-look='${esc(JSON.stringify(legend ? Lg.look : h.look))}' data-size="72"></canvas>`}</div>
    <h2>⬆️ ${esc(l.name)} reached level ${lv}!</h2>
    <ul>${gains.map((g) => `<li>${g}</li>`).join("")}</ul>
    ${lv < MAX_HERO_LEVEL ? `<p class="small muted">Heroes gain at most one level per chapter.</p>` : `<p class="small muted">The highest level there is.</p>`}
    <div class="row gap lp-btns">${todo ? `<button class="btn primary" data-now>${todo === "subclass" ? "Choose a subclass" : "Choose a feat"}</button>` : ""}<button class="btn ${todo ? "ghost" : "primary"}" data-next>${queue.length ? `Next (${queue.length} more)` : "OK"}</button></div></div>`;
  document.body.append(pop);
  const face = pop.querySelector("canvas[data-look]"); if (face) portraitInto(face, JSON.parse(face.dataset.look), 72);
  const cf = pop.querySelector("canvas[data-critter]"); if (cf) critterPortrait(cf.dataset.critter, 72).then((src) => { const x = cf.getContext("2d"); x.imageSmoothingEnabled = false; x.drawImage(src, 0, 0); });
  pop.querySelector("[data-next]").onclick = () => { pop.remove(); levelPops(queue); };
  const now = pop.querySelector("[data-now]");
  // Choosing now opens the hero's build screen; a bar at the top lists everyone who levelled, so you can hop to the next.
  if (now) now.onclick = () => { pop.remove(); openCamp(); openBuildAt(h.id); };
}

start();
