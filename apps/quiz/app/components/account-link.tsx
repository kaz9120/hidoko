import { CircleUserRoundIcon } from "lucide-react";
import { Link } from "react-router";
import { buttonVariants } from "takibi-design-system";
import { syncStore } from "~/lib/sync";

/** ログイン前は「ログイン」、ログインしたあとはアカウントの画面へのアイコン */
export function AccountLink() {
	const { owner, expired } = syncStore.use();
	return owner && !expired ? (
		<Link
			aria-label="アカウント"
			className={buttonVariants({ variant: "ghost", size: "icon" })}
			to="/account"
		>
			<CircleUserRoundIcon />
		</Link>
	) : (
		<Link
			className={buttonVariants({ variant: "ghost", size: "sm" })}
			to="/account"
		>
			ログイン
		</Link>
	);
}
