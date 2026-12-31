import { fill } from "app-kit/copy";
import { ShareButtons } from "~/components/share-buttons";
import { challengePath, challengeText, createChallenge } from "~/lib/challenge";
import { useCopy, useLocalePath } from "~/lib/locale";

/** 解いた問題を、ほかの人に同じ問題で試してもらうボタン */
export function SendChallenge({
	results,
	rival,
}: {
	results: { questionId: string; correct: boolean }[];
	/** 挑戦状に答えたときの、相手の正解数 */
	rival?: number;
}) {
	const copy = useCopy();
	const path = useLocalePath();
	const challenge = createChallenge(results);
	if (!challenge) return null;
	const { marks } = challenge;
	return (
		<ShareButtons
			iconLabel={fill(copy.challenge.send, { count: marks.length })}
			path={path(challengePath(challenge))}
			text={challengeText(copy, marks, rival)}
		/>
	);
}
