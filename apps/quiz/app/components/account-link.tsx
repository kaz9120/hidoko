import { CircleUserRoundIcon } from "lucide-react";
import { Link, useLocation } from "react-router";
import { buttonVariants } from "takibi-design-system";
import { NamedIcon } from "~/components/named-icon";
import { useCopy, useLocale, useLocalePath } from "~/lib/locale";
import { syncStore } from "~/lib/sync";

/** アカウントの画面へのアイコン。ログインが切れたら言葉で出し、押すとログインして今の画面に戻る */
export function AccountLink() {
	const { shell } = useCopy();
	const path = useLocalePath();
	const lang = useLocale();
	const { pathname, search } = useLocation();
	const { owner, expired } = syncStore.use();
	return !expired ? (
		<NamedIcon label={owner ? shell.account : shell.login}>
			<Link
				className={buttonVariants({ variant: "ghost", size: "icon" })}
				prefetch="viewport"
				to={path("/account")}
			>
				<CircleUserRoundIcon />
			</Link>
		</NamedIcon>
	) : (
		<a
			className={buttonVariants({ variant: "ghost", size: "sm" })}
			href={`/auth/login?${new URLSearchParams({ lang, return_to: pathname + search })}`}
		>
			{shell.login}
		</a>
	);
}
