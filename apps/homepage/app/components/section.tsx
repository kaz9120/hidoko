import type { ReactNode } from "react";

type Props = {
	id: string;
	title: string;
	children: ReactNode;
	more?: ReactNode;
};

export function Section({ id, title, children, more }: Props) {
	return (
		<section
			id={id}
			className="relative scroll-mt-10 border-t border-line-subtle px-[var(--ykz-pad)] py-[clamp(64px,9vh,104px)]"
		>
			<div className="relative mx-auto max-w-[1080px]">
				<header className="mb-10 flex flex-wrap items-baseline justify-between gap-x-7 gap-y-3">
					<h2 className="m-0 text-[clamp(28px,3vw,38px)] font-semibold leading-[1.2] tracking-[-0.02em] text-fg-strong">
						{title}
					</h2>
					{more && <div className="flex gap-6">{more}</div>}
				</header>
				{children}
			</div>
		</section>
	);
}
