import { Link } from "react-router";
import {
	Button,
	buttonVariants,
	EmptyState,
	EmptyStateActions,
	EmptyStateTitle,
} from "takibi-design-system";
import { useCopy } from "~/lib/locale";

interface MessageProps {
	title: string;
	retry?: () => void;
	/** 一覧へ戻るボタンを出すか */
	home?: boolean;
}

/** 見せるものがないときの、画面いっぱいの知らせ */
export function Message({ title, retry, home }: MessageProps) {
	const { errors } = useCopy();
	return (
		<EmptyState role="alert">
			<EmptyStateTitle>{title}</EmptyStateTitle>
			<EmptyStateActions>
				{retry && <Button onClick={retry}>{errors.retry}</Button>}
				{home && (
					<Link className={buttonVariants({ variant: "secondary" })} to="/">
						{errors.home}
					</Link>
				)}
			</EmptyStateActions>
		</EmptyState>
	);
}
