import {
	Button,
	EmptyState,
	EmptyStateActions,
	EmptyStateDescription,
	EmptyStateTitle,
	Spinner,
} from "takibi-design-system";
import { useCopy } from "~/lib/locale";
import type { QuestionsState } from "~/lib/use-questions";

/** 問題を読み込む間と、読み込めなかったときの表示 */
export function LoadState({
	state,
	onRetry,
}: {
	state: Exclude<QuestionsState, "ready">;
	onRetry: () => void;
}) {
	const { load } = useCopy();
	if (state === "loading") {
		return (
			<div className="flex justify-center py-16" role="status">
				<Spinner aria-label={load.loading} />
			</div>
		);
	}
	return (
		<EmptyState>
			<EmptyStateTitle>{load.failed}</EmptyStateTitle>
			<EmptyStateDescription>{load.failedHint}</EmptyStateDescription>
			<EmptyStateActions>
				<Button onClick={onRetry}>{load.retry}</Button>
			</EmptyStateActions>
		</EmptyState>
	);
}
