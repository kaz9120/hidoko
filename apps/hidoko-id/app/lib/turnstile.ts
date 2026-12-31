// Cloudflare Turnstile。送信の直前に、人の操作だと示すトークンをもらう。
// サーバーがサイトキーを返さなければ何もしない。

const SCRIPT_URL =
	"https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";

interface TurnstileApi {
	render(
		container: HTMLElement,
		options: Record<string, unknown>,
	): string | undefined;
	remove(widgetId: string): void;
}

declare global {
	interface Window {
		turnstile?: TurnstileApi;
	}
}

let loading: Promise<{ api: TurnstileApi; sitekey: string } | null> | undefined;

async function load() {
	const res = await fetch("/api/config");
	if (!res.ok) throw new Error(`HTTP ${res.status}`);
	const { turnstileSiteKey: sitekey } = (await res.json()) as {
		turnstileSiteKey: string | null;
	};
	if (!sitekey) return null;
	await new Promise((resolve, reject) => {
		const el = document.createElement("script");
		el.src = SCRIPT_URL;
		el.onload = resolve;
		el.onerror = reject;
		document.head.appendChild(el);
	});
	if (!window.turnstile) throw new Error("turnstile is not available");
	return { api: window.turnstile, sitekey };
}

/** 送信のときに待たせないよう、画面を開いたら呼んでおく。 */
export function prepareTurnstile() {
	loading ??= load().catch((err) => {
		// 次に呼ばれたときにやり直す。
		loading = undefined;
		throw err;
	});
	loading.catch(() => {});
	return loading;
}

// トークンの期限（5 分）より少し短くする。
const TOKEN_MAX_AGE_MS = 4 * 60 * 1000;

type Token = { value: string | undefined; at: number };

// 入力のあいだに取っておくトークン。1 度しか使えないので、使うときに取り除く。
const early = new WeakMap<HTMLElement, Promise<Token>>();

/** 確認には数秒かかることがあるので、フォームに触れたら始めておく。 */
export function startTurnstile(container: HTMLElement) {
	if (!early.has(container)) early.set(container, requestToken(container));
}

/**
 * トークンをもらう。操作が要るときだけ、`container` にチェックボックスが出る。
 * もらえなければ undefined を返し、通すかどうかはサーバーに任せる。
 */
export async function turnstileToken(
	container: HTMLElement | null,
): Promise<string | undefined> {
	if (!container) return undefined;
	const ready = await takeToken(container);
	if (ready.value && Date.now() - ready.at < TOKEN_MAX_AGE_MS) {
		return ready.value;
	}
	return (await takeToken(container)).value;
}

async function takeToken(container: HTMLElement): Promise<Token> {
	startTurnstile(container);
	const token = await early.get(container);
	early.delete(container);
	return token ?? { value: undefined, at: 0 };
}

async function requestToken(container: HTMLElement): Promise<Token> {
	const ready = await prepareTurnstile().catch(() => null);
	if (!ready) return { value: undefined, at: 0 };
	const { api, sitekey } = ready;
	let widgetId: string | undefined;
	try {
		const value = await new Promise<string | undefined>((resolve) => {
			widgetId = api.render(container, {
				sitekey,
				appearance: "interaction-only",
				size: "flexible",
				language: "ja",
				callback: resolve,
				"error-callback": () => {
					resolve(undefined);
					return true;
				},
				"timeout-callback": () => resolve(undefined),
				"unsupported-callback": () => resolve(undefined),
			});
			if (!widgetId) resolve(undefined);
		});
		return { value, at: Date.now() };
	} finally {
		if (widgetId) api.remove(widgetId);
	}
}
