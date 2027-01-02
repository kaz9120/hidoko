// 作品の画面の上の帯。一覧に戻るボタン、題、見せ方の切り替え、操作を 1 段に並べる。

import { ArrowLeft } from "lucide-react";
import type { ReactNode } from "react";
import { Link } from "react-router";
import { buttonVariants } from "takibi-design-system";
import { Tip } from "./tip";

interface WorkBarProps {
	back: { to: string; label: string };
	title?: ReactNode;
	/** 幅が足りないときは、下の段に送る */
	views?: ReactNode;
	children: ReactNode;
}

export const WorkBar = ({ back, title, views, children }: WorkBarProps) => (
	<header className="sticky top-0 z-20 flex min-h-14 flex-wrap items-center gap-x-2 border-line-subtle border-b bg-surface px-2 py-2 md:h-14 md:flex-nowrap md:gap-x-3 md:px-4 md:py-0">
		<Tip label={back.label}>
			<Link
				aria-label={back.label}
				className={buttonVariants({ variant: "ghost", size: "icon" })}
				prefetch="viewport"
				to={back.to}
			>
				<ArrowLeft aria-hidden />
			</Link>
		</Tip>
		<div className="min-w-0 flex-1">{title}</div>
		{views && (
			<div className="order-last w-full overflow-x-auto pt-2 md:order-none md:w-auto md:pt-0">
				{views}
			</div>
		)}
		<div className="flex shrink-0 items-center gap-1.5">{children}</div>
	</header>
);
