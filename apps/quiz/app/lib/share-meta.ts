import { fill } from "app-kit/copy";
import { basePath, localeOf } from "app-kit/locale";
import { getCopy } from "~/copy";
import { CHALLENGE_SIZE, parseChallenge } from "./challenge";
import { parseReport, remark } from "./report";
import { ogImage } from "./site";

export interface ShareMeta {
	title: string;
	description: string;
	/** public からのパス */
	image: string;
}

/** 人に見せるリンクを貼ったときに出る、見出しと画像。見せる中身のないリンクなら undefined */
export function shareMeta(url: URL): ShareMeta | undefined {
	const locale = localeOf(url.pathname);
	const copy = getCopy(locale);
	const site = copy.site.name;
	const path = basePath(url.pathname).replace(/\/$/, "");
	if (path === "/report") {
		const report = parseReport(url.searchParams);
		return (
			report && {
				title: fill(copy.reportCard.linkTitle, {
					title: copy.titles[report.type],
					site,
				}),
				description: fill(copy.reportCard.linkDescription, {
					rate: report.percent,
					remark: remark(copy, report),
				}),
				image: ogImage(locale, `report-${report.type}`),
			}
		);
	}
	if (path === "/challenge") {
		const challenge = parseChallenge(url.searchParams);
		if (!challenge) return undefined;
		const { score, questionIds } = challenge;
		const total = questionIds.length;
		return {
			title: fill(copy.challenge.linkTitle, { score, total, site }),
			description: fill(copy.challenge.linkDescription, { total }),
			image: ogImage(
				locale,
				total === CHALLENGE_SIZE ? `challenge-${score}` : "challenge",
			),
		};
	}
	return undefined;
}
