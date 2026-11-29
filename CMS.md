# CMS notes

## First-time setup
1. Copy these files over your repo (same paths).
2. Stop tracking local state:  `git rm -r --cached .wrangler`  (`.gitignore` is updated)
3. Check your remote `links` table has an `image_url` column (`npx wrangler d1 execute webportfolio-db --remote --command "PRAGMA table_info(links)"`). If it says `image_key`, rename it first.
4. Apply the migration:  `npx wrangler d1 migrations apply DB --remote`
5. Set the admin token:  `npx wrangler secret put ADMIN_TOKEN`  (local: put `ADMIN_TOKEN=...` in `.dev.vars`)
6. Push. Open `/admin` and sign in.

## Add a new content type
1. New migration: `CREATE TABLE things (...)` with `sort`, `published`, `created_at`, `updated_at`.
2. Add one entry to `worker/resources.js` (set `public: true` to expose `GET /api/things`).
The admin menu, table, form, validation and API appear automatically.

## Optional image uploads (R2)
`npx wrangler r2 bucket create webportfolio-media`, uncomment the R2 block in `wrangler.jsonc`, add `"/media/*"` to `run_worker_first`. File inputs then appear on every image field.

## Wire up the header/footer (App.jsx)
```jsx
import { useApi } from "./lib/useApi.js";
const { data } = useApi("/api/site");
const s = { ...site, lastUpdated: site.lastUpdated, ...(data?.settings ?? {}) };
const badgeList = data?.badges ?? buttons;
// then: site.title -> s.title, buttons.map -> badgeList.map,
// s.visitors, and s.last_updated in place of site.lastUpdated
```
Never put secrets in `settings`: `/api/site` is public.
