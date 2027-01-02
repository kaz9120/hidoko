import { useEffect, useState } from "react";
import { useLocation, useNavigate } from "react-router";
import { toast } from "takibi-design-system";
import { useCopy } from "~/lib/locale";
import { connect } from "~/lib/sync";

/**
 * 開いたときにログインを確かめ、ログインから戻ってきたら結果を知らせる。確かめている間は true。
 * `onlyOnReturn` なら、ログインから戻ってきたときだけ確かめる。
 */
export function useConnect({ onlyOnReturn = false } = {}): boolean {
	const { account: text } = useCopy();
	const [connecting, setConnecting] = useState(true);
	const { hash, pathname, search } = useLocation();
	const navigate = useNavigate();
	// biome-ignore lint/correctness/useExhaustiveDependencies: 開いたときに 1 回だけ確かめる
	useEffect(() => {
		const result = hash.slice(1);
		const returned = result === "logged-in" || result === "login-failed";
		if (onlyOnReturn && !returned) return;
		// 静的な HTML で開くと末尾に / が付き、アプリの中で移ると付かない
		const here = pathname.replace(/(.)\/$/, "$1") + search;
		if (returned) navigate(here, { replace: true });
		if (result === "login-failed") {
			toast.add({
				title: text.loginFailed,
				// 「ログインする」というボタンがあるのは、アカウントの画面だけ
				description: onlyOnReturn ? undefined : text.loginFailedHint,
			});
		}
		connect()
			.then((account) => {
				if (account && result === "logged-in") {
					toast.add({ title: text.loggedIn });
				}
			})
			.catch(() => {
				toast.add({
					title: text.checkFailed,
					description: text.checkFailedHint,
				});
			})
			.finally(() => setConnecting(false));
	}, []);
	return connecting;
}
