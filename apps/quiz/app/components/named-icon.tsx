import type { ReactElement } from "react";
import { Tooltip, TooltipContent, TooltipTrigger } from "takibi-design-system";

/** アイコンだけのボタンやリンクに、名前を付ける。重ねると見え、読み上げにも使う */
export function NamedIcon({
	label,
	children,
}: {
	label: string;
	children: ReactElement;
}) {
	return (
		<Tooltip>
			<TooltipTrigger aria-label={label} render={children} />
			<TooltipContent>{label}</TooltipContent>
		</Tooltip>
	);
}
