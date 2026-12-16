-- BRASFC World Online · Fases 03–05: carreiras online. O estado do jogo vive no Durable Object da carreira e no R2;
-- aqui ficam o lobby, os convites e quem treina quem (para listar "minhas carreiras" sem acordar cada sala).
CREATE TABLE online_careers (
  id              TEXT PRIMARY KEY,
  name            TEXT NOT NULL,
  owner_id        TEXT NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
  status          TEXT NOT NULL DEFAULT 'lobby',   -- lobby | running | ended
  mode            TEXT NOT NULL,                   -- classico | agendado
  schedule        TEXT,                            -- JSON {times:[...]} no modo agendado
  countries       TEXT NOT NULL,                   -- JSON ["BRA", ...]
  max_coaches     INTEGER NOT NULL,
  invite_code     TEXT NOT NULL UNIQUE,
  catalog_version TEXT NOT NULL,
  seed            INTEGER NOT NULL,
  created_at      INTEGER NOT NULL,
  started_at      INTEGER,
  updated_at      INTEGER NOT NULL
);
CREATE INDEX online_careers_owner ON online_careers(owner_id);

CREATE TABLE career_members (
  career_id  TEXT NOT NULL REFERENCES online_careers(id) ON DELETE CASCADE,
  account_id TEXT NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
  coach_name TEXT NOT NULL,
  club_id    TEXT,
  joined_at  INTEGER NOT NULL,
  PRIMARY KEY (career_id, account_id)
);
CREATE UNIQUE INDEX career_members_club ON career_members(career_id, club_id) WHERE club_id IS NOT NULL;
CREATE INDEX career_members_account ON career_members(account_id);
