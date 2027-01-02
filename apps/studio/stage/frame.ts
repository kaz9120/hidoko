// 枠の外側のページで動くもの。枠の中とは、知らせを送り合う。中で動くのは書いた人のコード
// なので、届いたものは数と決まった言葉だけを信じる。
//
// 枠の src は、知らせを聞き逃さないように、ここで受け取る用意をしてから入れる。

import { FRAME_ID, type FrameConfig } from "./config";
import { play } from "./play";
import type { PageCommand, StageMessage } from "./runtime/page";

const byId = <T extends HTMLElement>(id: string) =>
	document.getElementById(id) as T | null;

const config: FrameConfig = JSON.parse(byId(FRAME_ID)?.textContent ?? "{}");
const frame = byId<HTMLIFrameElement>("stage") as HTMLIFrameElement;

/** キーで送れるように、枠の中を選んでおく */
const focusStage = () => frame.focus({ preventScroll: true });
frame.addEventListener("load", focusStage);

type Press = Exclude<PageCommand["type"], "page:at">;
const KEYS: Record<string, Press> = {
	ArrowRight: "page:next",
	ArrowDown: "page:next",
	PageDown: "page:next",
	" ": "page:next",
	Enter: "page:next",
	ArrowLeft: "page:previous",
	ArrowUp: "page:previous",
	PageUp: "page:previous",
	Backspace: "page:previous",
	o: "page:overview",
	g: "page:overview",
	Escape: "page:close",
};
if (config.view === "play") play(frame, config);
else shared(config);

function shared(config: Extract<FrameConfig, { view: "shared" }>) {
	const previous = byId<HTMLButtonElement>("previous");
	const next = byId<HTMLButtonElement>("next");
	const at = byId("at");
	const done = byId("done");
	const full = byId("fullscreen");

	const send = (type: Press) => frame.contentWindow?.postMessage({ type }, "*");

	let current = config.page;
	function show(page: number, total: number) {
		if (!(Number.isInteger(page) && Number.isInteger(total))) return;
		if (page < 1 || page > total) return;
		current = page;
		if (at) at.textContent = `${page} / ${total}`;
		if (done) done.style.width = `${(page / total) * 100}%`;
		if (previous) previous.disabled = page === 1;
		if (next) next.disabled = page === total;
		history.replaceState(
			null,
			"",
			page > 1 ? `${config.root}${page}/` : config.root,
		);
	}

	/** 帯を隠して、スライドだけを画面いっぱいに出す */
	const fullscreen = () => {
		if (document.fullscreenEnabled) frame.requestFullscreen().catch(() => {});
		focusStage();
	};

	const srcAt = (page: number) =>
		page > 1 ? `${config.src}${page}/` : config.src;

	/** 前に動いた版を見せているか */
	let fellBack = false;

	addEventListener("message", (e: MessageEvent<StageMessage | undefined>) => {
		if (e.source !== frame.contentWindow || !e.data) return;
		const message = e.data;
		if (message.type === "stage:page") show(message.done, message.total);
		else if (message.type === "stage:overview") {
			// 縦長の画面では枠が低いので、一覧の間だけ広げる
			document.documentElement.classList.toggle("tall", message.open === true);
		} else if (message.type === "stage:fullscreen") fullscreen();
		else if (message.type === "stage:error" && config.fallback && !fellBack) {
			// 書いている途中で動かないときは、前に動いた版を見せる
			fellBack = true;
			frame.src = `${srcAt(current)}?last`;
		}
	});

	const press = (id: string, run: () => void) =>
		byId(id)?.addEventListener("click", run);
	press("previous", () => send("page:previous"));
	press("next", () => send("page:next"));
	press("overview", () => {
		send("page:overview");
		focusStage();
	});
	press("fullscreen", fullscreen);
	if (full) full.hidden = !document.fullscreenEnabled;

	const copy = byId<HTMLButtonElement>("copy");
	const copied = byId("copied");
	let timer: ReturnType<typeof setTimeout> | undefined;
	function markCopied(on: boolean) {
		document.documentElement.classList.toggle("copied", on);
		if (copied) copied.textContent = on ? (copied.dataset.text ?? "") : "";
	}
	copy?.addEventListener("click", async () => {
		// 押したあとに取りに行くので、中身は Promise のまま渡す（待ってから書くと Safari が断る）
		const body = fetch(copy.dataset.url ?? "").then((res) => {
			if (!res.ok) throw new Error(String(res.status));
			return res.blob();
		});
		await navigator.clipboard.write([
			new ClipboardItem({
				"text/plain": body.then((b) => new Blob([b], { type: "text/plain" })),
			}),
		]);
		markCopied(true);
		clearTimeout(timer);
		timer = setTimeout(() => markCopied(false), 2000);
	});

	window.addEventListener("keydown", (e) => {
		if (e.metaKey || e.ctrlKey || e.altKey) return;
		const onControl = (e.target as Element).closest("button, a");
		if (onControl && (e.key === "Enter" || e.key === " ")) return;
		if (e.key === "f") fullscreen();
		const command = KEYS[e.key];
		if (!command) return;
		e.preventDefault();
		send(command);
	});

	frame.src = srcAt(current);
}
