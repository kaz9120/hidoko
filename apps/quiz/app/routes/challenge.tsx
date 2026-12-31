import { useNavigate, useSearchParams } from "react-router";
import {
	Button,
	EmptyState,
	EmptyStateActions,
	EmptyStateDescription,
	EmptyStateTitle,
} from "takibi-design-system";
import { parseChallenge } from "~/lib/challenge";
import { genreById } from "~/lib/genres";
import { metaById } from "~/lib/question-index";
import { useStartQuiz } from "~/lib/quiz-actions";
import { pageMeta } from "~/lib/site";
import { useHydrated } from "~/lib/store";

export const meta = () => [
	...pageMeta("挑戦状", "届いた問題を解いて、送った人と点を比べます。"),
	{ name: "robots", content: "noindex" },
];

/** 届いた挑戦状。同じ問題を解いて、送った人と点を比べる */
export default function ChallengePage() {
	const navigate = useNavigate();
	const { start, pending } = useStartQuiz();
	const [params] = useSearchParams();
	// prerender の HTML には検索部がないので、hydration のあとに読む
	const hydrated = useHydrated();
	const challenge = hydrated ? parseChallenge(params) : undefined;

	if (!hydrated) return <h1 className="sr-only">挑戦状</h1>;
	if (!challenge) {
		return (
			<EmptyState>
				<EmptyStateTitle>挑戦状を読み取れませんでした</EmptyStateTitle>
				<EmptyStateDescription>
					リンクが途中で切れているかもしれません。送った人に確かめてください。
				</EmptyStateDescription>
				<EmptyStateActions>
					<Button onClick={() => navigate("/")}>ホームへ</Button>
				</EmptyStateActions>
			</EmptyState>
		);
	}

	const { questionIds, score } = challenge;
	const total = questionIds.length;
	const genres = [
		...new Set(
			questionIds.flatMap((id) => {
				const question = metaById(id);
				return question ? [genreById(question.genre).name] : [];
			}),
		),
	];
	return (
		<div className="flex flex-col gap-8">
			<div className="flex flex-col gap-2">
				<h1 className="text-fg-muted text-sm">挑戦状が届きました</h1>
				<p className="font-semibold text-2xl text-fg-strong">
					{total}問中
					<span className="text-4xl text-brand">{score}</span>問正解
				</p>
				<p className="text-base text-fg">
					送った人の点です。同じ{total}問を解いて、比べましょう。
				</p>
			</div>
			<Button
				disabled={pending}
				onClick={() =>
					start({ mode: "challenge", count: total, rival: score }, questionIds)
				}
				size="lg"
			>
				挑戦を受ける
			</Button>
			<div className="space-y-2 text-fg-muted text-sm">
				<p>出題：{genres.join("、")}</p>
				<p>4択で、1問ごとに解説が出ます。ログインは要りません。</p>
			</div>
		</div>
	);
}
