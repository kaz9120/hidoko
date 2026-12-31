# hidoko-id

火床（hidoko）上のアプリ群で共有する、薄いログイン基盤。各 first-party アプリは「サインイン」操作でこの Worker に遷移し、サインアップ／サインインのあと `?return_to` で指定した URL へ静かに戻る。

各アプリと MCP クライアントは、OAuth 2.1 でこのアカウントを使う（後述の「アプリや MCP をつなぐ」）。

## このアプリの責務

- メールアドレス＋パスワード、または Google でのサインアップ／サインイン
- パスキー（顔、指紋、PIN）の登録とサインイン
- メール確認とパスワード再設定
- アカウント設定（プロフィール、メールとパスワードの変更、セッションの失効、削除）
- OAuth の認可サーバー。作者のアプリには同意画面なしで、それ以外には同意を得てトークンを出す
- セッション cookie の発行・破棄（D1 ルックアップ）。cookie はこのサイトだけのもので、各アプリには渡さない

## 構成

- React Router 7 SPA + Tailwind 4 + `takibi-design-system`
- Cloudflare Workers + D1（永続化）
- `workers/app.ts` が `/api/*` と `/verify` を捌き、それ以外は SPA assets にフォールスルー
- ログイン画面、アカウントの画面の枠、規約、ポリシーは、中身の入った HTML を言語ごとにビルドで作り、`workers/pages.ts` が選んで返す。JavaScript を待たずに画面が出る。`?` の後ろで中身が変わる画面を足すときは、`usePageParams` を使うか、対象から外す
- アカウントの画面で使うデータは、Worker が HTML の最後に入れるか、サインインの応答に添えて渡す（`workers/pages.ts`、`workers/routes/signed-in.ts`）。一度読んだ一覧はメモリにだけ持ち、ブラウザには保存しない（`app/lib/account-data.ts`）。ログインしている人が替わるところでは `resetAccount()` で捨てる
- dev は `react-router dev`（Vite, 5173）と `wrangler dev`（8787）を `concurrently` で並走し、Vite 側の `server.proxy` で `/api/*` と `/verify` を Wrangler に流す

## 守りの方針

変更するときに崩してはいけない決まり。`workers/test/app.test.ts` が確かめている。

- **セッションは他のサブドメインに渡さない。** cookie は `__Host-` 付きで発行する。どれか 1 つのアプリに穴が空いても、アカウントまで取られないようにする。各アプリは OAuth で自分用のトークンを受け取る。
- **メールの持ち主が決めていないパスワードを有効にしない。** 他人が先に登録しておき、本人の確認や Google サインインに相乗りする乗っ取りを防ぐ。
- **変更操作は同一オリジンの画面からだけ受け付ける。** 他のサブドメインは same-site なので、SameSite cookie だけでは防げない。
- **メールの変更、パスキーの登録と削除、アカウントの削除は、サインインから 10 分以内だけ許す。** 過ぎていれば、サインインし直してもらう。
- **登録の有無を画面から推測させない。** サインアップと再設定は同じ応答を返し、違いは本人の受信箱にだけ届ける。
- **トークンは 1 つのアプリにだけ通用させる。** resource ごとに出し、別のアプリに渡っても使えない。
- **OAuth クライアントを匿名で登録させない。** クライアントは自分のドメインに置いた文書の URL で名乗る（CIMD）。同意画面には、相手が決めた名前だけでなく、ドメインと戻り先を必ず出す。
- **パスワードの変更と再設定では、つないだアプリも切る。** 乗っ取った人がつないだアプリを残さない。
- **パスキーの問いかけは 1 回だけ、受け取ったブラウザだけで使える。** 登録にもサインインにも、端末での本人確認（生体認証か PIN）を必ず求める。
- **パスキーの登録と削除は、本人にメールで知らせる。** パスワードを再設定すると、登録済みのパスキーはすべて消える。乗っ取った人が足した鍵を残さない。
- **入口は `id.y-kaz.com` だけ。** 本番の D1 につながるので、`workers.dev` と preview URL は止めてある。PR の動作確認はローカルで行う。

Cloudflare の機能は、回数制限に Rate Limiting binding、期限切れデータの掃除に Cron Triggers、監査ログに Workers Logs を使う。OAuth の記録には KV を使う。ボット対策には Turnstile を使い、パスワードの試行とメールの送信の前に確かめる。監査ログは `audit` フィールドで検索できる（種類は `workers/audit.ts`）。

### アバター画像

画面が 256px の正方形の JPEG に描き直して送る（撮影場所などの情報もここで消える）。Worker は中身の先頭で種類を確かめ、JPEG、PNG、WebP だけを 200KB まで受け取って D1 に置く。`/avatars/<推測できない id>` は、各アプリの画面にも出せるように公開している。まだ何も設定していない人には、Google でログインしたときに Google の画像を取り込む。

### パスキー

署名の検証は [SimpleWebAuthn](https://simplewebauthn.dev) に任せ、保存するのは公開鍵だけにする。鍵は `id.y-kaz.com` に結び付くので、このドメインを変えると登録済みのパスキーはすべて使えなくなる。端末の間で同期される鍵も、1 台だけの鍵も受け付ける。

確認コード（TOTP）は入れていない。パスキーは端末の所持と本人確認を 1 回で確かめられ、偽のサイトに入力してしまう心配もないため。

### Turnstile

`TURNSTILE_SITE_KEY`（`wrangler.jsonc`）と `TURNSTILE_SECRET_KEY`（`wrangler secret put`）の両方を設定すると働く。シークレットを消せば、すぐに止められる。

## アプリや MCP をつなぐ

プロトコルの処理は [`@cloudflare/workers-oauth-provider`](https://github.com/cloudflare/workers-oauth-provider) に任せている。アプリの側には、次の 3 つが要る。

1. `wrangler.jsonc` の `OAUTH_RESOURCES` に、アプリの名前（`app/copy` の `apps` と同じもの）と resource（例: `https://note-ogp.y-kaz.com/mcp`）を足す。
2. アプリの Worker に、この Worker の `Identity` への Service Binding を足す。`"services": [{ "binding": "IDENTITY", "service": "hidoko-id", "entrypoint": "Identity" }]`
3. アプリの Worker で `OAuthResourceServer` を使い、`validateToken: (env) => env.IDENTITY.validateToken` を渡す。トークンが有効なら、利用者の ID と許可された範囲の情報が届く。

アプリの画面からログインさせるときは、アプリの Worker が OAuth クライアントになる。クライアントの情報を `https://<app>.y-kaz.com/oauth/client.json` のように自分のオリジンで公開し、戻り先も同じオリジンにする。オリジンが `FIRST_PARTY_ORIGINS` にあれば、同意画面は出ない。この処理は [packages/login](../../packages/login/README.md) にまとめてあり、手本は [教養クイズ](../quiz/README.md) にある。

アプリが利用者のデータを持つときは、`Identity` の `userExists` で定期的に確かめ、アカウントが削除されていたら消す。預かる情報が増えたら、`/privacy` の文も直す。

## 開発

```sh
bun --filter hidoko-id dev          # Vite + wrangler dev を並走（D1/KV はローカル）
bun --filter hidoko-id typecheck    # tsc -b
bun --filter hidoko-id test         # Worker 全体をメモリ上の SQLite で動かすテスト
bun --filter hidoko-id build        # react-router build
bun --filter hidoko-id deploy:dry   # wrangler deploy --dry-run
```

初回だけ、ローカル D1 にスキーマを当てる:

```sh
cd apps/hidoko-id
bunx wrangler d1 migrations apply hidoko-id --local
```

### 環境変数

`wrangler.jsonc` の `vars` は本番値（`id.y-kaz.com` 前提）。dev では `.dev.vars`（gitignore 済み）で上書きする。

```sh
cd apps/hidoko-id
cp .dev.vars.example .dev.vars
```

`.dev.vars.example` には localhost オリジン群と `EMAIL_DEV_LOG=true`、空の `PUBLIC_BASE_URL` が入っている。本番運用に新しい first-party アプリを足したいときは `wrangler.jsonc` の `FIRST_PARTY_ORIGINS` を更新する PR を出す（Dashboard で手で上書きしない）。

## デプロイ

1. `bunx wrangler d1 create hidoko-id` を実行し、返ってきた UUID を `wrangler.jsonc` の `database_id` に書き込む
2. `bunx wrangler d1 migrations apply hidoko-id` で本番にスキーマを当てる
3. `bun --filter hidoko-id deploy`

migration はデプロイでは適用されない。スキーマを変えるときは、マージの前に本番へ当てる。

## 文言

画面、エラー、メールの文言は [app/copy](app/copy) の `en.ts` と `ja.ts` にまとめてある。言語はブラウザの設定に合わせ、画面の右上で切り替えられる。画面は API を呼ぶとき `Accept-Language` に表示中の言語を入れ、Worker はその言語でメールを書く。Worker はエラーをコードだけで返し、画面が `errors` から文を引く。「Hidoko」「火床」は出さず、「アカウント」「共通アカウント」と書く（AGENTS.md のブランドルール）。
