// The Adventures of Harlan's Heroes: camp UI, roster, shop, family board.
import { HERITAGES, HAIR, BEARDS, HAIR_COLORS, EYE_COLORS, OUTFIT_COLORS, CLASSES, DEFAULT_LOOK, cleanLook } from "./looks.js";
import { loadManifest, buildSheet, drawFrame, portrait, swatch } from "./sprites.js";
import { loadTiles, drawProp } from "./map.js";
import { CLASS_KIT, CLASS_NAMES, CLASS_ROLE, ATTACKS, POWERS, MAX_ROSTER, heroXpNeed, heroBonus, MAX_HERO_LEVEL, LEGENDS, MONSTERS } from "./content.js";
import { CAMPAIGNS, ENDLESS, UPCOMING, fill, title } from "./campaigns.js";
import { BRANCHES, TREE, SUBCLASSES, SUBCLASS_LEVEL, FEATS, FEAT_LEVELS, CLASS_LIST, subclassesOf, featSlots, featAllowed, reqMet, spentOn, subUnlocked, treeFx, powerScore } from "./progression.js";
import { startRun, randomLook, FORMATIONS } from "./run.js";
import { critterPortrait } from "./critters.js";

const $ = (s, el = document) => el.querySelector(s);
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const fmtTime = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;
const ago = (t) => { const m = Math.round((Date.now() - t) / 60000); return m < 1 ? "just now" : m < 60 ? `${m}m ago` : m < 1440 ? `${Math.round(m / 60)}h ago` : `${Math.round(m / 1440)}d ago`; };
const S = { token: localStorage.getItem("hh-token"), view: null, tab: "party", picked: JSON.parse(localStorage.getItem("hh-party") || "[]"), formation: localStorage.getItem("hh-formation") || "wedge" };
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
async function portraitInto(el, look, size = 64) { if (!el) return; const c = await portrait(look, size); el.replaceWith(c); }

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
// Sworn Companions / Warband (Guild Tree) let a run start with more heroes.
const maxStart = () => Math.min(MAX_ROSTER, 1 + (treeFx(me().up).muster || 0));
// Tier 1 is open to all; a tier opens when any campaign of the tier below is finished (the server checks too).
const campOpen = (c) => !c.tier || c.tier <= 1 || Object.values(CAMPAIGNS).some((d) => d.tier === c.tier - 1 && progOf(me(), d.id).cleared >= d.chapters.length);
const TIER = ["", "Tier I", "Tier II", "Tier III"];
// Legends who joined your camp can head out like heroes. Their ids are "legend:<key>".
const campLegends = () => Object.entries(me().legends || {}).filter(([k]) => LEGENDS[k]).map(([key, L]) => ({ id: `legend:${key}`, key, legend: key, name: LEGENDS[key].name, look: LEGENDS[key].look, level: L.level, xp: L.xp }));
const pickable = (id) => me().heroes.find((h) => h.id === id) || campLegends().find((l) => l.id === id);
function validPicked() {
  const ids = new Set([...me().heroes.map((h) => h.id), ...campLegends().map((l) => l.id)]);
  S.picked = S.picked.filter((id) => ids.has(id)).slice(0, maxStart());
  if (!S.picked.length && me().heroes.length) S.picked = me().heroes.slice().sort((a, b) => b.level - a.level).slice(0, maxStart()).map((h) => h.id);
  localStorage.setItem("hh-party", JSON.stringify(S.picked));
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
  validPicked();
  $("#camp-who").textContent = me().name;
  $("#camp-gold").textContent = `🪙 ${me().gold}`;
  document.querySelectorAll("#camp-tabs .chip").forEach((c) => c.classList.toggle("on", c.dataset.tab === S.tab));
  const body = $("#camp-body");
  if (S.tab === "build" && !me().heroes.some((h) => h.id === S.buildHero)) S.tab = "party";
  document.querySelectorAll("#camp-tabs .chip").forEach((c) => c.classList.toggle("on", c.dataset.tab === S.tab || (S.tab === "build" && c.dataset.tab === "party")));
  body.innerHTML = ({ party: partyTab, shop: shopTab, family: familyTab, guide: guideTab, build: buildTab })[S.tab]();
  if (S.tab === "party") wireParty(body);
  if (S.tab === "shop") wireShop(body);
  if (S.tab === "build") wireBuild(body);
  if (S.tab === "family") body.querySelectorAll("[data-board]").forEach((b) => b.onclick = () => { S.board = b.dataset.board; renderCamp(); });
  body.querySelectorAll("canvas[data-look]").forEach((c) => portraitInto(c, JSON.parse(c.dataset.look), +c.dataset.size || 56));
  body.querySelectorAll("canvas[data-critter]").forEach(async (c) => { const src = await critterPortrait(c.dataset.critter, 56); const x = c.getContext("2d"); x.imageSmoothingEnabled = false; x.drawImage(src, 0, 0, c.width, c.height); });
}

// What a hero's build looks like: subclass (if active) and how many feat slots are filled or waiting.
function buildLine(h) {
  const s = SUBCLASSES[h.sub], ok = s && h.level >= SUBCLASS_LEVEL && subUnlocked(me().up, s);
  const slots = featSlots(h.level), taken = (h.feats || []).slice(0, slots).filter(Boolean).length;
  const parts = [];
  if (ok) parts.push(`${s.icon} ${s.name}`);
  else if (h.level >= SUBCLASS_LEVEL) parts.push(`<span class="todo">✨ Choose a subclass</span>`);
  if (taken) parts.push(`🎖️ ${(h.feats || []).slice(0, slots).filter(Boolean).map((f) => FEATS[f].name).join(", ")}`);
  if (slots > taken) parts.push(`<span class="todo">✨ ${slots - taken} feat${slots - taken > 1 ? "s" : ""} to choose</span>`);
  return parts.join(" · ");
}
function legendRow(l) {
  const i = S.picked.indexOf(l.id), Lg = LEGENDS[l.key], A = ATTACKS[Lg.atk || CLASS_KIT[Lg.cls].atk];
  const need = heroXpNeed(l.level), pct = l.level >= MAX_HERO_LEVEL ? 100 : Math.round((l.xp / need) * 100);
  return `<div class="hero-card legend ${i >= 0 ? "on" : ""}" data-pick="${l.id}">
    ${Lg.critter ? `<canvas data-critter="${Lg.critter}" width="56" height="56"></canvas>` : `<canvas data-look='${esc(JSON.stringify(Lg.look))}' data-size="56"></canvas>`}
    <div class="grow"><h3>⭐ ${esc(l.name)} <span class="lvl">Lv ${l.level}</span>${i === 0 ? ` <span class="pill lead">Leads</span>` : i > 0 ? ` <span class="pill lead">Heading out</span>` : ` <span class="pill">Waits at camp</span>`}</h3>
      <div class="small muted">${esc(Lg.title)} · ${A.icon} ${A.name} · ${Lg.power.icon} ${esc(Lg.power.name)}</div>
      <div class="bar" title="${l.xp}/${need} XP"><i style="width:${pct}%"></i></div></div></div>`;
}
function heroRow(h) {
  const i = S.picked.indexOf(h.id), K = CLASS_KIT[h.look.cls], A = ATTACKS[K.atk];
  const need = heroXpNeed(h.level), pct = h.level >= MAX_HERO_LEVEL ? 100 : Math.round((h.xp / need) * 100);
  const b = heroBonus(h.level), bl = buildLine(h);
  return `<div class="hero-card ${i >= 0 ? "on" : ""}" data-pick="${h.id}">
    <canvas data-look='${esc(JSON.stringify(h.look))}' data-size="56"></canvas>
    <div class="grow"><h3>${esc(h.name)} <span class="lvl">Lv ${h.level}</span>${i === 0 ? ` <span class="pill lead">Leads</span>` : i > 0 ? ` <span class="pill lead">Heading out</span>` : ` <span class="pill">Waits at camp</span>`}</h3>
      <div class="small muted">${HERITAGES[h.look.heritage].name} ${CLASSES[h.look.cls].name} · ${A.icon} ${A.name}${b.startAtk > 1 ? ` (starts at ${b.startAtk})` : ""} · ${POWERS[h.look.cls].icon} ${POWERS[h.look.cls].name}</div>
      ${bl ? `<div class="small build-line">${bl}</div>` : ""}
      <div class="bar" title="${h.xp}/${need} XP"><i style="width:${pct}%"></i></div></div>
    <div class="col"><button class="btn small edit" data-edit="${h.id}" aria-label="Edit ${esc(h.name)}">✎</button>${h.level >= SUBCLASS_LEVEL ? `<button class="btn small" data-build="${h.id}" aria-label="Subclass and feats for ${esc(h.name)}">🎓</button>` : ""}</div>
  </div>`;
}
function partyTab() {
  if (!S.chapter || S.chapter > unlockedUpTo()) S.chapter = unlockedUpTo();
  const heroes = me().heroes, n = maxStart();
  const lead = pickable(S.picked[0]), legs = campLegends();
  return `<h2>Who heads out?</h2>
    <p class="small muted">${n > 1 ? `Your guild's Sworn Companions let you start with up to ${n} heroes (tap to pick; the first is the leader).` : "You start alone."} Each Valor rank in a run can bring a companion: your other heroes from camp, or a wanderer met on the road. Up to 6 in all.</p>
    <div class="roster">${heroes.map(heroRow).join("")}
      ${heroes.length < MAX_ROSTER ? `<button class="hero-card new" id="new-hero">＋ Recruit a new hero <span class="small muted">(${heroes.length}/${MAX_ROSTER})</span></button>` : ""}</div>
    ${legs.length ? `<h3>⭐ Legends in your camp</h3><p class="small muted">They joined for good when you found them. Pick them like heroes; on the road they turn up about five times as often.</p><div class="roster">${legs.map(legendRow).join("")}</div>` : ""}
    <h3>Formation</h3><div class="forms">${Object.entries(FORMATIONS).map(([f, F]) => `<button class="chip ${S.formation === f ? "on" : ""}" data-form="${f}">${F.icon} ${F.name}</button>`).join("")}</div>
    <p class="small muted">${FORMATIONS[S.formation].desc} Change it any time during a run with the ${FORMATIONS[S.formation].icon} button (or F).</p>
    <h3>Choose your adventure</h3>
    <div class="modes">
      <button class="mode ${S.mode === "endless" ? "on" : ""}" data-mode="endless"><span class="mi">🌙</span><span><b>${esc(ENDLESS.name)}</b><small>Survive as long as you can. No clock, no end.</small><small class="muted">${esc(endlessText(me()))}</small></span></button>
      <button class="mode ${S.mode === "story" ? "on" : ""}" data-mode="story"><span class="mi">📜</span><span><b>A campaign</b><small>Story adventures, chapter by chapter. Higher tiers need a strong guild.</small></span></button>
    </div>
    ${S.mode === "story" ? campaignPicker() : ""}
    ${S.mode === "story" ? "" : `<p class="small muted">${esc(ENDLESS.blurb)}</p>`}
    <button class="btn primary big" id="go" ${lead ? "" : "disabled"}>${S.mode === "story" ? `📜 Play Chapter ${S.chapter}${lead ? ` with ${esc(lead.name)}` : ""}` : `🌙 Into the night${lead ? ` with ${esc(lead.name)}` : ""}`}</button>`;
}
function wireParty(body) {
  body.querySelectorAll("[data-pick]").forEach((el) => el.onclick = (e) => {
    if (e.target.closest("[data-edit]")) return;
    const id = el.dataset.pick, i = S.picked.indexOf(id), n = maxStart();
    if (n === 1) S.picked = [id];
    else if (i < 0) S.picked = S.picked.length < n ? [...S.picked, id] : [...S.picked.slice(0, n - 1), id];
    else if (S.picked.length > 1) S.picked.splice(i, 1);
    localStorage.setItem("hh-party", JSON.stringify(S.picked));
    renderCamp();
  });
  body.querySelectorAll("[data-edit]").forEach((b) => b.onclick = () => openCreator(me().heroes.find((h) => h.id === b.dataset.edit)));
  body.querySelectorAll("[data-build]").forEach((b) => b.onclick = (e) => { e.stopPropagation(); S.buildHero = b.dataset.build; S.tab = "build"; renderCamp(); });
  body.querySelectorAll("[data-camp]").forEach((b) => b.onclick = () => { S.campaign = b.dataset.camp; S.chapter = 0; localStorage.setItem("hh-campaign", S.campaign); renderCamp(); });
  const nh = $("#new-hero"); if (nh) nh.onclick = () => openCreator();
  body.querySelectorAll("[data-form]").forEach((b) => b.onclick = () => { S.formation = b.dataset.form; localStorage.setItem("hh-formation", S.formation); renderCamp(); });
  body.querySelectorAll("[data-ch]").forEach((b) => b.onclick = () => { S.chapter = +b.dataset.ch; localStorage.setItem("hh-chapter", S.chapter); renderCamp(); });
  body.querySelectorAll("[data-mode]").forEach((b) => b.onclick = () => { S.mode = b.dataset.mode; localStorage.setItem("hh-mode", S.mode); renderCamp(); });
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
    const chapters = on ? `<div class="branch">${c.chapters.map((ch) => {
      const ok = ch.id <= g.cleared + 1, done = ch.id <= g.cleared;
      return `<button class="chapter ${S.chapter === ch.id ? "on" : ""} ${ok ? "" : "locked"} ${done ? "done" : ""}" data-ch="${ch.id}" ${ok ? "" : "disabled"}>
        <span class="chn">${done ? "✅" : ok ? "⚔️" : "🔒"}<small>Ch. ${ch.id}</small></span><span class="grow"><b>${esc(title(ch.name))}</b><small>${ok ? esc(fill(ch.blurb)) : "Finish the chapter before to unlock"}</small>${ok ? powerBadge(c.power?.[ch.id - 1]) : ""}</span></button>`;
    }).join("")}</div>` : "";
    return `<div class="camp-node ${on ? "open" : ""}"><button class="camp-pick ${on ? "on" : ""} ${open ? "" : "locked"}" data-camp="${c.id}" ${open ? "" : "disabled"}>
      <span class="row gap"><span class="tier t${c.tier || 1}">${TIER[c.tier || 1]}</span><b class="grow">${open ? "" : "🔒 "}${esc(title(c.name))}</b><span class="pips">${"★".repeat(g.cleared)}${"☆".repeat(c.chapters.length - g.cleared)}</span>${open ? `<span class="caret">${on ? "▾" : "▸"}</span>` : ""}</span>
      <small>${esc(fill(c.blurb))}</small><small class="muted">${open ? esc(storyText(me(), c.id)) : `Finish a ${TIER[(c.tier || 1) - 1]} campaign to unlock`}</small></button>${chapters}</div>`;
  }).join("")}${UPCOMING.map((c) => `<div class="camp-pick locked soon"><span class="tier t${c.tier}">${TIER[c.tier]}</span><b>🔒 ${esc(c.name)}</b><small>${esc(c.blurb)}</small><small class="muted">Coming in a later update</small></div>`).join("")}</div>`;
}
function shopTab() {
  const up = me().up, spent = spentOn(up), B = S.branch;
  const nodes = Object.values(TREE).filter((n) => n.branch === B);
  const card = (n) => {
    const r = up[n.id] || 0, maxed = r >= n.max, cost = maxed ? 0 : n.cost(r), ok = reqMet(up, n.id);
    const need = n.req ? Object.entries(n.req).map(([k, v]) => `${TREE[k].name} ${v}`).join(", ") : "";
    return `<div class="node ${maxed ? "maxed" : ok ? "" : "locked"}"><span class="ci">${n.icon}</span><div class="grow"><b>${esc(n.name)}</b> <span class="pips">${"●".repeat(r)}${"○".repeat(n.max - r)}</span>
      <div class="small muted">${esc(n.desc)}${n.max > 1 ? " per rank" : ""}</div>${!ok ? `<div class="small req">🔒 Needs ${esc(need)}</div>` : ""}</div>
      <button class="btn small ${maxed || !ok ? "" : "primary"}" data-buy="${n.id}" ${maxed || !ok || me().gold < cost ? "disabled" : ""}>${maxed ? "Max" : `🪙 ${cost}`}</button></div>`;
  };
  let list;
  if (B === "classes") {
    S.cls = S.cls || me().heroes[0]?.look.cls || "fighter";
    list = `<div class="chips">${CLASS_LIST.map((c) => `<button class="chip ${S.cls === c ? "on" : ""}" data-cls="${c}">${esc(CLASSES[c].name)}</button>`).join("")}</div>
      <div class="list">${nodes.filter((n) => n.cls === S.cls).map(card).join("")}</div>
      <h3>${esc(CLASSES[S.cls].name)} subclasses</h3><div class="list">${subclassesOf(S.cls).map((x) => `<div class="item small"><b>${x.icon} ${esc(x.name)}</b> ${subUnlocked(up, x) ? `<span class="pill ok">Open</span>` : `<span class="pill">🔒 Train ${esc(TREE[x.unlock].name)}</span>`}<br><span class="muted">${esc(x.desc)}</span></div>`).join("")}</div>`;
  } else list = `<div class="list tree">${nodes.map(card).join("")}</div>`;
  return `<h2>The Guild Tree</h2>
    <p class="small muted">Gold buys permanent upgrades for the whole guild. Each hall builds on itself: early ranks open the later ones. Changed your mind? Respec any time at camp for a <b>full refund</b>.</p>
    <div class="row gap guild-sum"><span>💪 Guild power <b>${powerScore(me())}</b></span><span>🪙 Invested <b>${spent}</b></span>
      <button class="btn small ghost" id="respec-branch" ${Object.keys(up).some((id) => TREE[id]?.branch === B) ? "" : "disabled"}>↺ Refund this hall</button>
      <button class="btn small ghost" id="respec-all" ${spent ? "" : "disabled"}>↺ Refund everything</button></div>
    <div class="chips branches">${Object.entries(BRANCHES).map(([id, b]) => `<button class="chip ${B === id ? "on" : ""}" data-branch="${id}">${b.icon} ${esc(b.name)}</button>`).join("")}</div>
    <p class="small">${esc(BRANCHES[B].desc)}</p>${list}`;
}
function wireShop(body) {
  body.querySelectorAll("[data-buy]").forEach((b) => b.onclick = async () => {
    b.disabled = true;
    try { await act("buy", { upgrade: b.dataset.buy }); const n = TREE[b.dataset.buy]; toast(`${n.icon} ${n.name} ${me().up[n.id]}/${n.max}`); } catch (e) { toast(e.message, true); }
    renderCamp();
  });
  body.querySelectorAll("[data-branch]").forEach((b) => b.onclick = () => { S.branch = b.dataset.branch; renderCamp(); });
  body.querySelectorAll("[data-cls]").forEach((b) => b.onclick = () => { S.cls = b.dataset.cls; renderCamp(); });
  const respec = async (branch) => {
    if (!confirm(branch ? `Refund every rank in ${BRANCHES[branch].name} (and anything that needs it)?` : "Refund the whole Guild Tree? You get every coin back.")) return;
    try { const r = await act("respec", branch ? { branch } : {}); toast(`↺ Refunded ${r.refund} gold.`); } catch (e) { toast(e.message, true); }
    renderCamp();
  };
  $("#respec-branch").onclick = () => respec(S.branch);
  $("#respec-all").onclick = () => respec(null);
}
// A hero's subclass and feats. Free to change at camp.
function buildTab() {
  const h = me().heroes.find((x) => x.id === S.buildHero), cls = h.look.cls, up = me().up;
  const slots = featSlots(h.level), feats = (h.feats || []).slice();
  const subs = subclassesOf(cls).map((x) => {
    const open = subUnlocked(up, x), on = h.sub === x.id;
    return `<button class="subc ${on ? "on" : ""} ${open ? "" : "locked"}" data-sub="${x.id}" ${open ? "" : "disabled"}><b>${x.icon} ${esc(x.name)}</b><small>${esc(x.desc)}</small>${open ? "" : `<small class="req">🔒 Train "${esc(TREE[x.unlock].name)}" in the Guild Tree (Class Training)</small>`}</button>`;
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
  return `<button class="btn small ghost" id="build-back">◀ Back to the party</button>
    <div class="row gap build-head"><canvas data-look='${esc(JSON.stringify(h.look))}' data-size="64"></canvas><div><h2>${esc(h.name)}</h2><div class="small muted">Level ${h.level} ${HERITAGES[h.look.heritage].name} ${CLASSES[cls].name}</div></div></div>
    <h3>Subclass</h3><p class="small muted">${h.level >= SUBCLASS_LEVEL ? "Pick one. You can swap it any time at camp." : `Opens at hero level ${SUBCLASS_LEVEL}.`}</p>
    <div class="subs">${subs}</div>
    <h3>Feats</h3><p class="small muted">One at levels 4, 8, 12, 16, and an Epic Boon at 19. Swap them any time at camp.</p>
    <div class="feats">${FEAT_LEVELS.map((_, i) => slot(i)).join("")}</div>`;
}
function wireBuild(body) {
  const h = me().heroes.find((x) => x.id === S.buildHero);
  $("#build-back").onclick = () => { S.tab = "party"; renderCamp(); };
  body.querySelectorAll("[data-sub]").forEach((b) => b.onclick = async () => {
    try { await act("setBuild", { heroId: h.id, sub: h.sub === b.dataset.sub ? null : b.dataset.sub }); } catch (e) { toast(e.message, true); }
    renderCamp();
  });
  body.querySelectorAll("[data-toggle]").forEach((b) => b.onclick = () => { S.featOpen = S.featOpen === +b.dataset.toggle ? null : +b.dataset.toggle; renderCamp(); });
  body.querySelectorAll("[data-feat]").forEach((sel) => sel.onclick = async () => {
    const feats = Array.from({ length: featSlots(h.level) }, (_, i) => (h.feats || [])[i] || null);
    feats[+sel.dataset.slot] = sel.dataset.feat || null; S.featOpen = null;
    try { await act("setBuild", { heroId: h.id, feats }); } catch (e) { toast(e.message, true); }
    renderCamp();
  });
}
// The Leaderboard: one board for free play and one per campaign, each with its own ranking and record holders.
function familyTab() {
  const medal = ["🥇", "🥈", "🥉"], P = S.view.players;
  const boards = [["endless", "🌙 Free play"], ...Object.values(CAMPAIGNS).sort((a, b) => (a.tier || 1) - (b.tier || 1)).map((c) => [c.id, `📜 ${title(c.name)}`])];
  if (!boards.some(([id]) => id === S.board)) S.board = "endless";
  const chips = `<div class="chips boards">${boards.map(([id, name]) => `<button class="chip ${S.board === id ? "on" : ""}" data-board="${id}">${esc(name)}</button>`).join("")}</div>`;
  const lastRunText = (r) => r ? `Last run ${ago(r.at)}${r.mode === "story" ? ` (${esc(title(CAMPAIGNS[r.campaign]?.name || ""))} ch. ${r.chapter})` : r.mode === "endless" ? ` (${fmtTime(r.seconds)})` : ""}: ${r.party.map((m) => `${m.legend ? "⭐" : ""}${esc(m.name)}${m.temp && !m.legend ? "*" : ""}`).join(", ")}` : "";
  // A record and who holds it (ties go to whoever got there first).
  const holder = (get, better = (a, b) => a > b) => { let best = null; for (const p of P) { const v = get(p); if (v == null) continue; if (!best || better(v.v, best.v) || (v.v === best.v && v.at < best.at)) best = { ...v, who: p.name }; } return best; };
  const recCard = (icon, label, r, fmt) => `<div class="rec"><span class="ri">${icon}</span><span><small>${label}</small><b>${r ? fmt(r.v) : "—"}</b><small class="muted">${r ? `👑 ${esc(r.who)}` : "No record yet"}</small></span></div>`;
  let body;
  if (S.board === "endless") {
    const rank = P.slice().sort((a, b) => (b.endless?.seconds || 0) - (a.endless?.seconds || 0) || b.totalKills - a.totalKills);
    const recs = [
      recCard("🌙", "Longest night", holder((p) => p.endless && { v: p.endless.seconds, at: p.endless.at }), fmtTime),
      recCard("💀", "Most foes in one night", holder((p) => { const k = p.endlessKills || p.endless; return k && { v: k.kills, at: k.at }; }), (v) => `${v} foes`),
      recCard("⚡", "Highest Valor", holder((p) => p.endlessValor && { v: p.endlessValor.level, at: p.endlessValor.at }), (v) => `Valor ${v}`),
      recCard("⚔️", "Most foes, all runs ever", holder((p) => p.totalKills ? { v: p.totalKills, at: 0 } : null), (v) => `${v} foes`),
    ].join("");
    body = `<div class="recs">${recs}</div><h3>Rankings</h3><div class="list">${rank.map((p, i) => `<div class="item"><div class="row gap"><b class="rank">${medal[i] || i + 1}</b><div class="grow"><b>${esc(p.name)}</b> <span class="pips">${p.endless ? `🌙 ${fmtTime(p.endless.seconds)}` : ""}</span>
      <div class="small muted">${esc(endlessText(p))} · ${p.runs} runs · ${p.totalKills} total foes</div></div></div>
      <div class="mini-roster">${p.heroes.map((h) => `<span class="mini"><canvas data-look='${esc(JSON.stringify(h.look))}' data-size="44"></canvas><small>${esc(h.name)} · ${h.level}</small></span>`).join("")}</div>
      ${p.lastRun ? `<div class="small muted">${lastRunText(p.lastRun)}</div>` : ""}</div>`).join("")}</div>`;
  } else {
    const C = CAMPAIGNS[S.board], n = C.chapters.length, g = (p) => progOf(p, C.id);
    const rank = P.slice().sort((a, b) => g(b).cleared - g(a).cleared || (g(a).doneAt || 9e15) - (g(b).doneAt || 9e15) || (g(b).frontier?.seconds || 0) - (g(a).frontier?.seconds || 0));
    const recs = [
      recCard("🏁", "First to finish", holder((p) => g(p).doneAt ? { v: g(p).doneAt, at: g(p).doneAt } : null, (a, b) => a < b), (v) => ago(v)),
      ...C.chapters.map((ch) => recCard(`${ch.id}`, `Ch. ${ch.id}: ${title(ch.name)} · most foes in a win`, holder((p) => g(p).rec?.[ch.id] && { v: g(p).rec[ch.id].kills, at: g(p).rec[ch.id].at }), (v) => `${v} foes`)),
    ].join("");
    body = `<p class="small muted">${esc(fill(C.blurb))}</p><div class="recs">${recs}</div><h3>Rankings</h3><div class="list">${rank.map((p, i) => `<div class="item row gap"><b class="rank">${medal[i] || i + 1}</b><div class="grow"><b>${esc(p.name)}</b> <span class="pips">${"★".repeat(g(p).cleared)}${"☆".repeat(n - g(p).cleared)}</span><div class="small muted">${esc(storyText(p, C.id))}</div></div></div>`).join("")}</div>`;
  }
  const log = S.view.log.map((l) => `<p><time>${ago(l.at)}</time>${esc(l.text)}</p>`).join("") || "<p class='muted'>Quiet so far.</p>";
  return `<h2>Leaderboard</h2>${chips}${body}
    <h3>Camp news</h3><div class="log">${log}</div><p class="small muted">★ chapters finished · 👑 record holder · * a wanderer who joined just for that run · ⭐ a legend of Longsaddle</p>`;
}
function guideTab() {
  return `<h2>How to play</h2>
  <ul class="guide">
    <li>You start <b>alone</b> with the hero you pick. Each level-up can bring a companion: one of your other heroes from camp, or a wanderer met on the road. Up to 6 in all. They follow you in a line.</li>
    <li><b>Move</b> by dragging anywhere on the screen (or WASD / arrow keys).</li>
    <li><b>Class powers:</b> each hero has a signature move. Powers fire on their own when the moment suits them: heals when someone's hurt, big blasts when a crowd closes in. A glowing button along the bottom means a power is charged; tap it (or press 1 to 6) to fire it early.</li>
    <li><b>Attacks are automatic.</b> Each hero's class has its own attack. Your job is positioning: kite the horde, grab gems, don't get surrounded.</li>
    <li>Every hero has their own <b>health</b>. A hero who drops to 0 is knocked down for 12 seconds, then gets back up. Healing speeds that up. The run ends only when the whole party is down.</li>
    <li><b>Formations</b> decide who takes the hits. Tough heroes go in the most exposed spots. Ring keeps your leader in the middle; Battle Line makes a wide front. Switch with the formation button or F.</li>
    <li>Collect <b>experience gems</b> to build the party's <b>Valor</b> for this run. Each Valor rank lets you pick one: upgrade a hero's attack (up to 8), recruit another hero (up to 6), or take a relic. Once attacks are maxed you also get two short, strong buffs: Overdrive (one hero) and Heroic Boon (the whole party). Each lasts 30s and stacks up to 3. Valor resets every run; hero levels (below) are what you keep.</li>
    <li><b>Roles matter.</b> Fighters and paladins are Defenders: they take much less damage, step in front of hits on allies beside them, and foes go for them first. Melee heroes build <b>Fury</b> (an ember glow) while they keep hitting: up to +30% damage and +15% damage resistance. Casters hit hard from range but are fragile. Put your tanks on the flanks and keep the casters behind them.</li>
    <li><b>Free play (Longsaddle):</b> no clock and no end. Every 5 minutes the road takes you somewhere new and nastier: the trail, the Harpells' lawn, the Evermoors, the Hanging Tree, the dragon's hills, then round again, harder. Each place sends a boss at 2:00 and its big villain at 4:30. The Leaderboard ranks the longest night.</li>
    <li><b>Campaigns:</b> each is a story in five chapters. Each chapter is a short adventure: cut scenes, then two fights of about three minutes, each ending with a boss. Partway through a fight the story can stop for a moment: you might free a prisoner, who then fights at your side. Tap (or press space) to move the story along, or Skip. Finish a chapter to unlock the next.</li>
    <li><b>Elites</b> (gold ring) and <b>bosses</b> drop 🎁 chests. Watch for a red cone on the ground near a dragon: that's where its breath is about to land. Some villains throw glowing bolts: step out of the way.</li>
    <li><b>Legends of Longsaddle</b> ⭐ very rarely turn up in a Valor offer, even when the party is full (you choose who makes room): Kaew the orc barbarian, Karna the owlbear and Glabbagool the gelatinous cube. Find one once and they join your camp for good: they level up, can start runs, and turn up about five times as often.</li>
    <li>After a run, everyone in your party gains <b>hero experience</b> and you keep the gold. Heroes gain <b>at most one level per chapter</b> (or per free-play run); extra experience carries over toward the next one. After the run a pop-up shows what each hero gained and anything new to choose. Up to level 20. Higher-level heroes hit harder, add more health, start with stronger attacks, and open subclasses and feats.</li>
    <li>Spend gold in the <b>Guild Tree</b>: five halls (Arms, Endurance, Arcana, Command, Fortune) plus Class Training. Early ranks open later, stronger ones. You can refund it all at camp and rebuild, so try things out.</li>
    <li><b>Subclasses</b> (hero level 3) and <b>feats</b> (levels 4, 8, 12, 16, and an Epic Boon at 19) change how a hero fights: a Warlord fighter who leads instead of hitting, a Spellblade wizard who fights in melee, a druid who becomes a bear, a ranger with a wolf. Tap 🎓 on a hero card. The first subclass of each class is open to all; the others are trained in the Guild Tree.</li>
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
    const heroes = [...S.picked.map((id) => me().heroes.find((x) => x.id === id)), ...me().heroes.filter((x) => !S.picked.includes(x.id))].filter(Boolean).slice(0, 4);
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
  const subs = subclassesOf(cls).map((x) => `<li><b>${x.icon} ${esc(x.name)}</b>${x.tier ? ` <span class="muted">(Guild Tree)</span>` : ""}: ${esc(x.desc)}</li>`).join("");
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
    if (!draft.id && S.picked.length < maxStart()) { S.picked.push(r.hero); localStorage.setItem("hh-party", JSON.stringify(S.picked)); }
    toast(draft.id ? "Saved." : `${draft.name} joins your roster!`);
    openCamp();
  } catch (e) { toast(e.message, true); }
}

// ---------- runs ----------
async function beginRun() {
  validPicked();
  const heroes = me().heroes;
  const party = S.picked.map(pickable).filter(Boolean);
  if (!party.length) return;
  const bench = heroes.filter((h) => !S.picked.includes(h.id)).sort((a, b) => b.level - a.level);
  cancelAnimationFrame(campRaf);
  show("screen-run");
  const runId = Math.random().toString(36).slice(2, 12);
  let result;
  try { result = await startRun({ root: $("#screen-run"), party, bench, legends: me().legends || {}, up: me().up, formation: S.formation, mode: S.mode, campaign: S.campaign, chapter: S.chapter, best: me().endless?.seconds || 0 }); }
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
    : `You held out around Longsaddle for ${fmtTime(r.seconds)}.${reward?.newBest ? " Your longest night yet!" : me().endless ? ` (Your best: ${fmtTime(me().endless.seconds)}.)` : ""}`;
  if (nextCh) { S.chapter = nextCh.id; localStorage.setItem("hh-chapter", S.chapter); }
  $("#results").innerHTML = `<h1>${head}</h1><p class="muted">${sub}</p>
    <div class="stats"><div><b>${fmtTime(r.seconds)}</b><small>survived</small></div><div><b>${r.kills}</b><small>foes slain</small></div><div><b>${r.level}</b><small>valor</small></div></div>
    ${reward ? `<div class="rewards"><p>🪙 <b>+${reward.gold}</b> gold &nbsp; ✨ <b>+${reward.heroXp}</b> experience for each hero</p>
      ${(reward.newLegends || []).map((l) => `<p class="lvlup">⭐ ${esc(l.name)} joined your camp for good! Pick them from the party tab.</p>`).join("")}
      ${reward.levelUps.map((l) => `<p class="lvlup">⬆️ ${esc(l.name)} reached level ${l.level}!</p>`).join("")}
      ${(reward.levelUps.length ? "" : `<p class="small muted">No one levelled up this time: heroes gain at most one level per chapter, and the XP carries over.</p>`)}
      ${reward.newBest && story && !r.victory ? `<p class="lvlup">⭐ Your best try at this chapter yet!</p>` : ""}${reward.newBest && !story ? `<p class="lvlup">🌙 A new personal best!</p>` : ""}</div>` : `<p class="small muted">Rewards will be added when the camp can be reached.</p>`}
    <h3>Your party</h3><ul class="small">${r.party.map((m) => `<li>${m.legend ? "⭐ " : ""}${esc(m.name)}${m.legend ? ` (${esc(LEGENDS[m.legend].title)})` : m.npc ? " (ally)" : m.temp ? " (wanderer)" : ""}: ${ATTACKS[(m.legend && LEGENDS[m.legend].atk) || CLASS_KIT[m.cls].atk].icon} ${ATTACKS[(m.legend && LEGENDS[m.legend].atk) || CLASS_KIT[m.cls].atk].name} level ${m.alvl}</li>`).join("")}</ul>
    <button class="btn primary big" id="to-camp">Back to camp</button>`;
  $("#to-camp").onclick = () => { S.tab = "party"; openCamp(); };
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
  if (now) now.onclick = () => { pop.remove(); S.buildHero = h.id; S.tab = "build"; openCamp(); if (queue.length) toast(`${queue.length} more hero${queue.length > 1 ? "es" : ""} levelled up too. Check the party tab.`); };
}

start();
