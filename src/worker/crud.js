import { resources } from "./resources.js";

// SECURITY: table and column names below only ever come from resources.js,
// never from the request. Values always go through .bind().

const URL_RE = /^(https?:\/\/\S+|\/\S*|#\S*|mailto:\S+)$/i;
const DATE_RE = /^\d{4}(-\d{2}(-\d{2})?)?$/;
const hasPublished = (r) => r.fields.some((f) => f.name === "published");

export async function validate(env, r, body, { partial }) {
  if (typeof body !== "object" || body === null || Array.isArray(body)) {
    return { errors: { _: "Body must be a JSON object" } };
  }
  const out = {}, errors = {};

  for (const f of r.fields) {
    if (partial && f.name === r.pk) continue;            // primary key is immutable
    let v = body[f.name];
    if (v === undefined) {
      if (partial) continue;
      if (f.default !== undefined) { out[f.name] = typeof f.default === "boolean" ? +f.default : f.default; continue; }
      v = "";
    }
    if (f.type === "boolean") { out[f.name] = [true, 1, "1", "true"].includes(v) ? 1 : 0; continue; }
    if (v === "" || v === null) {
      if (f.required) errors[f.name] = "Required"; else out[f.name] = null;
      continue;
    }

    switch (f.type) {
      case "number":
      case "relation": {
        const n = Number(v);
        if (!Number.isInteger(n) || (f.min !== undefined && n < f.min) || (f.max !== undefined && n > f.max)) {
          errors[f.name] = f.min !== undefined ? `Whole number ${f.min}–${f.max}` : "Must be a whole number";
        } else out[f.name] = n;
        break;
      }
      case "select":
        if (f.options.includes(v)) out[f.name] = v; else errors[f.name] = "Invalid choice";
        break;
      case "url":
      case "image":
        if (typeof v === "string" && v.length <= 500 && URL_RE.test(v.trim())) out[f.name] = v.trim();
        else errors[f.name] = "Use https://…, /path, #anchor or mailto:";
        break;
      case "date":
        if (typeof v === "string" && DATE_RE.test(v)) out[f.name] = v; else errors[f.name] = "Use YYYY, YYYY-MM or YYYY-MM-DD";
        break;
      default: { // text, textarea
        const max = f.max ?? (f.type === "textarea" ? 20000 : 200);
        if (typeof v !== "string") errors[f.name] = "Must be text";
        else if (v.trim().length > max) errors[f.name] = `Max ${max} characters`;
        else if (f.pattern && !new RegExp(f.pattern).test(v.trim())) errors[f.name] = "Invalid format";
        else out[f.name] = v.trim();
      }
    }
  }

  // relations must point at a real row
  for (const f of r.fields) {
    if (f.type !== "relation" || out[f.name] == null) continue;
    const t = resources[f.to];
    const hit = await env.DB.prepare(`SELECT 1 FROM ${t.table} WHERE ${t.pk} = ?`).bind(out[f.name]).first();
    if (!hit) errors[f.name] = "Does not exist";
  }
  return Object.keys(errors).length ? { errors } : { out };
}

// Turns ?status=reading&year=2024 into { status: "reading", year: 2024 }, only for fields marked `filter: true`.
export function parseFilters(r, searchParams) {
  const out = {};
  for (const f of r.fields) {
    if (!f.filter || !searchParams.has(f.name)) continue;
    const raw = searchParams.get(f.name);
    if (f.type === "boolean") out[f.name] = ["1", "true"].includes(raw) ? 1 : 0;
    else if (f.type === "number" || f.type === "relation") {
      const n = Number(raw);
      if (!Number.isInteger(n)) return { bad: f.name };
      out[f.name] = n;
    } else out[f.name] = raw;
  }
  return { out };
}

export async function list(env, r, { onlyPublished = false, filters = {}, limit, offset = 0 } = {}) {
  const where = [], binds = [];
  if (onlyPublished && hasPublished(r)) where.push("published = 1");
  for (const [k, v] of Object.entries(filters)) {
    if (!r.fields.some((f) => f.name === k && f.filter)) continue;   // column names only ever come from the registry
    where.push(`${k} = ?`); binds.push(v);
  }
  let sql = `SELECT * FROM ${r.table}${where.length ? ` WHERE ${where.join(" AND ")}` : ""} ORDER BY ${r.orderBy}`;
  if (limit) { sql += " LIMIT ? OFFSET ?"; binds.push(limit, offset); }
  return (await env.DB.prepare(sql).bind(...binds).all()).results;
}

export const get = (env, r, id) =>
  env.DB.prepare(`SELECT * FROM ${r.table} WHERE ${r.pk} = ?`).bind(id).first();

export async function create(env, r, body) {
  const { out, errors } = await validate(env, r, body, { partial: false });
  if (errors) return { errors };
  if (r.sortable && out.sort == null) {
    out.sort = (await env.DB.prepare(`SELECT COALESCE(MAX(sort), 0) + 1 AS n FROM ${r.table}`).first()).n;
  }
  const now = new Date().toISOString();
  const cols = [...Object.keys(out), "created_at", "updated_at"];
  const res = await env.DB
    .prepare(`INSERT INTO ${r.table} (${cols.join(", ")}) VALUES (${cols.map(() => "?").join(", ")})`)
    .bind(...Object.values(out), now, now)
    .run();
  const id = r.pk === "id" ? res.meta.last_row_id : out[r.pk];
  return { row: await get(env, r, id) };
}

// Image URLs a record used to have but no longer does (so the host file can be cleaned up).
const imagesOf = (r, row) => r.fields.filter((f) => f.type === "image" && row?.[f.name]).map((f) => row[f.name]);

export async function update(env, r, id, body) {
  const old = await get(env, r, id);
  if (!old) return { notFound: true };
  const { out, errors } = await validate(env, r, body, { partial: true });
  if (errors) return { errors };
  const keys = Object.keys(out);
  if (keys.length) {
    await env.DB
      .prepare(`UPDATE ${r.table} SET ${keys.map((k) => `${k} = ?`).join(", ")}, updated_at = ? WHERE ${r.pk} = ?`)
      .bind(...Object.values(out), new Date().toISOString(), id)
      .run();
  }
  const row = await get(env, r, id);
  const kept = new Set(imagesOf(r, row));
  return { row, dropped: imagesOf(r, old).filter((u) => !kept.has(u)) };
}

export async function remove(env, r, id) {
  const old = await get(env, r, id);
  if (!old) return { notFound: true };
  for (const c of r.children ?? []) {
    const { n } = await env.DB.prepare(`SELECT COUNT(*) AS n FROM ${c.table} WHERE ${c.fk} = ?`).bind(id).first();
    if (n) return { conflict: `This still has ${n} ${c.label}. Remove or move them first.` };
  }
  await env.DB.prepare(`DELETE FROM ${r.table} WHERE ${r.pk} = ?`).bind(id).run();
  return { ok: true, dropped: imagesOf(r, old) };
}

export async function reorder(env, r, ids) {
  if (!r.sortable || !Array.isArray(ids) || ids.length > 1000 || !ids.every(Number.isInteger)) return { bad: true };
  const stmt = env.DB.prepare(`UPDATE ${r.table} SET sort = ? WHERE ${r.pk} = ?`);
  await env.DB.batch(ids.map((id, i) => stmt.bind(i + 1, id)));
  return { ok: true };
}
