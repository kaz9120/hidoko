// 画面の HTML と部品を端末に置き、次からは通信を待たずに開く。
// VERSION と PAGES と ASSETS は、ビルドのあとに react-router.config.ts が先頭に書き足す。
/* global VERSION, PAGES, ASSETS */

const PREFIX = "quiz-";
const NAME = PREFIX + VERSION;

self.addEventListener("install", (event) => {
	event.waitUntil(
		(async () => {
			const cache = await caches.open(NAME);
			await Promise.all([
				// HTML の名前は版が替わっても同じなので、必ずサーバーから受け取る
				cache.addAll(PAGES.map((url) => new Request(url, { cache: "reload" }))),
				// 部品の名前には中身のハッシュが入るので、ブラウザが持っていればそれを使う
				cache.addAll(ASSETS),
			]);
		})(),
	);
});

self.addEventListener("activate", (event) => {
	event.waitUntil(
		(async () => {
			const names = (await caches.keys()).filter((n) => n.startsWith(PREFIX));
			// 開いたままの前の版の画面が、まだ読んでいない部品を使えるように、1 つ前は残す
			const old = names.filter((n) => n !== NAME).slice(0, -1);
			await Promise.all(old.map((n) => caches.delete(n)));
		})(),
	);
});

self.addEventListener("message", (event) => {
	if (event.data === "activate") self.skipWaiting();
});

self.addEventListener("fetch", (event) => {
	const { request } = event;
	const url = new URL(request.url);
	if (request.method !== "GET" || url.origin !== location.origin) return;
	if (request.mode === "navigate") {
		const page = url.pathname.replace(/\/?$/, "/");
		if (PAGES.includes(page)) event.respondWith(fromCache(NAME, page, request));
	} else if (url.pathname.startsWith("/assets/")) {
		event.respondWith(fromCache(undefined, request, request));
	}
});

/** 端末になければ通信する。cacheName を省くと、残してある前の版からも探す */
async function fromCache(cacheName, key, request) {
	const cached = await caches.match(key, { cacheName, ignoreVary: true });
	return cached ?? fetch(request);
}
