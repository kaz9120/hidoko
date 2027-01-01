# hidoko-storybook

hidoko モノレポの各 app (`snapcrop` / `homepage` / `note-ogp` / `quiz`) の組み合わせ UI を 1 つの場所で確認する集約 Storybook。ツールバーで夜と昼を切り替えられる。

部品そのもの（Button や Dialog など）は Takibi Design System の側で確認する（https://design-system.y-kaz.com ）。

Cloudflare Workers Builds が PR ごとに preview URL を自動でコメントする。

## コマンド

リポジトリルートから:

```sh
bun --filter hidoko-storybook dev              # ローカル Storybook (http://localhost:6006)
bun --filter hidoko-storybook build            # storybook-static/ に静的書き出し
bun run vrt                                    # main と見た目を比べる
```

## VRT

`bun run vrt` は、作業中の Storybook と、`main` から分かれた時点の Storybook を同じ環境でビルドし、全 story を 1280x800 で撮って比べる。変わった story の名前を出し、`.vrt/` に前、後、差分の画像を残す。表示できない story があれば失敗する。`bun run vrt <commit やブランチ>` で、比べる相手を選べる。

CI では動かさない。画面を変えれば差分が出るのは当たり前で、毎回見ても不具合は見つからなかったため。依存や Takibi の更新、共通部品の変更のように、変えていない画面まで動きうるときに使う。

初回は `apps/storybook` で `bun x playwright install chromium` を実行する。別の Chromium を使うときは、環境変数 `CHROMIUM_PATH` に実行ファイルを指定する。

アプリの組み合わせ UI を足すときは story も足す。状態の違い（空、長文、エラーなど）も story にしておくと、この比較で守られる。

## stories の置き場所

新しい story は **コンポーネント本体と同じディレクトリ** に置く (例: `apps/snapcrop/app/components/canvas/arrow-layer.stories.tsx`)。
`.storybook/main.ts` の `stories` glob が次の全パスを拾う:

- `apps/snapcrop/app/**/*.stories.@(ts|tsx)`
- `apps/homepage/app/**/*.stories.@(ts|tsx)`
- `apps/note-ogp/app/**/*.stories.@(ts|tsx)`
- `apps/quiz/app/**/*.stories.@(ts|tsx)`

app コンポーネントが `react-router` の hook や `<Link>` を使っているときは、story 側で `MemoryRouter` 等の decorator を当てる。

## デプロイ

Cloudflare Workers Builds が GitHub 連携で自動ビルド・デプロイする。手動で deploy したい場合は:

```sh
bun --filter hidoko-storybook deploy        # 本番デプロイ
bun --filter hidoko-storybook deploy:dry    # ドライラン
```
