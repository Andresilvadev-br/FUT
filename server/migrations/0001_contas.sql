-- BRASFC World Online · Fase 01: contas, perfis, sessões e auditoria (Cloudflare D1 / SQLite).
-- Entrada por nome de usuário + senha. Login Google opcional (desligado enquanto GOOGLE_CLIENT_IDS estiver vazio).

CREATE TABLE accounts (
  id            TEXT PRIMARY KEY,               -- identificador interno (acc_...)
  google_sub    TEXT UNIQUE,                    -- identidade do Google, quando a conta usa login Google
  email         TEXT,                           -- só do Google; nunca público
  password_hash TEXT,                           -- PBKDF2-SHA256 (nunca a senha)
  password_salt TEXT,
  password_iter INTEGER,
  recovery_hash TEXT,                           -- SHA-256 do código de recuperação (mostrado uma vez ao jogador)
  created_at    INTEGER NOT NULL,
  last_login_at INTEGER NOT NULL,
  status        TEXT NOT NULL DEFAULT 'active'  -- active | suspended | deleted
);

CREATE TABLE profiles (
  account_id    TEXT PRIMARY KEY REFERENCES accounts(id) ON DELETE CASCADE,
  username      TEXT NOT NULL UNIQUE,           -- sempre em minúsculas: único sem diferenciar maiúsculas
  display_name  TEXT NOT NULL,
  bio           TEXT NOT NULL DEFAULT '',
  favorite_club TEXT,
  nationality   TEXT,
  avatar_key    TEXT,
  banner_key    TEXT,
  created_at    INTEGER NOT NULL,
  updated_at    INTEGER NOT NULL
);

-- Uma linha por aparelho conectado. Os tokens nunca ficam guardados: só o SHA-256 deles.
CREATE TABLE sessions (
  id                 TEXT PRIMARY KEY,          -- ses_...
  account_id         TEXT NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
  access_hash        TEXT NOT NULL UNIQUE,
  access_expires     INTEGER NOT NULL,
  refresh_hash       TEXT NOT NULL UNIQUE,
  prev_refresh_hash  TEXT,                       -- token de renovação anterior: reutilizá-lo revoga a sessão
  refresh_expires    INTEGER NOT NULL,
  device_name        TEXT NOT NULL,
  platform           TEXT NOT NULL,              -- windows | android | web
  created_at         INTEGER NOT NULL,
  last_seen_at       INTEGER NOT NULL,
  revoked_at         INTEGER,
  revoke_reason      TEXT
);
CREATE INDEX sessions_account ON sessions(account_id);
CREATE INDEX sessions_prev ON sessions(prev_refresh_hash);

-- Login pelo navegador do sistema (Windows/Android não podem logar no Google dentro do WebView).
CREATE TABLE login_tickets (
  id          TEXT PRIMARY KEY,                  -- lnk_... (vai na URL)
  challenge   TEXT NOT NULL,                     -- SHA-256 do segredo que só o aparelho conhece
  device_name TEXT NOT NULL,
  platform    TEXT NOT NULL,
  account_id  TEXT,                              -- preenchido quando o Google confirma
  created_at  INTEGER NOT NULL,
  expires_at  INTEGER NOT NULL,
  claimed_at  INTEGER
);

CREATE TABLE rate_limits (
  bucket  TEXT PRIMARY KEY,                      -- chave + janela
  count   INTEGER NOT NULL,
  expires INTEGER NOT NULL
);

CREATE TABLE audit_log (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  account_id TEXT,
  event      TEXT NOT NULL,
  detail     TEXT,
  at         INTEGER NOT NULL
);
CREATE INDEX audit_account ON audit_log(account_id, at);
