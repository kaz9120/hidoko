import { NoteOgpEditor } from "~/components/editor/note-ogp-editor";
import { pageMeta } from "~/lib/site";

export const meta = pageMeta();

export default function Home() {
	return <NoteOgpEditor />;
}
