-- テーマ（スライドの見た目）も作品の 1 種類にする。SQLite は CHECK を変えられないので、表を作り直す
CREATE TABLE works_new (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  kind TEXT NOT NULL CHECK (kind IN ('article', 'talk', 'guide', 'theme')),
  title TEXT NOT NULL,
  tags TEXT NOT NULL DEFAULT '[]',
  -- 見出し画像のパス
  cover TEXT,
  -- 記事の公開先と、公開した日（スライドは発表した日）。YYYY-MM-DD
  url TEXT,
  date TEXT,
  -- 書きかけのスライドを見る URL に入れる、推測できない文字列
  preview_key TEXT NOT NULL UNIQUE,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL,
  -- AI がこのスライドを検査、撮影した回数
  checks INTEGER NOT NULL DEFAULT 0,
  -- スライドが使うテーマ。同じ人の作品を指す
  theme_id TEXT,
  -- リンクから足したテーマの、もとの共有の ID と、写したときのもとの更新日時。
  -- 手を入れると空にして、その人自身のテーマとして扱う
  source_id TEXT,
  source_at INTEGER,
  -- 1 なら共有させない。ロゴや書体を、ほかの人に渡せないテーマに付ける
  no_sharing INTEGER NOT NULL DEFAULT 0
);
INSERT INTO works_new (id, user_id, kind, title, tags, cover, url, date, preview_key, created_at, updated_at, checks)
SELECT id, user_id, kind, title, tags, cover, url, date, preview_key, created_at, updated_at, checks FROM works;
DROP TABLE works;
ALTER TABLE works_new RENAME TO works;
CREATE INDEX works_user ON works (user_id, updated_at);
CREATE UNIQUE INDEX works_guide ON works (user_id) WHERE kind = 'guide';
CREATE INDEX works_theme ON works (theme_id) WHERE theme_id IS NOT NULL;
-- 同じリンクのテーマは、1 人に 1 つ
CREATE UNIQUE INDEX works_source ON works (user_id, source_id) WHERE source_id IS NOT NULL;
