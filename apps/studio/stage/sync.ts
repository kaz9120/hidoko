/** 同じスライドを開いている窓どうしで、見ている状態（scene/step）をそろえる */
export function syncWindows(name: string, onMove: (state: string) => void) {
	const channel = new BroadcastChannel(`stage:${name}`);
	/** ほかの窓に合わせて動いた先。送り返すと、速く送ったときに戻ってしまう */
	let received: string | null = null;
	channel.onmessage = (e: MessageEvent<string>) => {
		received = e.data;
		onMove(e.data);
	};
	return {
		tell(state: string) {
			if (state !== received) channel.postMessage(state);
			received = null;
		},
		close: () => channel.close(),
	};
}
