import { CircleUserRoundIcon } from "lucide-react";
import { Link } from "react-router";
import { buttonVariants } from "takibi-design-system";
import { useCopy, useLocalePath } from "~/lib/locale";
import { syncStore } from "~/lib/sync";

/** ログイン前は「ログイン」、ログインしたあとはアカウントの画面へのアイコン */
export function AccountLink() {
	const { shell } = useCopy();
	const path = useLocalePath();
	const { owner, expired } = syncStore.use();
	return owner && !expired ? (
		<Link
			aria-label={shell.account}
			className={buttonVariants({ variant: "ghost", size: "icon" })}
			to={path("/account")}
		>
			<CircleUserRoundIcon />
		</Link>
	) : (
		<Link
			className={buttonVariants({ variant: "ghost", size: "sm" })}
			to={path("/account")}
		>
			{shell.login}
		</Link>
	);
}
