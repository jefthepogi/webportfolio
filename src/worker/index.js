import { resources } from "./resources.js";
import { isAdmin } from "./auth.js";
import * as crud from "./crud.js";
import { recordUpload, release } from "./media.js";

const json = (data, status = 200, headers = {}) => Response.json(data, { status, headers });
const PUBLIC_CACHE = { "Cache-Control": "public, max-age=30" };
const MAX_UPLOAD = 5 * 1024 * 1024;
const IMAGE_TYPES = { "image/png": "png", "image/jpeg": "jpg", "image/webp": "webp", "image/gif": "gif" };

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const parts = url.pathname.split("/").filter(Boolean);
    try {
      if (parts[0] === "media") return serveMedia(env, parts[1]);
      if (parts[0] !== "api") return json({ error: "not found" }, 404);
      if (parts[1] === "admin") return await admin(request, env, parts.slice(2));
      return await publicApi(request, env, parts.slice(1));
    } catch (e) {
      console.error(e);
      if (/UNIQUE/i.test(String(e.message))) return json({ error: "That value already exists" }, 409);
      return json({ error: "server error" }, 500);
    }
  },
};

/* ---------------- public (read-only) ---------------- */
async function publicApi(request, env, [name, arg]) {
  if (request.method !== "GET") return json({ error: "method not allowed" }, 405);

  if (name === "site") {
    const [s, badges, contacts] = await Promise.all([
      crud.list(env, resources.settings),
      crud.list(env, resources.badges, { onlyPublished: true }),
      crud.list(env, resources.contacts, { onlyPublished: true }),
    ]);
    return json({ settings: Object.fromEntries(s.map((x) => [x.key, x.value ?? ""])), badges, contacts }, 200, PUBLIC_CACHE);
  }

  if (name === "links") { // grouped, same shape your Links page already uses
    const [groups, links] = await Promise.all([
      crud.list(env, resources.groups, { onlyPublished: true }),
      crud.list(env, resources.links, { onlyPublished: true }),
    ]);
    const out = groups.map((g) => ({ ...g, links: links.filter((l) => l.group_id === g.id) })).filter((g) => g.links.length);
    return json(out, 200, PUBLIC_CACHE);
  }

  if (name === "pages" && arg) {
    const page = await env.DB.prepare("SELECT slug, title, body FROM pages WHERE slug = ? AND published = 1").bind(arg).first();
    return page ? json(page, 200, PUBLIC_CACHE) : json({ error: "not found" }, 404);
  }

  const r = resources[name];
  if (!r?.public) return json({ error: "not found" }, 404);

  if (arg) { // GET /api/books/12
    const id = r.pk === "id" ? Number(arg) : arg;
    const row = r.pk === "id" && !Number.isInteger(id) ? null : await crud.get(env, r, id);
    return row && row.published !== 0 ? json(row, 200, PUBLIC_CACHE) : json({ error: "not found" }, 404);
  }

  // GET /api/books?status=reading&limit=20&offset=0
  const sp = new URL(request.url).searchParams;
  const { out: filters, bad } = crud.parseFilters(r, sp);
  if (bad) return json({ error: `invalid value for ${bad}` }, 400);
  const limit = Math.min(Math.max(parseInt(sp.get("limit"), 10) || 100, 1), 200);
  const offset = Math.max(parseInt(sp.get("offset"), 10) || 0, 0);
  return json(await crud.list(env, r, { onlyPublished: true, filters, limit, offset }), 200, PUBLIC_CACHE);
}

/* ---------------- admin ---------------- */
async function admin(request, env, [name, arg]) {
  if (!(await isAdmin(request, env))) return json({ error: "unauthorized" }, 401);
  const noStore = { "Cache-Control": "no-store" };

  if (name === "schema" && request.method === "GET") {
    const list = Object.entries(resources).map(([key, r]) => ({
      key, label: r.label, pk: r.pk, sortable: r.sortable, fields: r.fields,
    }));
    return json({ resources: list, uploads: !!(env.IMAGEKIT_PRIVATE_KEY || env.MEDIA) }, 200, noStore);
  }
  if (name === "upload" && request.method === "POST") return upload(request, env);
  if (name === "upload" && request.method === "DELETE") { // release an unused upload (replaced or cancelled)
    const gone = await release(env, [new URL(request.url).searchParams.get("url")]);
    return json({ released: gone.length > 0 }, 200, noStore);
  }

  const r = resources[name];
  if (!r) return json({ error: "unknown resource" }, 404);
  const id = r.pk === "id" ? Number(arg) : arg;
  if (arg && arg !== "reorder" && r.pk === "id" && !Number.isInteger(id)) return json({ error: "bad id" }, 400);

  const reply = (res, okStatus = 200) => {
    if (res.errors) return json({ error: "validation failed", details: res.errors }, 422);
    if (res.notFound) return json({ error: "not found" }, 404);
    if (res.conflict) return json({ error: res.conflict }, 409);
    if (res.bad) return json({ error: "bad request" }, 400);
    return json(res.row ?? { ok: true }, okStatus, noStore);
  };
  // After a successful write, delete host files the record no longer uses (only ones we uploaded, and only if unused).
  const done = async (res, status) => {
    if (res.dropped?.length) await release(env, res.dropped);
    return reply(res, status);
  };
  const body = async () => { try { return await request.json(); } catch { return null; } };
  const m = request.method;

  if (!arg && m === "GET") return json(await crud.list(env, r), 200, noStore);
  if (!arg && m === "POST") return reply(await crud.create(env, r, await body()), 201);
  if (arg === "reorder" && m === "POST") return reply(await crud.reorder(env, r, (await body())?.ids));
  if (arg && m === "GET") { const row = await crud.get(env, r, id); return row ? json(row, 200, noStore) : json({ error: "not found" }, 404); }
  if (arg && m === "PUT") return done(await crud.update(env, r, id, await body()));
  if (arg && m === "DELETE") return done(await crud.remove(env, r, id));
  return json({ error: "method not allowed" }, 405);
}

/* ---------------- optional image uploads (needs an R2 binding named MEDIA) ---------------- */
async function upload(request, env) {
  if (!env.IMAGEKIT_PRIVATE_KEY && !env.MEDIA) return json({ error: "Uploads are not configured" }, 501);
  const type = (request.headers.get("Content-Type") || "").split(";")[0];
  const ext = IMAGE_TYPES[type];
  if (!ext) return json({ error: "PNG, JPEG, WebP or GIF only" }, 415);
  if (Number(request.headers.get("Content-Length") || 0) > MAX_UPLOAD) return json({ error: "Max 5 MB" }, 413);
  const buf = await request.arrayBuffer();
  if (!buf.byteLength || buf.byteLength > MAX_UPLOAD) return json({ error: "Max 5 MB" }, 413);
  const name = `${crypto.randomUUID()}.${ext}`;
  if (env.IMAGEKIT_PRIVATE_KEY) return uploadToImageKit(env, buf, type, name);

  const key = name;
  await env.MEDIA.put(key, buf, { httpMetadata: { contentType: type } });
  return json({ url: `/media/${key}` }, 201);
}

// Server-side ImageKit upload: the private key never leaves the Worker.
async function uploadToImageKit(env, buf, type, name) {
  const form = new FormData();
  form.append("file", new Blob([buf], { type }), name);
  form.append("fileName", name);
  form.append("folder", env.IMAGEKIT_FOLDER || "/webportfolio");
  const res = await fetch("https://upload.imagekit.io/api/v1/files/upload", {
    method: "POST",
    headers: { Authorization: `Basic ${btoa(`${env.IMAGEKIT_PRIVATE_KEY}:`)}` },
    body: form,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data.url) {
    console.error("ImageKit upload failed", res.status, data.message);
    return json({ error: "The image host rejected the upload" }, 502);
  }
  if (data.fileId) await recordUpload(env, data.url, data.fileId);
  else console.error("ImageKit response had no fileId; this file cannot be auto-deleted later");
  return json({ url: data.url }, 201);
}

async function serveMedia(env, key) {
  if (!env.MEDIA || !/^[a-f0-9-]{36}\.(png|jpg|webp|gif)$/.test(key || "")) return json({ error: "not found" }, 404);
  const obj = await env.MEDIA.get(key);
  if (!obj) return json({ error: "not found" }, 404);
  return new Response(obj.body, {
    headers: {
      "Content-Type": obj.httpMetadata?.contentType || "application/octet-stream",
      "Cache-Control": "public, max-age=31536000, immutable",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
