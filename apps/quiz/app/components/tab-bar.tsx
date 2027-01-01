import { useInstantPress } from "app-kit";
import {
	ChartColumnIcon,
	DumbbellIcon,
	HouseIcon,
	RotateCcwIcon,
} from "lucide-react";
import type { ComponentProps } from "react";
import { Link, useNavigate } from "react-router";
import { useCopy, useLocalePath } from "~/lib/locale";

const TABS = [
	{ to: "/", label: "home", icon: HouseIcon },
	{ to: "/train", label: "practice", icon: DumbbellIcon },
	{ to: "/review", label: "review", icon: RotateCcwIcon },
	{ to: "/stats", label: "stats", icon: ChartColumnIcon },
] as const;

/** 画面下のタブ。出題中だけは出さず、解き終わった画面では、いつもの場所からホームへ戻れるようにする */
export function TabBar({ current }: { current?: string }) {
	const copy = useCopy();
	const path = useLocalePath();
	return (
		<nav
			aria-label={copy.shell.nav}
			className="fixed inset-x-0 bottom-0 z-10 bg-surface pb-[env(safe-area-inset-bottom)]"
		>
			<ul className="mx-auto flex max-w-narrow">
				{TABS.map(({ to, label, icon: Icon }) => (
					<li className="flex-1" key={to}>
						<TabLink
							aria-current={to === current ? "page" : undefined}
							className="flex h-16 flex-col items-center justify-center gap-1 text-fg-muted text-xs focus-visible:outline-2 focus-visible:outline-focus aria-[current=page]:font-semibold aria-[current=page]:text-brand"
							to={path(to)}
						>
							<Icon aria-hidden="true" className="size-5" />
							{copy.shell[label]}
						</TabLink>
					</li>
				))}
			</ul>
		</nav>
	);
}

function TabLink(props: ComponentProps<typeof Link>) {
	const navigate = useNavigate();
	const press = useInstantPress(() => navigate(props.to));
	return <Link {...props} {...press} draggable={false} prefetch="viewport" />;
}
