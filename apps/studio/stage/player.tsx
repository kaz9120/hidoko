// 作品（window.__deck）をつないで動かす。作品のファイルは Worker が CommonJS に変えてある
// （workers/talks/compile.ts）。使えるライブラリは、下の BUILT_IN にあるものだけ。

import * as motion from "motion/react";
import * as React from "react";
import * as jsxRuntime from "react/jsx-runtime";
import type { Deck } from "../workers/talks/compile";
import {
	CSS_URL,
	resolveImport,
	resolvePath,
	THEME_ENTRY,
} from "../workers/talks/resolve";
import * as stage from "./index";
import { mount } from "./runtime/app";
import { tellPage } from "./runtime/page";
import { withStoryboard } from "./runtime/storyboard";
import type { TalkDef, Theme } from "./runtime/types";

declare global {
	interface Window {
		__deck?: Deck;
	}
}

// 通信の決まり（CSP）では WebRTC を止められない。作品とテーマのコードを動かす前に、なくしておく
for (const name of ["RTCPeerConnection", "webkitRTCPeerConnection"]) {
	Reflect.deleteProperty(window, name);
}

type Module = { exports: Record<string, unknown> };

const asDefault = (value: unknown) => ({ __esModule: true, default: value });

/** assets に、CSS が使う画像の URL を足す */
function addStyle(deck: Deck, path: string, assets: Set<string>) {
	const style = document.createElement("style");
	style.dataset.path = path;
	style.textContent = (deck.texts[path] ?? "").replace(
		CSS_URL,
		(whole, _quote, spec: string) => {
			const target = resolvePath(path, spec);
			const url = target === null ? undefined : deck.assets[target];
			if (url) assets.add(url);
			return url ? `url("${url}")` : whole;
		},
	);
	document.head.appendChild(style);
}

function load(deck: Deck): { talk: TalkDef; assets: string[] } {
	const builtIn: Record<string, unknown> = {
		react: React,
		"react/jsx-runtime": jsxRuntime,
		"motion/react": motion,
		"@hokuchi/stage": stage,
		"virtual:storyboard": asDefault(deck.board),
	};
	const loaded = new Map<string, Module>();
	const assets = new Set<string>();
	const has = (path: string) =>
		path in deck.modules ||
		path in deck.assets ||
		path in deck.texts ||
		path in deck.errors;

	const requireFrom = (from: string) => (spec: string) => {
		if (spec in builtIn) return builtIn[spec];
		const path = spec.startsWith(".") ? resolveImport(from, spec, has) : null;
		if (!path) throw new Error(`${from}: can't find "${spec}"`);
		return run(path, spec.endsWith("?raw"));
	};

	function run(path: string, raw = false): unknown {
		const done = loaded.get(path);
		if (done) return done.exports;
		if (path in deck.errors) throw new Error(`${path}: ${deck.errors[path]}`);
		const module: Module = { exports: {} };
		loaded.set(path, module);
		const code = deck.modules[path];
		if (code) code(requireFrom(path), module, module.exports);
		else if (path in deck.assets) {
			const url = deck.assets[path] ?? "";
			assets.add(url);
			module.exports = asDefault(url);
		} else if (path.endsWith(".css") && !raw) addStyle(deck, path, assets);
		else if (path.endsWith(".json") && !raw) {
			module.exports = asDefault(JSON.parse(deck.texts[path] ?? "null"));
		} else module.exports = asDefault(deck.texts[path]);
		return module.exports;
	}

	// トークの CSS で上書きできるように、テーマを先に読む
	const chosen = has(THEME_ENTRY)
		? (run(THEME_ENTRY) as { default?: Theme }).default
		: undefined;
	if (has(THEME_ENTRY) && typeof chosen !== "object") {
		throw new Error(`${THEME_ENTRY}: export default defineTheme({ ... })`);
	}
	const talk = (run("talk.tsx") as { default?: TalkDef }).default;
	if (!talk?.scenes?.length) {
		throw new Error("talk.tsx: export default defineTalk({ scenes: [...] })");
	}
	const theme = chosen ?? talk.theme;
	if (!theme) {
		throw new Error("This talk has no theme. Choose one on the work's page.");
	}
	return {
		talk: withStoryboard(
			{ ...talk, theme, date: talk.date ?? deck.date ?? undefined },
			deck.board,
		),
		assets: [...assets],
	};
}

/** 動かせない理由を画面に出す。直すのは AI なので、文は英語のまま見せる */
function fail(error: unknown) {
	const pre = document.createElement("pre");
	pre.className = "stage-error";
	pre.textContent = error instanceof Error ? error.message : String(error);
	document.getElementById("root")?.replaceChildren(pre);
	console.error(error);
	tellPage({ type: "stage:error" });
}

try {
	if (!window.__deck) throw new Error("There is nothing to show.");
	const { talk, assets } = load(window.__deck);
	mount(talk, assets, fail);
} catch (error) {
	fail(error);
}
