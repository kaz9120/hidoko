import { Flame } from "lucide-react";
import { useEffect, useState } from "react";
import { useSearchParams } from "react-router";
import { AuthPage, Lead, PageTitle } from "~/components/auth-page";
import { BackToLogin } from "~/components/back-to-login";
import { useCopy } from "~/lib/locale";
import { pageMeta } from "~/lib/page-meta";
import { extractHost, isLikelyValidReturnTo } from "~/lib/return-to";

export const meta = () => pageMeta();

export default function OAuthReturnRoute() {
	const copy = useCopy();
	const [params] = useSearchParams();
	const next = params.get("next") ?? params.get("return_to") ?? "";
	const valid = isLikelyValidReturnTo(next);

	const [tickedOnce, setTickedOnce] = useState(false);
	useEffect(() => {
		// 着地アニメーションを 600ms だけ見せてから飛ばす。
		if (!valid) return;
		const id = window.setTimeout(() => {
			setTickedOnce(true);
			window.location.replace(next);
		}, 600);
		return () => window.clearTimeout(id);
	}, [next, valid]);

	if (!valid) {
		return (
			<AuthPage className="text-center">
				<PageTitle>{copy.returning.blocked}</PageTitle>
				<Lead>{copy.returning.blockedReason}</Lead>
				<BackToLogin />
			</AuthPage>
		);
	}

	return (
		<AuthPage className="text-center">
			<div className="relative mx-auto mb-5 size-14">
				<div className="absolute inset-0 rounded-full border-2 border-line" />
				<div className="hidoko-id-spin absolute inset-0 rounded-full border-2 border-transparent border-t-brand border-r-brand" />
				<div className="absolute inset-0 grid place-items-center">
					<Flame aria-hidden className="hidoko-id-pulse size-5 text-brand" />
				</div>
			</div>
			<PageTitle>{copy.returning.title}</PageTitle>
			<p className="mt-2 mb-0 font-mono text-[12px] text-fg-subtle">
				{extractHost(next)}
			</p>
			{tickedOnce ? (
				<p className="mt-6 text-[13px]">
					<a
						href={next}
						className="font-medium text-brand hover:text-brand-hover"
					>
						{copy.returning.manual}
					</a>
				</p>
			) : null}
		</AuthPage>
	);
}
