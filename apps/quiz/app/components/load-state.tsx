import {
	Button,
	EmptyState,
	EmptyStateActions,
	EmptyStateDescription,
	EmptyStateTitle,
	Spinner,
} from "takibi-design-system";
import type { QuestionsState } from "~/lib/use-questions";

/** 問題を読み込む間と、読み込めなかったときの表示 */
export function LoadState({
	state,
	onRetry,
}: {
	state: Exclude<QuestionsState, "ready">;
	onRetry: () => void;
}) {
	if (state === "loading") {
		return (
			<div className="flex justify-center py-16" role="status">
				<Spinner aria-label="問題を読み込んでいます" />
			</div>
		);
	}
	return (
		<EmptyState>
			<EmptyStateTitle>問題を読み込めませんでした</EmptyStateTitle>
			<EmptyStateDescription>
				通信を確かめて、もう一度読み込んでください。
			</EmptyStateDescription>
			<EmptyStateActions>
				<Button onClick={onRetry}>読み込み直す</Button>
			</EmptyStateActions>
		</EmptyState>
	);
}
