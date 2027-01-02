// テーマの見本。どのテーマも同じ 4 枚で見せるので、並べて見比べられる。
// テーマを作る AI が、変数と部品がそろっているかを確かめるのにも使う。

import { getCopy } from "../../app/copy";
import { compile, type DeckFile, ENTRY } from "../talks/compile";

export type Lang = "ja" | "en";

const SOURCES: Record<string, string> = {
	[ENTRY]: `import { defineTalk } from "@hokuchi/stage";
import text from "./text.json";
import { cards, cover, numbers, section } from "./scenes";

export default defineTalk({
  title: text.title,
  description: "",
  speaker: text.speaker,
  affiliation: text.affiliation,
  event: { name: text.event },
  scenes: [cover, section, cards, numbers],
});
`,
	"scenes.tsx": `import { Connect, CountUp, Cover, defineScene, Headline, Morph, pick, Reveal, Section, t, useStep } from "@hokuchi/stage";
import { motion } from "motion/react";
import text from "./text.json";

export const cover = defineScene({ id: "cover", title: text.coverName, steps: 1, Component: () => <Cover /> });

export const section = defineScene({
  id: "section",
  title: text.section,
  steps: 1,
  Component: () => <Section number="1" title={text.section} />,
});

const box = (left, top) => [{ left, top, width: 300, height: 132 }];
const center = { textAlign: "center" };

function Cards() {
  return (
    <>
      <Headline>{text.cards}</Headline>
      <Morph node="a" box={box(96, 260)} tone={["hot", "", ""]} inner={center}>{text.card1}</Morph>
      <Morph node="b" box={box(490, 260)} tone={["", "hot", ""]} inner={center}>{text.card2}</Morph>
      <Morph node="c" box={box(884, 260)} tone={["quiet", "quiet", "hot"]} inner={center}>{text.card3}</Morph>
      <Connect from="a" to="b" at={1} />
      <Connect from="b" to="c" at={2} />
      <Reveal at={0} style={{ position: "absolute", left: 96, right: 96, top: 468, fontSize: 30, lineHeight: 1.7 }}>
        {text.body} <span style={{ color: "var(--accent-strong)", fontWeight: 700 }}>{text.strong}</span>
      </Reveal>
    </>
  );
}
export const cards = defineScene({ id: "cards", title: text.cards, steps: 3, Component: Cards });

const BARS = [18, 26, 41, 72];

function Numbers() {
  const step = useStep();
  return (
    <>
      <Headline>{text.numbers}</Headline>
      <div style={{ position: "absolute", left: 96, top: 250 }}>
        <div className="label">{text.label}</div>
        <div style={{ fontSize: 176, fontWeight: 800, lineHeight: 1.1, color: "var(--accent)", fontVariantNumeric: "tabular-nums" }}>
          <CountUp values={[BARS[0], BARS[3]]} />
          <span style={{ fontSize: 64 }}>%</span>
        </div>
      </div>
      <div style={{ position: "absolute", left: 620, right: 96, top: 220, height: 340, display: "flex", alignItems: "flex-end", gap: 28, borderBottom: "2px solid var(--line)" }}>
        {BARS.map((value, i) => (
          <motion.div
            key={value}
            initial={false}
            animate={{ height: value * 4.2 * pick(step, [i === 0 ? 1 : 0, 1]) }}
            transition={t({ delay: i * 0.08 })}
            style={{ flex: 1, background: i === 3 ? "var(--accent)" : "var(--line)", borderRadius: "6px 6px 0 0" }}
          />
        ))}
      </div>
      <div className="source">{text.source}</div>
    </>
  );
}
export const numbers = defineScene({ id: "numbers", title: text.numbers, steps: 2, Component: Numbers });
`,
};

/** 中身は変わらないので、1 回だけ変える */
let compiled: DeckFile[] | undefined;

/** 見本のトーク。title はテーマの名前 */
export function sampleFiles(title: string, lang: Lang): DeckFile[] {
	compiled ??= Object.entries(SOURCES).map(([path, body]) => ({
		path,
		body: null,
		asset: null,
		...compile(path, body),
	}));
	return [
		...compiled,
		{
			path: "text.json",
			body: JSON.stringify({ ...getCopy(lang).sample, title }),
			asset: null,
			js: null,
			error: null,
		},
	];
}
