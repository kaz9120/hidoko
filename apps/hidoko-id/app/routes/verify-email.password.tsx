// /verify-email/password — サインアップと別のブラウザで確認リンクを開いたときの画面。
// 他人が先に登録していた場合に備え、パスワードは必ずここで決め直す。

import { NewPasswordForm } from "~/components/new-password-form";
import { copy } from "~/copy";
import { verifyConfirm } from "~/lib/auth-api";
import { pageMeta } from "~/lib/page-meta";

export const meta = () => pageMeta(copy.setPassword.title);

export default function VerifyEmailPasswordRoute() {
	return (
		<NewPasswordForm
			lead={copy.setPassword.verify}
			onSubmit={async (body) => {
				const { email } = await verifyConfirm(body);
				return `/signin?${new URLSearchParams({ email, verified: "1" })}`;
			}}
			retryTo="/signup"
		/>
	);
}
