import { ChevronDownIcon } from "lucide-react";
import { useState } from "react";
import { QuestionFigure } from "~/components/question-figure";
import { WikiPanel } from "~/components/wiki-panel";
import { useCopy } from "~/lib/locale";
import type { Question } from "~/lib/questions";
import { preloadSummary } from "~/lib/wikipedia";

export interface QuestionListItem {
	question: Question;
	/** 問題の下に添える短い補足（選んだ答え、次の復習日など） */
	note?: string;
}

/** 問題と答えの一覧。押すと解説と周辺知識を開く */
export function QuestionList({ items }: { items: QuestionListItem[] }) {
	return (
		<ul className="divide-y divide-line-subtle rounded-lg border border-line-subtle bg-surface-raised">
			{items.map((item) => (
				<Row item={item} key={item.question.id} />
			))}
		</ul>
	);
}

function Row({ item: { question, note } }: { item: QuestionListItem }) {
	const { genres } = useCopy();
	// 閉じている間は記事を読みに行かないように、開いたときだけ中身を描く
	const [open, setOpen] = useState(false);
	return (
		// 画面の外にある行は、並べる計算を後回しにする
		<li className="[contain-intrinsic-size:auto_7rem] [content-visibility:auto]">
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
						className="block font-semibold text-fg-strong text-sm"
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
