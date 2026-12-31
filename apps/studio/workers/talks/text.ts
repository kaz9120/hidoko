import { getCopy } from "../../app/copy";
import type { TalkInfo } from "../../stage/runtime/app";

const label = getCopy("ja").slidesSite;

/**
 * 発表の全文（Markdown）。シーンごとに、画面に出た文字と話したことを並べる。
 * 同じシーンの前の状態にあった文字は繰り返さない
 */
export function talkText(
	talk: TalkInfo,
	url: string,
	texts: { frame: string; lines: string[] }[],
): string {
	const lines = new Map(texts.map((t) => [t.frame, t.lines]));
	const event = [talk.event, talk.eventTitle].filter(Boolean).join(" — ");
	const speaker = talk.affiliation
		? `${talk.speaker} (${talk.affiliation})`
		: talk.speaker;
	const head = [
		`# ${talk.title}\n`,
		speaker && `- ${label.speaker}: ${speaker}`,
		event && `- ${label.event}: ${event}`,
		talk.date && `- ${label.date}: ${talk.date}`,
		`- URL: ${url}`,
		talk.description && `- ${label.summary}: ${talk.description}`,
	].filter(Boolean);

	const body = talk.scenes.map((scene, i) => {
		const states = Array.from({ length: scene.steps }, (_, step) => {
			const before = new Set(lines.get(`${scene.id}/${step - 1}`));
			const fresh = (lines.get(`${scene.id}/${step}`) ?? []).filter(
				(l) => !before.has(l),
			);
			const note = scene.notes[step]?.trim();
			return [
				scene.steps > 1 && `### ${i + 1}-${step + 1}\n`,
				fresh.length > 0 &&
					`${label.onScreen}:\n${fresh.map((l) => `- ${l}`).join("\n")}\n`,
				note && `${label.said}:\n${note}\n`,
			]
				.filter(Boolean)
				.join("\n");
		});
		return [`## ${i + 1}. ${scene.title}\n`, ...states].join("\n");
	});
	return `${[...head, "", ...body]
		.join("\n")
		.replace(/\n{3,}/g, "\n\n")
		.trim()}\n`;
}
