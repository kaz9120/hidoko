import { ENTRY, STORYBOARD } from "./compile";

/** 新しいスライドに置くファイル。書き方の見本を兼ねる */
export const starterFiles = (title: string): Record<string, string> => ({
	[STORYBOARD]: `# ${title}

## 1. Opening

### cover — ${title}

1. ${title}
   > 
`,
	[ENTRY]: `import { defineTalk } from "@hokuchi/stage";
import { hokuchi } from "@hokuchi/stage/themes/hokuchi";
import cover from "./scenes/cover";

export default defineTalk({
  title: ${JSON.stringify(title)},
  description: "",
  speaker: "",
  theme: hokuchi,
  scenes: [cover],
});
`,
	"scenes/cover.tsx": `import { defineScene, useTalk } from "@hokuchi/stage";

function Cover() {
  const talk = useTalk();
  return (
    <div style={{ position: "absolute", inset: 0, display: "grid", placeContent: "center", padding: 96, textAlign: "center" }}>
      <div style={{ fontSize: 72, fontWeight: 800, lineHeight: 1.3, textWrap: "balance" }}>{talk.title}</div>
    </div>
  );
}

export default defineScene({ id: "cover", steps: 1, Component: Cover });
`,
});
