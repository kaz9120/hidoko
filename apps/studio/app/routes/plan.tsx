// プランと、いまどれだけ使っているか。

import { fill } from "app-kit/copy";
import {
	Badge,
	Card,
	CardContent,
	CardHeader,
	CardTitle,
	Meter,
} from "takibi-design-system";
import { Message } from "~/components/message";
import { errorText, type PlanDetail, useResource } from "~/lib/api";
import { useCopy } from "~/lib/locale";
import { pageMeta } from "~/lib/page-meta";

export const meta = () => pageMeta((copy) => copy.plan.page);

const MB = 1024 * 1024;

/** 1,024 MB からは GB で見せる */
const size = (bytes: number) => {
	const mb = bytes / MB;
	return mb < 1024
		? `${Math.ceil(mb).toLocaleString("en")} MB`
		: `${Number((mb / 1024).toFixed(1))} GB`;
};
const count = (n: number) => n.toLocaleString("en");

export default function PlanPage() {
	const copy = useCopy();
	const { data, error, reload } = useResource<PlanDetail>("/api/plan");
	if (!data) {
		return error ? (
			<Message title={errorText(copy, error)} retry={reload} />
		) : null;
	}
	return <PlanView detail={data} />;
}

export function PlanView({
	detail: { plan, used, limits },
}: {
	detail: PlanDetail;
}) {
	const { plan: text } = useCopy();
	const mine = limits[plan];
	return (
		<div className="flex max-w-prose flex-col gap-10">
			<section className="flex flex-col gap-6">
				<h1 className="font-semibold text-2xl text-fg-strong">{text[plan]}</h1>
				<Usage
					format={size}
					label={text.storage}
					limit={mine.storage}
					used={used.storage}
				/>
				<Usage
					format={count}
					label={text.checks}
					limit={mine.checks}
					used={used.checks}
				/>
			</section>
			{plan !== "unlimited" && (
				<section aria-label={text.page} className="grid gap-4 sm:grid-cols-2">
					{(["free", "plus"] as const).map((name) => (
						<Card key={name}>
							<CardHeader className="flex flex-row items-center justify-between gap-2">
								<CardTitle>{text[name]}</CardTitle>
								{name === plan ? (
									<Badge>{text.current}</Badge>
								) : (
									name === "plus" && (
										<span className="text-fg-muted text-sm">{text.soon}</span>
									)
								)}
							</CardHeader>
							<CardContent className="flex flex-col gap-3">
								<p className="font-semibold text-fg-strong text-xl">
									{name === "free" ? text.freePrice : text.plusPrice}
								</p>
								<ul className="flex flex-col gap-1 text-sm">
									<li>{size(limits[name].storage ?? 0)}</li>
									<li>
										{fill(text.checksLimit, {
											count: count(limits[name].checks ?? 0),
										})}
									</li>
								</ul>
							</CardContent>
						</Card>
					))}
				</section>
			)}
		</div>
	);
}

/** 上限がなければ、使った量だけを見せる */
function Usage({
	label,
	used,
	limit,
	format,
}: {
	label: string;
	used: number;
	limit: number | null;
	format: (n: number) => string;
}) {
	const { plan: text } = useCopy();
	if (limit === null) {
		return (
			<p className="flex items-baseline justify-between gap-3">
				<span>{label}</span>
				<span className="text-fg-strong tabular-nums">{format(used)}</span>
			</p>
		);
	}
	return (
		<Meter
			label={label}
			max={limit}
			segments={10}
			value={Math.min(used, limit)}
			valueText={fill(text.used, { used: format(used), limit: format(limit) })}
		/>
	);
}
