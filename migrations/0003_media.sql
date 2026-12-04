-- Tracks files uploaded through the admin so they can be deleted from ImageKit later.
-- Files that were NOT uploaded here (pasted URLs) are never in this table, so they are never deleted.
CREATE TABLE media (
  id INTEGER PRIMARY KEY,
  url TEXT NOT NULL UNIQUE,
  file_id TEXT NOT NULL,        -- ImageKit fileId, needed for the delete API
  created_at TEXT
);
