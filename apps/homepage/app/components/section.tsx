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
			className="relative border-t border-line-subtle px-[var(--ykz-pad)] py-[clamp(72px,9vh,112px)]"
		>
			<div className="relative mx-auto max-w-[1080px]">
				{/* 載せるものがまだなければ、見出しと外へのリンクだけになる */}
				<header className="mb-12 flex flex-wrap items-baseline justify-between gap-x-7 gap-y-3 last:mb-0">
					<h2 className="m-0 text-[clamp(28px,3vw,38px)] font-semibold leading-[1.2] tracking-[-0.02em] text-fg-strong">
						{title}
					</h2>
					{more && <div className="flex gap-7">{more}</div>}
				</header>
				{children}
			</div>
		</section>
	);
}
