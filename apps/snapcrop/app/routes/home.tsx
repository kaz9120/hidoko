import { EditorCanvas } from "~/components/layout/editor-canvas";
import { SiteFooter } from "~/components/layout/site-footer";
import { SiteHeader } from "~/components/layout/site-header";
import { StatusBar } from "~/components/layout/status-bar";
import { SnapcropProvider } from "~/contexts/snapcrop-context";
import { pageMeta } from "~/lib/site";

export const meta = pageMeta();

export default function Home() {
	return (
		<SnapcropProvider>
			<div className="flex h-screen flex-col">
				<SiteHeader />
				<EditorCanvas />
				<StatusBar />
				<SiteFooter />
			</div>
		</SnapcropProvider>
	);
}
