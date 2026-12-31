# snapcrop

ブラウザで動く画像エディタ。

## 開発

```sh
bun --filter snapcrop dev               # ローカル開発サーバ
bun --filter snapcrop build             # 本番ビルド
bun --filter snapcrop deploy            # Cloudflare Workers にデプロイ
bun --filter snapcrop draw:og           # リンクを貼ったときの画像 (public/og) を作り直す
```

ストーリーと VRT は [apps/storybook](../storybook) に集約している。

## 構成

- React Router 7 (`ssr: false`。画面ごとの HTML をビルド時に書き出す)
- Vite 7 + Tailwind 4
- Cloudflare Workers (Static Assets only, no Worker code)

`build/client` を Static Assets として配信し、未知のパスには `404.html` を返す。

## 言語

日本語はもとの URL、英語は `/en` の下に置く。1 つの route で両方を受けるので、
言語を切り替えても編集中の画像は残る。文言は [app/copy](app/copy) にまとめてある。
利用規約とプライバシーポリシーの原本は日本語で、英語はその訳。
