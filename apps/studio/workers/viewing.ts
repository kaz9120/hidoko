// 利用者がいま開いている作品と、見ているスライド。「このスライドを直して」と頼まれた AI が、
// どれのことかを知るのに使う。その場の手がかりなので、メモリにだけ置いて保存しない。

import { DurableObject } from "cloudflare:workers";
import type { Env } from "./types";

/** 開いている画面は、これより短い間隔で知らせてくる（app/lib/viewing.ts） */
const ALIVE = 3 * 60_000;

export interface View {
	workId: string;
	/** "シーン/状態"。記事では null */
	state: string | null;
}

/** 利用者 1 人につき 1 つ */
export class Viewing extends DurableObject<Env> {
	private views = new Map<string, View & { touchedAt: number; at: number }>();

	/** touched は、本人が開いたり送ったりしたとき。開いたままの知らせと分ける */
	async see(view: View, touched: boolean): Promise<void> {
		const at = Date.now();
		const touchedAt = touched
			? at
			: (this.views.get(view.workId)?.touchedAt ?? 0);
		this.views.set(view.workId, { ...view, touchedAt, at });
	}

	/** 開いているもののうち、最後に触ったもの */
	async current(): Promise<View | null> {
		for (const [id, view] of this.views) {
			if (Date.now() - view.at > ALIVE) this.views.delete(id);
		}
		const [last] = [...this.views.values()].sort(
			(a, b) => b.touchedAt - a.touchedAt,
		);
		return last ? { workId: last.workId, state: last.state } : null;
	}
}

export const viewingOf = (env: Env, userId: string) =>
	env.VIEWING.get(env.VIEWING.idFromName(userId));
