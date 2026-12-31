import { Fill, fill } from "app-kit/copy";
import { useNavigate, useSearchParams } from "react-router";
import {
	Button,
	EmptyState,
	EmptyStateActions,
	EmptyStateDescription,
	EmptyStateTitle,
} from "takibi-design-system";
import { parseChallenge } from "~/lib/challenge";
import { useCopy, useLocalePath } from "~/lib/locale";
import { metaById } from "~/lib/question-index";
import { useStartQuiz } from "~/lib/quiz-actions";
import { pageMeta } from "~/lib/site";
import { useHydrated } from "~/lib/store";

const challengeMeta = pageMeta((copy) => copy.challenge);
export const meta = (args: Parameters<typeof challengeMeta>[0]) => [
	...challengeMeta(args),
	{ name: "robots", content: "noindex" },
];

/** 届いた挑戦状。同じ問題を解いて、送った人と点を比べる */
export default function ChallengePage() {
	const copy = useCopy();
	const text = copy.challenge;
	const path = useLocalePath();
	const navigate = useNavigate();
	const { start, pending } = useStartQuiz();
	const [params] = useSearchParams();
	// prerender の HTML には検索部がないので、hydration のあとに読む
	const hydrated = useHydrated();
	const challenge = hydrated ? parseChallenge(params) : undefined;

	if (!hydrated) return <h1 className="sr-only">{text.page}</h1>;
	if (!challenge) {
		return (
			<EmptyState>
				<EmptyStateTitle>{text.broken}</EmptyStateTitle>
				<EmptyStateDescription>{text.brokenHint}</EmptyStateDescription>
				<EmptyStateActions>
					<Button onClick={() => navigate(path("/"))}>
						{copy.common.backHome}
					</Button>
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
				return question ? [copy.genres[question.genre].name] : [];
			}),
		),
	];
	return (
		<div className="flex flex-col gap-8">
			<div className="flex flex-col gap-2">
				<h1 className="text-fg-muted text-sm">{text.title}</h1>
				<p className="font-semibold text-2xl text-fg-strong">
					<Fill
						text={text.score}
						values={{
							total,
							score: <span className="text-4xl text-brand">{score}</span>,
						}}
					/>
				</p>
				<p className="text-base text-fg">{fill(text.lead, { total })}</p>
			</div>
			<Button
				disabled={pending}
				onClick={() =>
					start({ mode: "challenge", count: total, rival: score }, questionIds)
				}
				size="lg"
			>
				{text.accept}
			</Button>
			<div className="space-y-2 text-fg-muted text-sm">
				<p>
					{fill(text.subjects, {
						names: genres.join(copy.common.listSeparator),
					})}
				</p>
				<p>{text.noLogin}</p>
			</div>
		</div>
	);
}
