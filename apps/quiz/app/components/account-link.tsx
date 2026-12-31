import { CircleUserRoundIcon } from "lucide-react";
import { Link } from "react-router";
import { buttonVariants } from "takibi-design-system";
import { useCopy, useLocalePath } from "~/lib/locale";
import { syncStore } from "~/lib/sync";

/** アカウントの画面へのアイコン。ログインが切れたときだけ、気づけるように言葉で出す */
export function AccountLink() {
	const { shell } = useCopy();
	const path = useLocalePath();
	const { owner, expired } = syncStore.use();
	return !expired ? (
		<Link
			aria-label={owner ? shell.account : shell.login}
			className={buttonVariants({ variant: "ghost", size: "icon" })}
			prefetch="viewport"
			to={path("/account")}
		>
			<CircleUserRoundIcon />
		</Link>
	) : (
		<Link
			className={buttonVariants({ variant: "ghost", size: "sm" })}
			prefetch="viewport"
			to={path("/account")}
		>
			{shell.login}
		</Link>
	);
}
