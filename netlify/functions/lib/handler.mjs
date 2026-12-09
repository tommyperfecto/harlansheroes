import { randomBytes, createHash, timingSafeEqual } from "node:crypto";
import * as C from "../../../public/js/content.js";
import * as LOOKS from "../../../public/js/looks.js";
import { newState, tick, act, join, view, GameError } from "./game.mjs";

// store: { load() -> {state, etag} | null, save(state, etag|null) -> boolean (false on conflict) }
const json = (data, status = 200) => Response.json(data, { status, headers: { "cache-control": "no-store" } });
const hashToken = (t) => createHash("sha256").update(String(t)).digest("hex");

function codeOk(given, expected) {
  const a = Buffer.from(String(given || "").trim().toLowerCase());
  const b = Buffer.from(String(expected || "").trim().toLowerCase());
  return a.length === b.length && timingSafeEqual(a, b);
}

async function mutate(store, fn) {
  for (let attempt = 0; attempt < 6; attempt++) {
    const now = Date.now();
    const loaded = await store.load();
    const state = loaded ? loaded.state : newState(now);
    const changedByTick = tick(state, now);
    const result = fn(state, now);
    const shouldSave = result?.save !== false || changedByTick || !loaded;
    if (!shouldSave) return { state, result, now };
    if (await store.save(state, loaded ? loaded.etag : null)) return { state, result, now };
    await new Promise((r) => setTimeout(r, 50 + Math.random() * 150));
  }
  throw new Error("The town is busy. Try again in a moment.");
}

export async function handle(req, store, townCode) {
  const url = new URL(req.url);
  const route = url.pathname.replace(/^\/api\/?/, "");
  try {
    if (route === "content" && req.method === "GET") {
      return Response.json({ ...C, LOOKS }, { headers: { "cache-control": "public, max-age=300" } });
    }
    if (route === "join" && req.method === "POST") {
      const body = await req.json();
      if (!townCode) return json({ error: "The server has no TOWN_CODE set." }, 500);
      if (!codeOk(body.code, townCode)) return json({ error: "That isn't the town password." }, 403);
      const token = randomBytes(24).toString("base64url");
      await mutate(store, (state, now) => { join(state, body.name, hashToken(token), now); });
      return json({ token });
    }
    const token = req.headers.get("x-token");
    if (!token) return json({ error: "Not signed in." }, 401);
    const th = hashToken(token);

    if (route === "state" && req.method === "GET") {
      const { state, result, now } = await mutate(store, (state) => ({ save: false, pid: state.tokens[th] }));
      if (!result.pid) return json({ error: "Not signed in." }, 401);
      return json(view(state, result.pid, now));
    }
    if (route === "act" && req.method === "POST") {
      const body = await req.json();
      const { state, result, now } = await mutate(store, (state, now) => {
        const pid = state.tokens[th];
        if (!pid) throw new GameError("Not signed in.");
        return { pid, out: act(state, pid, body, now) };
      });
      return json({ result: result.out, view: view(state, result.pid, now) });
    }
    return json({ error: "Not found" }, 404);
  } catch (e) {
    if (e instanceof GameError) return json({ error: e.message }, 400);
    console.error(e);
    return json({ error: e.message || "Something went wrong." }, 500);
  }
}
