import { ShareButtons } from "~/components/share-buttons";
import { challengePath, challengeText, createChallenge } from "~/lib/challenge";

/** 解いた問題を、ほかの人に同じ問題で試してもらう欄 */
export function SendChallenge({
	results,
	rival,
}: {
	results: { questionId: string; correct: boolean }[];
	/** 挑戦状に答えたときの、相手の正解数 */
	rival?: number;
}) {
	const challenge = createChallenge(results);
	if (!challenge) return null;
	const { score, marks } = challenge;
	const picked = marks.length < results.length;

	return (
		<section className="flex flex-col gap-4 rounded-lg border border-line-subtle bg-surface-raised p-5 shadow-card">
			<div className="space-y-1">
				<h2 className="font-semibold text-fg-strong text-lg">挑戦状を送る</h2>
				<p className="text-fg-muted text-sm">
					{picked
						? `解いた問題から${marks.length}問を選んで送ります。その中であなたが正解したのは${score}問です。`
						: `同じ${marks.length}問を解いてもらい、点を比べられます。`}
				</p>
			</div>
			<div aria-hidden="true" className="flex gap-2">
				{marks.map((correct, i) => (
					<span
						className={`size-4 rounded-full ${correct ? "bg-chart-1" : "bg-line"}`}
						// biome-ignore lint/suspicious/noArrayIndexKey: 並びは変わらない
						key={i}
					/>
				))}
			</div>
			<ShareButtons
				path={challengePath(challenge)}
				text={challengeText(marks, rival)}
			/>
			<p className="text-fg-muted text-xs">
				リンクに入るのは、問題の番号と正解の数だけです。
			</p>
		</section>
	);
}
