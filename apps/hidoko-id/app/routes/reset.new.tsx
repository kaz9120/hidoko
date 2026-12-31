import { NewPasswordForm } from "~/components/new-password-form";
import { resetConfirm } from "~/lib/auth-api";
import { useCopy } from "~/lib/locale";
import { pageMeta } from "~/lib/page-meta";

export const meta = () => pageMeta((copy) => copy.setPassword.title);

export default function ResetNewRoute() {
	const copy = useCopy();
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
