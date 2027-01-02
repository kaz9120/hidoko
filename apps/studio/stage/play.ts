// 書きかけの再生と発表者ビューの、枠の外。枠の中は別のサイトとして扱われ、ほかの窓と話せない
// ので、同じスライドを開いた窓どうしの同期と、URL、全画面、発表者ビューの窓はこちらが受け持つ。

import { keepAwake } from "./awake";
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
			// ほかの窓に合わせて動いた分を送り返すと、速く送ったときに、前の所へ引き戻してしまう
			if (!message.led) tell(state);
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
	keepAwake();

	frame.src = `${src}?${presenter ? "presenter" : "play"}${location.hash}`;
}
