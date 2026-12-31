import { CHALLENGE_SIZE, parseChallenge } from "./challenge";
import { parseReport, remark, TYPES } from "./report";
import { SITE_NAME } from "./site";

export interface ShareMeta {
	title: string;
	description: string;
	/** public からのパス。scripts/draw-og.ts で作る */
	image: string;
}

/** 人に見せるリンクを貼ったときに出る、見出しと画像。見せる中身のないリンクなら undefined */
export function shareMeta(url: URL): ShareMeta | undefined {
	const path = url.pathname.replace(/\/$/, "");
	if (path === "/report") {
		const report = parseReport(url.searchParams);
		return (
			report && {
				title: `教養の通知表は「${TYPES[report.type]}」 | ${SITE_NAME}`,
				description: `初見の正答率は${report.percent}%。${remark(report)}あなたの通知表も作れます。`,
				image: `/og/report-${report.type}.jpg`,
			}
		);
	}
	if (path === "/challenge") {
		const challenge = parseChallenge(url.searchParams);
		if (!challenge) return undefined;
		const total = challenge.questionIds.length;
		return {
			title: `${total}問中${challenge.score}問正解した人からの挑戦状 | ${SITE_NAME}`,
			description: `同じ${total}問を解いて、点を比べられます。ログインは要りません。`,
			image:
				total === CHALLENGE_SIZE
					? `/og/challenge-${challenge.score}.jpg`
					: "/og/challenge.jpg",
		};
	}
	return undefined;
}
