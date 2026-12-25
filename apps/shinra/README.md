# shinra

知識検定の対策用の4択問題集。画面での名前は「森羅ドリル」。本番は https://shinra.y-kaz.com/ 。

成績は localStorage にだけ保存し、サーバーには送らない。

## 開発

```sh
bun --filter shinra dev                # ローカル開発サーバ
bun --filter shinra test               # 出題と復習のロジックのテスト
bun --filter shinra verify:questions   # 問題データを Wikipedia と照合する
bun --filter shinra deploy             # Cloudflare Workers にデプロイ
```

## 問題を追加・修正する

本番の10ジャンルに190問ずつ、独立したジャンルの「時事2026」に100問、計2,000問がある。問題は [app/data/questions](app/data/questions) に、ジャンルごとの JSON で置く。

| 項目 | 内容 |
|---|---|
| `id` | 重複しない番号。成績の保存に使うので、公開後は変えない |
| `topic` | 分野（`a`〜`e`）。名前は [app/lib/genres.ts](app/lib/genres.ts) にある |
| `level` | 難しさ（1〜3）。今は出題に使っていない |
| `answer` / `distractors` | 正解と、誤答 3 つ。並び順は出題のたびに変わる |
| `article` | 出典にする Wikipedia 日本語版の記事名 |
| `evidence` | 出典の記事に含まれる語句。答えの根拠になるものを選ぶ |
| `related` | 周辺知識として読む記事名 |

1. JSON を編集する。過去問の文章や画像は、著作権があるので使わない。
2. `bun --filter shinra verify:questions` で照合する。

照合で分かるのは、記事があることと、`evidence` の語句が記事に含まれることだけ。設問と解説が正しいかは人が確かめる。取得した記事は `.cache/shinra-wikipedia.sqlite` に30日間残し、次からは新しい記事だけを取りに行く。Wikipedia の回数制限（1分に10回ほど）があるので、残っていない状態からだと20分以上かかる。

## 出題と復習

- 模試とおまかせは知識検定と同じ順に 10 ジャンルを一巡させる。時事は出さない。
- 苦手克服は正答率の低い分野と、直前に間違えた問題が出やすい。時事は出さない。
- 復習に出るのは、一度でも間違えた問題。続けて正解した回数に応じて、1、3、7、14、30 日の間を空ける。
- 「先に取り組む分野」は出題の割合と間違える割合を掛けた値の大きい順に並べる。

## 時事の更新

時事は年ごとにジャンルを分ける。次の年は `news-2027.json` を作り、[app/lib/genres.ts](app/lib/genres.ts) と [app/lib/questions.ts](app/lib/questions.ts) に足す。設問には「2026年7月に」のように年月を入れ、後の年に読んでも正しい文にする。

## 出題の傾向

[app/data/exam-trends.json](app/data/exam-trends.json) は、2023・2025・2026 年の計 1,500 問を分類した件数。`genres` は 1 ジャンル 50 問を分野 `a`〜`e` の順に数え、`forms` は問い方を数えている。分野は AI が設問を読んで分けたもので、公式の分類ではない。
