// 共有したスライドを、ほかのサイトの URL で見せるための入口。同じアカウントの Worker が、
// service binding で呼ぶ。インターネットからは呼べない。

import { WorkerEntrypoint } from "cloudflare:workers";
import type { Env } from "../types";
import { type Share, shareById } from "./share";
import { type Site, sharedTalk } from "./shared";

export class Sharing extends WorkerEntrypoint<Env> {
	/** いま共有しているもの。止めたものと、ないものは入らない */
	async list(
		ids: string[],
	): Promise<Pick<Share, "id" | "title" | "description">[]> {
		const { results } = await this.env.DB.prepare(
			`SELECT id, title, description FROM shares
			WHERE active = 1 AND id IN (SELECT value FROM json_each(?))`,
		)
			.bind(JSON.stringify(ids))
			.all<Pick<Share, "id" | "title" | "description">>();
		return results;
	}

	/** 共有したページと、その画像、全文、PDF。rest は /s/<id>/ のあと。ないものは null */
	async page(
		request: Request,
		id: string,
		rest: string,
		site: Site,
	): Promise<Response | null> {
		const share = await shareById(this.env, id);
		return share && sharedTalk(request, this.env, share, rest, site);
	}
}
