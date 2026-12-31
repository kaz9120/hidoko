import type { LoginEnv } from "login";
import type { ReleaseFiles } from "./talks/release";

export interface Env extends LoginEnv {
	ASSETS: Fetcher;
	DB: D1Database;
	/** 画像と、公開したスライド */
	FILES: R2Bucket;
	/** スライドを撮るブラウザ */
	BROWSER: Fetcher;
	/** 公開したスライドの画像と PDF を作る。1 つの作品につき 1 つ */
	RELEASE_FILES: DurableObjectNamespace<ReleaseFiles>;
	RL_CLIENT: RateLimit;
	/**
	 * スライドを動かすサイト。作品のコードは、ログインの cookie が届かないここだけで動かす。
	 * 手元ではパスを付けて、同じサーバーで代える
	 */
	SLIDES_ORIGIN: string;
	CF_VERSION_METADATA: { id: string };
}
