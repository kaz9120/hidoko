// Workers のランタイムにしかないものを、テストのために用意する。
import { mock } from "bun:test";

class Base {
	constructor(
		protected ctx: unknown,
		protected env: unknown,
	) {}
}

mock.module("cloudflare:workers", () => ({
	DurableObject: Base,
	WorkerEntrypoint: Base,
}));
