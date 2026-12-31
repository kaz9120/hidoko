import { useRef, useState } from "react";
import { useNavigate } from "react-router";
import { AuthButton } from "~/components/auth-button";
import { AuthField, AuthInput } from "~/components/auth-input";
import { AuthPage, Lead, PageTitle } from "~/components/auth-page";
import { BackToLogin } from "~/components/back-to-login";
import { TurnstileSlot } from "~/components/turnstile-slot";
import { errorMessage, resetRequest } from "~/lib/auth-api";
import { useCopy } from "~/lib/locale";
import { pageMeta } from "~/lib/page-meta";
import { turnstileToken } from "~/lib/turnstile";

export const meta = () => pageMeta((copy) => copy.reset.title);

export default function ResetRoute() {
	const copy = useCopy();
	const navigate = useNavigate();
	const [email, setEmail] = useState("");
	const [submitting, setSubmitting] = useState(false);
	const turnstileRef = useRef<HTMLDivElement>(null);
	const [error, setError] = useState<string | null>(null);

	async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
		event.preventDefault();
		setError(null);
		setSubmitting(true);
		try {
			const res = await resetRequest({
				email,
				turnstileToken: await turnstileToken(turnstileRef.current),
			});
			const next = new URLSearchParams({ email: res.email });
			if (res.devResetUrl) next.set("dev_reset_url", res.devResetUrl);
			navigate(`/reset/sent?${next.toString()}`);
		} catch (err) {
			setError(errorMessage(err));
			setSubmitting(false);
		}
	}

	return (
		<AuthPage>
			<PageTitle>{copy.reset.title}</PageTitle>
			<Lead>{copy.reset.lead}</Lead>

			<form onSubmit={onSubmit} className="mt-6 flex flex-col gap-4">
				<AuthField
					label={copy.common.email}
					htmlFor="reset-email"
					error={error}
				>
					<AuthInput
						id="reset-email"
						name="email"
						type="email"
						autoComplete="username"
						required
						placeholder="name@example.com"
						hasError={Boolean(error)}
						value={email}
						onChange={(e) => setEmail(e.target.value)}
					/>
				</AuthField>

				<TurnstileSlot ref={turnstileRef} />

				<AuthButton
					type="submit"
					variant="primary"
					size="lg"
					disabled={submitting || !email.includes("@")}
					className="mt-1.5 w-full"
				>
					{copy.common.send}
				</AuthButton>
			</form>

			<BackToLogin />
		</AuthPage>
	);
}
