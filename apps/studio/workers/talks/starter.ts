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
import cover from "./scenes/cover";

export default defineTalk({
  title: ${JSON.stringify(title)},
  description: "",
  speaker: "",
  scenes: [cover],
});
`,
	"scenes/cover.tsx": `import { Cover, defineScene } from "@hokuchi/stage";

// The theme draws the cover from the title, event and speaker in talk.tsx
export default defineScene({ id: "cover", steps: 1, Component: () => <Cover /> });
`,
});
