# homepage

`y-kaz.com` 向けの個人ホームページ。山本 一将 / Yamamoto Kazumasa の自己紹介 + 作ったもの・登壇・書いたもの・メディア露出へのハブ。

## 開発

```sh
bun --filter homepage dev               # ローカル開発サーバ
bun --filter homepage build             # 本番ビルド (prerender 含む)
bun --filter homepage deploy            # Cloudflare Workers にデプロイ
bun --filter homepage preview           # ビルド成果物をローカルで確認
```

## 構成

- React Router 7 (`ssr: false`, `/` と `/en` を prerender)
- Vite 7 + Tailwind 4 + [Takibi Design System](https://design-system.y-kaz.com)
- Cloudflare Workers (Static Assets only, no Worker code)
- トークン・mark・火の粉アニメは `takibi-design-system` から import

`/` と `/en` の HTML を build 時に prerender し、`build/client` を Static Assets として配信。
未知のパスには `404.html` を返す。

文言は [app/copy](app/copy) にまとめてある。日本語はもとの URL、英語は `/en` に出る。

## カスタムドメイン

Cloudflare Workers Builds の Git 連携で `hidoko-homepage` Worker をデプロイし、ダッシュボード上で apex `y-kaz.com` を Custom Domain として割り当てる。`wrangler.jsonc` に `routes` は書かない (snapcrop と同じ運用)。

## 画像

ページの画像は [app/images](app/images) に WebP で置く。記事は note の見出し画像（幅 800）、登壇はスライドの表紙（幅 960）、作ったものはアプリの画面（幅 1120）、最初の画面は本人が撮った焚き火の写真。

リンクを貼ったときに出る画像は `public/og-ja.jpg` と `public/og-en.jpg`。最初の画面を 1200×630 で撮り、上のメニューを消したもの。最初の画面を変えたら撮り直す。

## コンテンツの追加フロー

[app/data](app/data) の配列に足すと、画面に出る。題名は、英語の画面にも書いたままの言葉で出る。

| 中身 | ファイル | 並び |
|---|---|---|
| 作ったもの | `projects.ts`（名前と説明は `app/copy`） | 先頭の 1 件が大きく出る |
| これから話す登壇 | `talks.ts` の `UPCOMING_TALKS` | 日付を過ぎると消える。終わったら `TALKS` へ移す |
| 話した登壇 | `talks.ts` の `TALKS` | 新しい順。4 件ほどに絞る |
| 書いたもの | `writing.ts` | 初めて来た人に読んでほしい順。6 件に絞る |
| 出ているもの | `media.ts` | 新しい順 |

本人が URL を渡せば、題名、日付、画像はエージェントが補う。増やすときは、代わりに外すものも決める。全部の一覧は note、Zenn、slides.y-kaz.com、Docswell にある。
