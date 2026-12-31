import { prefersLessData } from "./preload";

/**
 * 画面の部品を端末に置き、次からは通信を待たずに開けるようにする（service-worker.js）。
 *
 * 新しい版は裏で受け取り、画面が隠れたときか、開いてから何も触っていないうちに入れ替える。
 * 解いている途中の問題と成績は localStorage にあるので、開き直しても続きから始まる。
 */
export function startOffline() {
	if (!import.meta.env.PROD || !("serviceWorker" in navigator)) return;
	if (prefersLessData()) return;
	const { serviceWorker } = navigator;
	/** 初めて置いたときは、開いている画面がすでに最新なので開き直さない */
	const isUpdate = serviceWorker.controller !== null;
	let replaced = false;

	const isUnused = () =>
		document.hidden ||
		(navigator.userActivation?.hasBeenActive === false && scrollY === 0);
	const update = async () => {
		if (!isUnused()) return;
		if (replaced) return location.reload();
		const registration = await serviceWorker.getRegistration();
		registration?.waiting?.postMessage("activate");
	};

	serviceWorker.addEventListener("controllerchange", () => {
		if (!isUpdate) return;
		replaced = true;
		update();
	});
	document.addEventListener("visibilitychange", update);
	serviceWorker
		.register("/sw.js")
		.then((registration) => {
			const watch = (worker: ServiceWorker | null) =>
				worker?.addEventListener("statechange", () => {
					if (isUpdate && worker.state === "installed") update();
				});
			watch(registration.installing);
			registration.addEventListener("updatefound", () =>
				watch(registration.installing),
			);
			if (isUpdate) update();
		})
		.catch(() => {});
}
