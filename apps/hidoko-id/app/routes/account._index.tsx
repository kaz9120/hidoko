// /account のデフォルト画面（プロフィール）。編集は /account/profile。

import { Link, useOutletContext } from "react-router";
import { AccountPage } from "~/components/account-page";
import { useCopy } from "~/lib/locale";
import { pageMeta } from "~/lib/page-meta";
import type { AccountContext } from "./account";

export const meta = () => pageMeta((copy) => copy.account.nav.profile);

export default function AccountProfileRoute() {
	const copy = useCopy();
	const text = copy.account.profile;
	const { user } = useOutletContext<AccountContext>();

	return (
		<AccountPage
			title={copy.account.nav.profile}
			action={
				<Link
					to="/account/profile"
					className="font-medium text-[13px] text-brand hover:text-brand-hover"
				>
					{text.edit}
				</Link>
			}
		>
			<dl className="m-0 grid grid-cols-[auto_minmax(0,1fr)] gap-x-6 gap-y-3 text-[14px]">
				<dt className="text-fg-muted">{text.displayName}</dt>
				<dd className="m-0 text-fg-strong">
					{user.displayName ?? (
						<span className="text-fg-subtle">{text.unset}</span>
					)}
				</dd>
				<dt className="text-fg-muted">{copy.common.email}</dt>
				<dd className="m-0 break-all text-fg-strong">{user.email}</dd>
			</dl>
		</AccountPage>
	);
}
