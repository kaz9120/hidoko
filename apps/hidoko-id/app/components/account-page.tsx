import type { ReactNode } from "react";

interface AccountPageProps {
	title: string;
	lead?: string;
	/** 見出しの右に置く操作 */
	action?: ReactNode;
	/** 本文の上に出すエラー */
	error?: string | null;
	children: ReactNode;
}

/** /account の各ページの、見出しと本文の並べ方。 */
export function AccountPage({
	title,
	lead,
	action,
	error,
	children,
}: AccountPageProps) {
	return (
		<section className="flex flex-col gap-6">
			<header className="flex flex-wrap items-center justify-between gap-x-4 gap-y-3">
				<h1 className="m-0 font-medium text-[22px] text-fg-strong">{title}</h1>
				{action}
				{lead ? (
					<p className="m-0 w-full text-[13px] text-fg-muted leading-[1.7]">
						{lead}
					</p>
				) : null}
			</header>
			{error ? (
				<p role="alert" className="m-0 text-[12px] text-danger">
					{error}
				</p>
			) : null}
			{children}
		</section>
	);
}

/** 読み込み中や、一覧が空のときの 1 行。 */
export function Note({ children }: { children: ReactNode }) {
	return <p className="m-0 text-[13px] text-fg-subtle">{children}</p>;
}
