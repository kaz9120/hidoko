# quiz

知識検定の対策用の4択問題集。画面での名前は「教養クイズ」。本番は https://quiz.y-kaz.com/ 。

ログインしなくてもすべて使え、成績は localStorage に保存する。ログインすると、成績をアカウントにも保存し、端末の間で同期する。

画面は英語と日本語に対応し、日本語はもとの URL、英語は `/en` の下に置く。文言は [app/copy](app/copy) にある。問題と解説、「このアプリについて」の文章は日本語だけにする。

## 焚き火と星空

画面の世界観は、学習の記録で育つ焚き火と、星空（昼は木立）で見せる。飾りだけの絵は足さない。

- 焚き火はホームだけに置き、続けた日数で大きくなる（[app/lib/campfire.ts](app/lib/campfire.ts)、[app/components/campfire.tsx](app/components/campfire.tsx)）。いちばん育っても、ボタンと文字より目立たせない。
- 問題の画面は、読むことに集中できるように絵を置かない。正解したときだけ、丸の印から火の粉が一度散る（[app/components/verdict.tsx](app/components/verdict.tsx)）。
- 夜は星空、昼は木立にする。ホームの夜は、解いた問題の 1 問が 1 つの星になる。昼は、1 つのジャンルが 1 本の木で、解いた問題が増えるほど茂る（[app/lib/grove.ts](app/lib/grove.ts)）。
- 結果の画面では、今回の答えの 1 つが 1 つの点になり、正解がつながる。夜だけ星のように光らせる。
- 描き方は [app/lib/night.ts](app/lib/night.ts) にまとめ、色は Takibi の値を読む。見えていない間は描かず、動きを減らす設定では止めた絵にする。

## 端末に置いて、すぐに開く

一度開いた端末には、画面の HTML と部品を Service Worker（[service-worker.js](service-worker.js)）が置き、次からは通信を待たずに開く。電波がなくても解ける。

- 新しい版は裏で受け取り、画面が隠れたときか、開いてから何も触っていないうちに入れ替える（[app/lib/offline.ts](app/lib/offline.ts)）。デプロイの直後に開くと、前の版がしばらく見えることがある。
- 置くファイルの一覧は、ビルドの最後に `react-router.config.ts` が書き出す。リンクごとに Worker が中身を書き換える `/report` と `/challenge` は置かない。
- 手元の `bun --filter quiz dev` では動かない。

## ログインと同期

画面は静的な HTML のままで、`/api/*`、`/auth/*`、`/oauth/*` と、次に書く MCP だけを Worker（[workers/app.ts](workers/app.ts)）が受ける。

- ログインは [hidoko-id](../hidoko-id/README.md) への OAuth（[packages/login](../../packages/login/README.md)）。トークンは Worker の中（`LoginSession`）に置き、ブラウザには `__Host-` 付きの cookie だけを渡す。
- 成績は利用者ごとの Durable Object（`StudyData`）に置く。保存先はデプロイのときに作られるので、手作業は要らない。
- 端末は成績そのものではなく、解答などの変更（[app/lib/changes.ts](app/lib/changes.ts)）を送る。端末とサーバーが同じ関数で変更を当てるので、2 台で別々に解いても、どちらの分も残る。成績を変えるときは、store を直接書かずに `commit()` を使う。
- 変更には id があり、2 度届いても 1 度だけ当てる。通信が切れている間の変更は端末に残し、つながったときに送る。
- ログアウトすると、端末の成績を消す。送れていない変更があるときは、ログアウトさせない。
- アカウントが削除されたかを週に 1 回確かめ、削除されていれば成績を消す。

## MCP

`https://quiz.y-kaz.com/mcp` に Claude などのアシスタントをつなぐと、成績を分析して学習の相談に乗れる。ツールの一覧と説明は [workers/mcp.ts](workers/mcp.ts)、集計は [workers/analysis.ts](workers/analysis.ts) にある。

- 成績は読むだけで、書き換えるツールは置いていない。
- 集計には画面と同じ関数を使い、アシスタントの言う数字と画面の数字を食い違わせない。
- 認証は hidoko-id の OAuth。トークンの宛先は画面用（`/api`）と分けてあり、互いに使えない。スコープは要求しない。
- 日付は日本時間でそろえる。
- 読ませる情報を増やすときは、画面の「このアプリについて」の「保存する情報」も直す。

## 手元で動かす

`bun --filter quiz dev` は画面だけを動かす。ログインまで試すときは、hidoko-id を README のとおりに準備してから、2 つの Worker を動かす。

```sh
cp apps/quiz/.dev.vars.example apps/quiz/.dev.vars
cd apps/hidoko-id && bun run build
bunx wrangler kv key put --local --binding OAUTH_KV "client:quiz-dev" \
  '{"clientId":"quiz-dev","clientName":"教養クイズ","redirectUris":["http://localhost:8788/auth/callback"],"tokenEndpointAuthMethod":"none","grantTypes":["authorization_code","refresh_token"],"responseTypes":["code"]}'
bun run dev:worker                # http://localhost:8787
bun --filter quiz dev:worker      # 別の端末で。http://localhost:8788
```

本番と違い、ログインでも同意画面が出る。

MCP を試すときは、同じように `client:<名前>` を KV に登録し、`redirectUris` に手元の MCP クライアントの戻り先を書く。

## 前の URL からの移行

前の URL の https://shinra.y-kaz.com/ も同じ Worker が受け、同じパスの quiz.y-kaz.com へ移す。成績はドメインごとに分かれて保存されるので、サーバーの 301 では引き継げない。ブラウザの中で成績を読み、URL の `#` より後ろに載せて渡す（[app/lib/handover.ts](app/lib/handover.ts)）。取り込むのはブラウザごとに 1 回だけで、移った先の成績は上書きしない。

やめるときは、`wrangler.jsonc` の `shinra.y-kaz.com` と `handover.ts` を消す。

## 開発

```sh
bun --filter quiz dev                # ローカル開発サーバ
bun --filter quiz test               # 出題、復習、予想得点、ログインと同期のテスト
bun --filter quiz verify:questions   # 問題データを Wikipedia と照合する
bun --filter quiz deploy             # Cloudflare Workers にデプロイ
```

## 問題を追加・修正する

作り方のルールと手順は [quiz-questions スキル](../../.claude/skills/quiz-questions/SKILL.md) にある。Claude Code には「カルチャーの時事を100問足して」のように頼めばよい。

問題は [app/data/questions](app/data/questions) に、ジャンルごとの JSON で置く。

| 項目 | 内容 |
|---|---|
| `id` | ジャンルごとの連番。成績の保存に使うので、公開後は変えず、途中を抜かない |
| `topic` | 分野（`a`〜`f`）。名前は [app/copy](app/copy) の `genres` にある |
| `level` | 難しさ。練習の画面で「基礎」「標準」「難問」として選べる。1 は小中学校で習うこと、2 は検定の標準、3 はその先の知識。時事の 1 は、大きく報道された出来事 |
| `answer` / `distractors` | 正解と、誤答 3 つ。並び順は出題のたびに変わる |
| `article` | 出典にする Wikipedia 日本語版の記事名 |
| `evidence` | 出典の記事に含まれる語句。答えの根拠になるものを選ぶ |
| `related` | 周辺知識として読む記事名 |
| `image` | 画像の問題だけにある。Wikimedia Commons のファイル名、作者、ライセンス。画像は `public/images/<id>.webp` |

[app/data/question-index.json](app/data/question-index.json) は、分野の記号と難しさだけを並べた索引。画面は索引で集計と出題をし、問題の本文はジャンルごとに必要なときだけ読む。スクリプトを使わずに問題を足したときは、索引もずれるのでテストが落ちる。

照合で分かるのは、記事があることと、`evidence` の語句が記事に含まれることだけ。設問と解説が正しいかは別に確かめる。Wikipedia の回数制限（1 分に 10 回ほど）があるので、取得した記事は `.cache/shinra-wikipedia.sqlite` に 30 日間残す。

## カバー率を測る

問題が Wikipedia の記事をどれだけカバーしているかは、`bun --filter quiz coverage` で測る。Wikimedia の「すべての言語版にあるべき項目の一覧」、よく読まれる記事、日本語版の全記事のそれぞれに対する割合が出る。まだ問題のない重要な記事は `bun scripts/coverage.ts missing` で並べる。数え方は [scripts/coverage.ts](scripts/coverage.ts) の先頭にある。

記事の一覧は公式の一括配布データ（250MB ほど）から読み、`.cache/jawiki` に 30 日間残す。

## 出題と復習

新しい問題を解きたいのか、復習したいのかは、始めるときに選んでもらう。知らせずに混ぜない。使ってみて、体験が悪かったため（#534）。

- ホームの大きなボタンは「おまかせ」。まだ解いていない問題から出す。模試とおまかせは知識検定と同じ順に 10 ジャンルを一巡させる。時事は出さない。
- 練習は、ジャンル、分野、難易度を選べる。ジャンルを「すべて」にすると、時事を除く 10 ジャンルを一巡させる。10 問に足りない難易度は選べない。まだ解いていない問題だけを出し、範囲を解き終えたらボタンを「もう一度解く」に変える。
- 苦手克服は、正答率の低い分野の、まだ解いていない問題が出やすい。時事は出さない。
- 復習に出るのは、一度でも間違えた問題。1、3、7、14、30 日の間を空ける。間違えた次の日に思い出せたら 3 日後に進む。同じ日に何度正解しても、1 回だけ数える。
- 復習は 1 回 5 問で、一度思い出せた問題、前の日までに間違えた問題、今日間違えた問題の順に選ぶ。覚えかけの問題で埋まるときも、前の日までの間違いを 1 問は入れる。たまった中から無作為に選ぶと、同じ問題に何週間も会えず、覚える前に忘れるため。
- 復習で、選択肢が出てから 7 秒より長く迷って正解したときは、間隔を延ばさず、同じ間をあけてもう一度出す。そうなったことは画面に書く。
- 復習では、いつ間違えた問題かを添え、選択肢を数秒遅らせて出す。先に思い出すほうが、選択肢のない場面でも答えが出やすいため。「どれか」のように選択肢がないと解けない設問は遅らせない。間違えた問題の解き直しと「あとで見る」も遅らせない。
- 間違えたら、選んだ答えと正解を並べる。選んだ答えの説明が解説に「Aは…、Bは…」の形で入っていれば、抜き出して添える（[app/lib/contrast.ts](app/lib/contrast.ts)）。自分の間違いと結び付けて覚えるほうが残りやすいため。
- 解き終わりには、間違えた問題を問いだけ先に出し、答えをあとから灯す。模試では出さない。
- 予定の計算を変えたら、[app/lib/progress.ts](app/lib/progress.ts) の `RULES` を 1 つ増やす。前の版の画面が計算した予定が、アカウントの成績で直る。
- 「先に取り組む分野」は出題の割合と間違える割合を掛けた値の大きい順に並べる。出題の割合そのものは画面に出さない。

## 問題ごとの全体の正答率

全員の解答を、問題ごとに足した数だけを D1（`hidoko-quiz-stats`）に残す。画面には出していない。

- 端末は解答をためておき、出題が終わったときか画面を離れたときに、まとめて `/api/answers` へ送る（[app/lib/answer-stats.ts](app/lib/answer-stats.ts)）。ログインしていなくても送る。誰の解答かは送らない。
- 初めて解いたとき（`first_*`）と 2 回目以降（`repeat_*`）を分けて数える。難しさを見るときは `first_*` を使う。成績を消した人や、ログインせずに別の端末で解いた人は、もう一度「初めて」に数える。
- 設問か選択肢を直すと `version` が変わり、新しい行で数え直す。解説や出典を直しても変わらない。
- 1 つの IP からの数と、1 日の合計に上限がある（[workers/question-stats.ts](workers/question-stats.ts)）。`answer_days` が上限で止まる日が続いたら、いたずらか、上限を上げる時期かを見る。
- migration はデプロイでは当たらない。スキーマを変えるときは、マージの前に本番へ当てる。手元で試すときは `bunx wrangler d1 migrations apply hidoko-quiz-stats --local` で当てる。

難しい順に見る（今の版だけ、20 人以上が解いた問題）:

```sql
SELECT question_id, first_total, round(100.0 * first_correct / first_total, 1) AS percent
FROM question_stats AS s
WHERE first_total >= 20
  AND since = (SELECT max(since) FROM question_stats WHERE question_id = s.question_id)
ORDER BY percent LIMIT 50;
```

## 予想得点

- 初めて解いたときの正答率を領域ごとに出し、50 点満点に直して足したもの。分析の画面に出す。解いた数が少ないうちは、前回の成績か、なければ決まった値に寄せる。時事は本番で問われる領域に数える。
- 目標の点、1 日の問題数、前回の成績を決める画面は、いまは置いていない。前に決めた値は残してあり、予想得点と MCP が使う。前の URL の `/goal` はホームへ移す（[public/_redirects](public/_redirects)）。
- 試験の日付と合格の基準は [app/lib/exam.ts](app/lib/exam.ts) にある。次の回に合わせて直す。

## 通知表と挑戦状

成績を人に見せ、見た人も解きたくなるようにする仕組み。どちらもリンクだけで成り立ち、サーバーには何も保存しない。

- 通知表は、10 教科を 5 段階で評価し、得意に合わせた二つ名をつける。評価は初めて解いたときの正答率で決め、1 教科 5 問からつける（[app/lib/report.ts](app/lib/report.ts)）。カードの「正答率」もこの初めて解いたときのもの、「解いた」は 1 度でも解いた問題の数（解き直しは数えない）、「連続記録」はいちばん長く続いた日数。自分のものは分析の画面に、人から届いたものは `/report` に出す。どちらも、人に送るのと同じ 1 枚の画像で、その場で描く（[app/lib/share-image.ts](app/lib/share-image.ts)）。
- 挑戦状（`/challenge`）は、解いた 10 問と正解数を載せたリンク。受け取った人が同じ問題を解いて点を比べる（[app/lib/challenge.ts](app/lib/challenge.ts)）。リンクは問題をジャンルの順番と番号で指すので、`GENRE_IDS` に足すときは末尾に足す。
- リンクを貼ったときに出る見出しと画像は、Worker がリンクの中身に合わせて書き換える（[app/lib/share-meta.ts](app/lib/share-meta.ts)）。
- リンクを貼ったときの画像は `public/og` に作り置きしている。通知表だけは 10 教科の評価と数字が人によって違うので、作り置きの下地に Worker がグラフと数字を重ねる（[workers/report-image.ts](workers/report-image.ts)）。画面のカードとは [app/lib/report-layout.ts](app/lib/report-layout.ts) の寸法を共有し、同じ見た目にしている。作れなかったときは、サイトの画像で代える。
- 文言、二つ名、カードの寸法を変えたら `bun --filter quiz draw:og` で作り直す。Chromium の場所は `CHROMIUM_PATH` で指定できる。

## 続けるための仕掛け

- 1 問でも解いた日を 1 日と数え、続いた日数をホームに出す。計算は [app/lib/streak.ts](app/lib/streak.ts) にあり、MCP も同じ関数を使う。
- 正解のたびには演出を出さない。出題中は続けて正解した数が 5 問と 10 問ごとの節目に、結果の画面では連続日数、学習した数の節目と全問正解のときだけ祝う。節目は [app/lib/highlights.ts](app/lib/highlights.ts) で決める。

## 時事の更新

時事は年ごとにジャンルを分ける。次の年は `news-2027.json` を作り、[app/lib/genres.ts](app/lib/genres.ts) と [app/lib/questions.ts](app/lib/questions.ts) に足す。設問には「2026年7月に」のように年月を入れ、後の年に読んでも正しい文にする。

## 出題の傾向

[app/data/exam-trends.json](app/data/exam-trends.json) は、2023・2025・2026 年の計 1,500 問を分類した件数。`genres` は 1 ジャンル 50 問を分野 `a`〜`e` の順に数え、`forms` は問い方を数えている。分野は AI が設問を読んで分けたもので、公式の分類ではない。学習の順番を決めるためだけに使い、画面には出さない。
