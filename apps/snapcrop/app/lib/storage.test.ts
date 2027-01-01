// 利用者の端末に残っている設定。古い形や壊れた値でも、画面が開けること。

import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import { loadArrowDefaults, saveArrowDefaults } from "./arrow-defaults-storage";
import { DEFAULT_ARROW_DEFAULTS } from "./arrow-engine";
import {
	loadHighlightDefaults,
	saveHighlightDefaults,
} from "./highlight-defaults-storage";
import { DEFAULT_HIGHLIGHT_DEFAULTS } from "./highlight-engine";
import { loadRectDefaults, saveRectDefaults } from "./rect-defaults-storage";
import { DEFAULT_RECT_DEFAULTS } from "./rect-engine";
import { loadStylePreset, saveStylePreset } from "./style-preset-storage";
import { DEFAULT_STYLE_PRESET } from "./style-presets";
import { loadTextDefaults, saveTextDefaults } from "./text-defaults-storage";
import { DEFAULT_TEXT_DEFAULTS } from "./text-engine";

const STORES = [
	[
		"矢印",
		"snapcrop.arrow.defaults",
		loadArrowDefaults,
		() => saveArrowDefaults({ ...DEFAULT_ARROW_DEFAULTS, color: "#123456" }),
		DEFAULT_ARROW_DEFAULTS,
	],
	[
		"マーカー",
		"snapcrop.highlight.defaults",
		loadHighlightDefaults,
		() =>
			saveHighlightDefaults({ ...DEFAULT_HIGHLIGHT_DEFAULTS, thickness: "lg" }),
		DEFAULT_HIGHLIGHT_DEFAULTS,
	],
	[
		"矩形",
		"hidoko-snapcrop-rect-defaults",
		loadRectDefaults,
		() => saveRectDefaults({ ...DEFAULT_RECT_DEFAULTS, style: "mosaic" }),
		DEFAULT_RECT_DEFAULTS,
	],
	[
		"テキスト",
		"snapcrop.text.defaults",
		loadTextDefaults,
		() =>
			saveTextDefaults({
				...DEFAULT_TEXT_DEFAULTS,
				bold: !DEFAULT_TEXT_DEFAULTS.bold,
			}),
		DEFAULT_TEXT_DEFAULTS,
	],
	[
		"スタイル",
		"snapcrop.style-preset",
		loadStylePreset,
		() => saveStylePreset("soft"),
		DEFAULT_STYLE_PRESET,
	],
] as const;

const original = globalThis.window;
let saved: Map<string, string>;
beforeEach(() => {
	saved = new Map();
	use({
		getItem: (k) => saved.get(k) ?? null,
		setItem: (k, v) => void saved.set(k, v),
	});
});
afterEach(() => {
	Object.assign(globalThis, { window: original });
});
const use = (localStorage: Pick<Storage, "getItem" | "setItem">) =>
	Object.assign(globalThis, { window: { localStorage } });

describe.each(STORES)("%s の設定", (_name, key, load, save, initial) => {
	test("保存する場所の名前を変えず、保存した値を読み戻す", () => {
		save();
		expect([...saved.keys()]).toEqual([key]);
		const value = load();
		expect(value).not.toEqual(initial);
		save();
		expect(load()).toEqual(value);
	});

	test("知らない値の混じった設定を、そのまま画面に渡さない", () => {
		save();
		const raw = saved.get(key) ?? "";
		if (!raw.startsWith("{")) {
			saved.set(key, "gone");
			expect(load()).toEqual(initial);
			return;
		}
		const fields = JSON.parse(raw) as Record<string, unknown>;
		for (const field of Object.keys(fields)) {
			for (const broken of ["gone", 5, null]) {
				saved.set(key, JSON.stringify({ ...fields, [field]: broken }));
				const value = (load() as unknown as Record<string, unknown>)[field];
				expect([field, broken, value]).not.toEqual([field, broken, broken]);
			}
		}
	});

	test("壊れた値と、読めない端末では、初めの値で開く", () => {
		for (const raw of ["", "{", "null", "1", "[]", "{}", '{"color":1}']) {
			saved.set(key, raw);
			expect([raw, load()]).toEqual([raw, initial]);
		}
		const refuse = () => {
			throw new Error("SecurityError");
		};
		use({ getItem: refuse, setItem: refuse });
		expect(save).not.toThrow();
		expect(load()).toEqual(initial);
	});
});

test("やめた塗りつぶしを選んでいた人は、色を引き継いで枠線にする", () => {
	const old = { style: "fill", color: "#abcdef", thickness: "lg" };
	saved.set("hidoko-snapcrop-rect-defaults", JSON.stringify(old));
	expect(loadRectDefaults()).toMatchObject({
		style: "outline",
		color: "#abcdef",
		thickness: "lg",
	});
});

test("線の質感がなかった頃の設定も、ほかの値を引き継ぐ", () => {
	const old = {
		line: "curve",
		startCap: "dot",
		endCap: "arrow",
		color: "#abcdef",
		thickness: "lg",
	};
	saved.set("snapcrop.arrow.defaults", JSON.stringify(old));
	expect(loadArrowDefaults()).toEqual({
		...old,
		style: DEFAULT_ARROW_DEFAULTS.style,
	} as never);
});
