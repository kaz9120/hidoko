// スライドの一覧と記事の一覧で同じ、読み込みと作成。

import { useNavigate } from "react-router";
import { toast } from "takibi-design-system";
import { Message } from "~/components/message";
import { call, errorText, useResource, WORKS, type WorkItem } from "~/lib/api";
import { useCopy } from "~/lib/locale";

/** instead は、一覧の代わりに出すもの */
export function useWorks(kind: WorkItem["kind"]) {
	const copy = useCopy();
	const { data, error, reload } = useResource<{ works: WorkItem[] }>(WORKS);
	const works = data?.works.filter((work) => work.kind === kind) ?? [];
	const instead =
		!data && error ? (
			<Message retry={reload} title={errorText(copy, error)} />
		) : null;
	/** まだ何も作っていない */
	const isNew = data?.works.length === 0;
	return { works, instead, isNew };
}

/** 作って、すぐに開く */
export function useCreate(kind: "article" | "talk") {
	const copy = useCopy();
	const navigate = useNavigate();
	return async () => {
		try {
			const { id } = await call<{ id: string }>("POST", WORKS, {
				kind,
				title: copy.works.untitled,
			});
			navigate(`/works/${id}`);
		} catch (err) {
			toast.add({ title: errorText(copy, err), type: "danger" });
		}
	};
}

export const dateOf = (work: WorkItem) => work.date?.replaceAll("-", "/");
