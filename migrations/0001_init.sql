CREATE TABLE groups (
  id INTEGER PRIMARY KEY, title TEXT NOT NULL, sort INTEGER DEFAULT 0
);
CREATE TABLE links (
  id INTEGER PRIMARY KEY,
  group_id INTEGER NOT NULL REFERENCES groups(id),
  name TEXT NOT NULL, url TEXT NOT NULL,
  note TEXT, hotkey TEXT,
  image_url TEXT,            -- points at an uploaded image, see below
  sort INTEGER DEFAULT 0  
);
CREATE TABLE books (
  id INTEGER PRIMARY KEY,
  book_id INTEGER NOT NULL REFERENCES groups(id),
  name TEXT NOT NULL, url TEXT NOT NULL,
  description TEXT,
  author TEXT,
  release_date TEXT,
  image_url TEXT,            -- points at an uploaded image, see below
  sort INTEGER DEFAULT 0
);