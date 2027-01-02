// 書きかけの再生と発表者ビューの、枠の外。枠の中は別のサイトとして扱われ、ほかの窓と話せない
// ので、同じスライドを開いた窓どうしの同期と、URL、全画面、発表者ビューの窓はこちらが受け持つ。

import type { FrameConfig } from "./config";
import type { PageCommand, StageMessage } from "./runtime/page";
import { syncWindows } from "./sync";

export function play(
	frame: HTMLIFrameElement,
	{ src, root }: Extract<FrameConfig, { view: "play" }>,
) {
	const presenter = new URLSearchParams(location.search).has("presenter");
	const { tell } = syncWindows(root, (state) => {
		const command: PageCommand = { type: "page:at", state };
		frame.contentWindow?.postMessage(command, "*");
	});

	addEventListener("message", (e: MessageEvent<StageMessage | undefined>) => {
		if (e.source !== frame.contentWindow || !e.data) return;
		const message = e.data;
		if (message.type === "stage:at") {
			const state = String(message.state);
			tell(state);
			history.replaceState(null, "", `${location.search}#/${encodeURI(state)}`);
		} else if (message.type === "stage:fullscreen") {
			if (document.fullscreenElement) document.exitFullscreen();
			else frame.requestFullscreen().catch(() => {});
		} else if (message.type === "stage:presenter") {
			open(
				`${root}?presenter${location.hash}`,
				"stage-presenter",
				"width=1440,height=900",
			);
		}
	});
	// 話している間に、画面を暗くさせない。窓が隠れると外れるので、戻ったときに頼み直す
	const stayAwake = () => {
		if (document.visibilityState === "visible") {
			navigator.wakeLock?.request("screen").catch(() => {});
		}
	};
	document.addEventListener("visibilitychange", stayAwake);
	stayAwake();

	frame.src = `${src}?${presenter ? "presenter" : "play"}${location.hash}`;
}
