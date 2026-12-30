import { NewPasswordForm } from "~/components/new-password-form";
import { resetConfirm } from "~/lib/auth-api";

export function meta() {
	return [
		{ title: "新しいパスワード｜パスワード再設定" },
		{ name: "robots", content: "noindex,nofollow" },
	];
}

export default function ResetNewRoute() {
	return (
		<NewPasswordForm
			mark="新しいパスワード"
			title="パスワードを更新する"
			description="更新すると、他端末からはサインアウトされる"
			submitLabel="パスワードを更新"
			onSubmit={async (body) => {
				await resetConfirm(body);
				return "/reset/done";
			}}
			retry={{ label: "もう一度リンクを送る", to: "/reset" }}
		/>
	);
}
