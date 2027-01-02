-- 契約しているプラン。中身は workers/plans.ts
ALTER TABLE members ADD COLUMN plan TEXT NOT NULL DEFAULT 'free' CHECK (plan IN ('free', 'plus', 'unlimited'));

-- ここまでに使える人は、作者だけ
UPDATE members SET plan = 'unlimited';

-- AI がスライドを検査、撮影した回数。月ごとに数える
CREATE TABLE checks (
  user_id TEXT NOT NULL,
  -- YYYY-MM（UTC）
  month TEXT NOT NULL,
  count INTEGER NOT NULL,
  PRIMARY KEY (user_id, month)
);
