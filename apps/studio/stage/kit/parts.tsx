// テーマごとに見た目の変わる部品。テーマが持っていなければ、ここの既定の形で出す。
// 既定の形は、テーマの変数だけで描く。

import type { ReactNode } from "react";
import { useTalk } from "../runtime/scene";
import type { CoverProps, SectionProps } from "../runtime/types";

/** 表紙。題、イベント、登壇者は、トークの情報から出す */
export function Cover(props: CoverProps) {
	const Part = useTalk().theme?.Cover ?? PlainCover;
	return <Part {...props} />;
}

/** 章の扉 */
export function Section(props: SectionProps) {
	const Part = useTalk().theme?.Section ?? PlainSection;
	return <Part {...props} />;
}

const Middle = ({ children }: { children: ReactNode }) => (
	<div
		style={{
			position: "absolute",
			inset: "0 96px",
			display: "flex",
			flexDirection: "column",
			justifyContent: "center",
			gap: 28,
		}}
	>
		{children}
	</div>
);

function PlainCover({ title }: CoverProps) {
	const talk = useTalk();
	return (
		<Middle>
			{talk.event && <div className="label">{talk.event.name}</div>}
			<div
				style={{
					fontSize: 68,
					fontWeight: 800,
					lineHeight: 1.3,
					textWrap: "balance",
				}}
			>
				{title ?? talk.title}
			</div>
			<div style={{ fontSize: 26, color: "var(--fg-sub)" }}>
				{[talk.speaker, talk.affiliation].filter(Boolean).join(" ・ ")}
			</div>
		</Middle>
	);
}

function PlainSection({ number, title }: SectionProps) {
	return (
		<Middle>
			{number !== undefined && (
				<div style={{ fontSize: 36, fontWeight: 800, color: "var(--accent)" }}>
					{number}
				</div>
			)}
			<div style={{ fontSize: 60, fontWeight: 800, lineHeight: 1.3 }}>
				{title}
			</div>
		</Middle>
	);
}
