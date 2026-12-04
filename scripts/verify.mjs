#!/usr/bin/env node
/**
 * Pre-deploy integrity checks. No dependencies beyond Node 20+ and the project's own wrangler.
 *
 *   node scripts/verify.mjs                  static checks (fast, offline)
 *   node scripts/verify.mjs --db             + apply every migration to a clean local D1 and compare it with resources.js
 *   node scripts/verify.mjs --dist --smoke   + inspect the build output and boot the Worker locally (run AFTER `npm run build`)
 *   node scripts/verify.mjs --base=origin/main   + fail if an already-merged migration was edited or deleted
 *
 * Exit code 1 if anything fails. Warnings never fail the run.
 */
import { readFileSync, readdirSync, existsSync, statSync, mkdtempSync, rmSync } from "node:fs";
import { execFileSync, spawn } from "node:child_process";
import { join, dirname } from "node:path";
import { tmpdir } from "node:os";
import { pathToFileURL } from "node:url";

const args = process.argv.slice(2);
const has = (f) => args.includes(f);
const opt = (k) => args.find((a) => a.startsWith(`--${k}=`))?.split("=").slice(1).join("=");
const ROOT = process.cwd();

let failures = 0, warnings = 0;
const section = (t) => console.log(`\n${t}`);
const ok = (m) => console.log(`  ✓ ${m}`);
const fail = (m) => { failures++; console.log(`  ✗ ${m}`); };
const warn = (m) => { warnings++; console.log(`  ! ${m}`); };
const check = (cond, good, bad) => (cond ? ok(good) : fail(bad));

const read = (p) => readFileSync(join(ROOT, p), "utf8");
const exists = (p) => existsSync(join(ROOT, p));
const walk = (dir, out = []) => {
  if (!exists(dir)) return out;
  for (const name of readdirSync(join(ROOT, dir))) {
    const rel = `${dir}/${name}`;
    statSync(join(ROOT, rel)).isDirectory() ? walk(rel, out) : out.push(rel);
  }
  return out;
};
const sh = (cmd, a, o = {}) => execFileSync(cmd, a, { cwd: ROOT, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"], ...o });
const jsonc = (s) => JSON.parse(
  s.replace(/("(?:\\.|[^"\\])*")|\/\/[^\n]*|\/\*[\s\S]*?\*\//g, "$1").replace(/,(\s*[}\]])/g, "$1")
);

// The Worker folder is wherever wrangler.jsonc's "main" points (worker/ or src/worker/).
let WORKER_DIR = "worker";
try {
  const m = jsonc(readFileSync(join(ROOT, "wrangler.jsonc"), "utf8")).main;
  if (m) WORKER_DIR = dirname(m);
} catch { /* reported later by the wrangler check */ }

/* ------------------------------------------------------------------ */
function repoHygiene() {
  section("Repository hygiene");
  let tracked;
  try { tracked = sh("git", ["ls-files"]).split("\n").filter(Boolean); }
  catch { return warn("not a git checkout, skipped"); }

  const bad = tracked.filter((f) =>
    /^\.wrangler\//.test(f) || /^\.dev\.vars/.test(f) || /^\.env(\.|$)/.test(f) && !/example|sample/.test(f) ||
    /(^|\/)node_modules\//.test(f) || /^dist\//.test(f) || /~$/.test(f) || /\.DS_Store$/.test(f));
  check(bad.length === 0, "no local state, secrets files or backups are tracked",
    `tracked files that should not be committed: ${bad.slice(0, 6).join(", ")}${bad.length > 6 ? ` (+${bad.length - 6} more)` : ""}`);

  const ignore = exists(".gitignore") ? read(".gitignore") : "";
  const missing = ["node_modules", "dist", ".dev.vars", ".wrangler"].filter((p) => !new RegExp(`^/?${p.replace(".", "\\.")}/?$`, "m").test(ignore));
  check(missing.length === 0, ".gitignore covers node_modules, dist, .dev.vars, .wrangler", `.gitignore is missing: ${missing.join(", ")}`);

  // secret scan over tracked text files (lockfile excluded: it is full of integrity hashes)
  const patterns = [
    [/-----BEGIN [A-Z ]*PRIVATE KEY-----/, "private key"],
    [/\bAKIA[0-9A-Z]{16}\b/, "AWS access key"],
    [/\bBearer\s+[A-Za-z0-9._-]{24,}/, "hard-coded bearer token"],
    [/\b(api[_-]?key|secret|token|password)\b["']?\s*[:=]\s*["'][A-Za-z0-9_\-/+=]{16,}["']/i, "hard-coded credential"],
  ];
  const textual = tracked.filter((f) => /\.(m?js|jsx|json|jsonc|css|html|md|sql|ya?ml|toml)$/.test(f) && f !== "package-lock.json" && f !== "scripts/verify.mjs");
  const hits = [];
  for (const f of textual) { const t = read(f); for (const [re, label] of patterns) if (re.test(t)) hits.push(`${f} (${label})`); }
  check(hits.length === 0, "no credentials found in tracked files", `possible secrets: ${hits.join(", ")}`);
}

/* ------------------------------------------------------------------ */
let wrangler = null;
function wranglerConfig() {
  section("Wrangler configuration");
  if (!exists("wrangler.jsonc")) return fail("wrangler.jsonc not found");
  try { wrangler = jsonc(read("wrangler.jsonc")); } catch (e) { return fail(`wrangler.jsonc does not parse: ${e.message}`); }
  ok("wrangler.jsonc parses");

  check(!!wrangler.name, `worker name is "${wrangler.name}"`, "missing `name`");
  check(wrangler.main && exists(wrangler.main), `main entry ${wrangler.main} exists`, `main entry ${wrangler.main} not found`);
  const cd = wrangler.compatibility_date;
  check(/^\d{4}-\d{2}-\d{2}$/.test(cd) && new Date(cd) <= new Date(), `compatibility_date ${cd} is valid`, `compatibility_date "${cd}" is invalid or in the future`);

  const d1 = wrangler.d1_databases ?? [];
  const r2 = wrangler.r2_buckets ?? [];
  check(d1.length > 0 && d1.every((d) => /^[0-9a-f-]{36}$/i.test(d.database_id ?? "")), "D1 binding(s) have a real database_id", "a D1 binding is missing a valid database_id (placeholder?)");

  const bound = new Set([...d1, ...r2, ...(wrangler.kv_namespaces ?? [])].map((b) => b.binding).concat(Object.keys(wrangler.vars ?? {})));
  const SECRETS = ["ADMIN_TOKEN", "IMAGEKIT_PRIVATE_KEY"];   // set with `wrangler secret put`
  const OPTIONAL = ["MEDIA", "IMAGEKIT_FOLDER"];            // optional, code has a fallback
  const used = new Set();
  for (const f of walk(WORKER_DIR).filter((f) => f.endsWith(".js"))) for (const m of read(f).matchAll(/\benv\.([A-Za-z_][A-Za-z0-9_]*)/g)) used.add(m[1]);
  const unknown = [...used].filter((n) => !bound.has(n) && !SECRETS.includes(n) && !OPTIONAL.includes(n));
  check(unknown.length === 0, `every env.* the Worker reads is bound (${[...used].join(", ")})`,
    `Worker reads env.${unknown.join(", env.")} but wrangler.jsonc does not bind it (binding name mismatch?)`);

  const a = wrangler.assets ?? {};
  check(a.not_found_handling === "single-page-application", "SPA fallback enabled", "assets.not_found_handling should be \"single-page-application\" or deep links will 404");
  const first = a.run_worker_first;
  check(Array.isArray(first) && first.includes("/api/*"), "/api/* is routed to the Worker first", "assets.run_worker_first must include \"/api/*\"");
  if (r2.length) check(first?.includes("/media/*"), "/media/* is routed to the Worker (R2 enabled)", "R2 is bound but run_worker_first lacks \"/media/*\"");
}

/* ------------------------------------------------------------------ */
function migrations() {
  section("Migrations");
  const files = exists("migrations") ? readdirSync(join(ROOT, "migrations")).filter((f) => f.endsWith(".sql")).sort() : [];
  check(files.length > 0, `${files.length} migration file(s)`, "no migrations found");
  const badNames = files.filter((f) => !/^\d{4}_[a-z0-9_]+\.sql$/.test(f));
  check(badNames.length === 0, "file names match NNNN_name.sql", `bad migration names: ${badNames.join(", ")}`);
  const nums = files.map((f) => Number(f.slice(0, 4)));
  check(nums.every((n, i) => n === i + 1), "numbering is contiguous from 0001 with no duplicates", `numbering has gaps or duplicates: ${nums.join(", ")}`);
  for (const f of files) {
    const sql = read(`migrations/${f}`);
    if (!sql.trim()) fail(`${f} is empty`);
    if (/\bDROP\s+(TABLE|COLUMN)\b|\bDELETE\s+FROM\s+\w+\s*;/i.test(sql)) warn(`${f} contains destructive SQL (DROP / unfiltered DELETE), review before merging`);
  }

  const base = opt("base");
  if (base) {
    try {
      const changed = sh("git", ["diff", "--name-status", `${base}...HEAD`, "--", "migrations"]).split("\n").filter(Boolean)
        .filter((l) => !l.startsWith("A"));
      check(changed.length === 0, `no existing migration was edited or deleted vs ${base}`,
        `applied migrations must never change, add a new one instead:\n      ${changed.join("\n      ")}`);
    } catch { warn(`could not diff against ${base}, immutability check skipped`); }
  }
}

/* ------------------------------------------------------------------ */
const TYPES = ["text", "textarea", "url", "image", "number", "boolean", "select", "relation", "date"];
const IDENT = /^[a-z_][a-z0-9_]*$/;
let resources = null;
async function registry() {
  section(`Content registry (${WORKER_DIR}/resources.js)`);
  try { ({ resources } = await import(pathToFileURL(join(ROOT, WORKER_DIR, "resources.js")).href)); }
  catch (e) { return fail(`resources.js failed to load: ${e.message}`); }
  const problems = [];
  const tables = new Map(Object.entries(resources).map(([k, r]) => [r.table, r]));

  for (const [key, r] of Object.entries(resources)) {
    const p = (m) => problems.push(`${key}: ${m}`);
    // names are interpolated into SQL, so they must be plain identifiers
    if (!IDENT.test(key) || !IDENT.test(r.table) || !IDENT.test(r.pk)) p("key, table and pk must be plain identifiers");
    if (!/^[a-z_]+(, [a-z_]+)*$/.test(r.orderBy ?? "")) p(`orderBy "${r.orderBy}" must be comma-separated column names`);
    const names = r.fields.map((f) => f.name);
    if (new Set(names).size !== names.length) p("duplicate field names");
    if (r.pk !== "id" && !names.includes(r.pk)) p(`text pk "${r.pk}" must be listed in fields`);   // "id" is auto-increment
    if (r.sortable && !names.includes("sort")) p("sortable but has no `sort` field");
    if (r.public && !names.includes("published")) p("public but has no `published` field (drafts would leak)");
    for (const f of r.fields) {
      if (!IDENT.test(f.name)) p(`field "${f.name}" is not a plain identifier`);
      if (!TYPES.includes(f.type)) p(`field ${f.name} has unknown type "${f.type}"`);
      if (f.type === "select" && !(f.options?.length && (f.default === undefined || f.options.includes(f.default)))) p(`select ${f.name} needs options containing its default`);
      if (f.type === "relation") {
        const t = resources[f.to];
        if (!t) p(`relation ${f.name} points at unknown resource "${f.to}"`);
        else if (!t.fields.some((x) => x.name === f.toLabel)) p(`relation ${f.name}: "${f.toLabel}" is not a field of ${f.to}`);
      }
      if (f.filter && !["text", "number", "boolean", "select", "relation", "date"].includes(f.type)) p(`field ${f.name}: filter is not allowed on type ${f.type}`);
      if (f.pattern) { try { new RegExp(f.pattern); } catch { p(`field ${f.name} has an invalid pattern`); } }
    }
    for (const c of r.children ?? []) {
      const t = tables.get(c.table);
      if (!t || !t.fields.some((x) => x.name === c.fk)) p(`children entry ${c.table}.${c.fk} does not match any resource field`);
    }
  }
  check(problems.length === 0, `${Object.keys(resources).length} resources are internally consistent`, `registry problems:\n      ${problems.join("\n      ")}`);
}

/* ------------------------------------------------------------------ */
function reactHooks() {
  section("React hooks");
  // A hook call that starts at column 0 is outside any component ("Invalid hook call" at runtime).
  const offenders = [];
  for (const f of walk("src").filter((f) => f.endsWith(".jsx"))) {
    read(f).split("\n").forEach((line, i) => {
      if (/^(const|let|var)\s.*=\s*use[A-Z]\w*\(/.test(line) || /^use[A-Z]\w*\(/.test(line)) offenders.push(`${f}:${i + 1}`);
    });
  }
  check(offenders.length === 0, "no hooks are called at module level", `hook called outside a component (move it inside the function): ${offenders.join(", ")}`);
}

/* ------------------------------------------------------------------ */
function referencedAssets() {
  section("Static assets");
  const refs = new Map();
  for (const f of walk("src").filter((f) => /\.(jsx?|css|html)$/.test(f)).concat(exists("index.html") ? ["index.html"] : [])) {
    for (const m of read(f).matchAll(/["'`(](\/assets\/[^"'`)\s?#]+\.[a-z0-9]+)/gi)) refs.set(m[1], f);
  }
  const missing = [...refs].filter(([p]) => !exists(`public${p}`));
  check(missing.length === 0, `all ${refs.size} referenced /assets files exist in public/`, `missing from public/: ${missing.map(([p, f]) => `${p} (used in ${f})`).join(", ")}`);
  const junk = walk("public").filter((f) => /~$|\.DS_Store$|\.bak$|\.tmp$/.test(f));
  if (junk.length) warn(`stray files in public/ will be deployed: ${junk.join(", ")}`);
  const big = walk("public").filter((f) => statSync(join(ROOT, f)).size > 1_000_000);
  if (big.length) warn(`files over 1 MB in public/ (slow on mobile): ${big.join(", ")}`);
}

/* ------------------------------------------------------------------ */
const IS_WIN = process.platform === "win32";
// Wrangler is run through Node itself. Launching npx.cmd directly throws EINVAL on Windows (a Node security
// change), and going through a shell would mangle the SQL passed with --command.
const WRANGLER_JS = join(ROOT, "node_modules", "wrangler", "bin", "wrangler.js");
const runWrangler = (a) => sh(process.execPath, [WRANGLER_JS, ...a]);
const rmDir = (d) => { try { rmSync(d, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }); } catch { /* Windows may still hold a lock; the OS temp folder gets cleaned up later */ } };
async function databaseCheck() {
  section("Database (clean local D1)");
  if (!resources) return fail("skipped, registry did not load");
  if (!existsSync(WRANGLER_JS)) return fail("wrangler is not installed locally, run `npm install` first");
  const dir = mkdtempSync(join(tmpdir(), "ci-d1-"));
  try {
    try { runWrangler(["d1", "migrations", "apply", "DB", "--local", "--persist-to", dir]); ok("every migration applies cleanly to an empty database"); }
    catch (e) { return fail(`migration failed:\n      ${String(e.stderr || e.stdout || e.message).trim().split("\n").slice(-6).join("\n      ")}`); }

    const q = "SELECT m.name AS tbl, p.name AS col FROM sqlite_master m JOIN pragma_table_info(m.name) p WHERE m.type='table'";
    const raw = runWrangler(["d1", "execute", "DB", "--local", "--persist-to", dir, "--json", "--command", q]);
    const rows = JSON.parse(raw.slice(raw.indexOf("[")))[0].results;
    const cols = new Map();
    for (const { tbl, col } of rows) (cols.get(tbl) ?? cols.set(tbl, new Set()).get(tbl)).add(col);

    const problems = [];
    for (const [key, r] of Object.entries(resources)) {
      const have = cols.get(r.table);
      if (!have) { problems.push(`${key}: table "${r.table}" does not exist`); continue; }
      const need = [...r.fields.map((f) => f.name), "created_at", "updated_at"];
      const gone = need.filter((c) => !have.has(c));
      if (gone.length) problems.push(`${key}: table "${r.table}" lacks column(s) ${gone.join(", ")}`);
    }
    check(problems.length === 0, "every resource matches its table and columns", `registry and database disagree:\n      ${problems.join("\n      ")}`);
  } finally { rmDir(dir); }
}

/* ------------------------------------------------------------------ */
function distCheck() {
  section("Build output (dist/)");
  if (!exists("dist/client/index.html")) return fail("dist/client/index.html not found, run `npm run build` first");
  ok("dist/client/index.html exists");
  const html = read("dist/client/index.html");
  const refs = [...html.matchAll(/(?:src|href)="(\/assets\/[^"]+)"/g)].map((m) => m[1]);
  const gone = refs.filter((r) => !exists(`dist/client${r}`));
  check(refs.length > 0 && gone.length === 0, `index.html references ${refs.length} bundled file(s), all present`, `index.html references missing files: ${gone.join(", ") || "none found"}`);

  const bundles = walk("dist/client/assets").filter((f) => f.endsWith(".js"));
  const bytes = bundles.reduce((n, f) => n + statSync(join(ROOT, f)).size, 0);
  const kb = Math.round(bytes / 1024);
  if (kb > 600) fail(`JS bundle is ${kb} KB (limit 600 KB)`);
  else if (kb > 350) warn(`JS bundle is ${kb} KB (getting large)`);
  else ok(`JS bundle is ${kb} KB`);

  const leaks = bundles.filter((f) => /localhost|127\.0\.0\.1|\.dev\.vars/.test(read(f)));
  check(leaks.length === 0, "no localhost or dev-only strings in the client bundle", `dev-only strings found in: ${leaks.join(", ")}`);
  check(exists("dist/webportfolio/index.js") || walk("dist").some((f) => /\/index\.js$/.test(f) && !f.includes("/client/")), "Worker bundle was produced", "Worker bundle missing from dist/");
  if (walk("dist/client").some((f) => f.endsWith(".map"))) warn("source maps are being deployed publicly");
}

/* ------------------------------------------------------------------ */
async function smokeTest() {
  section("Worker smoke test (local)");
  const port = 8799, TOKEN = "ci-token-not-a-secret", base = `http://127.0.0.1:${port}`;
  if (!existsSync(WRANGLER_JS)) return fail("wrangler is not installed locally, run `npm install` first");
  const dir = mkdtempSync(join(tmpdir(), "ci-smoke-"));
  try { runWrangler(["d1", "migrations", "apply", "DB", "--local", "--persist-to", dir]); }
  catch (e) { return fail(`could not prepare database: ${String(e.stderr || e.message).slice(-300)}`); }

  const child = spawn(process.execPath, [WRANGLER_JS, "dev", "--local", "--port", String(port), "--persist-to", dir, "--var", `ADMIN_TOKEN:${TOKEN}`],
    { cwd: ROOT, detached: !IS_WIN, stdio: "ignore", windowsHide: true });
  let spawnError = null;
  child.on("error", (e) => { spawnError = e; });
  const stop = async () => {
    try {
      if (IS_WIN) execFileSync("taskkill", ["/pid", String(child.pid), "/T", "/F"], { stdio: "ignore" });   // ends the whole tree, workerd included
      else {
        process.kill(-child.pid, "SIGTERM");                                  // lets wrangler shut workerd down cleanly
        await new Promise((r) => setTimeout(r, 2000));
        try { process.kill(-child.pid, "SIGKILL"); } catch { /* already exited */ }
      }
    } catch { /* already gone */ }
    rmDir(dir);
  };

  try {
    let up = false;
    for (let i = 0; i < 60 && !up && !spawnError; i++) {
      up = await fetch(`${base}/api/site`).then((r) => r.ok).catch(() => false);
      if (!up) await new Promise((r) => setTimeout(r, 1000));
    }
    if (spawnError) return fail(`could not start wrangler: ${spawnError.message}`);
    if (!up) return fail("Worker did not start within 60 s");
    ok("Worker boots");

    const admin = { Authorization: `Bearer ${TOKEN}`, "Content-Type": "application/json" };
    const call = async (path, init = {}) => {
      const res = await fetch(base + path, init);
      const text = await res.text();
      let body; try { body = JSON.parse(text); } catch { body = text; }
      return { status: res.status, body, type: res.headers.get("content-type") ?? "" };
    };

    const site = await call("/api/site");
    check(site.status === 200 && site.body.settings && Array.isArray(site.body.badges), "GET /api/site returns settings and badges", "GET /api/site is broken");
    const links = await call("/api/links");
    check(links.status === 200 && Array.isArray(links.body), "GET /api/links returns an array", "GET /api/links is broken");
    check((await call("/api/nope")).status === 404, "unknown API path returns 404", "unknown API path should 404");
    check((await call("/api/site", { method: "POST" })).status === 405, "public API refuses writes", "public API accepted a write");

    check((await call("/api/admin/schema")).status === 401, "admin rejects requests with no token", "admin is open without a token!");
    check((await call("/api/admin/schema", { headers: { Authorization: "Bearer wrong" } })).status === 401, "admin rejects a wrong token", "admin accepted a wrong token!");
    const schema = await call("/api/admin/schema", { headers: admin });
    check(schema.status === 200 && Object.keys(resources).every((k) => schema.body.resources.some((r) => r.key === k)), "admin schema lists every resource", "admin schema is incomplete");

    const rel = "/api/admin/upload?url=" + encodeURIComponent("https://example.com/not-ours.png");
    check((await call(rel, { method: "DELETE" })).status === 401, "image release endpoint requires the token", "image release endpoint is open without a token!");
    const relRes = await call(rel, { method: "DELETE", headers: admin });
    if (relRes.status === 404) warn("image release endpoint not found (this Worker predates the auto-delete feature)");
    else check(relRes.status === 200 && relRes.body.released === false, "files we never uploaded are never released", `release of an untracked URL returned ${relRes.status} ${JSON.stringify(relRes.body)}`);

    // every public resource must list successfully (catches a Worker whose files are out of sync)
    for (const [key, r] of Object.entries(resources).filter(([, r]) => r.public)) {
      const res = await call(`/api/${key}`);
      check(res.status === 200 && Array.isArray(res.body), `GET /api/${key} returns a list`, `GET /api/${key} returned ${res.status} ${JSON.stringify(res.body).slice(0, 80)}`);
    }

    const bad = await call("/api/admin/works", { method: "POST", headers: admin, body: JSON.stringify({ title: "", project_url: "javascript:alert(1)" }) });
    check(bad.status === 422, "admin rejects invalid and javascript: input", `expected 422 for bad input, got ${bad.status}`);

    // a draft must be invisible to the public API, then cleaned up
    const draft = await call("/api/admin/works", { method: "POST", headers: admin, body: JSON.stringify({ title: "ci-draft", published: false }) });
    if (draft.status !== 201) fail(`could not create a test row (status ${draft.status})`);
    else {
      const pub = await call("/api/works");
      check(Array.isArray(pub.body) && !pub.body.some((w) => w.title === "ci-draft"), "drafts never appear in the public API", "an unpublished row leaked into /api/works!");
      await call(`/api/admin/works/${draft.body.id}`, { method: "DELETE", headers: admin });
    }

    // text pages: create -> readable publicly -> hidden when unpublished -> removed (no reliance on seed data)
    const mk = await call("/api/admin/pages", { method: "POST", headers: admin, body: JSON.stringify({ slug: "ci-page", title: "ci", body: "x" }) });
    if (mk.status !== 201) fail(`could not create a test page (status ${mk.status})`);
    else {
      check((await call("/api/pages/ci-page")).status === 200, "published pages are served at /api/pages/:slug", "published page not served");
      await call("/api/admin/pages/ci-page", { method: "PUT", headers: admin, body: JSON.stringify({ published: false }) });
      check((await call("/api/pages/ci-page")).status === 404, "unpublished pages return 404", "an unpublished page is publicly readable!");
      await call("/api/admin/pages/ci-page", { method: "DELETE", headers: admin });
    }

    const filterable = Object.entries(resources).flatMap(([k, r]) => (r.public ? r.fields.filter((f) => f.filter).map((f) => [k, f]) : []));
    if (filterable.length) {
      const [k, f] = filterable[0];
      const ok1 = await call(`/api/${k}?limit=5`);
      check(ok1.status === 200 && Array.isArray(ok1.body), `GET /api/${k} supports ?limit`, `GET /api/${k}?limit=5 returned ${ok1.status}`);
      const num = filterable.find(([, ff]) => ff.type === "number");
      if (num) check((await call(`/api/${num[0]}?${num[1].name}=abc`)).status === 400, "bad filter values are rejected", "a non-numeric filter value was not rejected");
    }
    const first = Object.entries(resources).find(([, r]) => r.public);
    if (first) check((await call(`/api/${first[0]}/999999`)).status === 404, "unknown item id returns 404", "unknown item id should 404");

    const spa = await call("/admin");
    check(spa.status === 200 && spa.type.includes("text/html"), "deep link /admin serves the app (SPA fallback)", `deep link /admin returned ${spa.status} ${spa.type}`);
  } catch (e) {
    fail(`smoke test crashed: ${e.message}`);
  } finally { await stop(); }
}

/* ------------------------------------------------------------------ */
console.log("Integrity checks");
repoHygiene();
wranglerConfig();
migrations();
await registry();
referencedAssets();
reactHooks();
if (has("--db")) await databaseCheck();
if (has("--dist")) distCheck();
if (has("--smoke")) await smokeTest();

console.log(`\n${failures ? "FAILED" : "PASSED"}: ${failures} failure(s), ${warnings} warning(s)`);
process.exit(failures ? 1 : 0);
