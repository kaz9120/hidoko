-- 問題ごとの、全員の解答を足した数。誰の解答かは残さない
CREATE TABLE question_stats (
  question_id    TEXT NOT NULL,
  -- 設問と選択肢から作る印。問題を直すと変わり、直す前の数と混ざらない
  version        TEXT NOT NULL,
  -- この版の問題を数え始めた日（日本時間）
  since          TEXT NOT NULL,
  first_total    INTEGER NOT NULL,
  first_correct  INTEGER NOT NULL,
  repeat_total   INTEGER NOT NULL,
  repeat_correct INTEGER NOT NULL,
  PRIMARY KEY (question_id, version)
) WITHOUT ROWID;

-- 日ごとの解答の数（日本時間）。1 日の上限を決めるのにも使う
CREATE TABLE answer_days (
  day     TEXT PRIMARY KEY,
  answers INTEGER NOT NULL
) WITHOUT ROWID;
