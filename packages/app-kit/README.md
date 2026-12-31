# app-kit

アプリが共通で使う、見た目を持たない部品。見た目のある部品は [Takibi Design System](https://design-system.y-kaz.com)（`takibi-design-system`）を使う。

| export | 内容 |
|---|---|
| `Analytics` | GA4 と Microsoft Clarity でアクセスを計測する。ID は全アプリ共通。本番の URL だけで動き、同意が要る地域（EEA、イギリス、スイス）では計測しない |
| `AgentationDebugGate` | `localhost` と `*.workers.dev` でだけ Agentation を読み込む |
| `RestOfFonts` | アプリの CSS に入れた分（`app/fonts/`、`bun run fonts` が書き出す）の残りの書体を、画面が出てから読む |
| `useInstantPress` | 画面を切り替えるリンクを、マウスではボタンを離す前に動かす |
| `inlineCss`、`fewerFiles`（`app-kit/build`） | ビルドの設定で使う。HTML に CSS を書き込み、部品のファイルを少なくまとめる |
| `defineCopy`（`app-kit/copy`） | 英語と日本語の文言を受け取り、言語から文言を引く関数を返す |
| `fill` / `Fill`（`app-kit/copy`） | 文言（各アプリの `app/copy/`）の `{name}` に、値や要素を差し込む。名前の間違いは型検査で落ちる |
| `localeOf` / `localePath` / `basePath` / `localeMeta`（`app-kit/locale`） | 言語ごとに URL を分けるアプリで、パスと言語を行き来し、別の言語のページを検索エンジンに伝える |
