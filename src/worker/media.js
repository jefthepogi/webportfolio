import { resources } from "./resources.js";

// Bookkeeping for files uploaded to ImageKit through the admin.
// Rule: a file is only deleted if (1) we uploaded it and (2) no record still points at it.

const IK_FILES = "https://api.imagekit.io/v1/files";
const auth = (env) => `Basic ${btoa(`${env.IMAGEKIT_PRIVATE_KEY}:`)}`;

export async function recordUpload(env, url, fileId) {
  await env.DB
    .prepare("INSERT INTO media (url, file_id, created_at) VALUES (?, ?, ?) ON CONFLICT(url) DO UPDATE SET file_id = excluded.file_id")
    .bind(url, fileId, new Date().toISOString())
    .run();
}

// Table and column names come from the registry, never from the request.
async function stillReferenced(env, url) {
  for (const r of Object.values(resources)) {
    for (const f of r.fields) {
      if (f.type !== "image") continue;
      if (await env.DB.prepare(`SELECT 1 FROM ${r.table} WHERE ${f.name} = ? LIMIT 1`).bind(url).first()) return true;
    }
  }
  return false;
}

/** Deletes each URL from ImageKit when it is ours and unused. Never throws. Returns the URLs actually deleted. */
export async function release(env, urls) {
  const deleted = [];
  if (!env.IMAGEKIT_PRIVATE_KEY) return deleted;
  for (const url of new Set((urls ?? []).filter((u) => typeof u === "string" && u && u.length <= 500))) {
    try {
      const row = await env.DB.prepare("SELECT file_id FROM media WHERE url = ?").bind(url).first();
      if (!row) continue;                                  // not uploaded through the admin: leave it alone
      if (await stillReferenced(env, url)) continue;       // another record still uses it
      const res = await fetch(`${IK_FILES}/${encodeURIComponent(row.file_id)}`, { method: "DELETE", headers: { Authorization: auth(env) } });
      if (res.status === 204 || res.status === 404) {      // 404 = already gone
        await env.DB.prepare("DELETE FROM media WHERE url = ?").bind(url).run();
        deleted.push(url);
      } else {
        console.error("ImageKit delete failed", res.status);   // row stays, so it can be retried later
      }
    } catch (e) {
      console.error("release failed", e);
    }
  }
  return deleted;
}
