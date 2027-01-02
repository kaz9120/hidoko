// どの画面からでも、作品やほかの画面へ移る窓。⌘K で開く。

import {
	FileText,
	HardDrive,
	type LucideIcon,
	NotebookPen,
	Palette,
	Plug,
	Presentation,
} from "lucide-react";
import { useEffect, useState } from "react";
import { useNavigate, useOutletContext } from "react-router";
import {
	Command,
	CommandDialog,
	CommandEmpty,
	CommandInput,
	CommandItem,
	CommandList,
} from "takibi-design-system";
import {
	preload,
	THEMES,
	type ThemeItem,
	useResource,
	WORKS,
	type WorkItem,
} from "~/lib/api";
import { useCopy } from "~/lib/locale";

export interface ShellContext {
	openSearch: () => void;
}
export const useShell = () => useOutletContext<ShellContext>();

interface Item {
	to: string;
	label: string;
	icon: LucideIcon;
}

/** 何も打っていないときに出す、最近の作品の数 */
const RECENT = 6;

/** 打ち終わるのを待ってから探す */
function useSettled(text: string) {
	const [settled, setSettled] = useState(text);
	useEffect(() => {
		const timer = setTimeout(() => setSettled(text), 200);
		return () => clearTimeout(timer);
	}, [text]);
	return settled;
}

const workItem = ({ id, kind, title }: WorkItem): Item => ({
	to: `/works/${id}`,
	label: title,
	icon: kind === "talk" ? Presentation : FileText,
});

export function SearchDialog({
	open,
	onClose,
}: {
	open: boolean;
	onClose: () => void;
}) {
	const { works: text } = useCopy();
	return (
		<CommandDialog
			label={text.search}
			onOpenChange={(next) => !next && onClose()}
			open={open}
		>
			<Search onClose={onClose} />
		</CommandDialog>
	);
}

function Search({ onClose }: { onClose: () => void }) {
	const { works: text, menu } = useCopy();
	const navigate = useNavigate();
	const [query, setQuery] = useState("");
	const words = query.toLowerCase().split(/\s+/).filter(Boolean);
	const settled = useSettled(query.trim());
	const all = useResource<{ works: WorkItem[] }>(WORKS).data?.works ?? [];
	const themes =
		useResource<{ themes: ThemeItem[] }>(THEMES).data?.themes ?? [];
	// 題は手元で、本文はサーバーで探す
	const inText = useResource<{ works: WorkItem[] }>(
		settled ? `${WORKS}?q=${encodeURIComponent(settled)}` : WORKS,
	).data?.works;

	const pages: Item[] = [
		{ to: "/guides", label: menu.guides, icon: NotebookPen },
		{ to: "/connect", label: menu.connect, icon: Plug },
		{ to: "/plan", label: menu.plan, icon: HardDrive },
	];
	const recent = [...all]
		.sort((a, b) => b.updatedAt - a.updatedAt)
		.slice(0, RECENT);
	const byLabel = [
		...all.map(workItem),
		...themes.map(({ id, title }) => ({
			to: `/works/${id}`,
			label: title,
			icon: Palette,
		})),
		...pages,
	].filter(({ label }) => {
		const name = label.toLowerCase();
		return words.every((word) => name.includes(word));
	});
	const found = new Set(byLabel.map(({ to }) => to));
	const items =
		words.length === 0
			? [...recent.map(workItem), ...pages]
			: [
					...byLabel,
					...(settled === query.trim() ? (inText ?? []) : [])
						.map(workItem)
						.filter(({ to }) => !found.has(to)),
				];
	return (
		<Command
			items={items}
			itemToStringValue={(item) => (item as Item).label}
			mode="none"
			onItemHighlighted={(highlighted) => {
				const { to = "" } = (highlighted as Item | undefined) ?? {};
				if (to.startsWith("/works/")) preload(`/api${to}`);
			}}
			onValueChange={setQuery}
			value={query}
		>
			<CommandInput aria-label={text.search} placeholder={text.search} />
			<CommandEmpty>{inText && text.noMatch}</CommandEmpty>
			<CommandList>
				{(item: Item) => (
					<CommandItem
						key={item.to}
						onClick={() => {
							onClose();
							navigate(item.to);
						}}
						value={item}
					>
						<item.icon aria-hidden />
						<span className="min-w-0 truncate">{item.label}</span>
					</CommandItem>
				)}
			</CommandList>
		</Command>
	);
}
