import { ArrowUpRightIcon } from "lucide-react";
import { useEffect, useState } from "react";
import { cn } from "takibi-design-system";
import { DateText, External } from "~/components/external";
import { Picture, ROW, ROW_PICTURE } from "~/components/picture";
import { TALKS, UPCOMING_TALKS } from "~/data/talks";
import { useCopy } from "~/lib/locale";

/** HTML はビルドのときに作るので、日付を過ぎたものは開いてから外す */
function useUpcoming() {
	const [upcoming, setUpcoming] = useState(UPCOMING_TALKS);
	useEffect(() => {
		// 日本の日付。sv-SE は 2027-01-09 の形で返す
		const today = new Date().toLocaleDateString("sv-SE", {
			timeZone: "Asia/Tokyo",
		});
		setUpcoming(UPCOMING_TALKS.filter((talk) => talk.date >= today));
	}, []);
	return upcoming;
}

export function Talks() {
	const { talks } = useCopy();
	return (
		<div className="flex flex-col gap-10">
			{useUpcoming().map((talk) => (
				<External
					className="group flex items-center gap-5 rounded-lg border border-brand/40 bg-brand/8 px-5 py-5 text-fg transition-colors hover:border-brand min-[640px]:px-7"
					href={talk.href}
					key={talk.href}
				>
					<div className="min-w-0 flex-1">
						<div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
							<span className="font-semibold text-brand">{talks.next}</span>
							<DateText date={talk.date} />
							<span className="text-fg-muted">{talk.event}</span>
						</div>
						<h3
							className="mt-2 mb-0 text-lg font-semibold text-fg-strong [word-break:auto-phrase]"
							lang="ja"
						>
							{talk.title}
						</h3>
					</div>
					<ArrowUpRightIcon
						className="size-4 shrink-0 text-brand"
						aria-hidden="true"
					/>
				</External>
			))}
			<div className="grid grid-cols-1 gap-x-7 gap-y-6 min-[640px]:grid-cols-2 min-[640px]:gap-y-10">
				{TALKS.map((talk) => (
					<External className={ROW} href={talk.href} key={talk.href}>
						<Picture
							className={cn("aspect-video", ROW_PICTURE)}
							src={talk.image}
						/>
						<div className="min-w-0 [overflow-wrap:anywhere]">
							<div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
								<DateText date={talk.date} />
								<span className="text-fg-muted" lang="ja">
									{talk.event}
								</span>
							</div>
							<h3
								className="mt-1 mb-0 text-sm font-semibold leading-[1.6] text-fg-strong transition-colors [word-break:auto-phrase] group-hover:text-brand min-[640px]:text-base min-[640px]:leading-[1.6]"
								lang="ja"
							>
								{talk.title}
							</h3>
						</div>
					</External>
				))}
			</div>
		</div>
	);
}
