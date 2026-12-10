// Headless simulation of the game rules: node tools/sim.mjs
import { handle } from "../netlify/functions/lib/handler.mjs";
let T = Date.UTC(2026, 11, 1, 9);
Date.now = () => T;
let saved = null, etag = 0;
const store = {
  async load() { return saved ? { state: structuredClone(saved), etag } : null; },
  async save(s, e) { if ((saved ? etag : null) !== e) return false; saved = structuredClone(s); etag++; return true; },
};
async function call(path, body, token) {
  const r = await handle(new Request("http://x/api/" + path, { method: body ? "POST" : "GET", headers: token ? { "x-token": token } : {}, body: body ? JSON.stringify(body) : undefined }), store, "test");
  const j = await r.json();
  if (r.status !== 200) throw new Error(path + " " + JSON.stringify(body) + " -> " + j.error);
  return j;
}
const ok = (c, m) => { if (!c) { console.error("FAIL", m); process.exitCode = 1; } else console.log("ok", m); };
const { token: A } = await call("join", { code: "TEST", name: "Tim" });
const { token: B } = await call("join", { code: "test", name: "Sis" });
let r = await call("act", { type: "create", name: "Grub", abil: { str: 18, dex: 10, con: 14, int: 8, wis: 12, cha: 9 }, look: { heritage: "half_orc", cls: "barbarian" } }, A);
const g = r.result.cid;
ok(r.view.mine[0].skills.labor === 3 && r.view.mine[0].skills.commerce === -1, "skills from abilities");
r = await call("act", { type: "create", name: "Lyra", abil: { wis: 16, cha: 14 }, look: { heritage: "elf", cls: "druid", build: "female" } }, B);
const l = r.result.cid;
r = await call("act", { cid: g, type: "buyPlot", plot: "forest1" }, A);
r = await call("act", { cid: g, type: "build", plot: "forest1" }, A);
ok(r.view.mine[0].gold === 250 - 90 - 60 + 30 + 20, "plot + camp cost + goal rewards: " + r.view.mine[0].gold);
let fails = 0; try { await call("act", { cid: g, type: "buyPlot", plot: "hills1" }, A); } catch { fails++; } ok(fails === 0, "second plot allowed at Newcomer");
for (let i = 0; i < 3; i++) { r = await call("act", { cid: g, type: "work", plot: "forest1" }, A); console.log("  ", r.result.text); }
fails = 0; try { await call("act", { cid: g, type: "work", plot: "forest1" }, A); } catch (e) { fails++; console.log("  ", e.message); } ok(fails === 1, "day bank empties");
r = await call("act", { cid: g, type: "hire", npc: "pell", plot: "forest1" }, A); console.log("  ", r.result.text);
T += 5 * 3600e3;
r = await call("state", null, A);
ok((r.plots.forest1.store.logs || 0) >= 1, "hourly production after 5h: " + JSON.stringify(r.plots.forest1.store) + " rates " + JSON.stringify(r.plots.forest1.rates));
T += 21 * 3600e3;
r = await call("state", null, A);
ok(r.me.days === 2, "days refill (2 after 26h): " + r.me.days);
ok((r.plots.forest1.store.logs || 0) > 0, "staff produced: " + JSON.stringify(r.plots.forest1.store));
r = await call("act", { cid: g, type: "collect", plot: "forest1" }, A);
r = await call("act", { cid: g, type: "sell", res: "logs", n: 10 }, A); console.log("  ", r.result.text);
r = await call("act", { cid: l, type: "buyPlot", plot: "river3" }, B);
r = await call("act", { cid: l, type: "build", plot: "river3" }, B);
r = await call("act", { cid: l, type: "work", plot: "river3" }, B); console.log("  ", r.result.text);
r = await call("act", { cid: l, type: "post", give: { fish: 3 }, want: { logs: 5 } }, B);
const tid = r.view.trades[0].id;
r = await call("act", { cid: g, type: "accept", trade: tid }, A);
ok(r.view.mine[0].inv.fish === 3, "trade completed");
r = await call("act", { cid: g, type: "ale" }, A); console.log("  ", r.result.text);
r = await call("act", { cid: l, type: "ale" }, B); console.log("  ", r.result.text);
ok(r.view.requests.length >= 1, "requests posted: " + r.view.requests.map((q) => q.npc).join(","));
T += 20 * 24 * 3600e3;
r = await call("state", null, A);
const ch = r.mine[0];
console.log("   after 20 days: gold", ch.gold, "renown", ch.renown, "store", JSON.stringify(r.plots.forest1.store), "cap", JSON.stringify(r.plots.forest1.cap), "inbox", ch.inbox.length, "pell", JSON.stringify(r.npcs.pell));
ch.inbox.forEach((m) => console.log("   >", m.text, m.options ? "[choice]" : ""));
ok(r.me.days === 10, "day cap");
ok(r.requests.length === 4, "4 requests"); console.log("   asks:", r.requests.map((q) => JSON.stringify(q.wants)).join(" "));
r = await call("act", { cid: g, type: "oddjob", job: "quarry" }, A); console.log("  ", r.result.text);
console.log("   goals:", Object.keys(r.view.mine[0].goals).join(","));
console.log("   log:", r.view.log.slice(-5).map((x) => x.text).join(" | "));
// ---- Adventurers' Lodge ----
r = await call("state", null, A);
let me = r.mine[0];
ok(me.board.length === 5 && me.recruits.length === 3, "lodge board and recruits ready");
r = await call("act", { cid: g, type: "recruit", offer: me.recruits[0].id }, A); console.log("  ", r.result.text);
me = r.view.mine[0];
const f = me.followers[0];
const m = me.board.find((x) => x.slots >= 1);
r = await call("act", { cid: g, type: "send", mission: m.id, party: [f.id] }, A); console.log("  ", r.result.text);
fails = 0; try { await call("act", { cid: g, type: "debrief", mission: r.view.mine[0].away[0].id }, A); } catch { fails++; } ok(fails === 1, "can't debrief early");
T += 13 * 3600e3;
r = await call("state", null, A);
me = r.mine[0];
ok(me.away[0].result, "mission resolved: " + JSON.stringify(me.away[0].result) + " chance " + me.away[0].chance);
r = await call("act", { cid: g, type: "debrief", mission: me.away[0].id }, A); console.log("  ", r.result.text);
ok(r.view.mine[0].followers[0].xp > 0 || r.view.mine[0].followers[0].level > 1, "follower gained xp");
