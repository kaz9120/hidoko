-- ============================================================
-- アバター画像。
-- avatars: 利用者がアップロードしたか、Google から取り込んだ画像。1 人 1 枚で、
--   差し替えるたびに id（公開 URL の一部）が変わる。256px に縮めた数十 KB の画像
--   なので D1 に置く。アカウントを消すと、画像も一緒に消える。
-- users.avatar_url: NULL は未設定、'' は本人が消した状態。'' の人には、Google の
--   画像を取り込まない。外部の URL は使わなくなったので、残っていれば空にする。
-- identities.email: どの Google アカウントかを、本人の画面に出すため。
-- ============================================================

CREATE TABLE IF NOT EXISTS avatars (
  id          TEXT PRIMARY KEY,
  user_id     TEXT NOT NULL UNIQUE,
  type        TEXT NOT NULL,
  data        BLOB NOT NULL,
  created_at  INTEGER NOT NULL,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

UPDATE users SET avatar_url = NULL;

ALTER TABLE identities ADD COLUMN email TEXT;
