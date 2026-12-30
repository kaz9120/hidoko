// /verify-email/password — サインアップと別のブラウザで確認リンクを開いたときの画面。
// 他人が先に登録していた場合に備え、パスワードは必ずここで決め直す。

import { NewPasswordForm } from "~/components/new-password-form";
import { verifyConfirm } from "~/lib/auth-api";

export function meta() {
	return [
		{ title: "パスワードを決める｜アカウント" },
		{ name: "robots", content: "noindex,nofollow" },
	];
}

export default function VerifyEmailPasswordRoute() {
	return (
		<NewPasswordForm
			mark="メール確認"
			title="パスワードを決める"
			description="作成したときと別のブラウザで開いたので、ここでパスワードを決めて確認を終える"
			submitLabel="確認を終える"
			onSubmit={async (body) => {
				const { email } = await verifyConfirm(body);
				return `/signin?${new URLSearchParams({ email, verified: "1" })}`;
			}}
			retry={{ label: "アカウントを作り直す", to: "/signup" }}
		/>
	);
}
