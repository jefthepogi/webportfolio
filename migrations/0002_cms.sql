-- 0002: CMS expansion. Safe to run once on top of 0001.

-- publish flag + timestamps on the existing tables
ALTER TABLE groups ADD COLUMN published INTEGER NOT NULL DEFAULT 1;
ALTER TABLE groups ADD COLUMN created_at TEXT;
ALTER TABLE groups ADD COLUMN updated_at TEXT;
ALTER TABLE links  ADD COLUMN published INTEGER NOT NULL DEFAULT 1;
ALTER TABLE links  ADD COLUMN created_at TEXT;
ALTER TABLE links  ADD COLUMN updated_at TEXT;
CREATE INDEX IF NOT EXISTS idx_links_group ON links(group_id);

-- books: rebuilt to drop the wrong book_id -> groups FK and add shelf fields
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
INSERT INTO books (id, title, author, description, release_date, url, image_url, sort)
  SELECT id, name, author, description, release_date, url, image_url, sort FROM books;
DROP TABLE books;
ALTER TABLE books RENAME TO books;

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

-- starter content (taken from your config.js); OR IGNORE keeps existing rows
INSERT OR IGNORE INTO settings (key, value) VALUES
  ('name', 'yeye'), ('title', 'JEP'),
  ('tagline', 'a digital homestead belonging from yours truly'),
  ('visitors', '1337'), ('last_updated', '2026-01-01');
INSERT OR IGNORE INTO pages (slug, title, body) VALUES
  ('about', 'about', 'Write whatever you like here.');
INSERT OR IGNORE INTO groups (id, title, sort) VALUES (1, 'Commissions', 1), (2, 'Socials', 2);
INSERT OR IGNORE INTO links (id, group_id, name, url, note, sort) VALUES
  (1, 1, 'Art',  'https://mail.example.com',     'I''ll illustrate for you', 1),
  (2, 1, 'Code', 'https://calendar.example.com', 'I''ll program for you',    2),
  (3, 2, 'Youtube',  'https://web.archive.org', 'subcribe pls', 3),
  (4, 2, 'Facebook', 'https://facebook.com',    'granny''s tinder', 4),
  (5, 2, 'GitHub',   'https://github.com',      'see my past and ongoing software projects', 5),
  (6, 2, 'LinkedIn', 'https://blog.example.com','professional larper', 6);
INSERT OR IGNORE INTO badges (id, label, url, sort) VALUES
  (1, 'made with react', 'https://react.dev', 1),
  (2, 'hosted on cloudflare', 'https://cloudflare.com', 2),
  (3, 'no ai slop', '#', 3);
