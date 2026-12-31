import { type RefObject, useEffect } from "react";
import { prepareTurnstile, startTurnstile } from "~/lib/turnstile";

/** 人の操作かの確認が画面に出る場所。確認が要らないときは何も見えない。 */
export function TurnstileSlot({
	ref,
}: {
	ref: RefObject<HTMLDivElement | null>;
}) {
	useEffect(() => {
		prepareTurnstile().catch(() => {});
		const container = ref.current;
		const form = container?.closest("form");
		if (!container || !form) return;
		const start = () => startTurnstile(container);
		// パスワードマネージャーが埋めたときは focusin が来ないので、input も見る。
		form.addEventListener("focusin", start);
		form.addEventListener("input", start);
		return () => {
			form.removeEventListener("focusin", start);
			form.removeEventListener("input", start);
		};
	}, [ref]);
	return <div ref={ref} className="empty:hidden" />;
}
