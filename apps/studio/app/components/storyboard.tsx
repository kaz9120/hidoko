// 絵コンテ。画面に出ることと話すことを、並べて読む。話すことはその場で直せる。

import { fill } from "app-kit/copy";
import { useEffect, useRef } from "react";
import { NoteField } from "~/components/note-field";
import type { TextFile } from "~/lib/api";
import { useCopy } from "~/lib/locale";
import type { Notes } from "~/lib/notes";
import {
	boardLines,
	parseStoryboard,
	talkSeconds,
} from "../../workers/talks/storyboard";

interface State {
	state: string;
	screen: string;
	note: string;
}
interface Scene {
	id: string;
	title: string;
	facts: string[];
	states: State[];
}
interface Chapter {
	name: string;
	facts: string[];
	scenes: Scene[];
}

/** 画面に並べる形。最初の章の前に書いてあることは、名前のない章に入れる */
function chaptersOf(md: string): Chapter[] {
	const chapters: Chapter[] = [{ name: "", facts: [], scenes: [] }];
	for (const line of boardLines(md)) {
		const chapter = chapters.at(-1) as Chapter;
		const scene = chapter.scenes.at(-1);
		const state = scene?.states.at(-1);
		if (line.kind === "chapter") {
			chapters.push({ name: line.text, facts: [], scenes: [] });
		} else if (line.kind === "scene") {
			const { id, text } = line;
			chapter.scenes.push({ id, title: text, facts: [], states: [] });
		} else if (line.kind === "state") {
			scene?.states.push({ state: line.state, screen: line.text, note: "" });
		} else if (line.kind === "note" && state) {
			state.note += `\n${line.text}`;
		} else if (line.kind === "other" && line.text.trim()) {
			(scene ?? chapter).facts.push(line.text.trim());
		}
	}
	return chapters.filter(
		(c) => c.name || c.facts.length > 0 || c.scenes.length > 0,
	);
}

const minutesOf = (chapters: Chapter[]) =>
	Math.round(
		chapters
			.flatMap((c) => c.scenes.flatMap((s) => s.states))
			.reduce((n, { note }) => n + talkSeconds(note), 0) / 60,
	);

interface StoryboardProps {
	notes: Notes;
	board: TextFile;
	/** いま見ている状態 */
	current: string | null;
	onSelect: (state: string) => void;
	/** スライドでその状態を見せる */
	onOpen: (state: string) => void;
}

export function Storyboard({
	notes,
	board,
	current,
	onSelect,
	onOpen,
}: StoryboardProps) {
	const { talk: text } = useCopy();
	const chapters = chaptersOf(board.body);
	const planned = parseStoryboard(board.body).minutes;
	const minutes = minutesOf(chapters);
	// スライドで見ていた所から読み始める
	const list = useRef<HTMLDivElement>(null);
	useEffect(() => {
		const rows = [...(list.current?.querySelectorAll("li") ?? [])];
		const at = rows.findIndex((row) => row.ariaCurrent === "true");
		// はじめの状態なら、聴衆や持ち時間から読めるように、動かさない
		if (at > 0) rows[at]?.scrollIntoView({ block: "center" });
	}, []);
	return (
		<div className="flex flex-col gap-10" ref={list}>
			{minutes > 0 && (
				<p
					className={`text-sm tabular-nums ${planned && minutes > planned ? "text-warning" : "text-fg-muted"}`}
				>
					{planned
						? fill(text.timeOf, { minutes, planned })
						: fill(text.time, { minutes })}
				</p>
			)}
			{chapters.map((chapter, i) => (
				<section
					className="flex flex-col gap-6"
					// 同じ名前の章があってもよい
					// biome-ignore lint/suspicious/noArrayIndexKey: 上のとおり
					key={i}
				>
					{chapter.name && (
						<h2 className="flex items-baseline justify-between gap-4 font-semibold text-fg-strong text-lg">
							{chapter.name}
							{minutesOf([chapter]) > 0 && (
								<span className="shrink-0 font-normal text-fg-muted text-sm tabular-nums">
									{fill(text.time, { minutes: minutesOf([chapter]) })}
								</span>
							)}
						</h2>
					)}
					<Facts facts={chapter.facts} />
					{chapter.scenes.map((scene) => (
						<section className="flex flex-col gap-3" key={scene.id}>
							<h3 className="font-semibold text-base text-fg-strong">
								{scene.title}
							</h3>
							<Facts facts={scene.facts} />
							<ol className="flex flex-col">
								{scene.states.map((s, step) => (
									<li
										aria-current={s.state === current || undefined}
										className="grid gap-x-6 gap-y-1 border-line-subtle border-t py-3 pl-3 aria-current:shadow-[inset_2px_0_0_var(--color-brand)] md:grid-cols-[2fr_3fr]"
										key={s.state}
										onFocus={() => onSelect(s.state)}
									>
										<button
											className="flex items-baseline gap-3 self-start rounded-sm py-1.5 text-left text-fg-muted text-sm leading-[1.9] outline-none hover:text-fg-strong focus-visible:outline-2 focus-visible:outline-focus"
											onClick={() => onOpen(s.state)}
											type="button"
										>
											<span className="tabular-nums">{step + 1}</span>
											{s.screen}
										</button>
										<div>
											<NoteField
												note={s.note.trim()}
												notes={notes}
												state={s.state}
											/>
										</div>
									</li>
								))}
							</ol>
						</section>
					))}
				</section>
			))}
		</div>
	);
}

const Facts = ({ facts }: { facts: string[] }) =>
	facts.length > 0 && (
		<div className="flex flex-col gap-1 text-fg-muted text-sm leading-relaxed">
			{facts.map((fact) => (
				<p key={fact}>{fact}</p>
			))}
		</div>
	);
