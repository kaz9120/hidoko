-- スライドの共有。見せるのは書きかけそのもので、画像、全文、PDF は裏で作り直す
CREATE TABLE shares (
  work_id TEXT PRIMARY KEY,
  -- URL に入れる、推測できない文字列。止めてもう一度共有しても変えない
  id TEXT NOT NULL UNIQUE,
  -- 0 なら止めている
  active INTEGER NOT NULL,
  -- リンクを貼ったときに出すもの
  title TEXT NOT NULL,
  description TEXT NOT NULL,
  -- 作り終えた画像、全文、PDF と、動くと確かめたコードの、R2 の置き場所。作り終えるまで NULL
  files TEXT,
  pages INTEGER,
  -- そのもとになった中身の日時
  snapshot_at INTEGER
);

-- 公開中のスライドは、共有もしている
INSERT INTO shares (work_id, id, active, title, description, files, pages, snapshot_at)
SELECT work_id, lower(hex(randomblob(11))), 1, title, description,
  CASE WHEN pages IS NOT NULL THEN 'r/' || work_id || '/' || version END, pages, snapshot_at
FROM releases;

-- AI がこのスライドを検査、撮影した回数。1 本作るのに何回使うかを見て、プランの回数を決める
ALTER TABLE works ADD COLUMN checks INTEGER NOT NULL DEFAULT 0;
