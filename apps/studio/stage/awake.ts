/** 話している間に、画面を暗くさせない。返す関数でやめる */
export function keepAwake(): () => void {
	let lock: WakeLockSentinel | undefined;
	let done = false;
	// 窓が隠れると外れるので、戻ったときに頼み直す
	const ask = async () => {
		if (document.visibilityState !== "visible") return;
		lock = await navigator.wakeLock?.request("screen").catch(() => undefined);
		if (done) lock?.release();
	};
	document.addEventListener("visibilitychange", ask);
	ask();
	return () => {
		done = true;
		document.removeEventListener("visibilitychange", ask);
		lock?.release();
	};
}
