import { ChevronDownIcon } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { QuestionFigure } from "~/components/question-figure";
import { WikiPanel } from "~/components/wiki-panel";
import { useCopy } from "~/lib/locale";
import type { Question } from "~/lib/questions";
import { recallTime } from "~/lib/quiz";
import { preloadSummary } from "~/lib/wikipedia";

export interface QuestionListItem {
	question: Question;
	/** 問題の下に添える短い補足（選んだ答え、次の復習日など） */
	note?: string;
}

/**
 * 問題と答えの一覧。押すと解説と周辺知識を開く。
 * isRecap にすると、問題だけを先に見せ、見えている行から順に答えを灯す。押さなくても、もう一度思い出す間ができる。
 */
export function QuestionList({
	items,
	isRecap = false,
}: {
	items: QuestionListItem[];
	isRecap?: boolean;
}) {
	const [lit, setLit] = useState(0);
	return (
		<ul className="divide-y divide-line-subtle rounded-lg border border-line-subtle bg-surface-raised">
			{items.map((item, i) => (
				<Row
					answer={
						!isRecap || i < lit ? "shown" : i === lit ? "next" : "waiting"
					}
					isRecap={isRecap}
					item={item}
					key={item.question.id}
					onRecalled={() => setLit(i + 1)}
				/>
			))}
		</ul>
	);
}

function Row({
	item: { question, note },
	answer,
	isRecap,
	onRecalled,
}: {
	item: QuestionListItem;
	isRecap: boolean;
	/** next の行が見えたら、思い出す間をおいて onRecalled を呼ぶ */
	answer: "shown" | "next" | "waiting";
	onRecalled: () => void;
}) {
	const { genres } = useCopy();
	// 閉じている間は記事を読みに行かないように、開いたときだけ中身を描く
	const [open, setOpen] = useState(false);
	const row = useRef<HTMLLIElement>(null);
	const recalled = useRef(onRecalled);
	recalled.current = onRecalled;
	const isNext = answer === "next";
	useEffect(() => {
		if (isNext && open) recalled.current();
	}, [isNext, open]);
	useEffect(() => {
		if (!isNext || !row.current) return;
		let timer: ReturnType<typeof setTimeout>;
		const observer = new IntersectionObserver(
			([entry]) => {
				clearTimeout(timer);
				if (entry.isIntersecting)
					timer = setTimeout(
						() => recalled.current(),
						recallTime(question.question) || 1200,
					);
				// 読み飛ばされたら、下の行が待ったままにならないように先へ進める
				else if (entry.boundingClientRect.top < 0) recalled.current();
			},
			// 下の 240px は、ボタンとタブに隠れている
			{ rootMargin: "0px 0px -240px 0px" },
		);
		observer.observe(row.current);
		return () => {
			observer.disconnect();
			clearTimeout(timer);
		};
	}, [isNext, question.question]);
	return (
		// 画面の外にある行は、並べる計算を後回しにする
		<li
			ref={row}
			className="[contain-intrinsic-size:auto_7rem] [content-visibility:auto]"
		>
			<button
				aria-expanded={open}
				className="flex w-full items-start gap-3 px-4 py-3.5 text-left focus-visible:outline-2 focus-visible:outline-focus"
				onClick={() => setOpen((v) => !v)}
				onPointerEnter={() => preloadSummary(question.article)}
				type="button"
			>
				<span className="min-w-0 flex-1 space-y-1">
					<span className="block text-fg-muted text-xs">
						{genres[question.genre].name}
						{note && ` · ${note}`}
					</span>
					<span className="block text-fg text-sm" lang="ja">
						{question.question}
					</span>
					<span
						className={`block font-semibold text-fg-strong transition-opacity duration-500 ${answer === "shown" || open ? "" : "opacity-0"} ${isRecap ? "text-xl" : "text-sm"}`}
						lang="ja"
					>
						{question.answer}
					</span>
				</span>
				<ChevronDownIcon
					aria-hidden="true"
					className={`mt-1 size-4 shrink-0 text-fg-muted ${open ? "rotate-180" : ""}`}
				/>
			</button>
			{open && (
				<div className="space-y-4 px-4 pb-4">
					{question.image && (
						<QuestionFigure
							image={question.image}
							questionId={question.id}
							showCredit
						/>
					)}
					<p className="text-fg text-sm" lang="ja">
						{question.explanation}
					</p>
					<WikiPanel article={question.article} related={question.related} />
				</div>
			)}
		</li>
	);
}
