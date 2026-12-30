# hidoko-storybook

hidoko モノレポの各 app (`snapcrop` / `homepage` / `note-ogp` / `shinra`) の組み合わせ UI を 1 つの場所で確認する集約 Storybook。ツールバーで夜と昼を切り替えられる。

部品そのもの（Button や Dialog など）は Takibi Design System の側で確認する（https://design-system.y-kaz.com ）。

Cloudflare Workers Builds が PR ごとに preview URL を自動でコメントする。

## コマンド

リポジトリルートから:

```sh
bun --filter hidoko-storybook dev              # ローカル Storybook (http://localhost:6006)
bun --filter hidoko-storybook build            # storybook-static/ に静的書き出し
bun --filter hidoko-storybook test-storybook   # Playwright で全 story の screenshot を撮る (VRT 用)
```

`dev` を立てた状態で別ターミナルから `test-storybook` を呼ぶ。初回は `apps/storybook` で `bun x playwright install chromium` を実行しておく。

## VRT

`test-storybook` は、全 story を 1280x800 で開いて `__screenshots__/<storyId>.png` に撮る。描画に失敗した story があれば落ちる。CI の `vrt` ジョブがこれを PR と main で実行し、[reg-suit](https://github.com/reg-viz/reg-suit) が R2 にある main の画像と比べて、差分を PR にコメントする。

差分があってもジョブは落ちない。意図した差分かどうかは、PR を出した側が Draft を外す前に確かめる。変わった story の名前は、ジョブのログの「List changed stories」に出る。レポートを開けない環境では、上のコマンドで Storybook を配信し、変えた story を撮って見る。

アプリの組み合わせ UI を足すときは story も足す。状態の違い（空、長文、エラーなど）も story にしておくと、VRT で守られる。

手元で R2 と比べるときだけ、[.env.example](../../.env.example) に沿って `.env.local` を作り、リポジトリルートで `set -a; source .env.local; set +a; bun run vrt:run` を実行する。

## stories の置き場所

新しい story は **コンポーネント本体と同じディレクトリ** に置く (例: `apps/snapcrop/app/components/canvas/arrow-layer.stories.tsx`)。
`.storybook/main.ts` の `stories` glob が次の全パスを拾う:

- `apps/snapcrop/app/**/*.stories.@(ts|tsx)`
- `apps/homepage/app/**/*.stories.@(ts|tsx)`
- `apps/note-ogp/app/**/*.stories.@(ts|tsx)`
- `apps/shinra/app/**/*.stories.@(ts|tsx)`

app コンポーネントが `react-router` の hook や `<Link>` を使っているときは、story 側で `MemoryRouter` 等の decorator を当てる。

## デプロイ

Cloudflare Workers Builds が GitHub 連携で自動ビルド・デプロイする。手動で deploy したい場合は:

```sh
bun --filter hidoko-storybook deploy        # 本番デプロイ
bun --filter hidoko-storybook deploy:dry    # ドライラン
```
