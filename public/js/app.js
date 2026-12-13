// Harlan's Heroes: Night of the Horde: camp UI, roster, shop, family board.
import { HERITAGES, HAIR, BEARDS, HAIR_COLORS, EYE_COLORS, OUTFIT_COLORS, CLASSES, DEFAULT_LOOK, cleanLook } from "./looks.js";
import { loadManifest, buildSheet, drawFrame, portrait, swatch } from "./sprites.js";
import { loadTiles, drawProp } from "./map.js";
import { CLASS_KIT, CLASS_NAMES, ATTACKS, POWERS, UPGRADES, MAX_ROSTER, heroXpNeed, heroBonus, MAX_HERO_LEVEL, LEGENDS, MONSTERS } from "./content.js";
import { CAMPAIGNS, ENDLESS, fill, title } from "./campaigns.js";
import { startRun, randomLook, FORMATIONS } from "./run.js";

const $ = (s, el = document) => el.querySelector(s);
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const fmtTime = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;
const ago = (t) => { const m = Math.round((Date.now() - t) / 60000); return m < 1 ? "just now" : m < 60 ? `${m}m ago` : m < 1440 ? `${Math.round(m / 60)}h ago` : `${Math.round(m / 1440)}d ago`; };
const S = { token: localStorage.getItem("hh-token"), view: null, tab: "party", picked: JSON.parse(localStorage.getItem("hh-party") || "[]"), formation: localStorage.getItem("hh-formation") || "wedge" };
const me = () => S.view.me;
// Two ways to play: Longsaddle free play (endless), or a story campaign chapter by chapter.
S.mode = localStorage.getItem("hh-mode") === "story" ? "story" : "endless";
S.campaign = "lostforge";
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
const maxStart = () => 1;
function validPicked() {
  const ids = new Set(me().heroes.map((h) => h.id));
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
  body.innerHTML = ({ party: partyTab, shop: shopTab, family: familyTab, guide: guideTab })[S.tab]();
  if (S.tab === "party") wireParty(body);
  if (S.tab === "shop") body.querySelectorAll("[data-buy]").forEach((b) => b.onclick = async () => {
    b.disabled = true;
    try { await act("buy", { upgrade: b.dataset.buy }); toast(`${UPGRADES[b.dataset.buy].icon} ${UPGRADES[b.dataset.buy].name} improved!`); } catch (e) { toast(e.message, true); }
    renderCamp();
  });
  body.querySelectorAll("canvas[data-look]").forEach((c) => portraitInto(c, JSON.parse(c.dataset.look), +c.dataset.size || 56));
}

function heroRow(h) {
  const i = S.picked.indexOf(h.id), K = CLASS_KIT[h.look.cls], A = ATTACKS[K.atk];
  const need = heroXpNeed(h.level), pct = h.level >= MAX_HERO_LEVEL ? 100 : Math.round((h.xp / need) * 100);
  const b = heroBonus(h.level);
  return `<div class="hero-card ${i >= 0 ? "on" : ""}" data-pick="${h.id}">
    <canvas data-look='${esc(JSON.stringify(h.look))}' data-size="56"></canvas>
    <div class="grow"><h3>${esc(h.name)} <span class="lvl">Lv ${h.level}</span>${i === 0 ? ` <span class="pill lead">Heading out</span>` : ` <span class="pill">Waits at camp</span>`}</h3>
      <div class="small muted">${HERITAGES[h.look.heritage].name} ${CLASSES[h.look.cls].name} · ${A.icon} ${A.name}${b.startAtk > 1 ? ` (starts at ${b.startAtk})` : ""} · ${POWERS[h.look.cls].icon} ${POWERS[h.look.cls].name}</div>
      <div class="bar" title="${h.xp}/${need} XP"><i style="width:${pct}%"></i></div></div>
    <button class="btn small edit" data-edit="${h.id}" aria-label="Edit ${esc(h.name)}">✎</button>
  </div>`;
}
function partyTab() {
  if (!S.chapter || S.chapter > unlockedUpTo()) S.chapter = unlockedUpTo();
  const heroes = me().heroes, n = maxStart();
  const lead = heroes.find((h) => h.id === S.picked[0]);
  return `<h2>Who heads into the night?</h2>
    <p class="small muted">You start alone. Each level-up can bring a companion: your other heroes from camp, or a wanderer met on the road. Up to 6 in all.</p>
    <div class="roster">${heroes.map(heroRow).join("")}
      ${heroes.length < MAX_ROSTER ? `<button class="hero-card new" id="new-hero">＋ Recruit a new hero <span class="small muted">(${heroes.length}/${MAX_ROSTER})</span></button>` : ""}</div>
    <h3>Formation</h3><div class="forms">${Object.entries(FORMATIONS).map(([f, F]) => `<button class="chip ${S.formation === f ? "on" : ""}" data-form="${f}">${F.icon} ${F.name}</button>`).join("")}</div>
    <p class="small muted">${FORMATIONS[S.formation].desc} Change it any time during a run with the ${FORMATIONS[S.formation].icon} button (or F).</p>
    <h3>Choose your adventure</h3>
    <div class="modes">
      <button class="mode ${S.mode === "endless" ? "on" : ""}" data-mode="endless"><span class="mi">🌙</span><span><b>${esc(ENDLESS.name)}</b><small>Survive as long as you can. No clock, no end.</small><small class="muted">${esc(endlessText(me()))}</small></span></button>
      <button class="mode ${S.mode === "story" ? "on" : ""}" data-mode="story"><span class="mi">📜</span><span><b>Campaign: ${esc(title(CAMP().name))}</b><small>${esc(fill(CAMP().blurb))}</small><small class="muted">${esc(storyText(me()))}</small></span></button>
    </div>
    ${S.mode === "story" ? `<div class="chapters">${CAMP().chapters.map((c) => {
      const open = c.id <= unlockedUpTo(), done = c.id <= progOf(me()).cleared;
      return `<button class="chapter ${S.chapter === c.id ? "on" : ""} ${open ? "" : "locked"}" data-ch="${c.id}" ${open ? "" : "disabled"}>
        <span class="chn">${done ? "✅" : open ? "⚔️" : "🔒"} ${c.id}</span><span><b>${esc(title(c.name))}</b><small>${open ? esc(fill(c.blurb)) : "Finish the chapter before to unlock"}</small></span></button>`;
    }).join("")}</div>` : `<p class="small muted">${esc(ENDLESS.blurb)}</p>`}
    <button class="btn primary big" id="go" ${lead ? "" : "disabled"}>${S.mode === "story" ? `📜 Play Chapter ${S.chapter}${lead ? ` with ${esc(lead.name)}` : ""}` : `🌙 Into the night${lead ? ` with ${esc(lead.name)}` : ""}`}</button>`;
}
function wireParty(body) {
  body.querySelectorAll("[data-pick]").forEach((el) => el.onclick = (e) => {
    if (e.target.closest("[data-edit]")) return;
    const id = el.dataset.pick, i = S.picked.indexOf(id);
    if (i < 0) S.picked = [id];
    localStorage.setItem("hh-party", JSON.stringify(S.picked));
    renderCamp();
  });
  body.querySelectorAll("[data-edit]").forEach((b) => b.onclick = () => openCreator(me().heroes.find((h) => h.id === b.dataset.edit)));
  const nh = $("#new-hero"); if (nh) nh.onclick = () => openCreator();
  body.querySelectorAll("[data-form]").forEach((b) => b.onclick = () => { S.formation = b.dataset.form; localStorage.setItem("hh-formation", S.formation); renderCamp(); });
  body.querySelectorAll("[data-ch]").forEach((b) => b.onclick = () => { S.chapter = +b.dataset.ch; localStorage.setItem("hh-chapter", S.chapter); renderCamp(); });
  body.querySelectorAll("[data-mode]").forEach((b) => b.onclick = () => { S.mode = b.dataset.mode; localStorage.setItem("hh-mode", S.mode); renderCamp(); });
  $("#go").onclick = beginRun;
}
function shopTab() {
  return `<h2>Camp upgrades</h2><p class="small muted">Gold from your runs buys permanent upgrades for every hero.</p>
    <div class="list">${Object.entries(UPGRADES).map(([id, u]) => {
      const r = me().up[id] || 0, maxed = r >= u.max, cost = maxed ? 0 : u.cost(r);
      return `<div class="item row gap"><span class="ci">${u.icon}</span><div class="grow"><b>${u.name}</b> <span class="pips">${"●".repeat(r)}${"○".repeat(u.max - r)}</span><div class="small muted">${u.desc}</div></div>
        <button class="btn small ${maxed ? "" : "primary"}" data-buy="${id}" ${maxed || me().gold < cost ? "disabled" : ""}>${maxed ? "Max" : `🪙 ${cost}`}</button></div>`;
    }).join("")}</div>`;
}
function familyTab() {
  const medal = ["🥇", "🥈", "🥉"], n = CAMP().chapters.length;
  const lastRunText = (r) => r ? `Last run ${ago(r.at)}${r.mode === "story" ? ` (Ch. ${r.chapter})` : r.mode === "endless" ? ` (${fmtTime(r.seconds)})` : ""}: ${r.party.map((m) => `${m.legend ? "⭐" : ""}${esc(m.name)}${m.temp && !m.legend ? "*" : ""} (${ATTACKS[(CLASS_KIT[m.cls] || CLASS_KIT.fighter).atk].icon}${m.alvl})`).join(", ")}` : "";
  // Free play: the longest night. Campaign: furthest chapter, then the best try at the next one.
  const night = S.view.players.slice().sort((a, b) => (b.endless?.seconds || 0) - (a.endless?.seconds || 0) || b.totalKills - a.totalKills);
  const camp = S.view.players.slice().sort((a, b) => progOf(b).cleared - progOf(a).cleared || (progOf(b).frontier?.seconds || 0) - (progOf(a).frontier?.seconds || 0));
  const rows1 = night.map((p, i) => `<div class="item"><div class="row gap"><b class="rank">${medal[i] || i + 1}</b><div class="grow"><b>${esc(p.name)}</b> <span class="pips">${p.endless ? `🌙 ${fmtTime(p.endless.seconds)}` : ""}</span>
      <div class="small muted">${esc(endlessText(p))} · ${p.runs} runs · ${p.totalKills} total foes</div></div></div>
      <div class="mini-roster">${p.heroes.map((h) => `<span class="mini"><canvas data-look='${esc(JSON.stringify(h.look))}' data-size="44"></canvas><small>${esc(h.name)} · ${h.level}</small></span>`).join("")}</div>
      ${p.lastRun ? `<div class="small muted">${lastRunText(p.lastRun)}</div>` : ""}</div>`).join("");
  const rows2 = camp.map((p, i) => `<div class="item row gap"><b class="rank">${medal[i] || i + 1}</b><div class="grow"><b>${esc(p.name)}</b> <span class="pips">${"★".repeat(progOf(p).cleared)}${"☆".repeat(n - progOf(p).cleared)}</span><div class="small muted">${esc(storyText(p))}</div></div></div>`).join("");
  const log = S.view.log.map((l) => `<p><time>${ago(l.at)}</time>${esc(l.text)}</p>`).join("") || "<p class='muted'>Quiet so far.</p>";
  return `<h2>Heroes of Longsaddle</h2><h3>🌙 The longest night (free play)</h3><div class="list">${rows1}</div>
    <h3>📜 ${esc(title(CAMP().name))}</h3><div class="list">${rows2}</div>
    <h3>Camp news</h3><div class="log">${log}</div><p class="small muted">★ chapters finished · * a wanderer who joined just for that run · ⭐ a legend of Longsaddle</p>`;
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
    <li>Collect <b>experience gems</b> to level up. Each level lets you pick one: upgrade a hero's attack (up to level 8), recruit another hero (up to 6), or take a relic.</li>
    <li><b>Free play (Longsaddle):</b> no clock and no end. Every 5 minutes the road takes you somewhere new and nastier: the trail, the Harpells' lawn, the Evermoors, the Hanging Tree, the dragon's hills, then round again, harder. Each place sends a boss at 2:00 and its big villain at 4:30. The family board ranks the longest night.</li>
    <li><b>The campaign (${esc(title(CAMP().name))}):</b> a story in five chapters. Each chapter is a short adventure: cut scenes, then two fights of about three minutes, each ending with a boss. Partway through a fight the story can stop for a moment: you might free a prisoner, who then fights at your side. Tap (or press space) to move the story along, or Skip. Finish a chapter to unlock the next.</li>
    <li><b>Elites</b> (gold ring) and <b>bosses</b> drop 🎁 chests. Watch for a red cone on the ground near a dragon: that's where its breath is about to land. Some villains throw glowing bolts: step out of the way.</li>
    <li><b>Legends of Longsaddle</b> ⭐ sometimes turn up in a level-up offer: Kaew the orc barbarian, Karna the owlbear and Glabbagool the gelatinous cube. They come with their own powers and opinions. Only one of each per party.</li>
    <li>After a run, everyone in your party gains <b>hero experience</b> and you keep the gold. Higher-level heroes hit harder, add more health, and start with stronger attacks.</li>
    <li>Spend gold on <b>camp upgrades</b>. Heroes waiting at camp still earn experience when they join you mid-run, so make a few!</li>
  </ul>
  <h3>Legends</h3><div class="list">${Object.values(LEGENDS).map((L) => `<div class="item small"><b>⭐ ${esc(L.name)}</b>, ${esc(L.title)} · ${ATTACKS[CLASS_KIT[L.cls].atk].icon} ${ATTACKS[CLASS_KIT[L.cls].atk].name}<br>${L.power.icon} <b>${esc(L.power.name)}</b> <span class="muted">(every ${L.power.cd}s): ${esc(L.power.desc)}</span></div>`).join("")}</div>
  <h3>The classes</h3><div class="list">${Object.entries(CLASS_KIT).filter(([c]) => CLASSES[c]).map(([c, k]) => `<div class="item small"><b>${CLASSES[c].name}</b> · ${ATTACKS[k.atk].icon} ${ATTACKS[k.atk].name} · ${k.hp} HP<br><span class="muted">${k.blurb}</span><br>${POWERS[c].icon} <b>${POWERS[c].name}</b> <span class="muted">(every ${POWERS[c].cd}s): ${POWERS[c].desc}</span></div>`).join("")}</div>`;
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
  if (!draft.id) h += `<div class="opt"><b>Class</b>${chips("cls", Object.keys(CLASSES), CLASSES)}<div class="classbox"><b>${A.icon} ${A.name}</b> · ${kit.hp} HP<br>${esc(kit.blurb)}<br><b>${POWERS[L.cls].icon} Power: ${POWERS[L.cls].name}</b><br>${esc(POWERS[L.cls].desc)}</div><div class="small muted">Class can't be changed later.</div></div>`;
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
  const party = S.picked.map((id) => heroes.find((h) => h.id === id)).filter(Boolean);
  if (!party.length) return;
  const bench = heroes.filter((h) => !S.picked.includes(h.id)).sort((a, b) => b.level - a.level);
  cancelAnimationFrame(campRaf);
  show("screen-run");
  const runId = Math.random().toString(36).slice(2, 12);
  let result;
  try { result = await startRun({ root: $("#screen-run"), party, bench, up: me().up, formation: S.formation, mode: S.mode, campaign: S.campaign, chapter: S.chapter }); }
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
    <div class="stats"><div><b>${fmtTime(r.seconds)}</b><small>survived</small></div><div><b>${r.kills}</b><small>foes slain</small></div><div><b>${r.level}</b><small>party level</small></div></div>
    ${reward ? `<div class="rewards"><p>🪙 <b>+${reward.gold}</b> gold &nbsp; ✨ <b>+${reward.heroXp}</b> experience for each hero</p>
      ${reward.levelUps.map((l) => `<p class="lvlup">⬆️ ${esc(l.name)} reached level ${l.level}!</p>`).join("")}
      ${reward.newBest && story && !r.victory ? `<p class="lvlup">⭐ Your best try at this chapter yet!</p>` : ""}${reward.newBest && !story ? `<p class="lvlup">🌙 A new personal best!</p>` : ""}</div>` : `<p class="small muted">Rewards will be added when the camp can be reached.</p>`}
    <h3>Your party</h3><ul class="small">${r.party.map((m) => `<li>${m.legend ? "⭐ " : ""}${esc(m.name)}${m.legend ? ` (${esc(LEGENDS[m.legend].title)})` : m.npc ? " (ally)" : m.temp ? " (wanderer)" : ""}: ${ATTACKS[CLASS_KIT[m.cls].atk].icon} ${ATTACKS[CLASS_KIT[m.cls].atk].name} level ${m.alvl}</li>`).join("")}</ul>
    <button class="btn primary big" id="to-camp">Back to camp</button>`;
  $("#to-camp").onclick = () => { S.tab = "party"; openCamp(); };
}

start();
