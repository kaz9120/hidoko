import { Message } from "~/components/message";
import { useCopy } from "~/lib/locale";
import { pageMeta } from "~/lib/page-meta";

export const meta = () => pageMeta((copy) => copy.errors.notFound);

export default function NotFound() {
	return <Message title={useCopy().errors.notFound} home />;
}
