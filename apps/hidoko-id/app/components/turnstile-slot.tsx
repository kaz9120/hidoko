import { type Ref, useEffect } from "react";
import { prepareTurnstile } from "~/lib/turnstile";

/** 人の操作かの確認が画面に出る場所。確認が要らないときは何も見えない。 */
export function TurnstileSlot({ ref }: { ref: Ref<HTMLDivElement> }) {
	useEffect(() => {
		prepareTurnstile().catch(() => {});
	}, []);
	return <div ref={ref} className="empty:hidden" />;
}
