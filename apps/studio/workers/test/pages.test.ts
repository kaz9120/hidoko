import { expect, test } from "bun:test";
import { pageAt, pagesOf } from "../../stage/pages";

test("シーンを 1 枚と数え、シーンが 1 つだけなら状態を 1 枚と数える", () => {
	const pages = pagesOf([{ steps: 3 }, { steps: 1 }]);
	expect(pages).toEqual([
		{ scene: 0, first: 0, last: 2 },
		{ scene: 1, first: 0, last: 0 },
	]);
	expect(pageAt(pages, { scene: 0, step: 1 })).toBe(0);
	expect(pageAt(pages, { scene: 1, step: 0 })).toBe(1);

	const single = pagesOf([{ steps: 3 }]);
	expect(single.map(({ last }) => last)).toEqual([0, 1, 2]);
	expect(pageAt(single, { scene: 0, step: 2 })).toBe(2);
	expect(pageAt(single, { scene: 0, step: 3 })).toBe(-1);
	expect(pagesOf([])).toEqual([]);
});
