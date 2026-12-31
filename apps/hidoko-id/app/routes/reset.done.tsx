import { useNavigate } from "react-router";
import { AuthButton } from "~/components/auth-button";
import { AuthPage, PageTitle } from "~/components/auth-page";
import { useCopy } from "~/lib/locale";
import { pageMeta } from "~/lib/page-meta";

export const meta = () => pageMeta((copy) => copy.reset.done);

export default function ResetDoneRoute() {
	const copy = useCopy();
	const navigate = useNavigate();
	return (
		<AuthPage className="text-center">
			<PageTitle>{copy.reset.done}</PageTitle>
			<AuthButton
				type="button"
				variant="primary"
				size="lg"
				className="mt-6"
				onClick={() => navigate("/signin")}
			>
				{copy.common.login}
			</AuthButton>
		</AuthPage>
	);
}
