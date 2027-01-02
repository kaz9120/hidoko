import type { ReactElement, ReactNode } from "react";
import {
	Button,
	type ButtonProps,
	Kbd,
	Tooltip,
	TooltipContent,
	TooltipTrigger,
} from "takibi-design-system";

interface TipProps {
	label: string;
	/** 同じことができるキー */
	keys?: string;
	children: ReactElement<Record<string, unknown>>;
}

/** 重ねると、操作の名前とキーを出す */
export const Tip = ({ label, keys, children }: TipProps) => (
	<Tooltip>
		<TooltipTrigger render={children} />
		<TooltipContent>
			{label}
			{keys && <Kbd>{keys}</Kbd>}
		</TooltipContent>
	</Tooltip>
);

/** アイコンだけのボタン */
export const IconButton = ({
	label,
	keys,
	children,
	...props
}: ButtonProps & { label: string; keys?: string; children: ReactNode }) => (
	<Tip keys={keys} label={label}>
		<Button aria-label={label} size="icon" variant="ghost" {...props}>
			{children}
		</Button>
	</Tip>
);
