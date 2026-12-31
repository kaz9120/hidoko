-- 使える人。ここにいない人は、ログインしても作品を作れない
CREATE TABLE members (
  user_id TEXT PRIMARY KEY
);

-- 記事、スライド、手引き。手引き（guide）は 1 人に 1 つで、書き手に固有の決まりをファイルで持つ
CREATE TABLE works (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  kind TEXT NOT NULL CHECK (kind IN ('article', 'talk', 'guide')),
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
  updated_at INTEGER NOT NULL
);
CREATE INDEX works_user ON works (user_id, updated_at);
CREATE UNIQUE INDEX works_guide ON works (user_id) WHERE kind = 'guide';

-- 文字のファイルは body に、画像などは R2 に置いて asset にキーを持つ
CREATE TABLE files (
  work_id TEXT NOT NULL,
  path TEXT NOT NULL,
  body TEXT,
  asset TEXT,
  -- .tsx などを、ブラウザで動く形に変えたもの。変えられなければ error に理由を持つ
  js TEXT,
  error TEXT,
  size INTEGER NOT NULL,
  updated_at INTEGER NOT NULL,
  PRIMARY KEY (work_id, path)
);
CREATE INDEX files_asset ON files (asset) WHERE asset IS NOT NULL;

-- 上書きや削除の前の中身
CREATE TABLE versions (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  work_id TEXT NOT NULL,
  path TEXT NOT NULL,
  body TEXT,
  asset TEXT,
  saved_at INTEGER NOT NULL
);
CREATE INDEX versions_file ON versions (work_id, path, id);

-- 公開したスライド。中身は公開した時点のものを R2 に写してある
CREATE TABLE releases (
  work_id TEXT PRIMARY KEY,
  slug TEXT NOT NULL UNIQUE,
  -- 0 なら、リンクを知っている人だけが見る
  listed INTEGER NOT NULL,
  -- R2 の置き場所
  version TEXT NOT NULL,
  title TEXT NOT NULL,
  description TEXT NOT NULL,
  date TEXT,
  event TEXT,
  tag TEXT,
  -- ページの数。画像と PDF を作り終えるまで NULL
  pages INTEGER,
  published_at INTEGER NOT NULL,
  -- いま公開している中身を写した日時
  snapshot_at INTEGER NOT NULL
);

-- 画像を送るための、1 回だけ使える URL
CREATE TABLE uploads (
  token_hash TEXT PRIMARY KEY,
  work_id TEXT NOT NULL,
  path TEXT NOT NULL,
  expires_at INTEGER NOT NULL
);
