import { Button } from "takibi-design-system";

import { useCopy, useLocalePath } from "~/lib/locale";
import { SITE_URL } from "~/lib/site";

const TWEET_INTENT_URL = "https://twitter.com/intent/tweet";

/**
 * X の web intent を新規タブで開くシェアチップ。事前入力テキストは
 * アプリ名と見出し、?ref=share の付いた URL。
 */
export function ShareButton() {
	const { site, save } = useCopy();
	const path = useLocalePath();
	const handleClick = () => {
		const appUrl = new URL(`${path("/")}?ref=share`, SITE_URL).href;
		const url = new URL(TWEET_INTENT_URL);
		url.searchParams.set("text", `snapcrop — ${site.tagline}\n${appUrl}`);
		window.open(url.toString(), "_blank", "noopener,noreferrer");
	};

	return (
		<Button onClick={handleClick} size="sm" variant="secondary">
			<XLogoIcon />
			{save.share}
		</Button>
	);
}

// X (旧 Twitter) のロゴは lucide に無いため SVG を直書きする。
function XLogoIcon() {
	return (
		<svg
			aria-hidden="true"
			className="size-3.5"
			fill="currentColor"
			viewBox="0 0 24 24"
		>
			<path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231 5.45-6.231Zm-1.161 17.52h1.833L7.084 4.126H5.117l11.966 15.644Z" />
		</svg>
	);
}
