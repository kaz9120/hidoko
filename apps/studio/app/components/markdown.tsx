import { Link } from "takibi-design-system";
import {
	type Block,
	isSafeUrl,
	parseInline,
	parseMarkdown,
} from "~/lib/markdown";

/** 作品の中の画像のパスから、見せる URL を引く */
type Assets = Record<string, string>;

export function Markdown({ text, assets }: { text: string; assets: Assets }) {
	return (
		<div className="flex flex-col gap-5 text-base text-fg leading-[1.9]">
			<Blocks blocks={parseMarkdown(text)} assets={assets} />
		</div>
	);
}

function Blocks({ blocks, assets }: { blocks: Block[]; assets: Assets }) {
	// 並びが変わると中身も変わるので、番号をキーにしてよい
	return blocks.map((block, i) => (
		// biome-ignore lint/suspicious/noArrayIndexKey: 上のとおり
		<BlockView key={i} block={block} assets={assets} />
	));
}

function Inline({ text }: { text: string }) {
	return parseInline(text).map((part, i) => {
		const key = `${i}-${part.kind}`;
		if (part.kind === "break") return <br key={key} />;
		if (part.kind === "strong") {
			return (
				<strong key={key} className="font-semibold text-fg-strong">
					{part.text}
				</strong>
			);
		}
		if (part.kind === "em") return <em key={key}>{part.text}</em>;
		if (part.kind === "code") {
			return (
				<code key={key} className="rounded-sm bg-surface-overlay px-1 text-sm">
					{part.text}
				</code>
			);
		}
		if (part.kind === "link" && isSafeUrl(part.url)) {
			return (
				<Link key={key} external href={part.url} className="break-all">
					{part.text}
				</Link>
			);
		}
		return part.text;
	});
}

function BlockView({ block, assets }: { block: Block; assets: Assets }) {
	switch (block.kind) {
		case "heading":
			// 題が h1 なので、本文の見出しは h2 から
			return block.level <= 2 ? (
				<h2 className="mt-6 font-semibold text-fg-strong text-xl">
					<Inline text={block.text} />
				</h2>
			) : (
				<h3 className="mt-3 font-semibold text-fg-strong text-lg">
					<Inline text={block.text} />
				</h3>
			);
		case "paragraph":
			return (
				<p className="wrap-anywhere">
					<Inline text={block.text} />
				</p>
			);
		case "code":
			return (
				<pre className="overflow-x-auto rounded-lg border border-line-subtle bg-surface-sunken p-4 text-sm leading-relaxed">
					<code>{block.text}</code>
				</pre>
			);
		case "quote":
			return (
				<blockquote className="flex flex-col gap-4 border-line-strong border-l-2 pl-4 text-fg-muted">
					<Blocks blocks={block.blocks} assets={assets} />
				</blockquote>
			);
		case "list": {
			const items = block.items.map((item, i) => (
				// biome-ignore lint/suspicious/noArrayIndexKey: 並びが変わると中身も変わる
				<li key={i}>
					<Inline text={item} />
				</li>
			));
			return block.ordered ? (
				<ol className="flex list-decimal flex-col gap-1 pl-6">{items}</ol>
			) : (
				<ul className="flex list-disc flex-col gap-1 pl-6">{items}</ul>
			);
		}
		case "table":
			return (
				// 幅の足りない画面では、表だけを横に動かす
				<div className="overflow-x-auto">
					<table className="w-full border-collapse text-left text-sm leading-relaxed">
						<thead>
							<tr className="border-line-strong border-b">
								{block.head.map((cell, i) => (
									<th
										// biome-ignore lint/suspicious/noArrayIndexKey: 並びが変わると中身も変わる
										key={i}
										className="whitespace-nowrap py-2 pr-4 font-semibold text-fg-strong"
										scope="col"
									>
										<Inline text={cell} />
									</th>
								))}
							</tr>
						</thead>
						<tbody>
							{block.rows.map((row, i) => (
								// biome-ignore lint/suspicious/noArrayIndexKey: 並びが変わると中身も変わる
								<tr key={i} className="border-line-subtle border-b">
									{row.map((cell, j) => (
										<td
											// biome-ignore lint/suspicious/noArrayIndexKey: 並びが変わると中身も変わる
											key={j}
											// 短い値（時間や数）は折り返さず、文は読める幅を残す
											className={`py-3 pr-4 align-top ${
												cell.length <= 8 ? "whitespace-nowrap" : "min-w-36"
											}`}
										>
											<Inline text={cell} />
										</td>
									))}
								</tr>
							))}
						</tbody>
					</table>
				</div>
			);
		case "image": {
			const src = assets[block.src] ?? block.src;
			return (
				<figure className="flex flex-col gap-2">
					{src.endsWith(".mp4") ? (
						// biome-ignore lint/a11y/useMediaCaption: 字幕は持っていない
						<video className="w-full rounded-lg" controls src={src} />
					) : (
						<img
							alt={block.alt || block.caption}
							className="w-full rounded-lg"
							loading="lazy"
							src={src}
						/>
					)}
					{block.caption && (
						<figcaption className="text-center text-fg-muted text-sm">
							<Inline text={block.caption} />
						</figcaption>
					)}
				</figure>
			);
		}
		case "embed":
			return (
				<Link external href={block.url} className="break-all">
					{block.url}
				</Link>
			);
		case "hr":
			return <hr className="my-3 border-line" />;
	}
}
