// Harlan's Heroes: Downtime Activities: client.
import * as C from "./content.js";
import { HERITAGES, HAIR, BEARDS, HAIR_COLORS, EYE_COLORS, OUTFIT_COLORS, CLASSES, DEFAULT_LOOK, cleanLook } from "./looks.js";
import { loadManifest, buildSheet, drawFrame, portrait, swatch } from "./sprites.js";
import { Scene, colorFor } from "./scene.js";
import { WORLD } from "./world.js";

const $ = (s, el = document) => el.querySelector(s);
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const S = { token: localStorage.getItem("hh-token"), cid: localStorage.getItem("hh-cid"), view: null };
let scene = null, panelFn = null;

// ---------- API ----------
async function api(path, body) {
  const r = await fetch("/api/" + path, { method: body ? "POST" : "GET", headers: { "content-type": "application/json", ...(S.token ? { "x-token": S.token } : {}) }, body: body ? JSON.stringify(body) : undefined });
  const j = await r.json().catch(() => ({ error: "The town crier is confused. Try again." }));
  if (r.status === 401) { signOut(); throw new Error(j.error); }
  if (!r.ok) throw new Error(j.error || "Something went wrong.");
  return j;
}
async function act(type, params = {}, { quiet = false } = {}) {
  try {
    const j = await api("act", { type, cid: S.cid, ...params });
    applyView(j.view);
    if (!quiet && j.result?.text) toast(j.result.roll ? `🎲 ${j.result.roll} + ${j.result.total - j.result.roll} = ${j.result.total}. ${j.result.text}` : j.result.text);
    if (panelFn) rerender();
    return j.result;
  } catch (e) { toast(e.message, true); }
}
let toastTimer;
function toast(msg, err = false) {
  const t = $("#toast"); t.textContent = msg; t.className = err ? "err" : ""; clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.add("hidden"), Math.min(9000, 2500 + msg.length * 45));
  t.onclick = () => t.classList.add("hidden");
}
function show(id) { for (const s of document.querySelectorAll(".screen")) s.classList.toggle("hidden", s.id !== id); }
function signOut() { localStorage.removeItem("hh-token"); localStorage.removeItem("hh-cid"); S.token = S.cid = null; show("screen-login"); }

// ---------- helpers ----------
const me = () => S.view?.mine.find((c) => c.id === S.cid);
const npcLook = (id) => cleanLook({ ...DEFAULT_LOOK, ...C.NPCS[id].look });
const res = (k) => C.RESOURCES[k];
const fmtGoods = (o, ch) => Object.entries(o).map(([k, n]) => {
  const have = k === "gold" ? ch?.gold : ch?.inv[k] || 0;
  const lack = ch && have < n;
  return `<span class="${lack ? "lack" : ""}">${k === "gold" ? `💰${n} gp` : `${res(k).icon} ${n} ${res(k).name}`}${ch && k !== "gold" ? ` <small>(${have})</small>` : ""}</span>`;
}).join(" · ");
const canPay = (o, ch) => Object.entries(o).every(([k, n]) => (k === "gold" ? ch.gold : ch.inv[k] || 0) >= n);
const ago = (t) => { const m = Math.round((Date.now() - t) / 60000); return m < 60 ? `${m}m ago` : m < 1440 ? `${Math.round(m / 60)}h ago` : `${Math.round(m / 1440)}d ago`; };
const until = (t) => { const m = Math.max(0, Math.round((t - Date.now()) / 60000)); return m < 60 ? `${m}m` : m < 1440 ? `${Math.floor(m / 60)}h ${m % 60}m` : `${Math.floor(m / 1440)}d ${Math.floor((m % 1440) / 60)}h`; };
const hearts = (n) => { const h = Math.floor((n || 0) / 20); return `<span class="hearts">${"♥".repeat(h)}${"♡".repeat(5 - h)}</span>`; };
const traitPills = (tr) => tr.map((t) => `<span class="pill ${C.TRAITS[t].good === true ? "good" : C.TRAITS[t].good === false ? "bad" : "mid"}" title="${esc(C.TRAITS[t].desc)}">${C.TRAITS[t].name}</span>`).join("");
async function portraitInto(el, look, size = 72) { if (!el) return; const c = await portrait(look, size); el.replaceWith(c); }

// ---------- boot ----------
$("#login-form").addEventListener("submit", async (e) => {
  e.preventDefault();
  try {
    const j = await api("join", { code: $("#login-code").value, name: $("#login-name").value });
    S.token = j.token; localStorage.setItem("hh-token", j.token);
    await loadState(); openRoster();
  } catch (err) { toast(err.message, true); }
});
$("#roster-signout").onclick = signOut;
async function loadState() { applyView(await api("state")); }
function applyView(v) {
  S.view = v;
  if (scene && S.cid && me()) { syncScene(); hud(); }
}
async function start() {
  await loadManifest();
  if (!S.token) return show("screen-login");
  try { await loadState(); } catch (e) { return show("screen-login"); }
  if (S.cid && me()) enterGame(); else openRoster();
}
setInterval(() => { if (S.token && !document.hidden && scene && !$("#screen-game").classList.contains("hidden")) loadState().catch(() => {}); }, 20000);
document.addEventListener("visibilitychange", () => { if (!document.hidden && S.token && scene) loadState().catch(() => {}); });
setInterval(() => { if (scene && me()) hud(); }, 30000);

// ---------- roster ----------
function openRoster() {
  show("screen-roster");
  const list = $("#roster-list"); list.innerHTML = "";
  for (const ch of S.view.mine) {
    const b = document.createElement("button"); b.className = "hero-card";
    b.innerHTML = `<canvas></canvas><div><h3>${esc(ch.name)}</h3><div class="muted small">${HERITAGES[ch.look.heritage].name} ${CLASSES[ch.look.cls].name} · ${ch.standing.title} · 💰${ch.gold}</div></div>`;
    portraitInto(b.querySelector("canvas"), ch.look, 64);
    b.onclick = () => { S.cid = ch.id; localStorage.setItem("hh-cid", ch.id); enterGame(); };
    list.append(b);
  }
  if (S.view.mine.length < C.MAX_CHARS) {
    const b = document.createElement("button"); b.className = "hero-card new"; b.textContent = "＋ Create a new hero";
    b.onclick = () => openCreator(); list.append(b);
  }
  $("#roster-list").insertAdjacentHTML("afterbegin", `<p class="small muted">Signed in as <b>${esc(S.view.me.name)}</b>. Downtime Days are shared by all your heroes: ⏳ ${S.view.me.days}/${S.view.me.dayCap}.</p>`);
}

// ---------- creator ----------
let draft = null, previewTimer = null;
function openCreator(restyle = null) {
  show("screen-creator");
  draft = restyle ? { look: { ...restyle.look }, restyle: true } : { name: "", look: { ...DEFAULT_LOOK }, abil: { str: 10, dex: 10, con: 10, int: 10, wis: 10, cha: 10 } };
  $("#creator-title").textContent = restyle ? "Fenwick's Glamour" : "New hero";
  $("#creator-save").textContent = restyle ? "Keep this look" : "Arrive in Longsaddle";
  $("#creator-cancel").onclick = () => (restyle ? enterGame() : openRoster());
  $("#creator-save").onclick = saveCreator;
  renderCreator();
  clearInterval(previewTimer);
  let f = 0, dirs = ["down", "left", "up", "right"];
  previewTimer = setInterval(async () => {
    if ($("#screen-creator").classList.contains("hidden")) return clearInterval(previewTimer);
    const sheet = await buildSheet(cleanLook(draft.look));
    const cv = $("#preview"), x = cv.getContext("2d"); x.imageSmoothingEnabled = false; x.clearRect(0, 0, 192, 192);
    f++; const dir = dirs[Math.floor(f / 24) % 4];
    drawFrame(x, sheet, dir, 1 + (f % 8), 96, 186, 2.6);
  }, 110);
}
function renderCreator() {
  const L = draft.look, H = HERITAGES[L.heritage];
  if (!H.skins.includes(L.skin)) L.skin = H.skins[0];
  const chips = (key, opts, labels) => `<div class="chips">${opts.map((o) => `<button class="chip ${L[key] === o ? "on" : ""}" data-k="${key}" data-v="${o}">${esc(labels ? labels[o]?.name || labels[o] : o)}</button>`).join("")}</div>`;
  const sws = (key, mat, opts) => `<div class="chips">${opts.map((o) => `<button class="sw ${L[key] === o ? "on" : ""}" style="background:${swatch(mat, o)}" title="${o.replace(/_/g, " ")}" data-k="${key}" data-v="${o}"></button>`).join("")}</div>`;
  const K = CLASSES[L.cls];
  let h = "";
  if (!draft.restyle) h += `<div class="opt"><b>Name</b><input id="cr-name" maxlength="28" value="${esc(draft.name)}" placeholder="e.g. Brannoc Stonefist"></div>`;
  if (!draft.restyle) h += `<div class="opt"><b>Heritage</b>${chips("heritage", Object.keys(HERITAGES), HERITAGES)}<div class="small muted">${esc(H.desc)}</div></div>`;
  h += `<div class="opt"><b>Build</b>${chips("build", ["male", "female"], { male: "Broad", female: "Slender" })}</div>`;
  h += `<div class="opt"><b>Skin</b>${sws("skin", "body", H.skins)}</div>`;
  if (!H.noHair) {
    h += `<div class="opt"><b>Hair</b>${chips("hair", Object.keys(HAIR), HAIR)}</div>`;
    h += `<div class="opt"><b>Hair color</b>${sws("hairColor", "hair", HAIR_COLORS)}</div>`;
    h += `<div class="opt"><b>Beard</b>${chips("beard", Object.keys(BEARDS), BEARDS)}</div>`;
  }
  h += `<div class="opt"><b>Eyes</b>${sws("eyes", "eye", EYE_COLORS)}</div>`;
  h += `<div class="opt"><b>Outfit color</b>${sws("outfit", "cloth", OUTFIT_COLORS)}</div>`;
  h += `<div class="opt"><b>Class</b>${chips("cls", Object.keys(CLASSES), CLASSES)}<div class="small muted">${esc(K.desc)}. Class is just for looks here.</div></div>`;
  if (!draft.restyle) {
    h += `<div class="opt"><b>Ability scores (from your character sheet)</b><div class="abil">${Object.entries(C.ABILITIES).map(([k, n]) => {
      const sk = Object.entries(C.SKILLS).find(([, s]) => s.ability === k);
      const m = C.abilityMod(draft.abil[k]);
      return `<label>${n}<input type="number" min="3" max="20" data-ab="${k}" value="${draft.abil[k]}"><small>${sk[1].icon} ${sk[1].name} ${m >= 0 ? "+" : ""}${m}</small></label>`;
    }).join("")}</div><div class="small muted">Scores become starting downtime skills (−1 to +3). Nothing here affects your real game.</div></div>`;
  }
  const opts = $("#creator-opts"); opts.innerHTML = h;
  $("#preview-caption").textContent = `${HERITAGES[L.heritage].name} ${K.name}`;
  opts.querySelectorAll("[data-k]").forEach((b) => b.onclick = () => {
    L[b.dataset.k] = b.dataset.v;
    if (b.dataset.k === "heritage") { L.beard = HERITAGES[L.heritage].beardDefault || (L.beard === "beard_full" ? "none" : L.beard); }
    renderCreator();
  });
  const nm = $("#cr-name"); if (nm) nm.oninput = () => (draft.name = nm.value);
  opts.querySelectorAll("[data-ab]").forEach((i) => i.onchange = () => { draft.abil[i.dataset.ab] = Math.max(3, Math.min(20, +i.value || 10)); renderCreator(); });
}
async function saveCreator() {
  if (draft.restyle) { await act("restyle", { look: draft.look }); return enterGame(); }
  try {
    const j = await api("act", { type: "create", name: draft.name, look: cleanLook(draft.look), abil: draft.abil });
    applyView(j.view); S.cid = j.result.cid; localStorage.setItem("hh-cid", S.cid);
    enterGame();
    toast(`Welcome to Longsaddle, ${draft.name}! Check your 📜 Letters to get started.`);
  } catch (e) { toast(e.message, true); }
}

// ---------- game ----------
async function enterGame() {
  show("screen-game");
  if (!scene) {
    scene = window.__scene = new Scene($("#map"), {
      building: (b) => openPanel(() => BUILDINGS[b.id]()),
      plot: (p) => openPanel(() => plotPanel(p.id)),
      entity: (e) => openPanel(() => entityPanel(e)),
      exit: (x) => travel(x.to),
      moved: () => savePos(),
    });
  }
  scene.resize();
  const ch = me();
  scene.myId = "me";
  scene.ents.clear();
  await scene.setMap(ch.at || "town");
  await scene.upsert({ id: "me", look: ch.look, x: (ch.x ?? 17) + 0.5, y: (ch.y ?? 16) + 0.75, kind: "char", name: ch.name });
  scene.snap = true;
  syncScene(); hud();
}
let posTimer;
function savePos() {
  const e = scene.me(); if (!e) return;
  clearTimeout(posTimer);
  posTimer = setTimeout(() => act("move", { at: scene.mapId, x: Math.floor(e.x), y: Math.floor(e.y) }, { quiet: true }), 400);
}
async function travel(to) {
  const from = scene.mapId;
  await scene.setMap(to);
  const sp = WORLD[to].spawn[from] || WORLD[to].spawn.default;
  const e = scene.me(); e.x = sp[0]; e.y = sp[1]; e.path = []; e.onArrive = null; scene.snap = true;
  syncScene();
  savePos();
}
function syncScene() {
  const v = S.view, mapId = scene.mapId, keep = new Set(["me"]), ch = me();
  const mine = new Set(v.mine.map((c) => c.id));
  scene.myChars = mine; scene.plots = v.plots;
  const meEnt = scene.ents.get("me"); if (meEnt) { meEnt.look = ch.look; scene.upsert({ ...meEnt, look: ch.look, name: ch.name }); }
  for (const c of v.chars) if (c.id !== S.cid && c.at === mapId) {
    keep.add(c.id); scene.upsert({ id: c.id, look: c.look, x: c.x + 0.5, y: c.y + 0.75, kind: "char", name: c.name, color: colorFor(c.id), cid: c.id });
  }
  const map = WORLD[mapId];
  scene.alerts = { lodge: (ch.away || []).some((a) => a.result) };
  if (mapId === "town") {
    for (const f of ch.followers || []) if (f.status !== "away") {
      keep.add("f_" + f.id);
      const [x0, y0, x1, y1] = map.lodgeYard, e = scene.ents.get("f_" + f.id);
      scene.upsert({ id: "f_" + f.id, fid: f.id, look: f.look, x: e?.x ?? x0 + Math.random() * (x1 - x0), y: e?.y ?? y0 + Math.random() * (y1 - y0), kind: "npc", sub: f.name.split(" ")[0], wander: map.lodgeYard });
    }
    for (const [id, [x, y]] of Object.entries(map.posts)) { keep.add("n_" + id); scene.upsert({ id: "n_" + id, npc: id, look: npcLook(id), x, y, kind: "npc", sub: C.NPCS[id].name.split(" ").slice(-2)[0] }); }
    for (const [id, N] of Object.entries(C.NPCS)) if (N.hire && !v.npcs[id].employer) {
      keep.add("n_" + id);
      const [x0, y0, x1, y1] = map.wander;
      const e = scene.ents.get("n_" + id);
      scene.upsert({ id: "n_" + id, npc: id, look: npcLook(id), x: e?.x ?? x0 + Math.random() * (x1 - x0), y: e?.y ?? y0 + Math.random() * (y1 - y0), kind: "npc", wander: map.wander });
    }
  } else {
    for (const [id, w] of Object.entries(v.npcs)) if (w.employer && C.regionOfPlot(w.plot) === mapId) {
      const p = map.plots.find((q) => q.id === w.plot); if (!p) continue;
      const i = v.plots[w.plot].staff.indexOf(id);
      keep.add("n_" + id);
      const box = [p.x + 0.6, p.y + 1.2, p.x + p.w - 0.6, p.y + p.h - 0.2];
      const e = scene.ents.get("n_" + id);
      scene.upsert({ id: "n_" + id, npc: id, look: npcLook(id), x: e?.x ?? p.x + 0.8 + i * 1.2, y: e?.y ?? p.y + 2.6, kind: "npc", wander: box });
    }
  }
  scene.prune(keep);
  $("#place").textContent = WORLD[mapId].name;
  nextGoal();
}
let hudLook = "";
function nextGoal() {
  const ch = me(), el = $("#goal"); if (!ch || !el) return;
  const g = C.GOALS.find((x) => !(ch.goals || {})[x.id]);
  el.classList.toggle("hidden", !g);
  if (g) el.innerHTML = `📋 Next: ${esc(g.text)}`;
}
function hud() {
  nextGoal();
  const ch = me(), v = S.view; if (!ch) return;
  $("#hud-name").textContent = ch.name;
  $("#hud-title").textContent = `${ch.standing.title}${ch.points ? " · ✨ skill point!" : ""}`;
  $("#hud-gold").textContent = ch.gold;
  $("#hud-days").textContent = `${v.me.days}/${v.me.dayCap}`;
  $("#hud-next").textContent = v.me.nextDayAt ? `+1 in ${until(v.me.nextDayAt)}` : "full";
  $("#hud-renown").textContent = ch.renown;
  const n = ch.inbox.filter((m) => m.options).length || ch.inbox.length;
  const b = $("#inbox-badge"); b.textContent = n; b.classList.toggle("hidden", !n);
  const key = JSON.stringify(ch.look);
  if (key !== hudLook) { hudLook = key; buildSheet(ch.look).then((s) => { const c = $("#hud-portrait"), x = c.getContext("2d"); x.imageSmoothingEnabled = false; x.clearRect(0, 0, 44, 44); drawFrame(x, s, "down", 0, 22, 74 / s.scale, 1.4 / s.scale); }); }
}
$("#hud-me").onclick = () => openPanel(bagPanel);
$("#goal").onclick = () => openPanel(goalsPanel);
document.querySelectorAll("[data-dock]").forEach((b) => b.onclick = () => {
  const d = b.dataset.dock;
  if (d === "heroes") { closePanel(); openRoster(); return; }
  openPanel({ bag: bagPanel, inbox: inboxPanel, news: newsPanel, map: travelPanel }[d]);
});

// ---------- panels ----------
function openPanel(fn) { panelFn = fn; $("#panel").classList.remove("hidden"); rerender(); $("#panel .sheet").scrollTop = 0; }
function closePanel() { panelFn = null; $("#panel").classList.add("hidden"); }
$("#panel .close").onclick = closePanel;
$("#panel").addEventListener("click", (e) => { if (e.target.id === "panel") closePanel(); });
function rerender() {
  if (!panelFn) return;
  const body = $("#panel-body");
  const out = panelFn();
  if (out == null) return closePanel();
  body.innerHTML = out;
  body.querySelectorAll("canvas[data-npc]").forEach((c) => portraitInto(c, npcLook(c.dataset.npc)));
  body.querySelectorAll("canvas[data-cid]").forEach((c) => { const ch = S.view.chars.find((x) => x.id === c.dataset.cid); if (ch) portraitInto(c, ch.look); });
  body.querySelectorAll("canvas[data-fid]").forEach((c) => { const ch = me(); const f = [...(ch.followers || []), ...(ch.recruits || [])].find((x) => x.id === c.dataset.fid); if (f) portraitInto(c, f.look); });
}
// Delegated buttons: data-a="action" data-*=params; data-go="panel"
$("#panel-body").addEventListener("click", async (e) => {
  const b = e.target.closest("[data-a],[data-go],[data-tab]"); if (!b) return;
  if (b.dataset.tab) { tabs[b.dataset.tabset] = b.dataset.tab; return rerender(); }
  if (b.dataset.go) return GO[b.dataset.go](b.dataset);
  const { a, ...rest } = b.dataset;
  const params = {};
  for (const [k, v] of Object.entries(rest)) params[k] = k === "gold" || k === "n" ? +v : v;
  if (b.dataset.confirm && !confirm(b.dataset.confirm)) return;
  delete params.confirm;
  b.disabled = true;
  await act(a, params);
});
const tabs = { post: "market", hall: "requests", lodge: "missions" };
let plan = { mission: null, party: [] };
const GO = {
  plan: ({ mission }) => { plan = { mission, party: [] }; openPanel(() => planPanel()); },
  toggleF: ({ f }) => { const i = plan.party.indexOf(f); if (i >= 0) plan.party.splice(i, 1); else plan.party.push(f); rerender(); },
  sendParty: async () => { const r = await act("send", { mission: plan.mission, party: plan.party }); if (r) { tabs.lodge = "away"; openPanel(BUILDINGS.lodge); } },
  lodge: () => openPanel(BUILDINGS.lodge),
  hire: ({ npc }) => openPanel(() => hirePanel(npc)),
  tavern: () => openPanel(BUILDINGS.tavern),
  restyle: () => { closePanel(); openCreator(me()); },
  gift: ({ to }) => { tabs.post = "gift"; giftTo = to; openPanel(BUILDINGS.post); },
  plot: ({ plot }) => openPanel(() => plotPanel(plot)),
  travel: ({ to }) => { closePanel(); travel(to); },
  post: () => postTrade(),
  giftSend: () => sendGift(),
  buyN: ({ res: r, dir }) => { const n = +$(`#qty-${r}`).value || 0; if (n > 0) act(dir, { res: r, n }); },
};
let giftTo = null;

function npcHeader(id, say) {
  const N = C.NPCS[id], ch = me();
  return `<div class="ph"><canvas data-npc="${id}"></canvas><div><h2>${esc(N.name)}</h2><p class="muted small">${esc(N.role)} · ${hearts(ch.friends[id])}</p>${say ? `<p class="say">“${esc(say)}”</p>` : ""}</div></div>`;
}

const BUILDINGS = {
  hall() {
    const ch = me(), v = S.view, t = tabs.hall;
    let h = npcHeader("halvard", "Longsaddle grows on the backs of good neighbors. See what folk need.");
    h += `<div class="tabs">${[["requests", "📋 Requests"], ["jobs", "🔨 Odd jobs"], ["standing", "⭐ Standing"], ["poor", "🕯️ Poor box"]].map(([k, n]) => `<button class="chip ${t === k ? "on" : ""}" data-tabset="hall" data-tab="${k}">${n}</button>`).join("")}</div>`;
    if (t === "requests") {
      if (!v.requests.length) h += `<p class="muted">The board is empty for now. New notices go up every few hours.</p>`;
      h += `<div class="list">${v.requests.map((r) => `<div class="item"><div class="row spread"><h3>${esc(C.NPCS[r.npc].name)}</h3><small class="muted">ends in ${until(r.expires)}</small></div>
        <p class="say">“${esc(r.text)}”</p><div class="cost">Needs: ${fmtGoods(r.wants, ch)}</div>
        <div class="cost">Reward: ${r.reward.gold ? `💰${r.reward.gold} gp · ` : ""}⭐ ${r.reward.renown} Renown · friendship</div>
        <button class="btn small primary" data-a="fulfill" data-req="${r.id}" ${canPay(r.wants, ch) ? "" : "disabled"}>Deliver</button></div>`).join("")}</div>
        <p class="small muted">Missing something? Odd jobs pay in stone, fish and timber. You can also buy at the Trading Post or ask another hero on the Trade Board.</p>`;
    } else if (t === "jobs") {
      h += `<p class="small">Each odd job takes 1 Downtime Day (you have ⏳ ${v.me.days}). Roll d20 + skill vs DC ${C.DC}; better rolls pay more.</p><div class="list">${Object.entries(C.ODD_JOBS).map(([k, J]) => `<div class="item row spread"><span><b>${esc(J.name)}</b><br><small>${C.SKILLS[J.skill].icon} ${C.SKILLS[J.skill].name} +${ch.skills[J.skill]} · pays ${fmtGoods(J.pay)}${J.bonus ? ` (+ some ${res(J.bonus).name})` : ""}</small></span>
        <button class="btn small primary" data-a="oddjob" data-job="${k}" ${v.me.days ? "" : "disabled"}>Do it</button></div>`).join("")}</div>`;
    } else if (t === "standing") {
      const st = ch.standing;
      const pct = st.next ? Math.round(((ch.renown - C.STANDING[st.level][0]) / (st.next - C.STANDING[st.level][0])) * 100) : 100;
      h += `<h3>${esc(ch.name)}: ${st.title}</h3><div class="bar"><i style="width:${pct}%"></i></div><p class="small muted">⭐ ${ch.renown} Renown${st.next ? ` · next rank at ${st.next}` : " · the highest honor"}</p>`;
      h += `<p>Skill points to spend: <b>${ch.points}</b></p><div class="list">${Object.entries(C.SKILLS).map(([k, s]) => `<div class="item row spread"><span>${s.icon} <b>${s.name}</b> +${ch.skills[k]} <small class="muted">${esc(s.desc)}</small></span><button class="btn small" data-a="train" data-skill="${k}" ${ch.points && ch.skills[k] < C.SKILL_CAP ? "" : "disabled"}>+1</button></div>`).join("")}</div>`;
      h += `<details><summary>Ranks of Longsaddle</summary><table class="market">${C.STANDING.map(([n, t], i) => `<tr><td>${i}</td><td>${t}</td><td class="n">${n} ⭐</td><td class="n small muted">${C.plotAllowance(i)} plots</td></tr>`).join("")}</table></details>`;
    } else {
      h += npcHeader("briar", "Every coin here becomes bread for someone who needs it.");
      h += `<p>Donations earn 1 Renown per 10 gp.</p><div class="row gap">${[10, 50, 100, 250].map((n) => `<button class="btn" data-a="donate" data-gold="${n}" ${ch.gold >= n ? "" : "disabled"}>Give ${n} gp</button>`).join("")}</div>`;
    }
    return h;
  },

  post() {
    const ch = me(), v = S.view, t = tabs.post;
    let h = `<h2>🏪 Trading Post</h2><p class="muted small">Prices drift daily. Selling a lot at once lowers the price. Your Commerce +${ch.skills.commerce} sharpens every deal.</p>`;
    h += `<div class="tabs">${[["market", "⚖️ Market"], ["board", `📌 Trade Board (${v.trades.length})`], ["gift", "🎁 Send a gift"]].map(([k, n]) => `<button class="chip ${t === k ? "on" : ""}" data-tabset="post" data-tab="${k}">${n}</button>`).join("")}</div>`;
    if (t === "market") {
      h += `<p>💰 ${ch.gold} gp</p><table class="market"><tr><th>Goods</th><th>Have</th><th>Buy</th><th>Sell</th><th></th></tr>`;
      for (const [k, R] of Object.entries(C.RESOURCES)) {
        const bp = C.buyPrice(k, v.drift[k], ch.skills.commerce), sp = C.sellPrice(k, v.drift[k], ch.skills.commerce), have = ch.inv[k] || 0;
        h += `<tr><td>${R.icon} ${R.name}</td><td class="n">${have}</td><td class="n">${bp}</td><td class="n">${sp}</td>
          <td class="n"><input type="number" id="qty-${k}" value="${have ? Math.min(have, 10) : 1}" min="1"> <button class="btn small" data-go="buyN" data-res="${k}" data-dir="buy">Buy</button> <button class="btn small" data-go="buyN" data-res="${k}" data-dir="sell" ${have ? "" : "disabled"}>Sell</button></td></tr>`;
      }
      h += `</table>`;
    } else if (t === "board") {
      h += `<div class="list">${v.trades.map((tr) => {
        const mine = tr.from === ch.id, house = tr.fromPid === v.me.id;
        return `<div class="item"><b>${esc(tr.fromName)}</b> offers ${fmtGoods(tr.give)}<br>wants ${fmtGoods(tr.want, mine ? null : ch)}<br>
        ${mine ? `<button class="btn small" data-a="cancelTrade" data-trade="${tr.id}">Withdraw</button>` : house ? `<small class="muted">(your household)</small>` : `<button class="btn small primary" data-a="accept" data-trade="${tr.id}" ${canPay(tr.want, ch) ? "" : "disabled"}>Accept</button>`}
        <small class="muted">${ago(tr.posted)}</small></div>`;
      }).join("") || `<p class="muted">No offers yet. Be the first!</p>`}</div>`;
      const opts = `<option value="gold">💰 Gold</option>` + Object.entries(C.RESOURCES).map(([k, R]) => `<option value="${k}">${R.icon} ${R.name}</option>`).join("");
      h += `<h3>Post an offer</h3><div class="formrow">Give <input type="number" id="tr-gn" value="10" min="1"> <select id="tr-g">${opts}</select></div>
        <div class="formrow">For <input type="number" id="tr-wn" value="10" min="1"> <select id="tr-w">${opts}</select></div>
        <button class="btn primary" data-go="post">Pin it to the board</button><p class="small muted">Your goods are held in escrow until someone accepts. Both sides earn Renown.</p>`;
    } else {
      const others = v.chars.filter((c) => c.id !== ch.id);
      const opts = `<option value="gold">💰 Gold (${ch.gold})</option>` + Object.entries(C.RESOURCES).filter(([k]) => ch.inv[k]).map(([k, R]) => `<option value="${k}">${R.icon} ${R.name} (${ch.inv[k]})</option>`).join("");
      h += others.length ? `<div class="formrow">To <select id="gf-to">${others.map((c) => `<option value="${c.id}" ${c.id === giftTo ? "selected" : ""}>${esc(c.name)} (${esc(c.player)})</option>`).join("")}</select></div>
        <div class="formrow">Send <input type="number" id="gf-n" value="10" min="1"> <select id="gf-r">${opts}</select></div>
        <button class="btn primary" data-go="giftSend">Send gift</button>` : `<p class="muted">No other heroes in town yet.</p>`;
    }
    return h;
  },

  tavern() {
    const ch = me(), v = S.view;
    let h = npcHeader("dorn", ch.aleReady ? "Pull up a stool! First ale of the day is on the house." : "Back again? Come by tomorrow for another on the house.");
    h += `<button class="btn primary" data-a="ale" ${ch.aleReady ? "" : "disabled"}>🍺 Share an ale (Presence +${ch.skills.presence})</button>
      <p class="small muted">Meet townsfolk, hear rumors, earn Renown. Toast whoever else drank here today.</p>`;
    h += `<h3>Hands for hire</h3><p class="small muted">Workers produce once a day at your operation. Wages come out of your purse each morning. Presence +${ch.skills.presence} lowers wages.</p><div class="list">`;
    for (const [id, N] of Object.entries(C.NPCS)) {
      if (!N.hire) continue;
      const w = v.npcs[id];
      h += `<div class="item ${w.employer ? "dim" : ""}"><div class="row gap"><canvas data-npc="${id}"></canvas><div style="flex:1;min-width:150px"><b>${esc(N.name)}</b> <small class="muted">${esc(N.role)}</small> ${hearts(ch.friends[id])}<br>
        <small>Skill ${"★".repeat(N.skill)}${"☆".repeat(5 - N.skill)}</small> ${traitPills(N.traits)}<br>
        ${w.employer ? `<small>Works for <b>${esc(w.employerName)}</b></small>` : `<small>Asks 💰${C.hireWage(N.wage, ch.skills.presence)} gp/day</small> <button class="btn small primary" data-go="hire" data-npc="${id}">Hire…</button>`}</div></div></div>`;
    }
    return h + `</div>`;
  },

  outfitter() {
    const ch = me();
    let h = `<h2>🛠️ Outfitter</h2><p class="say">“Good tools make good days. Everything here adds to your hands-on work.”</p><div class="list">`;
    for (const [k, T] of Object.entries(C.TOOLS)) {
      const own = ch.tools.includes(k), cost = { gold: T.price, ...(T.needs || {}) };
      h += `<div class="item row spread"><span>${T.icon} <b>${T.name}</b><br><small>+${T.bonus} to ${T.op === "*" ? "all hands-on work" : C.OPERATIONS[T.op].name + " work"} · ${fmtGoods(cost, ch)}</small></span>
        ${own ? `<span class="pill good">Owned</span>` : `<button class="btn small" data-a="buyTool" data-tool="${k}" ${canPay(cost, ch) ? "" : "disabled"}>Buy</button>`}</div>`;
    }
    return h + `</div>`;
  },

  lodge() {
    const ch = me(), t = tabs.lodge;
    const ready = ch.away.filter((a) => a.result).length;
    const cap = C.rosterCap(ch.standing.level);
    let h = `<h2>⚔️ Adventurers' Lodge</h2><p class="say">“Hire bold folk, send them where the trouble is, and share in what they bring home.”</p>
      <p class="small muted">Missions take real hours and cost no Downtime Days. Match classes to threats for better odds.</p>`;
    h += `<div class="tabs">${[["missions", `🗺️ Missions (${ch.board.length})`], ["away", `🏕️ Under way (${ch.away.length})${ready ? " ❗" : ""}`], ["roster", `👥 Company (${ch.followers.length}/${cap})`], ["recruit", "📯 Recruit"]].map(([k, n]) => `<button class="chip ${t === k ? "on" : ""}" data-tabset="lodge" data-tab="${k}">${n}</button>`).join("")}</div>`;
    if (t === "missions") {
      if (!ch.followers.length) h += `<p><b>You have no adventurers yet.</b> Your first recruit is free. Check the 📯 Recruit tab.</p>`;
      h += `<div class="list">${ch.board.map((m) => `<div class="item"><div class="row spread"><h3>${esc(m.name)}</h3><span class="pill">Lv ${m.level}</span></div>
        <div class="small">${C.ENVS[m.env]} · 👤 up to ${m.slots} · ⏱️ ${m.hours}h · supplies 💰${m.cost}</div>
        <div>${threatPills(m.threats)}</div>
        <div class="small">Reward: ${rewardText(m.reward)}</div>
        <button class="btn small primary" data-go="plan" data-mission="${m.id}" ${ch.followers.some((f) => f.status === "idle") ? "" : "disabled"}>Plan party →</button> <small class="muted">leaves the board in ${until(m.expires)}</small></div>`).join("") || `<p class="muted">No missions posted right now. New ones arrive every couple of hours.</p>`}</div>`;
    } else if (t === "away") {
      h += `<div class="list">${ch.away.map((a) => `<div class="item"><h3>${esc(a.m.name)}</h3><div class="small">${a.party.map((id) => esc(ch.followers.find((f) => f.id === id)?.name || "?")).join(", ")} · odds ${a.chance}%</div>
        ${a.result ? `<button class="btn small primary" data-a="debrief" data-mission="${a.id}">📜 Hear the tale</button>` : `<div class="bar"><i style="width:${Math.min(100, Math.round(((Date.now() - a.start) / (a.ends - a.start)) * 100))}%"></i></div><small class="muted">Back in ${until(a.ends)}</small>`}</div>`).join("") || `<p class="muted">Nobody is out on a mission.</p>`}</div>`;
    } else if (t === "roster") {
      h += `<div class="list">${ch.followers.map((f) => followerCard(f, true)).join("") || `<p class="muted">Your company is empty. Recruit someone!</p>`}</div><p class="small muted">Room for ${cap}. Every two Standing ranks adds another slot (up to 8).</p>`;
    } else {
      const price = C.recruitPrice(ch.followers.length);
      h += `<p class="small">New hopefuls arrive every day (next batch in ${until(ch.recruitAt)}). Next recruit costs <b>${price ? `💰${price} gp` : "nothing (first one's free!)"}</b>.</p>`;
      h += `<div class="list">${ch.recruits.map((f) => followerCard(f) + `<button class="btn small primary" data-a="recruit" data-offer="${f.id}" ${ch.followers.length < cap && ch.gold >= price ? "" : "disabled"}>Recruit</button>`).join("") || `<p class="muted">Everyone's been snapped up. More arrive tomorrow.</p>`}</div>`;
    }
    return h;
  },

  mansion() {
    return npcHeader("fenwick", "Ah, a visitor! The Harpells of Ivy Mansion welcome you. Mind the teapot; it was a cat on Tuesday.") +
      `<p>Fenwick offers a harmless <b>glamour</b> to change your look: hair, colors, outfit, even your class flair. It's free, and only slightly sparkly.</p>
      <button class="btn primary" data-go="restyle">✨ Accept the glamour</button>`;
  },
};

function plotPanel(id) {
  const v = S.view, ch = me(), info = v.plots[id], town = id.startsWith("t");
  const label = town ? `Town lot ${id.slice(1)}` : `${C.REGIONS[C.regionOfPlot(id)].name} · plot ${id.replace(/^\D+/, "")}`;
  let h = `<h2>${town ? "🏘️" : C.OPERATIONS[C.REGIONS[C.regionOfPlot(id)].op].icon} ${label}</h2>`;
  if (!info) {
    if (town) return h + `<p>A prime spot in Longsaddle. In a coming update you'll build a shop, tavern or hall here and run it.</p><p class="cost">Price: 💰${C.TOWN_LOT_PRICE} gp (max 2 per hero)</p><button class="btn primary" data-a="buyPlot" data-plot="${id}" ${ch.gold >= C.TOWN_LOT_PRICE ? "" : "disabled"}>Buy this lot</button>`;
    const op = C.OPERATIONS[C.REGIONS[C.regionOfPlot(id)].op];
    const full = v.me.rural >= v.me.allowance;
    return h + `<p>Open land, good for a <b>${op.name}</b> producing ${Object.keys(op.out).map((r) => res(r).icon + " " + res(r).name).join(" and ")} (and the odd ${res(op.rare).icon} ${res(op.rare).name}).</p>
      <p class="cost">Price: 💰${v.me.nextPlotPrice} gp · Your household holds ${v.me.rural}/${v.me.allowance} rural plots</p>
      ${full ? `<p class="small muted">Rise in Standing to hold more land (up to 10).</p>` : ""}
      <button class="btn primary" data-a="buyPlot" data-plot="${id}" ${!full && ch.gold >= v.me.nextPlotPrice ? "" : "disabled"}>Buy this plot</button>`;
  }
  const mine = info.owner === ch.id, household = v.mine.some((c) => c.id === info.owner);
  if (!mine) {
    h += `<p>Owned by <b>${esc(info.ownerName)}</b>${household ? " (one of your heroes)" : ""}.</p>`;
    if (info.op && info.level) h += `<p>${C.OPERATIONS[info.op].name}, level ${info.level}. Staff: ${info.staff.map((n) => C.NPCS[n].name).join(", ") || "none"}</p>`;
    return h;
  }
  if (!info.op) return h + `<p>This lot is yours. Town businesses arrive in the next update. Stake your claim proudly for now!</p>`;
  const op = C.OPERATIONS[info.op];
  if (!info.level) return h + `<p>Your land is ready. Build a <b>${op.name}</b> here.</p><p class="cost">Cost: ${fmtGoods(op.levels[1].cost, ch)}</p><button class="btn primary" data-a="build" data-plot="${id}" ${canPay(op.levels[1].cost, ch) ? "" : "disabled"}>Build ${op.name}</button>`;
  const bonus = ch.skills[op.skill] + Math.max(0, ...ch.tools.map((t) => C.TOOLS[t]).filter((t) => t.op === info.op).map((t) => t.bonus)) + (ch.tools.includes("boots") ? 1 : 0);
  h += `<p><b>${op.name}</b> · level ${info.level} · ${info.staff.length}/${info.level} workers</p>`;
  h += `<div class="item"><h3>Work it yourself</h3><p class="small">Spend 1 Downtime Day: d20 + ${bonus} (${C.SKILLS[op.skill].name}${bonus !== ch.skills[op.skill] ? " + tools" : ""}) vs DC ${C.DC}. You have ⏳ ${v.me.days}.</p>
    <button class="btn primary" data-a="work" data-plot="${id}" ${v.me.days ? "" : "disabled"}>${op.icon} Work (1 Day)</button></div>`;
  const store = info.store || {}, cap = info.cap || {};
  const anything = Object.values(store).some((n) => n > 0);
  const perDay = (o) => Object.entries(o || {}).map(([r, n]) => `${res(r).icon} ~${n >= 10 ? Math.round(n) : n.toFixed(1)} ${res(r).name}`).join(" + ");
  h += `<div class="item"><h3>Storage</h3><p>${Object.keys(op.out).map((r) => `${res(r).icon} <b>${store[r] || 0}</b>/${cap[r]}`).join(" · ")}${store[op.rare] ? ` · ${res(op.rare).icon} ${store[op.rare]}` : ""}</p>
    <p class="small muted">${info.staff.length ? `Your staff add ${perDay(info.rates)} per day, a little every hour. Storage fills up after about 3 days, so collect before then.` : "Hire hands at the Gilded Unicorn to produce while you're away."}</p>
    <button class="btn" data-a="collect" data-plot="${id}" ${anything ? "" : "disabled"}>Collect</button></div>`;
  h += `<div class="item"><h3>Staff</h3>${info.staff.map((n) => { const w = v.npcs[n]; return `<div class="row spread"><span><b>${esc(C.NPCS[n].name)}</b> ${traitPills(C.NPCS[n].traits)}<br><small>💰${w.wage}/day · makes ${perDay(info.workerRates?.[n])}/day · morale ${w.morale}</small></span><button class="btn small danger" data-a="fire" data-npc="${n}" data-confirm="Let ${esc(C.NPCS[n].name)} go?">Let go</button></div>`; }).join("") || `<p class="small muted">No one yet.</p>`}
    ${info.staff.length < info.level ? `<button class="btn small" data-go="tavern">Find hands at the tavern →</button>` : ""}</div>`;
  if (info.level < 3) {
    const cost = op.levels[info.level + 1].cost;
    h += `<div class="item"><h3>Upgrade to level ${info.level + 1}</h3><p class="small">×${C.LEVEL_MULT[info.level + 1]} output, room for ${info.level + 1} workers.</p><div class="cost">${fmtGoods(cost, ch)}</div>
      <button class="btn" data-a="build" data-plot="${id}" ${canPay(cost, ch) ? "" : "disabled"}>Upgrade</button></div>`;
  }
  return h;
}

const threatPills = (ts, covered = []) => ts.map((t) => `<span class="pill ${covered.includes(t) ? "good" : ""}" title="${C.THREATS[t].name}">${C.THREATS[t].icon} ${C.THREATS[t].name}${covered.includes(t) ? " ✓" : ""}</span>`).join("");
const rewardText = (r) => [r.gold ? `💰${r.gold}` : "", ...Object.keys(C.RESOURCES).filter((k) => r[k]).map((k) => `${res(k).icon}${r[k]} ${res(k).name}`), `⭐${r.renown}`, `${r.xp} XP`].filter(Boolean).join(" · ");
function followerCard(f, manage = false) {
  const need = C.xpToLevel(f.level);
  const status = f.status === "away" ? `<span class="pill mid">On a mission</span>` : f.status === "hurt" ? `<span class="pill bad">Resting (${until(f.until)})</span>` : `<span class="pill good">Ready</span>`;
  return `<div class="item"><div class="row gap"><canvas data-fid="${f.id}"></canvas><div style="flex:1;min-width:160px"><b>${esc(f.name)}</b> <span class="pill">Lv ${f.level}</span> ${f.level ? status : ""}<br>
    <small>${HERITAGES[f.look.heritage].name} ${CLASSES[f.cls].name} · counters ${C.COUNTERS[f.cls].map((t) => C.THREATS[t].icon + " " + C.THREATS[t].name).join(", ")}</small><br>
    ${f.traits.map((t) => `<span class="pill good" title="${esc(C.FTRAITS[t].desc)}">${C.FTRAITS[t].name}</span>`).join("")} <small class="muted">${f.traits.map((t) => C.FTRAITS[t].desc).join(" ")}</small>
    ${manage && f.level < C.MAX_FOLLOWER_LEVEL ? `<div class="bar"><i style="width:${Math.round((f.xp / need) * 100)}%"></i></div><small class="muted">${f.xp}/${need} XP</small>` : ""}
    ${manage && f.status !== "away" ? `<br><button class="btn small danger" data-a="dismiss" data-f="${f.id}" data-confirm="Part ways with ${esc(f.name)}?">Part ways</button>` : ""}</div></div></div>`;
}
function planPanel() {
  const ch = me(), m = ch.board.find((x) => x.id === plan.mission);
  if (!m) return `<p class="muted">That mission has left the board.</p><button class="btn" data-go="lodge">Back to the Lodge</button>`;
  plan.party = plan.party.filter((id) => ch.followers.some((f) => f.id === id && f.status === "idle")).slice(0, m.slots);
  const party = plan.party.map((id) => ch.followers.find((f) => f.id === id));
  const odds = C.missionOdds(m, party), hrs = party.length ? C.missionHours(m, party) : m.hours;
  const covered = C.coveredThreats(m, party);
  let h = `<button class="btn small" data-go="lodge">← Lodge</button><h2>${esc(m.name)}</h2><div class="small">${C.ENVS[m.env]} · Level ${m.level} · 👤 up to ${m.slots} · ⏱️ ${C.fmtHours(hrs)} · supplies 💰${m.cost}</div>
    <div>${threatPills(m.threats, covered)}</div><div class="small">Reward: ${rewardText(m.reward)}</div>
    <div class="roll" style="color:${odds >= 80 ? "#2e7d32" : odds >= 50 ? "#a6761d" : "#a23a2a"}">${odds}% success</div>
    <p class="small muted center">Tap adventurers to add or remove them. Counter each threat with a matching class. Followers below the mission level are less effective.</p><div class="list">`;
  for (const f of ch.followers) {
    const on = plan.party.includes(f.id), ok = f.status === "idle";
    h += `<button class="hero-card ${on ? "on" : ""}" style="${on ? "border-color:#2e7d32;background:#e3f2d9" : ""}" data-go="toggleF" data-f="${f.id}" ${ok && (on || plan.party.length < m.slots) ? "" : "disabled"}>
      <canvas data-fid="${f.id}"></canvas><div><b>${on ? "✅ " : ""}${esc(f.name)}</b> <span class="pill">Lv ${f.level}</span><br><small>${CLASSES[f.cls].name}: ${C.COUNTERS[f.cls].map((t) => C.THREATS[t].icon).join(" ")} · ${f.traits.map((t) => C.FTRAITS[t].name).join(", ")}${ok ? "" : f.status === "away" ? " · on a mission" : " · resting"}</small></div></button>`;
  }
  h += `</div><button class="btn primary big" data-go="sendParty" ${party.length && ch.gold >= m.cost ? "" : "disabled"}>Send them (💰${m.cost})</button>`;
  return h;
}

function hirePanel(npc) {
  const v = S.view, ch = me(), N = C.NPCS[npc];
  const ops = Object.values(v.plots).filter((p) => p.owner === ch.id && p.level && p.staff.length < p.level);
  let h = npcHeader(npc, "I'm a hard worker, mostly. Where do you need me?");
  h += `<p>${traitPills(N.traits)}</p><p class="small">${N.traits.map((t) => `<b>${C.TRAITS[t].name}:</b> ${esc(C.TRAITS[t].desc)}`).join("<br>")}</p>`;
  h += `<p>Wage: 💰${C.hireWage(N.wage, ch.skills.presence)} gp/day</p>`;
  if (!ops.length) return h + `<p class="muted">You have no operation with a free slot. Build one, or upgrade for more slots.</p>`;
  return h + `<div class="list">${ops.map((p) => `<button class="btn" data-a="hire" data-npc="${npc}" data-plot="${p.id}">Hire for ${C.OPERATIONS[p.op].name} (${p.id.replace(/\d+$/, "")} ${p.id.replace(/^\D+/, "")})</button>`).join("")}</div>`;
}

function entityPanel(e) {
  const v = S.view, ch = me();
  if (e.fid) { const f = (ch.followers || []).find((x) => x.id === e.fid); return f ? followerCard(f) + `<p class="say">“${f.status === "hurt" ? "Still patching myself up. Give me a few hours." : "Ready when you are. Got a job for us?"}”</p><button class="btn primary" data-go="lodge">Open the mission board</button>` : null; }
  if (e.npc) {
    const N = C.NPCS[e.npc], w = v.npcs[e.npc];
    const lines = { dorn: "The Unicorn's ale is the best on the Long Road. Ask anyone. Ask me twice.", halvard: "Check the Town Hall board. Folk always need a hand.", fenwick: "Do drop by the mansion. Most of the explosions are planned.", briar: "The shrine's poor box is in the Town Hall. Every copper helps.", marta: "Fresh bread! Well, fresh-ish." };
    let h = npcHeader(e.npc, lines[e.npc] || (w.employer ? `Working hard for ${w.employerName}!` : pickLine(e.npc)));
    if (N.family?.length) h += `<p class="small muted">Family: ${N.family.map((f) => C.NPCS[f].name).join(", ")}</p>`;
    if (N.hire) {
      h += `<p>${traitPills(N.traits)}</p>`;
      h += w.employer ? `<p class="small">Works for <b>${esc(w.employerName)}</b>.</p>` : `<button class="btn primary" data-go="hire" data-npc="${e.npc}">Offer work (💰${C.hireWage(N.wage, ch.skills.presence)}/day)</button>`;
    }
    return h;
  }
  const c = v.chars.find((x) => x.id === e.id); if (!c) return null;
  return `<div class="ph"><canvas data-cid="${c.id}"></canvas><div><h2>${esc(c.name)}</h2><p class="muted small">${HERITAGES[c.look.heritage].name} ${CLASSES[c.look.cls].name} · ${esc(c.player)}'s hero</p><p>${c.standing.title} · ⭐ ${c.renown}</p></div></div>
    <button class="btn primary" data-go="gift" data-to="${c.id}">🎁 Send a gift</button>`;
}
const idle = ["Nice day for it, isn't it?", "Looking for work, if you've got any.", "Heard the Trading Post's buying.", "Longsaddle's growing. Feels good."];
function pickLine(id) { return idle[(id.length + new Date().getHours()) % idle.length]; }

function goalsHtml(ch) {
  const g = ch.goals || {};
  const done = C.GOALS.filter((x) => g[x.id]).length;
  return `<h3>📋 Getting started (${done}/${C.GOALS.length})</h3><div class="list">${C.GOALS.map((x) => `<div class="item ${g[x.id] ? "dim" : ""}">${g[x.id] ? "✅" : "⬜"} ${esc(x.text)} <small class="muted">(+${x.reward.gold} gp, +${x.reward.renown} ⭐)</small></div>`).join("")}</div>`;
}
function goalsPanel() { return goalsHtml(me()); }
function bagPanel() {
  const ch = me();
  let h = `<div class="ph"><canvas data-cid="${ch.id}"></canvas><div><h2>${esc(ch.name)}</h2><p class="muted small">${HERITAGES[ch.look.heritage].name} ${CLASSES[ch.look.cls].name} · ${ch.standing.title}</p><p>💰 ${ch.gold} gp · ⭐ ${ch.renown}</p></div></div>`;
  h += `<h3>Pack</h3><div class="inv">${Object.entries(ch.inv).filter(([, n]) => n > 0).map(([k, n]) => `<div>${res(k).icon} ${res(k).name}<br><b>${n}</b></div>`).join("") || `<p class="muted">Empty.</p>`}</div>`;
  h += goalsHtml(ch);
  if (ch.tools.length) h += `<h3>Tools</h3><p>${ch.tools.map((t) => `${C.TOOLS[t].icon} ${C.TOOLS[t].name}`).join(" · ")}</p>`;
  h += `<h3>Skills</h3><div class="list">${Object.entries(C.SKILLS).map(([k, s]) => `<div class="item"><b>${s.icon} ${s.name} +${ch.skills[k]}</b> <small class="muted">(${C.ABILITIES[s.ability].slice(0, 3).toUpperCase()} ${ch.abil[s.ability]}) ${esc(s.desc)}</small></div>`).join("")}</div>`;
  if (ch.points) h += `<p>✨ You have ${ch.points} skill point${ch.points > 1 ? "s" : ""}. Spend at the Town Hall.</p>`;
  const plots = Object.values(S.view.plots).filter((p) => p.owner === ch.id);
  h += `<h3>Holdings</h3>${plots.map((p) => `<button class="btn small" data-go="plot" data-plot="${p.id}">${p.op ? C.OPERATIONS[p.op].icon : "🏘️"} ${p.id} ${p.level ? "L" + p.level : ""}</button>`).join(" ") || `<p class="muted small">No land yet. Visit the forest, hills or river to buy a plot.</p>`}`;
  return h;
}
function inboxPanel() {
  const ch = me();
  const msgs = [...ch.inbox].reverse();
  return `<h2>📜 Letters</h2>${msgs.length ? "" : `<p class="muted">No letters.</p>`}<div class="list">${msgs.map((m) => `<div class="item"><small class="muted">${ago(m.t)}</small><p>${esc(m.text)}</p>
    ${m.options ? m.options.map((o) => `<button class="btn small ${o.id === m.options[0].id ? "primary" : ""}" data-a="answer" data-msg="${m.id}" data-choice="${o.id}">${esc(o.label)}</button>`).join(" ") : `<button class="btn small" data-a="answer" data-msg="${m.id}">Dismiss</button>`}</div>`).join("")}</div>`;
}
function newsPanel() {
  const v = S.view;
  return `<h2>🗞️ Longsaddle Crier</h2><p class="small muted">Heroes in town: ${v.chars.map((c) => `${esc(c.name)} <small>(${esc(c.player)})</small>`).join(", ")}</p>
    <div class="log">${[...v.log].reverse().map((l) => `<p><time>${ago(l.t)}</time>${esc(l.text)}</p>`).join("") || "<p>Quiet days.</p>"}</div>`;
}
function travelPanel() {
  return `<h2>🧭 Travel</h2><p class="small muted">Travel is free. Walk off the edge of a map, or hop straight there:</p><div class="list">${Object.entries(WORLD).map(([k, w]) => `<button class="btn ${scene.mapId === k ? "primary" : ""}" data-go="travel" data-to="${k}">${{ town: "🏘️", forest: "🌲", hills: "⛰️", river: "🎣" }[k]} ${w.name}</button>`).join("")}</div>
    <p class="small"><a href="/credits.html">Credits & licenses</a> · <a href="#" onclick="localStorage.clear();location.reload();return false">Sign out</a></p>`;
}

function postTrade() {
  const gk = $("#tr-g").value, gn = +$("#tr-gn").value, wk = $("#tr-w").value, wn = +$("#tr-wn").value;
  if (gk === wk) return toast("Offer and want must differ.", true);
  act("post", { give: { [gk]: gn }, want: { [wk]: wn } });
}
function sendGift() {
  const to = $("#gf-to").value, r = $("#gf-r").value, n = +$("#gf-n").value;
  giftTo = to; act("gift", { to, goods: { [r]: n } });
}

start();
