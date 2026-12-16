-- BRASFC World Online · Fase 02: saves na nuvem. O arquivo (JSON comprimido) fica no R2; aqui só o índice e a versão.
CREATE TABLE cloud_saves (
  account_id  TEXT NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
  slot        TEXT NOT NULL,                     -- id da carreira (o mesmo do save local)
  label       TEXT NOT NULL,
  year        INTEGER NOT NULL,
  week        INTEGER NOT NULL,
  coaches     INTEGER NOT NULL,
  version     INTEGER NOT NULL,                  -- sobe a cada envio: evita que um aparelho apague o progresso de outro
  size        INTEGER NOT NULL,                  -- bytes comprimidos
  raw_size    INTEGER NOT NULL,
  sha256      TEXT NOT NULL,
  device_name TEXT NOT NULL,
  platform    TEXT NOT NULL,
  updated_at  INTEGER NOT NULL,
  PRIMARY KEY (account_id, slot)
);
