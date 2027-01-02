import { useParams } from "react-router";
import { ArticlePage } from "~/components/article-page";
import { Message } from "~/components/message";
import { TalkPage } from "~/components/talk-page";
import { ThemePage } from "~/components/theme-page";
import { ApiError, errorText, useResource, type WorkDetail } from "~/lib/api";
import { useCopy } from "~/lib/locale";
import { pageMeta } from "~/lib/page-meta";

export const meta = () => pageMeta((copy) => copy.works.page);

export default function WorkRoute() {
	const { id = "" } = useParams();
	const copy = useCopy();
	const { data, error, reload } = useResource<WorkDetail>(`/api/works/${id}`);
	const missing = error instanceof ApiError && error.status === 404;
	if (!data || missing) {
		return error ? (
			<Message
				home
				retry={missing ? undefined : reload}
				title={errorText(copy, error)}
			/>
		) : null;
	}
	const Page = data.theme ? ThemePage : data.talk ? TalkPage : ArticlePage;
	return <Page key={id} reload={reload} work={data} />;
}
