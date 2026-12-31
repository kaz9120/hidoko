-- ============================================================
-- パスキー（#205）。
-- passkeys: 登録済みのパスキー。保存するのは公開鍵だけで、秘密鍵は端末から出ない。
-- webauthn_challenges: 登録とサインインのたびに出す、1 回限りの問いかけ。
--   user_id が NULL ならサインイン用、入っていればその人の登録用。
-- ============================================================

CREATE TABLE IF NOT EXISTS passkeys (
  id            TEXT PRIMARY KEY,
  user_id       TEXT NOT NULL,
  public_key    TEXT NOT NULL,
  counter       INTEGER NOT NULL,
  transports    TEXT NOT NULL,
  name          TEXT NOT NULL,
  created_at    INTEGER NOT NULL,
  last_used_at  INTEGER,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_passkeys_user ON passkeys (user_id);

CREATE TABLE IF NOT EXISTS webauthn_challenges (
  challenge_hash  TEXT PRIMARY KEY,
  user_id         TEXT,
  expires_at      INTEGER NOT NULL,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_webauthn_challenges_expires
  ON webauthn_challenges (expires_at);
