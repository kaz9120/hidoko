# login

アプリの Worker を、[hidoko-id](../../apps/hidoko-id/README.md) への OAuth クライアントにする共通部品。画面からのログインだけを受け持ち、MCP のトークンの確かめ方は各アプリに書く。

- トークンは Worker の中（`LoginSession`）に置き、ブラウザには `__Host-` 付きの cookie だけを渡す。
- 使うアプリは、`wrangler.jsonc` に `LOGIN_SESSION`（Durable Object）、`IDENTITY` と `ID_SITE`（hidoko-id への Service Binding）、`PUBLIC_ORIGIN`、`ID_ORIGIN`、`OAUTH_CLIENT_ID` を置き、`LoginSession` を export する。
- `loginRoutes()` が返す経路を、アプリの経路の表に足す。`GET` 以外の依頼は、受ける前に `isSameOrigin()` で確かめる。
- ログインは `/auth/login?return_to=<今のパス>` へ送って始める。終わると、そのパスに `#logged-in`（失敗なら `#login-failed`）を付けて戻る。戻れるのは同じサイトの中だけ。
- hidoko-id の `FIRST_PARTY_ORIGINS` と `OAUTH_RESOURCES` にも、アプリを足す。

テストは、教養クイズ（[app.test.ts](../../apps/quiz/workers/test/app.test.ts)）とブランドスタジオ（[app.test.ts](../../apps/studio/workers/test/app.test.ts)）が Worker ごと動かして確かめている。
