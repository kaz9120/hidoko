import { DurableObject } from "cloudflare:workers";
import {
	applyChange,
	EMPTY_STATE,
	type SentChange,
	type StudyState,
	type SyncResponse,
} from "../app/lib/changes";
import type { Env } from "./types";

const DAY = 24 * 60 * 60 * 1000;
/** 1 つの値に保存できるのは 2 MB まで */
const MAX_STATE_BYTES = 1_800_000;

interface Saved {
	userId: string;
	revision: number;
	state: StudyState;
}

/** 当てた変更の印。端末は何か月も経ってから同じ変更を送り直すことがあるので、消さない */
const appliedKey = (id: string) => `applied:${id}`;

/** 1 人の利用者の成績。変更は 1 つずつ順に当たるので、2 台から同時に届いても失われない */
export class StudyData extends DurableObject<Env> {
	/**
	 * まだ当てていない変更を当てる。端末の版が今の版と同じなら、端末にはもう同じ成績があるので、
	 * 新しい版だけを返す。保存できる大きさを超えるときは null を返す。
	 */
	async sync(
		userId: string,
		revision: number | undefined,
		changes: SentChange[],
	): Promise<SyncResponse | null> {
		const { storage } = this.ctx;
		const saved = await storage.get<Saved>("saved");
		const applied = await storage.get(changes.map((c) => appliedKey(c.id)));
		const fresh = changes.filter((c) => !applied.has(appliedKey(c.id)));
		const current = saved?.revision ?? 0;
		const isUpToDate = revision === current && fresh.length === changes.length;

		let state = saved?.state ?? EMPTY_STATE;
		let next = current;
		if (fresh.length > 0) {
			state = fresh.reduce(applyChange, state);
			next = current + 1;
			const size = new TextEncoder().encode(JSON.stringify(state)).length;
			if (size > MAX_STATE_BYTES) return null;
			const now = Date.now();
			await storage.put({
				saved: { userId, revision: next, state } satisfies Saved,
				...Object.fromEntries(fresh.map((c) => [appliedKey(c.id), now])),
			});
			if ((await storage.getAlarm()) === null) {
				await storage.setAlarm(now + 7 * DAY);
			}
		}
		return isUpToDate ? { revision: next } : { revision: next, state };
	}

	/** 今の成績。まだ同期していなければ null */
	async read(): Promise<StudyState | null> {
		return (await this.ctx.storage.get<Saved>("saved"))?.state ?? null;
	}

	/** 週に 1 回、アカウントが削除されていれば成績も消す */
	override async alarm(): Promise<void> {
		const { storage } = this.ctx;
		// 途中で失敗しても、次の回が必ず来るように先に決めておく
		await storage.setAlarm(Date.now() + 7 * DAY);
		const saved = await storage.get<Saved>("saved");
		if (!saved || !(await this.env.IDENTITY.userExists(saved.userId))) {
			await storage.deleteAlarm();
			await storage.deleteAll();
		}
	}
}
