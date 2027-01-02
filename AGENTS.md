# AGENTS.md

Hidoko で開発するときのルール。コードや設定を読めば分かることは書かない。

## このリポジトリの位置づけ

- 「焚き火を愛するエンジニア」が個人開発を楽しむための火床（基盤）。コンセプトは [README.md](README.md) を参照。
- 個人プロジェクト群を束ねるモノレポで、`apps/*` がプロダクト、`packages/*` が共通基盤。
- 開発は AI が自律して進める。実装からマージ、本番の確認までを AI が受け持ち、人間は方針を決める（後述の「開発フロー」）。

## ひどことアプリの関係

「ひどこ／HIDOKO／火床」はアプリを素早く作るための基盤（プラットフォーム）の名前。アプリのユーザーに見せるブランドではない。エンドユーザーから見たブランドは「焚き火を愛するエンジニア（作者）」と、個別アプリの名前（snapcrop / note-ogp / homepage 等）。

- アプリのユーザーに見える箇所には「ひどこ／HIDOKO／火床」を出さない
  - UI テキスト・ヘッダーやフッターのコピー・ページタイトル・OGP・ヘルプやプライバシーポリシー本文・シェア文面など
- 内部識別子に `hidoko-` 接頭辞を使うのは問題ない（基盤側の命名として推奨）
  - Worker 名・パッケージ名・コンポーネント名・ストレージのキー（localStorage / D1 / KV 等）・テスト ID など
  - これらはエンドユーザーには露出しない
- Storybook やリポジトリ内ドキュメントの説明文・サンプルテキストは内部用なので「火床」「Hidoko」を使ってよい

新しい画面・アプリを作るときは、このルールを当てはめてから装飾文言を考える。違反を見つけたら直す。

## 作者の公開 URL

フッターやヘルプの作者リンク、シェア文面などで使う正式な URL。これ以外の表記（`kyamamoto.dev` 等）は誤りなので、見つけたら修正する。

| 用途 | URL |
|---|---|
| 個人サイト（ホームページ） | https://y-kaz.com/ （表記は `y-kaz.com`） |
| X | https://x.com/kyamamoto9120 （handle は `@kyamamoto9120`） |
| 各アプリの本番 | `https://<app>.y-kaz.com/`（例: https://snapcrop.y-kaz.com/ ） |

## ドキュメントマップ

| 知りたいこと | 場所 |
|---|---|
| コンセプト・リポジトリ構成 | [README.md](README.md) |
| 作者のパーソナルブランド定義 | [BRAND.md](BRAND.md) |
| 色・文字・動き・コンポーネントの仕様 | [Takibi Design System](https://design-system.y-kaz.com)（[リポジトリ](https://github.com/kaz9120/takibi-design-system)） |

## ツールチェーン

| 用途 | ツール |
|---|---|
| パッケージマネージャ / ランタイム | [Bun](https://bun.sh) (`>=1.4.4`) |
| 言語 | TypeScript |
| Lint / Format | [Biome](https://biomejs.dev) |
| CI / 自動マージ | GitHub Actions（[ci.yml](.github/workflows/ci.yml)、[merge.yml](.github/workflows/merge.yml)） |
| コードレビュー | CodeRabbit（設定は [.coderabbit.yaml](.coderabbit.yaml)） |
| デプロイ | Cloudflare Workers Builds（PR ごとにプレビューの URL を自動コメント。本番の binding は引き継がない。hidoko-id は安全のため URL を出さない） |
| デザインシステム | [Takibi Design System](https://design-system.y-kaz.com)（npm の `takibi-design-system`） |
| コンポーネントカタログ | [Storybook](https://storybook.js.org) v10 (`apps/storybook` に集約) |
| VRT | `bun run vrt`（手元で main と比べる。CI では動かさない） |

`npm` / `yarn` / `pnpm` は使わない。すべて `bun` 経由。

## よく使うコマンド

リポジトリルートから:

```sh
bun install              # 依存インストール（lockfile は bun.lock）
bun run check            # Biome で format + lint + 自動修正
bun run typecheck        # 全 workspace で tsc --noEmit
bun run takibi:check     # Takibi に定義のないクラスや CSS 変数が残っていないかを調べる
bun run copy:check       # 文言が app/copy/ の外に書かれていないかを調べる
bun run test             # テストのある workspace で bun test
bun run preflight        # push 前の一括チェック（check から test までの 5 つ）
bun run vrt              # main との見た目の差を、全 story で比べる
```

特定の workspace に絞るとき:

```sh
bun --filter snapcrop dev      # apps/snapcrop の dev サーバ
bun --filter snapcrop build    # apps/snapcrop のビルド
```

各 workspace の固有コマンドは、その配下の `README.md` / `package.json` を見る。

## 開発フロー

依頼を受けたら、マージと本番の確認まで自分で進める。途中で承認を待たない。

1. `main` からブランチを切って実装し、`bun run preflight` を通す。
2. **Draft** で PR を出す。Draft のうちに CI（lint / typecheck / test / build）が走る。
3. 差分を自分で見直す。ログイン、利用者のデータ、クイズの事実のように、間違えると困る変更は、作った経緯を知らない別の目（サブエージェントなど）でも見直す。CodeRabbit は無料枠の上限でレビューが付かないことが多いので、待たない。指摘が付いていたら、妥当なものだけ直し、直さないものは理由を返信する。
4. 変えた画面は、スマートフォンとパソコンの幅で実際に動かし、目で確かめる。依存や Takibi の更新、共通部品の変更のように、変えていない画面まで動きうるときは、`bun run vrt` で意図した差分だけであることを確かめる。
5. Draft を外す。これが「マージしてよい」の合図になり、最後のコミットの CI が通っていれば、すぐに squash でマージされる。まだ動いていれば、通ったときにマージされる。
6. マージすると Cloudflare Workers Builds が本番に出す。`main` の CI とデプロイの結果、変えた画面の本番を確かめる。別々に検査を通った PR が組み合わさって壊れるのは、この `main` の CI で初めて見つかる。壊れていたら、まず revert の PR で戻してから直す。

作業中に見つけた範囲外の問題は、Issue にする（[テンプレート](.github/ISSUE_TEMPLATE/)）。

### 人間に確認すること

次のものは、人間の返事を待つ。**Draft のまま**、何を決めてほしいかだけを伝え、マージは頼まない。返事が来たら Draft を外し、自動マージに任せる。これ以外は自分で決めて進め、判断の理由を PR に残す。

- 本番のデータや設定に手作業が要る変更（`apps/*/migrations` の適用、シークレット、DNS、有料サービスの追加など）。migration はデプロイでは適用されないので、先にマージすると本番が壊れる
- アプリや公開中の機能の廃止、公開 URL の変更
- 利用規約とプライバシーポリシー、[BRAND.md](BRAND.md)、作者本人の言葉として出る文章

`.github/workflows` の変更は、マージの条件そのものなので CI も自動ではマージせず、人間がマージする。頼む前に CI を通し、**Ready for review にしておく**。Draft のままだと、人間が進めてよいかを判断できない。

`main` への直接 push はしない。リリース PR は手で編集もマージもしない。

## テスト

壊れたことに、人のレビューではなくテストで気づけるようにする。次のものを足したり変えたりしたら、テストも足す。

- **ログインと権限。** 本人だけができること、期限、回数制限。hidoko-id の経路を足すと、ログインの要らない経路の一覧（`workers/test/guards.test.ts`）に載せないかぎり、ログインなしで断ることを自動で確かめる。
- **利用者のデータ。** 保存、同期、削除。端末に残る値の形を変えるときは、前の形を読めることも確かめる。
- **外に渡すもの。** 保存した画像、公開した URL、リンクを知っている人だけに見せるもの。
- **直した不具合。** 直す前は落ち、直すと通るテストを添える。

計算と Worker は、各アプリの `bun test` で確かめる。Worker は、本物の migration を当てたメモリ上の DB につないで丸ごと動かす（`workers/test/harness.ts`）。

画面は `bun run e2e` で確かめる。ビルドした全アプリを手元の Workers の環境で動かし、Chromium で操作する（[e2e/](e2e)）。

- 全アプリの全画面を、スマートフォンとパソコンの幅で開き、エラーと横のはみ出しがないことを見る。一覧は `routes.ts` から作るので、画面を足しても書き足さなくてよい。新しいアプリは `e2e/origins.ts` と `e2e/pages.spec.ts` に足す。
- 操作の検査は、止まると使えなくなる流れだけに絞る。細かい場合分けは `bun test` に書く。
- どの検査でも、画面の裏で出たエラーと、失敗した読み込みは不合格になる。
- 落ちた検査を、やり直しや待ち時間の追加で通さない。原因を直す。
- 入っている Chromium を使うときは `CHROMIUM_PATH` に場所を入れる。

## Cloudflare Workers Builds の監視パス

モノレポなので、各 Worker のビルドは関係するパスが変わったときだけ走らせたい。この「監視パス (build watch paths)」はダッシュボードで手入力せず、スクリプトで同期する。

```sh
bun run cf:watch-paths --dry-run   # 差分の確認だけ
bun run cf:watch-paths             # Cloudflare に反映
```

- 監視パスは各 app の `package.json` の workspace 依存から自動導出する（app 自身 + 依存 package + `bun.lock` / `package.json` / `tsconfig.base.json`）。
- 導出で足りない app は、その `package.json` に `workersBuilds.watchPaths` を書いて全置換する（例: `apps/storybook` は全 workspace の story を集約するので全体を監視する）。
- 認証は `CLOUDFLARE_API_TOKEN` と `CLOUDFLARE_ACCOUNT_ID`。[.env.example](.env.example) をコピーしてルートに `.env.local`（gitignore 済み）を作れば Bun が自動で読む。トークンの権限は example 内のコメント参照。
- 新しい app を追加したら、初回デプロイと Git 連携のあとにこのスクリプトを 1 回実行する。

## コミット規約

PR タイトルが squash 後のコミットの件名になり、release-please がそこから version と CHANGELOG を決める。形式は [Conventional Commits](https://www.conventionalcommits.org/ja/) で、CI がタイトルを検証する。ブランチ内のコミットも本文に残るので、同じ形式で書く。

```
feat(snapcrop): クロップ画像を Cmd/Ctrl+C でクリップボードへコピー
fix(snapcrop): favicon をライト用 mark-cream に差し替え
```

`scope` は workspace 名（`snapcrop`、`quiz` など）。リポジトリ全体に及ぶときは省く。

## バージョン運用ルール

各 app と `packages/app-kit` のバージョンは [release-please](https://github.com/googleapis/release-please) の manifest モードで管理する。設定は [release-please-config.json](release-please-config.json)、現在のバージョンは [.release-please-manifest.json](.release-please-manifest.json) を見る。

- semver に従い、bump は Conventional Commits から自動算出する。`feat` は minor、`fix` は patch、`BREAKING CHANGE` は major。
- 1.0 未満の間は `BREAKING CHANGE` も minor 扱いになる（`bump-minor-pre-major`）。`1.0.0` を切る判断は自動化せず、人間がコミット footer に `Release-As: 1.0.0` を書いて明示する。
- `packages/app-kit` に release 対象の変更が入ると、`node-workspace` plugin が依存する app にも patch bump を波及させる。
- main にコミットが積まれるたび、[release-please.yml](.github/workflows/release-please.yml) がリリース PR を作成・更新し、CI の通過後に自動でマージされる。`package.json` の version と `CHANGELOG.md` が更新され、タグ（`<package>-v<version>`）と GitHub Release が作られる。
- npm への publish はしない。バージョンはフッター表示と変更履歴のためのもの。

## コードスタイル

- フォーマット・lint は Biome に従う（設定は [biome.json](biome.json)）。手で整形しない。
- TypeScript は各 workspace の `tsconfig.json` が [tsconfig.base.json](tsconfig.base.json) を継承する。strict は base 側で有効化。

## デザインと UI

- 見た目は [Takibi Design System](https://design-system.y-kaz.com)（npm の `takibi-design-system`）に従う。新しい画面を作る前に、サイトの基本要素とコンポーネントを一読する。AI エージェントは https://design-system.y-kaz.com/llms.txt から読める。
- コンポーネントは `takibi-design-system` から import する。足りない部品はアプリの中で Takibi のトークンを使って作り、汎用にできるものは Takibi のリポジトリに提案する。
- 色は Takibi の役割のトークン（`bg-surface`、`text-fg-muted`、`border-line`、`text-brand` など）だけを使う。Tailwind の既定パレット・角丸・影・文字サイズは Takibi が消しているので、書いても CSS が出ない。`bun run takibi:check` で検出する。
- 夜（ダーク）が既定で、昼は `<html data-theme="light">`。切り替えのあるアプリは、描く前に `takibi-theme` を読んで `data-theme` を当てるスクリプトと、`useLayoutEffect(() => restoreTheme(), [])`、設定の保存に `useThemePreference` を使う（手本は `apps/snapcrop/app/root.tsx` と `theme-toggle.tsx`）。`setTheme()` だけでは設定が保存されない。
- CSS の入口は `@import "tailwindcss";` のあとに `@import "takibi-design-system/styles.css";`。Google Fonts の CSS への `<link>` は画面が出るのを遅らせるので `root.tsx` に置かない。画面の文字の分は `bun run fonts` が `app/fonts/` と `app/fonts.css` に書き出し、残りは app-kit の `<RestOfFonts />` があとから読む。画面の文言を大きく変えたら `bun run fonts` を動かす。
- 開いてすぐ見えるようにする。Cloudflare は、置いたばかりのファイルを 1 つ返すのに 0.1〜0.6 秒かかるので、最初の画面は HTML だけで出し、部品のファイルは少なくまとめる（app-kit の `inlineCss` と `fewerFiles`）。新しいアプリの `vite.config.ts` と `react-router.config.ts` にも入れる。
- 押してすぐ動くようにする。アプリの中のリンクには `prefetch="viewport"` を付け、画面を切り替えるタブやメニューには app-kit の `useInstantPress` を使う。開いた画面でデータを読むときは、前に読んだものを先に出してから読み直す。
- 計測タグなど、見た目を持たない共通部品は [packages/app-kit](packages/app-kit) に置く。

## 画面のシンプルさ

人が読む量と選ぶ量を、機能の多さより優先して減らす。機能を足すたびに画面が膨らむと、どの機能も使われなくなる。

- **説明がなくても使える形にする。** 説明を足したくなったら、文ではなく、配置、ラベル、初めの値を直す。使い方、仕組み、計算のしかた、リンクに入る情報は画面に書かない。要るものは README に書く。
- **残す言葉は、しっかり見せる。** 消すと使い方か世界観が伝わらなくなる言葉は残す。中身になる言葉（問い、答え、結果）は大きく、操作の言葉は短くする。
- **世界観は、画面の主役 1 つで見せる。** 飾りを足すのではなく、続けた日数や解いた数のような本物の値で育つ絵にする。主役の絵も、文字とボタンより静かにする。操作の部品は見慣れた形のままにし、大きな演出はめったに来ない節目だけにする。手本は `apps/quiz` のホームと結果の画面。
- **同じことは 1 か所だけに出す。** ほかのタブで見られるもの、「4/10」と「40%」のような言い換え、同じ中身の表と画像は、どちらかを消す。
- **見て分かる操作は、アイコンだけにする。** コピー、同期、閉じる、共有、ダウンロード、夜と昼のように、形が広く知られていて、何に効くかが置き場所で分かり、押し間違えても困らないものが当てはまる。読み上げ用の名前と、パソコンで重ねたときの `Tooltip` を付け、うまくいったらアイコンをチェックに替えて知らせる。画面の主なボタン、タブ、取り消せない操作、すぐに形が思い浮かばない操作には、言葉を残す。
- **操作は、対象そのものに持たせる。** ボタンを別に置く前に、値や行を押せるようにできないかを考える（URL の行を押すとコピーする、日時の横で同期する）。手本は `apps/quiz/app/routes/account.tsx`。
- **見出しは、ないと迷うところだけに付ける。** 中身で分かるときは、読み上げ用の名前だけを残す。
- **画面の用事は 1 つにする。** いちばん使うボタンを、スマートフォンの最初の画面に収める。
- **足すときは、減らすものも探す。** 画面を変えたら、スマートフォンの幅で前後を撮って見比べ、消しても使えるものが残っていないかを確かめる。

文として残すのは、元に戻せない操作の確認、エラー、使う人が知らないと困る断り、出典の表示だけ。

## 文言

画面やメールに出る文言は、サイトの質を左右するので、人間が読んで直せる量と形に保つ。すべてのアプリを英語と日本語に対応させる。

- **まず減らす。** 前の節「画面のシンプルさ」に従う。
- **英語で自然な画面を先に作る。** 文言は `app/copy/en.ts` に、画面の順に並べる。英語の質は AI が受け持つ。
- **日本語は、その訳を下書きにして人間が直す。** `app/copy/ja.ts` に同じ順で並べ、どの画面のどこに出るかをコメントで添える。文は「です・ます」、ボタンと見出しは短い言葉にする。
- **人間が直した日本語は、頼まれないかぎり変えない。** 英語を変えて合わなくなったときも上書きせず、PR の本文と報告で知らせる。日本語を足したり変えたりした PR には、その一覧を本文に書く。
- エラーは、起きたことと次にすることを書く。内部の都合（トークン、セッション、失効など）は書かない。
- 値の差し込みは `{name}` と `app-kit/copy` の `fill` / `Fill` を使う。数で形が変わる英語は、「Other devices ({count})」のように変わらない言い方にする。
- `app/copy/` のあるアプリは、`bun run copy:check` が外に書いた日本語と、差し込みのずれを検出する。まだないアプリは、文言に大きく触るときに作る。手本は `apps/hidoko-id`。
- 検索に出るアプリは、日本語を今の URL のまま、英語を `/en` の下に置く。
- 規約とプライバシーポリシー、クイズの問題のように、文章そのものが中身のものは `app/copy/` に入れない。クイズの問題は日本語だけにする。

## コメントの投稿

GitHub に自動で投稿するコメントには、末尾に `_🤖 by Claude Code_` を付け、人間のコメントと区別できるようにする。
