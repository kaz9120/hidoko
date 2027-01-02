// ビルドしたアプリを、本番と同じ Workers の実行環境でまとめて動かす。
// D1、KV、Durable Object は毎回まっさらな状態から始め、本番にはつながらない。
// 設定は、各アプリの「手元で動かす」と同じ .dev.vars.example を使う。

import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { $ } from "bun";
import { hashPassword } from "../apps/hidoko-id/workers/password";
import { TALKS } from "../apps/slides/workers/talks";
import { compile } from "../apps/studio/workers/talks/compile";
import { MEMBER } from "./member";
import { ORIGINS } from "./origins";

const root = join(import.meta.dir, "..");
const state = mkdtempSync(join(tmpdir(), "hidoko-e2e-"));
// 1 つの置き場を複数のアプリで使うと、SQLite の書き込みがぶつかる
const stateOf = (app: string) => join(state, app);
const env = { ...process.env, CI: "1", WRANGLER_SEND_METRICS: "false" };

const wrangler = async (app: string, ...args: string[]) => {
	const { exitCode, stdout, stderr } =
		await $`bunx wrangler ${args} --local --persist-to ${stateOf(app)}`
			.cwd(join(root, "apps", app))
			.env(env)
			.quiet()
			.nothrow();
	if (exitCode !== 0) throw new Error(`${app}: ${stdout}${stderr}`);
};

/** id に、ほかのアプリをログインの相手として登録する */
const client = (id: string, origin: string) =>
	wrangler(
		"hidoko-id",
		"kv",
		"key",
		"put",
		"--binding",
		"OAUTH_KV",
		`client:${id}`,
		JSON.stringify({
			clientId: id,
			clientName: id,
			redirectUris: [`${origin}/auth/callback`],
			tokenEndpointAuthMethod: "none",
			grantTypes: ["authorization_code", "refresh_token"],
			responseTypes: ["code"],
		}),
	);

const migrate = (app: string, db: string) =>
	wrangler(app, "d1", "migrations", "apply", db);

const sql = (app: string, db: string, command: string) =>
	wrangler(app, "d1", "execute", db, "--command", command);

/** slides に並べる発表の 1 本目。本番と同じ ID で共有しておく */
const TALK = `import { defineScene, defineTalk } from "@hokuchi/stage";
const Component = () => <p>火を起こす</p>;
export default defineTalk({
	title: "焚き火の話",
	theme: { name: "plain" },
	scenes: [defineScene({ id: "fire", steps: 2, Component })],
});
`;
const quote = (text: string) => `'${text.replaceAll("'", "''")}'`;

const now = Date.now();
const password = await hashPassword(MEMBER.password);
await Promise.all([
	(async () => {
		await migrate("hidoko-id", "hidoko-id");
		await sql(
			"hidoko-id",
			"hidoko-id",
			`INSERT INTO users (id, email, password_hash, email_verified, created_at, updated_at)
			VALUES ('${MEMBER.id}', '${MEMBER.email}', '${password}', 1, ${now}, ${now})`,
		);
		await client("quiz-dev", ORIGINS.quiz);
		await client("studio-dev", ORIGINS.studio);
	})(),
	migrate("quiz", "hidoko-quiz-stats"),
	(async () => {
		await migrate("studio", "hidoko-hokuchi");
		await sql(
			"studio",
			"hidoko-hokuchi",
			`INSERT INTO members (user_id) VALUES ('${MEMBER.id}');
			INSERT INTO works (id, user_id, kind, title, preview_key, created_at, updated_at)
			VALUES ('fire', 'author', 'talk', '焚き火の話', 'fire', ${now}, ${now});
			INSERT INTO files (work_id, path, body, js, size, updated_at)
			VALUES ('fire', 'talk.tsx', ${quote(TALK)}, ${quote(compile("talk.tsx", TALK).js ?? "")}, ${TALK.length}, ${now});
			INSERT INTO shares (work_id, id, active, title, description, files, pages)
			VALUES ('fire', '${TALKS[0]?.share}', 1, '焚き火の話', '火を起こす', 's/fire/v1', 2)`,
		);
		await wrangler(
			"studio",
			"r2",
			"object",
			"put",
			"hidoko-hokuchi/s/fire/v1/1.png",
			"--file",
			join(root, "apps/homepage/public/og-ja.jpg"),
			"--content-type",
			"image/jpeg",
		);
	})(),
]);

const WITH_WORKER = ["hidoko-id", "quiz", "studio", "slides"];
const servers = Object.entries(ORIGINS).map(([app, origin], i) => {
	const port = new URL(origin).port;
	const args = ["--port", port, "--inspector-port", String(9400 + i)];
	args.push("--log-level", "error");
	if (WITH_WORKER.includes(app)) {
		args.push("--env-file", ".dev.vars.example");
		args.push("--local-upstream", `localhost:${port}`);
	}
	return Bun.spawn(
		["bunx", "wrangler", "dev", "--persist-to", stateOf(app), ...args],
		{
			cwd: join(root, "apps", app),
			env,
			stdin: "ignore",
			stdout: "ignore",
			stderr: "inherit",
		},
	);
});

const stop = (code: number) => {
	for (const server of servers) server.kill();
	rmSync(state, { recursive: true, force: true });
	process.exit(code);
};
process.on("SIGINT", () => stop(0));
process.on("SIGTERM", () => stop(0));
// 1 つでも落ちたら（ポートが使われているなど）、全体を失敗にする
for (const server of servers) server.exited.then(() => stop(1));

await Promise.all(
	Object.values(ORIGINS).map(async (origin) => {
		// slides の一覧は studio を呼ぶので、どちらも起きるまで開かない
		const url = `${origin}/robots.txt`;
		while (!(await fetch(url).catch(() => null))) await Bun.sleep(200);
	}),
);
console.log("ready");
