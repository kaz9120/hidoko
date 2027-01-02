import type { LoginEnv } from "login";
import type { ReleaseFiles } from "./talks/share";
import type { Viewing } from "./viewing";

export interface Env extends LoginEnv {
	ASSETS: Fetcher;
	DB: D1Database;
	/** 画像と、共有したスライド */
	FILES: R2Bucket;
	/** スライドを撮るブラウザ */
	BROWSER: Fetcher;
	/** 共有したスライドの画像と PDF を作る。1 つの作品につき 1 つ */
	RELEASE_FILES: DurableObjectNamespace<ReleaseFiles>;
	/** いま開いている作品。1 人につき 1 つ */
	VIEWING: DurableObjectNamespace<Viewing>;
	RL_CLIENT: RateLimit;
	/**
	 * スライドを動かすサイト。作品のコードは、ログインの cookie が届かないここだけで動かす。
	 * 手元ではパスを付けて、同じサーバーで代える
	 */
	STAGE_ORIGIN: string;
	/** 作者のスライドを並べるサイト */
	SLIDES_ORIGIN: string;
	CF_VERSION_METADATA: { id: string };
}
