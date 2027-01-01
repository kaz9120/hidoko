// Workers のランタイムにしかないものを、テストのために用意する。
import { mock } from "bun:test";
import crypto, { type ScryptOptions } from "node:crypto";
import { scryptCost } from "./scrypt";

mock.module("cloudflare:workers", () => ({
	waitUntil: (promise: Promise<unknown>) => void promise,
	WorkerEntrypoint: class {
		constructor(
			protected ctx: unknown,
			protected env: unknown,
		) {}
	},
}));

Object.assign(globalThis, {
	Cloudflare: { compatibilityFlags: { global_fetch_strictly_public: true } },
});

// パスワードを使うテストが多く、本番と同じ重さでは 1 分ほどかかる。計算を軽くして数秒で終える。
// 本物の重さでの確認は、scryptCost を切り替えた password.test.ts でする。
const { scrypt } = crypto;
mock.module("node:crypto", () => ({
	...crypto,
	default: crypto,
	scrypt: (
		password: string,
		salt: Uint8Array,
		length: number,
		options: ScryptOptions,
		done: Parameters<typeof scrypt>[4],
	) =>
		scrypt(
			password,
			salt,
			length,
			scryptCost.real ? options : { ...options, N: 2 },
			done,
		),
}));
