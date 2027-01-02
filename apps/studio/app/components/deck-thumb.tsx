import { useRef, useState } from "react";

interface DeckThumbProps {
	/** ?cover&v=1 のように、中身の版が付いた URL */
	url: string;
	title: string;
}

/** 一覧に並べる、動かないスライド */
export function DeckThumb({ url, title }: DeckThumbProps) {
	const [kept, setKept] = useState(url);
	const loaded = useRef(false);
	// URL の鍵は 1 時間ごとに変わる。映っているものは、中身が変わるまで開き直さない
	const isSame = kept.split("?")[1] === url.split("?")[1];
	if (kept !== url && !(isSame && loaded.current)) setKept(url);
	return (
		<div className="aspect-video overflow-hidden bg-surface-sunken">
			<iframe
				aria-hidden
				className="pointer-events-none size-full"
				loading="lazy"
				onLoad={() => {
					loaded.current = true;
				}}
				// 中は書いた人のコード。返すときにも同じように閉じ込めている
				sandbox="allow-scripts"
				src={kept}
				tabIndex={-1}
				title={title}
			/>
		</div>
	);
}
