import { ToggleGroup, ToggleGroupItem } from "takibi-design-system";
import { useCopy } from "~/lib/locale";

const THICKNESSES = [
	{ id: "sm", label: "thin" },
	{ id: "md", label: "medium" },
	{ id: "lg", label: "thick" },
] as const;

type Thickness = (typeof THICKNESSES)[number]["id"];

/** 線の太さを 3 段階から選ぶ。ボタンの中の線の高さは、図形の種類ごとに barHeights で渡す */
export function ThicknessPicker({
	value,
	onChange,
	barHeights,
}: {
	value: Thickness;
	onChange: (thickness: Thickness) => void;
	barHeights: Record<Thickness, number>;
}) {
	const { selection } = useCopy();
	return (
		<ToggleGroup
			aria-label={selection.thickness}
			onValueChange={(next) => {
				if (next[0]) onChange(next[0] as Thickness);
			}}
			size="sm"
			value={[value]}
			variant="outline"
		>
			{THICKNESSES.map(({ id, label }) => (
				<ToggleGroupItem
					aria-label={selection[label]}
					key={id}
					title={selection[label]}
					value={id}
				>
					<span
						className="block w-3.5 rounded-[1px] bg-current"
						style={{ height: barHeights[id] }}
					/>
				</ToggleGroupItem>
			))}
		</ToggleGroup>
	);
}
