import { useRef } from "react";
import { Link, Navigate, useSearchParams } from "react-router";
import { MailSent } from "~/components/mail-sent";
import { TurnstileSlot } from "~/components/turnstile-slot";
import { resendVerification } from "~/lib/auth-api";
import { safeDevUrl } from "~/lib/dev-url";
import { useCopy } from "~/lib/locale";
import { pageMeta } from "~/lib/page-meta";
import { turnstileToken } from "~/lib/turnstile";

export const meta = () => pageMeta((copy) => copy.mailSent.title);

export default function VerifyEmailRoute() {
	const copy = useCopy();
	const [params, setParams] = useSearchParams();
	const turnstileRef = useRef<HTMLDivElement>(null);
	const email = params.get("email");
	if (!email) return <Navigate to="/signup" replace />;

	return (
		<MailSent
			email={email}
			text={copy.mailSent.verify}
			devUrl={safeDevUrl(params.get("dev_verify_url"), "/verify")}
			onResend={async () => {
				const res = await resendVerification({
					email,
					turnstileToken: await turnstileToken(turnstileRef.current),
				});
				if (!res.devVerifyUrl) return;
				const next = new URLSearchParams(params);
				next.set("dev_verify_url", res.devVerifyUrl);
				setParams(next, { replace: true });
			}}
		>
			<div className="mt-3">
				<TurnstileSlot ref={turnstileRef} />
			</div>
			<p className="mt-4 text-[13px]">
				<Link to="/signup" className="text-brand hover:text-brand-hover">
					{copy.mailSent.otherEmail}
				</Link>
			</p>
		</MailSent>
	);
}
