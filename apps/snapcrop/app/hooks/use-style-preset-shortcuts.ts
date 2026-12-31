/**
 * 数字キー 1〜4 でスタイルプリセット (きっちり / 手書き / 強調 / やわらか) を
 * 切り替えるショートカット。画面から目を離さなくても分かるよう、選んだ名前を
 * トーストで 2.2s 出す。
 *
 * - フォーム要素 (INPUT / TEXTAREA / contenteditable) にフォーカスがあるとき
 *   は何もしない (テキスト入力中の誤発火を避ける)
 * - 修飾キー (Cmd / Ctrl / Alt / Meta) が押されているときも無視 (ブラウザの
 *   タブ切替・他ショートカットに譲る)
 * - 画像未ロード時は計測しても意味がないので何もしない
 */

import { fill } from "app-kit/copy";
import { useEffect } from "react";
import { toast } from "takibi-design-system";
import { useSnapcrop } from "~/contexts/snapcrop-context";
import { isInputTarget } from "~/lib/input-target";
import { useCopy } from "~/lib/locale";
import { STYLE_PRESET_ORDER } from "~/lib/style-presets";

export function useStylePresetShortcuts() {
	const { image, setStylePreset } = useSnapcrop();
	const { tools } = useCopy();

	useEffect(() => {
		if (!image) return;
		const onKey = (event: KeyboardEvent) => {
			if (event.metaKey || event.ctrlKey || event.altKey) return;
			if (isInputTarget(event.target)) return;
			// "1" / "2" / "3" / "4" を STYLE_PRESET_ORDER のインデックスに対応させる
			const index = "1234".indexOf(event.key);
			if (index < 0) return;
			const id = STYLE_PRESET_ORDER[index];
			if (!id) return;
			event.preventDefault();
			setStylePreset(id);
			toast.add({
				title: fill(tools.style, { name: tools.styles[id] }),
				type: "success",
				timeout: 2200,
			});
		};
		document.addEventListener("keydown", onKey);
		return () => document.removeEventListener("keydown", onKey);
	}, [image, setStylePreset, tools]);
}
