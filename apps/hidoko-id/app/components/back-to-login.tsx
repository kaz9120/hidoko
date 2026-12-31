import { ArrowLeft } from "lucide-react";
import { Link } from "react-router";
import { useCopy } from "~/lib/locale";

export function BackToLogin() {
	const copy = useCopy();
	return (
		<div className="mt-8 text-center">
			<Link
				to="/signin"
				className="inline-flex items-center gap-1.5 font-medium text-[13px] text-brand hover:text-brand-hover"
			>
				<ArrowLeft aria-hidden className="size-3.5" />
				{copy.common.backToLogin}
			</Link>
		</div>
	);
}
