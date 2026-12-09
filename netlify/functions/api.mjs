import { getStore } from "@netlify/blobs";
import { handle } from "./lib/handler.mjs";

const KEY = "town";

function blobStore() {
  const store = getStore({ name: "harlans-heroes", consistency: "strong" });
  return {
    async load() {
      const r = await store.getWithMetadata(KEY, { type: "json" });
      return r ? { state: r.data, etag: r.etag } : null;
    },
    async save(state, etag) {
      // Optimistic concurrency: only write if nobody else wrote since we read.
      const opts = etag ? { onlyIfMatch: etag } : { onlyIfNew: true };
      const { modified } = await store.setJSON(KEY, state, opts);
      return modified;
    },
  };
}

export default async (req) => handle(req, blobStore(), Netlify.env.get("TOWN_CODE"));

export const config = { path: "/api/*" };
