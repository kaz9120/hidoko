import {
	browserSupportsWebAuthnAutofill,
	WebAuthnAbortService,
} from "@simplewebauthn/browser";
import { KeyRound } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Link, PrefetchPageLinks } from "react-router";
import { AuthButton } from "~/components/auth-button";
import { AuthField, AuthInput } from "~/components/auth-input";
import { AuthPage, PageTitle } from "~/components/auth-page";
import { Divider } from "~/components/divider";
import { Embers } from "~/components/embers";
import { GoogleGIcon } from "~/components/google-g-icon";
import { TurnstileSlot } from "~/components/turnstile-slot";
import { errorText } from "~/copy";
import { ApiError, errorMessage, signin } from "~/lib/auth-api";
import { useCopy } from "~/lib/locale";
import { pageMeta } from "~/lib/page-meta";
import { usePageParams } from "~/lib/page-params";
import {
	isPasskeyCanceled,
	PasskeySignin,
	passkeyErrorMessage,
	supportsPasskeys,
} from "~/lib/passkeys";
import { useSignedIn } from "~/lib/signed-in";
import { turnstileToken } from "~/lib/turnstile";

export const meta = () => pageMeta((copy) => copy.common.login);

export default function SigninRoute() {
	const copy = useCopy();
	const params = usePageParams();
	const initialEmail = params.get("email") ?? "";
	const justVerified = params.get("verified") === "1";
	const returnTo = params.get("return_to") ?? "";
	const isReauth = params.get("reauth") === "1";
	const oauthError = params.get("oauth_error");

	const [submitting, setSubmitting] = useState(false);
	const turnstileRef = useRef<HTMLDivElement>(null);
	const [error, setError] = useState<string | null>(
		// 本人が Google の画面で取り消しただけなら、エラーを出さない。
		oauthError && oauthError !== "oauth_access_denied"
			? errorText(copy, oauthError, copy.login.googleFailed)
			: null,
	);
	const [ready, setReady] = useState(false);
	const signedIn = useSignedIn();
	const passkey = useRef(new PasskeySignin());

	const googleStartHref = returnTo
		? `/oauth/start/google?return_to=${encodeURIComponent(returnTo)}`
		: "/oauth/start/google";

	// 対応するブラウザでは、メールの入力欄の候補にパスキーを出しておく。
	useEffect(() => {
		setReady(true);
		let left = false;
		async function offer() {
			if (!(await browserSupportsWebAuthnAutofill()) || left) return;
			const response = await passkey.current.choose(true);
			if (left) return;
			setSubmitting(true);
			const res = await passkey.current.finish(response, returnTo);
			signedIn(res);
		}
		offer().catch((err) => {
			// 候補を選ぶ前の失敗は、頼んでいない操作なので知らせない。
			if (left || isPasskeyCanceled(err)) return;
			if (err instanceof ApiError && err.code !== "rate_limited") {
				setError(errorMessage(err));
			}
			setSubmitting(false);
		});
		return () => {
			left = true;
			WebAuthnAbortService.cancelCeremony();
		};
	}, [returnTo, signedIn]);

	async function onPasskey() {
		setError(null);
		setSubmitting(true);
		try {
			const response = await passkey.current.choose(false);
			const res = await passkey.current.finish(response, returnTo);
			signedIn(res);
		} catch (err) {
			setError(passkeyErrorMessage(err));
			setSubmitting(false);
		}
	}

	async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
		event.preventDefault();
		// state に写さず、送るときに読む。JavaScript が動く前に入力した分も落とさない。
		const form = new FormData(event.currentTarget);
		setError(null);
		setSubmitting(true);
		try {
			const res = await signin({
				email: String(form.get("email")),
				password: String(form.get("password")),
				turnstileToken: await turnstileToken(turnstileRef.current),
				...(returnTo ? { returnTo } : {}),
			});
			signedIn(res);
		} catch (err) {
			setError(errorMessage(err));
			setSubmitting(false);
		}
	}

	const signupHref = returnTo
		? `/signup?return_to=${encodeURIComponent(returnTo)}`
		: "/signup";

	const notice = isReauth
		? copy.errors.reauth_required
		: justVerified
			? copy.login.verified
			: null;

	return (
		<AuthPage backdrop={<Embers />}>
			{/* JavaScript が動く前に送っても、パスワードを URL に載せない */}
			<form method="post" onSubmit={onSubmit} className="flex flex-col gap-4">
				<PageTitle>{copy.common.login}</PageTitle>

				{notice ? (
					<p className="m-0 rounded-md border border-line bg-surface-overlay px-3.5 py-2.5 text-[13px] text-fg">
						{notice}
					</p>
				) : null}

				<AuthField label={copy.common.email} htmlFor="signin-email">
					<AuthInput
						id="signin-email"
						name="email"
						type="email"
						autoComplete="username webauthn"
						required
						placeholder="name@example.com"
						defaultValue={initialEmail}
					/>
				</AuthField>

				<AuthField
					label={copy.common.password}
					htmlFor="signin-password"
					error={error}
				>
					<AuthInput
						id="signin-password"
						name="password"
						type="password"
						autoComplete="current-password"
						required
						hasError={Boolean(error)}
					/>
				</AuthField>

				<TurnstileSlot ref={turnstileRef} />

				<AuthButton
					type="submit"
					variant="primary"
					size="lg"
					disabled={submitting}
					className="mt-1.5 w-full"
				>
					{copy.common.login}
				</AuthButton>
				<Link
					prefetch="viewport"
					to="/reset"
					className="self-center text-[13px] text-brand hover:text-brand-hover"
				>
					{copy.login.forgot}
				</Link>

				<Divider>{copy.common.or}</Divider>

				{/* あとから出すと、下のボタンとリンクが動いて押し間違える。使えないブラウザでだけ消す */}
				{!ready || supportsPasskeys() ? (
					<AuthButton
						type="button"
						className="w-full gap-2.5"
						disabled={submitting}
						onClick={onPasskey}
					>
						<KeyRound aria-hidden className="size-4" />
						{copy.login.passkey}
					</AuthButton>
				) : null}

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

				<Link
					prefetch="viewport"
					to={signupHref}
					className="mt-2 self-center font-medium text-[13px] text-brand hover:text-brand-hover"
				>
					{copy.common.createAccount}
				</Link>
			</form>
			{/* ログインしたら、すぐに次の画面を出す */}
			{ready && (!returnTo || returnTo.startsWith("/account")) ? (
				<PrefetchPageLinks page="/account" />
			) : null}
		</AuthPage>
	);
}
