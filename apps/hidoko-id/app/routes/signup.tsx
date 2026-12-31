import { Fill } from "app-kit/copy";
import { useRef, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router";
import { Checkbox } from "takibi-design-system";
import { AuthButton } from "~/components/auth-button";
import { AuthField, AuthInput } from "~/components/auth-input";
import { AuthPage, PageTitle } from "~/components/auth-page";
import { Divider } from "~/components/divider";
import { GoogleGIcon } from "~/components/google-g-icon";
import { TurnstileSlot } from "~/components/turnstile-slot";
import { errorMessage, signup } from "~/lib/auth-api";
import { useCopy } from "~/lib/locale";
import { pageMeta } from "~/lib/page-meta";
import {
	isAcceptablePassword,
	PASSWORD_MAX,
	PASSWORD_MIN,
} from "~/lib/password";
import { turnstileToken } from "~/lib/turnstile";

export const meta = () => pageMeta((copy) => copy.common.createAccount);

export default function SignupRoute() {
	const copy = useCopy();
	const navigate = useNavigate();
	const [params] = useSearchParams();
	const returnTo = params.get("return_to") ?? "";

	const [email, setEmail] = useState("");
	const [password, setPassword] = useState("");
	const [terms, setTerms] = useState(false);
	const [submitting, setSubmitting] = useState(false);
	const turnstileRef = useRef<HTMLDivElement>(null);
	const [error, setError] = useState<string | null>(
		params.get("expired") === "1" ? copy.errors.token_expired : null,
	);

	const googleStartHref = returnTo
		? `/oauth/start/google?return_to=${encodeURIComponent(returnTo)}`
		: "/oauth/start/google";

	const canSubmit =
		!submitting &&
		email.includes("@") &&
		isAcceptablePassword(password) &&
		terms;

	async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
		event.preventDefault();
		setError(null);
		setSubmitting(true);
		try {
			const res = await signup({
				email,
				password,
				termsAccepted: terms,
				turnstileToken: await turnstileToken(turnstileRef.current),
			});
			const next = new URLSearchParams({ email: res.email });
			if (returnTo) next.set("return_to", returnTo);
			if (res.devVerifyUrl) next.set("dev_verify_url", res.devVerifyUrl);
			navigate(`/verify-email?${next.toString()}`);
		} catch (err) {
			setError(errorMessage(err));
			setSubmitting(false);
		}
	}

	const signinHref = returnTo
		? `/signin?return_to=${encodeURIComponent(returnTo)}`
		: "/signin";

	return (
		<AuthPage>
			<form onSubmit={onSubmit} className="flex flex-col gap-4">
				<PageTitle>{copy.common.createAccount}</PageTitle>

				<AuthButton
					type="button"
					className="w-full gap-2.5"
					onClick={() => {
						window.location.href = googleStartHref;
					}}
				>
					<GoogleGIcon />
					{copy.common.google}
				</AuthButton>

				<Divider>{copy.common.or}</Divider>

				<AuthField
					label={copy.common.email}
					htmlFor="signup-email"
					error={error}
				>
					<AuthInput
						id="signup-email"
						name="email"
						type="email"
						autoComplete="email"
						required
						placeholder="name@example.com"
						hasError={Boolean(error)}
						value={email}
						onChange={(e) => setEmail(e.target.value)}
					/>
				</AuthField>

				<AuthField
					label={copy.common.password}
					htmlFor="signup-password"
					hint={copy.common.passwordRule}
				>
					<AuthInput
						id="signup-password"
						name="password"
						type="password"
						autoComplete="new-password"
						required
						minLength={PASSWORD_MIN}
						maxLength={PASSWORD_MAX}
						value={password}
						onChange={(e) => setPassword(e.target.value)}
					/>
				</AuthField>

				<label
					htmlFor="signup-terms"
					className="mt-1 flex items-start gap-2.5 text-[13px] text-fg-muted"
				>
					<Checkbox
						id="signup-terms"
						required
						checked={terms}
						onCheckedChange={(checked) => setTerms(checked)}
						className="mt-0.5"
					/>
					<span>
						<Fill
							text={copy.signup.agree}
							values={{
								terms: <LegalLink to="/terms">{copy.signup.terms}</LegalLink>,
								privacy: (
									<LegalLink to="/privacy">{copy.signup.privacy}</LegalLink>
								),
							}}
						/>
					</span>
				</label>

				<TurnstileSlot ref={turnstileRef} />

				<AuthButton
					type="submit"
					variant="primary"
					size="lg"
					disabled={!canSubmit}
					className="mt-2"
				>
					{copy.common.createAccount}
				</AuthButton>

				<Link
					to={signinHref}
					className="mt-2 self-center font-medium text-[13px] text-brand hover:text-brand-hover"
				>
					{copy.common.login}
				</Link>
			</form>
		</AuthPage>
	);
}

function LegalLink({ to, children }: { to: string; children: string }) {
	return (
		<Link to={to} className="font-medium text-brand hover:text-brand-hover">
			{children}
		</Link>
	);
}
