-- 0002: CMS expansion. Safe to run once on top of 0001.

-- publish flag + timestamps on the existing tables
ALTER TABLE groups ADD COLUMN published INTEGER NOT NULL DEFAULT 1;
ALTER TABLE groups ADD COLUMN created_at TEXT;
ALTER TABLE groups ADD COLUMN updated_at TEXT;
ALTER TABLE links  ADD COLUMN published INTEGER NOT NULL DEFAULT 1;
ALTER TABLE links  ADD COLUMN created_at TEXT;
ALTER TABLE links  ADD COLUMN updated_at TEXT;
CREATE INDEX IF NOT EXISTS idx_links_group ON links(group_id);

-- books
CREATE TABLE books (
  id INTEGER PRIMARY KEY,
  title TEXT NOT NULL, author TEXT, description TEXT,
  release_date TEXT, url TEXT, image_url TEXT,
  status TEXT NOT NULL DEFAULT 'want',      -- want | reading | read
  rating INTEGER,                           -- 1..5, optional
  sort INTEGER DEFAULT 0,
  published INTEGER NOT NULL DEFAULT 1,
  created_at TEXT, updated_at TEXT
);

-- new tables
CREATE TABLE settings (key TEXT PRIMARY KEY, value TEXT, created_at TEXT, updated_at TEXT);
CREATE TABLE pages (
  slug TEXT PRIMARY KEY, title TEXT NOT NULL, body TEXT,
  published INTEGER NOT NULL DEFAULT 1, created_at TEXT, updated_at TEXT
);
CREATE TABLE works (
  id INTEGER PRIMARY KEY,
  title TEXT NOT NULL, summary TEXT, body TEXT,
  cover_url TEXT, project_url TEXT, repo_url TEXT,
  year INTEGER, tags TEXT,                  -- tags: comma separated
  featured INTEGER NOT NULL DEFAULT 0,
  sort INTEGER DEFAULT 0,
  published INTEGER NOT NULL DEFAULT 1,
  created_at TEXT, updated_at TEXT
);
CREATE TABLE badges (
  id INTEGER PRIMARY KEY, label TEXT NOT NULL, url TEXT NOT NULL,
  sort INTEGER DEFAULT 0, published INTEGER NOT NULL DEFAULT 1,
  created_at TEXT, updated_at TEXT
);
CREATE TABLE contacts (
  id INTEGER PRIMARY KEY, label TEXT NOT NULL, value TEXT NOT NULL, url TEXT,
  sort INTEGER DEFAULT 0, published INTEGER NOT NULL DEFAULT 1,
  created_at TEXT, updated_at TEXT
);