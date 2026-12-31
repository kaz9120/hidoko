# app-kit

アプリが共通で使う、見た目を持たない部品。見た目のある部品は [Takibi Design System](https://design-system.y-kaz.com)（`takibi-design-system`）を使う。

| export | 内容 |
|---|---|
| `Analytics` | GA4 と Microsoft Clarity の計測タグ。ID が未設定なら何も出さない |
| `AgentationDebugGate` | `localhost` と `*.workers.dev` でだけ Agentation を読み込む |
| `defineCopy`（`app-kit/copy`） | 英語と日本語の文言を受け取り、言語から文言を引く関数を返す |
| `fill` / `Fill`（`app-kit/copy`） | 文言（各アプリの `app/copy/`）の `{name}` に、値や要素を差し込む。名前の間違いは型検査で落ちる |
| `localeOf` / `localePath` / `basePath` / `localeMeta`（`app-kit/locale`） | 言語ごとに URL を分けるアプリで、パスと言語を行き来し、別の言語のページを検索エンジンに伝える |
