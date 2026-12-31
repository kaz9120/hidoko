// 撮影の画面（?shot=all）で、Worker が動かすブラウザから呼ぶ検査。

export interface Issue {
	/** `<scene>/<step>` */
	frame: string;
	kind: "overflow" | "card overflow" | "small text" | "overlap";
	text: string;
}

const MIN_FONT = 18;

/** 文字の箱どうしの重なり、画面やカードからのはみ出し、小さすぎる文字を探す */
export function inspect(): Issue[] {
	const issues = new Map<string, Issue>();
	const add = (frame: string, kind: Issue["kind"], text: string) =>
		issues.set(`${frame}|${kind}|${text}`, { frame, kind, text });
	for (const shot of document.querySelectorAll<HTMLElement>("[data-frame]")) {
		const frame = shot.dataset.frame ?? "";
		const stage = shot.querySelector(".stage")?.getBoundingClientRect();
		if (!stage) continue;
		const boxes: {
			left: number;
			right: number;
			top: number;
			bottom: number;
			text: string;
			node: Node;
		}[] = [];
		const walker = document.createTreeWalker(shot, NodeFilter.SHOW_TEXT);
		for (let node = walker.nextNode(); node; node = walker.nextNode()) {
			const text = node.textContent?.trim();
			const el = node.parentElement;
			if (!text || !el) continue;
			let opacity = 1;
			for (let e: HTMLElement | null = el; e && e !== shot; e = e.parentElement)
				opacity *= Number.parseFloat(getComputedStyle(e).opacity);
			if (opacity < 0.05) continue;
			const range = document.createRange();
			range.selectNodeContents(node);
			for (const g of range.getClientRects()) {
				if (g.width < 1 || g.height < 1) continue;
				// 画面の外へ退場したものは見えないので対象外
				if (
					g.right <= stage.left ||
					g.left >= stage.right ||
					g.bottom <= stage.top ||
					g.top >= stage.bottom
				)
					continue;
				const outside = (r: DOMRect) =>
					g.left < r.left - 1 ||
					g.right > r.right + 1 ||
					g.top < r.top - 1 ||
					g.bottom > r.bottom + 1;
				if (outside(stage)) add(frame, "overflow", text);
				// 外に置くことが前提のチップは除く
				const card = el.closest(".card");
				if (
					card &&
					!el.closest(".chip") &&
					outside(card.getBoundingClientRect())
				)
					add(frame, "card overflow", text);
				// 文字の箱はフォントの上下の余白を含むので、上下 15% ずつ削って字面に近づける
				const pad = g.height * 0.15;
				boxes.push({
					left: g.left,
					right: g.right,
					top: g.top + pad,
					bottom: g.bottom - pad,
					text,
					node,
				});
			}
			const size = Number.parseFloat(getComputedStyle(el).fontSize);
			if (!el.closest(".frame") && size < MIN_FONT)
				add(frame, "small text", `${text} (${size}px)`);
		}
		for (const [i, a] of boxes.entries())
			for (const b of boxes.slice(i + 1)) {
				if (a.node === b.node) continue;
				const w = Math.min(a.right, b.right) - Math.max(a.left, b.left);
				const h = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top);
				if (w > 3 && h > 3) add(frame, "overlap", `"${a.text}" / "${b.text}"`);
			}
	}
	return [...issues.values()];
}

/** 状態ごとの、画面に出た文字。ブランド枠 (名前やロゴ) はシーンの外なので入らない */
export const frameTexts = () =>
	[...document.querySelectorAll<HTMLElement>("[data-frame]")].map((el) => ({
		frame: el.dataset.frame ?? "",
		// biome-ignore lint/performance/useDomNodeTextContent: 改行の入り方も、画面に出たとおりに読む
		lines: (el.querySelector<HTMLElement>(".scene")?.innerText ?? "")
			.split("\n")
			.map((l) => l.trim())
			.filter(Boolean),
	}));
