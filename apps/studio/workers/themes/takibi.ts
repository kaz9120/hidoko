// はじめから使えるテーマ。アプリの中では特別扱いせず、利用者のテーマとして写してから使う。
// 色と書体は Takibi Design System のトークンに合わせる。

import { THEME_FILE } from "../talks/resolve";

export const TAKIBI: { title: string; files: Record<string, string> } = {
	title: "Takibi",
	files: {
		[THEME_FILE]: `// Takibi: a campfire at night. Colors and type follow https://design-system.y-kaz.com
import { defineTheme, useTalk } from "@hokuchi/stage";
import "./theme.css";

const Frame = ({ talk, at }) => (
  <div className="frame">
    <div className="takibi-foot">
      <span>{talk.speaker}</span>
      <span>{at + 1}</span>
    </div>
  </div>
);

function Cover({ title }) {
  const talk = useTalk();
  return (
    <div className="takibi-cover">
      {talk.event && <div className="takibi-event">{talk.event.name}</div>}
      <div className="takibi-title">{title ?? talk.title}</div>
      <div className="takibi-speaker">
        {talk.speaker}
        {talk.affiliation && <span>{talk.affiliation}</span>}
      </div>
    </div>
  );
}

const Section = ({ number, title }) => (
  <div className="takibi-section">
    {number !== undefined && <div className="takibi-number">{number}</div>}
    <div className="takibi-chapter">{title}</div>
  </div>
);

export default defineTheme({ Frame, Cover, Section, motion: { scale: 1.1 } });
`,
		"theme.css": `.stage {
  --stage-bg: radial-gradient(90% 60% at 50% 118%, rgb(244 125 58 / 0.2), transparent 70%), #13110e;
  --fg: #f5f1e6;
  --fg-sub: #a8a094;
  --muted: #7d7468;
  --accent: #f47d3a;
  --accent-strong: #f8a05c;
  --accent-bg: rgb(244 125 58 / 0.16);
  --accent-faint: rgb(244 125 58 / 0.07);
  --surface: #1a1814;
  --line: #3a342b;
  --label-bg: #1a1814;
  --font: "Inter", "LINE Seed JP", sans-serif;
}

.card {
  border-width: 1px;
  border-radius: 10px;
  box-shadow: inset 0 1px 0 rgb(245 241 230 / 0.06);
}

.takibi-foot {
  position: absolute;
  right: 32px;
  bottom: 20px;
  display: flex;
  gap: 16px;
  font-size: 14px;
  color: var(--muted);
  font-variant-numeric: tabular-nums;
}

/* The cover and the chapter pages sit closer to the fire */
.takibi-cover,
.takibi-section {
  position: absolute;
  inset: 0;
  box-sizing: border-box;
  padding: 0 112px;
  display: flex;
  flex-direction: column;
  justify-content: center;
  background:
    radial-gradient(3px 3px at 79% 38%, #fbc189, transparent),
    radial-gradient(2px 2px at 86% 24%, #f8a05c, transparent),
    radial-gradient(2px 2px at 72% 17%, rgb(248 160 92 / 0.6), transparent),
    radial-gradient(3px 3px at 91% 52%, #f47d3a, transparent),
    radial-gradient(2px 2px at 82% 62%, #fbc189, transparent),
    radial-gradient(60% 75% at 84% 112%, rgb(244 125 58 / 0.42), rgb(232 93 32 / 0.12) 55%, transparent 78%);
}
.takibi-event {
  margin-bottom: 28px;
  font-size: 24px;
  font-weight: 700;
  color: var(--accent-strong);
}
.takibi-title {
  max-width: 940px;
  font-size: 72px;
  font-weight: 800;
  line-height: 1.28;
  letter-spacing: -0.01em;
  text-wrap: balance;
}
.takibi-speaker {
  display: flex;
  gap: 20px;
  margin-top: 44px;
  font-size: 26px;
  font-weight: 700;
}
.takibi-speaker span {
  font-weight: 400;
  color: var(--fg-sub);
}
.takibi-number {
  margin-bottom: 12px;
  font-size: 120px;
  font-weight: 800;
  line-height: 1;
  color: var(--accent);
}
.takibi-chapter {
  max-width: 900px;
  font-size: 60px;
  font-weight: 800;
  line-height: 1.3;
  text-wrap: balance;
}
`,
	},
};
