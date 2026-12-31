import { useState } from "react";
import { useNavigate, useSearchParams } from "react-router";
import { AuthButton } from "~/components/auth-button";
import { AuthPage, Lead, PageTitle } from "~/components/auth-page";
import {
	NewPasswordFields,
	useNewPassword,
} from "~/components/new-password-fields";
import { ApiError, errorMessage } from "~/lib/auth-api";
import { useCopy } from "~/lib/locale";

interface NewPasswordFormProps {
	lead: string;
	/** メール内リンクのトークンと新しいパスワードを送り、次に開くパスを返す。 */
	onSubmit: (body: { token: string; password: string }) => Promise<string>;
	/** リンクが失効していたときに、やり直す画面。 */
	retryTo: string;
}

/** メール内リンク（`?token=`）から開き、パスワードを決める画面。 */
export function NewPasswordForm({
	lead,
	onSubmit,
	retryTo,
}: NewPasswordFormProps) {
	const copy = useCopy();
	const navigate = useNavigate();
	const [params] = useSearchParams();
	const token = params.get("token") ?? "";

	const fields = useNewPassword();
	const [submitting, setSubmitting] = useState(false);
	const [error, setError] = useState<string | null>(null);
	const [expired, setExpired] = useState(false);

	async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
		event.preventDefault();
		if (!fields.password) return;
		setError(null);
		setSubmitting(true);
		try {
			navigate(await onSubmit({ token, password: fields.password }));
		} catch (err) {
			if (err instanceof ApiError && err.code === "token_expired") {
				setExpired(true);
			} else {
				setError(errorMessage(err));
			}
			setSubmitting(false);
		}
	}

	if (!token || expired) {
		return (
			<AuthPage className="text-center">
				<PageTitle>{copy.setPassword.linkDead}</PageTitle>
				<Lead>{copy.setPassword.linkDeadReason}</Lead>
				<AuthButton
					type="button"
					variant="primary"
					size="lg"
					className="mt-6"
					onClick={() => navigate(retryTo)}
				>
					{copy.setPassword.retry}
				</AuthButton>
			</AuthPage>
		);
	}

	return (
		<AuthPage>
			<PageTitle>{copy.setPassword.title}</PageTitle>
			<Lead>{lead}</Lead>
			<form onSubmit={handleSubmit} className="mt-6 flex flex-col gap-4">
				<NewPasswordFields state={fields} error={error} />
				<AuthButton
					type="submit"
					variant="primary"
					size="lg"
					disabled={submitting || !fields.password}
					className="mt-1.5 w-full"
				>
					{copy.setPassword.submit}
				</AuthButton>
			</form>
		</AuthPage>
	);
}
