import type { LoginEnv } from "login";
import type { StudyData } from "./study-data";

export interface Env extends LoginEnv {
	ASSETS: Fetcher;
	/** 1 人の利用者につき 1 つ。名前は利用者の ID */
	STUDY_DATA: DurableObjectNamespace<StudyData>;
	/** 問題ごとの、全員の解答を足した数 */
	QUESTION_STATS: D1Database;
	RL_CLIENT: RateLimit;
	RL_ANSWERS: RateLimit;
}
