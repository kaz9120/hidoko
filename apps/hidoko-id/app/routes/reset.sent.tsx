import { Navigate, useSearchParams } from "react-router";
import { MailSent } from "~/components/mail-sent";
import { resetRequest } from "~/lib/auth-api";
import { safeDevUrl } from "~/lib/dev-url";
import { useCopy } from "~/lib/locale";
import { pageMeta } from "~/lib/page-meta";

export const meta = () => pageMeta((copy) => copy.mailSent.title);

export default function ResetSentRoute() {
	const copy = useCopy();
	const [params, setParams] = useSearchParams();
	const email = params.get("email");
	if (!email) return <Navigate to="/reset" replace />;

	return (
		<MailSent
			email={email}
			text={copy.mailSent.reset}
			devUrl={safeDevUrl(params.get("dev_reset_url"), "/reset/new")}
			onResend={async () => {
				const res = await resetRequest({ email });
				if (!res.devResetUrl) return;
				const next = new URLSearchParams(params);
				next.set("dev_reset_url", res.devResetUrl);
				setParams(next, { replace: true });
			}}
		/>
	);
}
