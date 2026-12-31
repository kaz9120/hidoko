import { NewPasswordForm } from "~/components/new-password-form";
import { copy } from "~/copy";
import { resetConfirm } from "~/lib/auth-api";
import { pageMeta } from "~/lib/page-meta";

export const meta = () => pageMeta(copy.setPassword.title);

export default function ResetNewRoute() {
	return (
		<NewPasswordForm
			lead={copy.setPassword.reset}
			onSubmit={async (body) => {
				await resetConfirm(body);
				return "/reset/done";
			}}
			retryTo="/reset"
		/>
	);
}
