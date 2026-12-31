# homepage

`y-kaz.com` 向けの個人ホームページ。山本 一将 / Yamamoto Kazumasa の自己紹介 + 書いたもの・登壇資料・メディア露出・自作ツールへのハブ。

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

## コンテンツの追加フロー

Notes (書いたもの) / Decks (登壇資料) / Media (出ているもの) はそれぞれ `app/data/*.ts` の配列にデータを足すだけで反映される。配列が空のときは、見出しと外部リンク (note / Zenn / Docswell) だけになる。Media はセクションごと出ない。題名と一言コメントは、英語の画面にも書いたままの言葉で出る。

本人が手元で覚えていることだけを起点として、エージェント (Claude Code) 側でメタ情報を補完する役割分担:

- **本人が決める / 渡す**
  - URL
  - featured フラグ (各カテゴリ 1 件まで)
  - 一言コメント (`excerpt` / `comment` / `note`) — 本人視点の言葉
  - Decks の `event` (イベント名)、Media の `outlet` / `type` (媒体名・種別)
- **エージェントが補完する**
  - title / date / platform — URL から取得
  - data ファイルへの追加 (`apps/homepage/app/data/*.ts`)
  - PR の作成からマージ、本番の確認まで

受け渡しフォーマット例 (チャットに投げてもらえれば 1 メッセージから 1 PR を起こす):

```
書いたもの:
- https://note.com/.../article-1  ← featured
  「日々の更新を続けるためのやり方を言葉にしてみた」
- https://note.com/.../article-2
  「EM Oasis を 1 年続けて見えてきたこと」

登壇:
- EM Oasis Meetup #6 / https://www.docswell.com/...  ← featured
  「EM の役割を、自分の言葉で言い直してみた回」

メディア:
- インタビュー / Findy Engineer Lab / https://example.com
  「EM の役割と自分のキャリアについて聞いてもらった」
```
