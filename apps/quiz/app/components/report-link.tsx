import { fill } from "app-kit/copy";
import { ScrollTextIcon } from "lucide-react";
import { useNavigate } from "react-router";
import {
	InteractiveCard,
	InteractiveCardArrow,
	InteractiveCardDescription,
	InteractiveCardTitle,
} from "takibi-design-system";
import { useCopy, useLocalePath } from "~/lib/locale";
import { QUESTION_INDEX } from "~/lib/question-index";
import { buildReport, remainingCount, subjectsOf } from "~/lib/report";
import { progressStore } from "~/lib/store";
import { activeDays } from "~/lib/streak";

/** 教養の通知表への入口。できあがるまでは、あと何問かを出す */
export function ReportLink() {
	const copy = useCopy();
	const path = useLocalePath();
	const navigate = useNavigate();
	const progress = progressStore.use();
	const subjects = subjectsOf(QUESTION_INDEX, progress);
	const report = buildReport(subjects, activeDays(progress.days).length);
	return (
		<InteractiveCard
			className="flex-row items-center gap-4 p-4"
			onClick={() => navigate(path("/report"))}
		>
			<ScrollTextIcon
				aria-hidden="true"
				className="size-5 shrink-0 text-fg-muted"
			/>
			<span className="min-w-0 flex-1">
				<InteractiveCardTitle>{copy.report.page}</InteractiveCardTitle>
				<InteractiveCardDescription>
					{report
						? fill(copy.report.link, { title: copy.titles[report.type] })
						: fill(copy.report.linkRemaining, {
								count: remainingCount(subjects),
							})}
				</InteractiveCardDescription>
			</span>
			<InteractiveCardArrow />
		</InteractiveCard>
	);
}
