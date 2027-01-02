# studio

つないだ AI アシスタントと、記事やスライドを作る場所。画面での名前は「ブランドスタジオ」（英語は Brand Studio）。本番は https://studio.y-kaz.com/ 。

AI はアプリに組み込んでいない。Claude などを MCP でつなぎ、書くのは AI、読んで直して共有するのは人、と分ける。作る手順は plugin の skill で配り、声や好みは利用者ごとの手引きに置く。どこに何を書くかは [plugins/brand-studio](../../plugins/brand-studio) にある。

もとの名前は「Hokuchi」（kaz9120/hokuchi）。Worker、D1、R2、保存キーの `hidoko-hokuchi` と、作品のコードが読み込む `@hokuchi/stage`（個人のテーマの `hokuchi` を含む）は、変えるとデータの引っ越しや公開済みの作品の書き換えが要るので、そのまま残す。

画面は英語と日本語に対応する。文言は [app/copy](app/copy) にある。

## 使える人

ログインが要る。さらに、`members` の表にある利用者だけが使える。

```sql
INSERT INTO members (user_id) VALUES ('<hidoko-id の利用者の id>');
```

## 画面

書くのは AI なので、画面は、見る、選ぶ、少し直す、発表する、渡すの 5 つを速くすることに絞る。見た目の編集は置かない。

- 一覧（スライド、記事、テーマ）は上の帯で切り替え、どの画面からでも ⌘K で作品を探して移る。題は手元で、本文はサーバーで探す。
- スライドの画面は、縮小版の並びといまのスライドを、別々の枠で映す。どこを見ているかは枠の外（[app/lib/deck.ts](app/lib/deck.ts)）だけが決め、枠、再生、発表者ビューは、それに付いていく。枠ごとに位置を持たせると、行き違いで前後する。
- 1 枚と数えるのはシーン。全体を 1 つのシーンで作ったスライドだけは、状態の 1 つずつを 1 枚と数える（[stage/pages.ts](stage/pages.ts)）。
- ← と → は、再生と同じ動きで 1 つずつ進む。↑ と ↓、縮小版は、動きを見せずにスライドごとに移り、全部が出そろった姿を見せる。O で一覧、F で再生、P で発表者ビュー。キーは枠の中でも外でも同じ（[stage/shortcuts.ts](stage/shortcuts.ts)）。
- 再生は、その場で画面いっぱいに出す。iPhone のようにできない端末では、別のタブで開く。共有したページと同じ再生機を使うので、発表の当日の備え（先読み、画面を暗くしない）も同じ。
- 一覧のスライドは、画像を作らずに、1 枚目をそのまま動かして映す（`?cover`）。撮影の費用がかからず、直すとすぐに変わる。

## プラン

`members.plan` で決まる。足した人は `free` から始まる。上限は [workers/plans.ts](workers/plans.ts) にあり、使った量は画面のメニューの「プラン」に出る。

| プラン | 料金 | 容量 | スライドの撮影 |
|---|---|---|---|
| `free` | 0 円 | 500 MB | 月 100 回 |
| `plus` | 月 500 円 | 10 GB | 月 1,000 回 |
| `unlimited` | 作者だけ。画面の選択肢には出さない | 上限なし | 上限なし |

- 決済はまだない。`plus` にするには `members.plan` を書き換える。
- 容量は、いま置いてある画像と動画だけを数える。文章とコードは数えない。前の版と、共有のために作る画像と PDF は、本人には減らせないので数えない。
- いっぱいになると、新しい画像だけを断る。共有中のものは止まらない。
- スライドの撮影は、つないだ AI が `check_work` と `view_slides` を呼んだ回数。1 回ごとに Browser Run でスライドを開くので、費用がかかる。共有したスライドの画像と PDF を裏で作る分は数えない。回数は仮の値で、1 本作るのに使った回数（`works.checks`）を見て決め直す。
- 置き換えた画像と消した画像は、30 日たつと消える。`unlimited` の分と、共有中のスライドが使っている分は残す。

## 作品

記事もスライドもテーマも手引きも、ファイルの集まりとして持つ（[workers/store.ts](workers/store.ts)）。文字は D1、画像と動画は R2 に置く。

| 種類 | 主なファイル |
|---|---|
| 記事 | `article.md` と `assets/`。note で公開したものは `source.json` に note の元のデータも残す |
| スライド | `talk.tsx`、`scenes/`、`storyboard.md`（絵コンテとノート）、CSS、`assets/` |
| テーマ | `theme.tsx`、CSS、ロゴや背景の `assets/` |
| 手引き | 文体やブランドなど、書き手ごとに違うこと。1 人に 1 つで、AI が書く前に読む。1 行目に、いつ読むものかを書く |

- 上書きしたファイルと消したファイルは、前の版が残る。MCP の `list_versions` で戻せる。
- 画面と AI が同時に書いても、黙って上書きしない。保存のときに、読んだ時点の版を確かめる。
- 記事の本文の書き方は、note から取り込んだときの形（[workers/notes/markdown.ts](workers/notes/markdown.ts)）に合わせている。
- アカウントが削除されたかを週に 1 回確かめ、削除されていれば作品を消す。

## スライド

スライドは React のコードで、書いた人の JavaScript がそのまま動く。アプリと同じ `studio.y-kaz.com` で動かすので、`/_deck/` から返すものにはすべて CSP の `sandbox` を付け、ブラウザに別のサイトとして扱わせる（[workers/talks/deck-site.ts](workers/talks/deck-site.ts)）。ログインの cookie、保存した値、API、外側の画面には触れられない。`allow-same-origin` は、何があっても足さない。足すと、共有されたスライドを開いただけで、見た人の作品を読み書きされる。この決まりは [share.test.ts](workers/test/share.test.ts) がすべての URL で、[e2e/studio.spec.ts](../../e2e/studio.spec.ts) が本物のブラウザで確かめる。

- 閉じ込めた中からは、ほかの窓とも話せない。全画面、URL、発表者ビューとの同期は、枠の外が受け持つ（[stage/play.ts](stage/play.ts)）。
- 保存のときに、ファイルごとに JavaScript へ変える（[workers/talks/compile.ts](workers/talks/compile.ts)）。ブラウザの中で [stage/player.tsx](stage/player.tsx) がつなぐ。
- 部品と再生は [stage](stage) にある。使い方は AI に渡す文書（[workers/talks/reference.txt](workers/talks/reference.txt)）にまとめてあるので、部品を変えたら直す。
- 検査と撮影は Browser Run で行う（[workers/talks/capture.ts](workers/talks/capture.ts)）。
- 覚え書き（`storyboard.md` のほかの `.md` と、絵コンテの「聴衆: 」のような行）は、共有したスライドに入れない。持ち時間だけは、発表者ビューが読むので入る。
- 作品の画面で、絵コンテとほかの `.md` を読める。話すことはその場で直せ、保存するのは絵コンテのその行だけ（[app/lib/notes.ts](app/lib/notes.ts)）。画面に出すことと構成は、スライドのコードとそろえる必要があるので、AI に頼む。
- 再生と発表者ビューは、開いたときに全部の状態の画像と書体を読む（[stage/runtime/warmup.tsx](stage/runtime/warmup.tsx)）。会場の回線が切れても、開き直さなければ最後まで見せられる。

## テーマ

スライドの見た目。アプリには組み込まず、作品の 1 種類として持つので、ファイル、版、容量、共有は作品と同じものを使う。スライドは `theme_id` で指すだけで、画面か AI が選ぶ。読み込むときに、テーマのファイルを `@theme/` の下に置いて、スライドとつなぐ（[workers/talks/deck.ts](workers/talks/deck.ts)）。

- スライドとの約束は、CSS の変数と、ブランドの枠（`Frame`）、表紙（`Cover`）、章の扉（`Section`）。スライドは `@hokuchi/stage` の部品を通して使うので、部品のないテーマに替えても既定の形で出る。足りない変数は `check_work` が知らせる（[workers/themes](workers/themes)）。
- どのテーマも、同じ 4 枚の見本（[workers/themes/sample.ts](workers/themes/sample.ts)）で見せる。並べて見比べるためで、見本を変えるとすべてのテーマの見え方が変わる。
- 自分のテーマを直すと、使っているスライドがすべて変わる。使っているスライドがある間は消せない。
- ほかの人のテーマは、共有のリンクから自分のところへ写す。写したあとは、もとを直しても消しても変わらない。もとが新しくなったら知らせ、入れ替えるかは本人が決める。写したものに手を入れると、自分のテーマになり、もとの更新は届かなくなる。
- テーマもコードなので、足した人のスライドの中で動く。ログインや保存した値には触れられないが、スライドの中身とノートは読める。外へ送る道は次のようにふさぐ。それでも、スライドを押したときに開く窓の URL に載せることはできるので、足す前の画面で、知っている人のものだけにするよう断る。
  - 枠の中の URL には、1〜2 時間で切れる鍵を入れる（[workers/talks/ticket.ts](workers/talks/ticket.ts)）。ずっと使える再生の URL は、中のコードに見せない。
  - 通信と、枠の中でのページの移動は CSP で、CSP の効かない WebRTC は [stage/player.tsx](stage/player.tsx) で止める。
  - 撮影のブラウザは枠の外側がないので、行き先を 1 つずつ確かめ、窓も開かせない（`keepInside`、[workers/talks/capture.ts](workers/talks/capture.ts)）。
- ロゴや書体を渡せないテーマは、共有できないようにできる（`no_sharing`）。AI は止めるほうだけができ、許すのは画面で行う。
- 1 つも持っていない人には、はじめのテーマ（[workers/themes/takibi.ts](workers/themes/takibi.ts)）を写して置く。写したあとは、ほかのテーマと同じように扱う。

## 共有

Google スライドの「リンクを知っている全員」と同じ。作品ごとに、推測できない `https://studio.y-kaz.com/s/<ID>/` を 1 つ出す。検索には出さず、利用者ごとの一覧も作らない。やめてもう一度共有すると、同じ URL に戻る。共有できるのはスライドとテーマで、記事はまだできない。

- 見せるのは書きかけそのもので、直すとすぐに変わる（開いている人には、開き直したときに）。`talk.tsx` からたどれないファイルは出さない。
- 書いている途中で動かないときは、前に動いた版を見せる。そのため、消した中身も、次に作り直すまでは画像や PDF に残る。すぐに消したいときは、共有をやめる。
- リンクの画像、全文（`talk.md`）、PDF は撮影が要るので、直し終わって 5 分、直し続けていても 30 分で裏で作り直す（[workers/talks/share.ts](workers/talks/share.ts)）。
- 題、操作の帯、全文のコピーは、スライドを閉じ込めた枠の外が持つ（[workers/talks/shared.ts](workers/talks/shared.ts)、[stage/frame.ts](stage/frame.ts)）。枠の中から届く知らせは、数と決まった言葉だけを信じる。

`slides.y-kaz.com` は、作者のスライドを並べるサイトで、Studio の機能ではない。[apps/slides](../slides) に分けた。共有したスライドを自分の URL で見せるために、同じアカウントの Worker だけが呼べる窓口（[workers/talks/embed.ts](workers/talks/embed.ts)）を使う。スライドの枠を映してよいほかのサイトは、`EMBED_ORIGIN` の 1 つだけ。

## MCP

`https://studio.y-kaz.com/mcp`。ツールの一覧と説明は [workers/mcp.ts](workers/mcp.ts) にある。

- 共有と作品の削除は置かない。外に出す判断は、人が画面で行う。
- 作品の画面は、見えている間 3 秒ごとに読み直し、AI の書き換えをそのまま映す。スライドは新しい版を裏で開き、動いてから、見ていた位置のまま入れ替える（[app/lib/frames.ts](app/lib/frames.ts)）。
- 利用者がいま見ている作品とスライドを、画面が知らせ、`list_works` と `get_work` が AI に伝える。「このスライド」で通じるようにするため。メモリにだけ置き、保存しない（[workers/viewing.ts](workers/viewing.ts)）。
- 認証は hidoko-id の OAuth。トークンの宛先は画面用（`/api`）と分けてあり、互いに使えない。

## 手元で動かす

`bun --filter studio dev` は画面だけを動かす。ログインまで試すときは、hidoko-id を README のとおりに準備してから、2 つの Worker を動かす。

```sh
cp apps/studio/.dev.vars.example apps/studio/.dev.vars
cd apps/hidoko-id && bun run build
bunx wrangler kv key put --local --binding OAUTH_KV "client:studio-dev" \
  '{"clientId":"studio-dev","clientName":"Brand Studio","redirectUris":["http://localhost:8790/auth/callback"],"tokenEndpointAuthMethod":"none","grantTypes":["authorization_code","refresh_token"],"responseTypes":["code"]}'
bun run dev:worker                # http://localhost:8787
cd ../studio && bunx wrangler d1 migrations apply hidoko-hokuchi --local
bun run dev:worker                # 別の端末で。http://localhost:8790
```

ログインできたら、上の SQL を `bunx wrangler d1 execute hidoko-hokuchi --local --command` で流し、自分を `members` に足す。

## 開発

```sh
bun --filter studio test     # Worker ごと動かすテスト
bun --filter studio deploy   # Cloudflare Workers にデプロイ
```

migration はデプロイでは当たらない。スキーマを変えるときは、マージの前に本番へ当てる。
