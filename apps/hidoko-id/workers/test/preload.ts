// Workers のランタイムにしかないものを、テストのために用意する。
import { mock } from "bun:test";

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
