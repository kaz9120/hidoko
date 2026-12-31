import { ImagePlusIcon, ImageUpIcon, XIcon } from "lucide-react";
import { type ChangeEvent, useRef } from "react";
import {
	Button,
	Tooltip,
	TooltipContent,
	TooltipTrigger,
} from "takibi-design-system";
import { useCopy } from "~/lib/locale";

/**
 * 画像アップロード（クリック起動のみ）。
 * 選択されたファイルは FileReader で dataURL 化して onChange に渡す。
 * 親側で localStorage と整合させる責任を持つ。
 */
export function ImageField({
	value,
	onChange,
}: {
	value: string | null;
	onChange: (next: string | null) => void;
}) {
	const { photo } = useCopy();
	const inputRef = useRef<HTMLInputElement | null>(null);

	const handlePick = (file: File | undefined) => {
		if (!file) return;
		const reader = new FileReader();
		reader.onload = () => {
			if (typeof reader.result === "string") onChange(reader.result);
		};
		reader.readAsDataURL(file);
	};

	const handleChange = (event: ChangeEvent<HTMLInputElement>) => {
		handlePick(event.target.files?.[0]);
		event.target.value = "";
	};

	const openPicker = () => inputRef.current?.click();

	return (
		<div className="flex flex-col gap-2">
			{value ? (
				<div className="relative">
					<button
						type="button"
						aria-label={photo.replace}
						onClick={openPicker}
						className="group relative block w-full overflow-hidden rounded-md border border-line bg-surface transition-colors hover:border-brand focus-visible:outline-2 focus-visible:outline-focus focus-visible:outline-offset-2"
					>
						<img
							src={value}
							alt=""
							className="block aspect-[1280/670] w-full object-cover"
						/>
						<span className="absolute right-2 bottom-2 grid size-8 place-items-center rounded-md bg-surface-overlay text-fg shadow-pop">
							<ImageUpIcon className="size-4" strokeWidth={1.75} />
						</span>
					</button>
					<Tooltip>
						<TooltipTrigger
							render={
								<Button
									type="button"
									aria-label={photo.remove}
									className="absolute top-2 right-2 bg-surface-overlay text-fg shadow-pop"
									onClick={() => onChange(null)}
									size="icon-sm"
									variant="ghost"
								/>
							}
						>
							<XIcon />
						</TooltipTrigger>
						<TooltipContent>{photo.remove}</TooltipContent>
					</Tooltip>
				</div>
			) : (
				<button
					type="button"
					onClick={openPicker}
					className="flex h-20 w-full items-center justify-center gap-2 rounded-md border border-dashed border-line bg-surface text-fg-muted text-sm transition-colors hover:border-brand hover:text-fg"
				>
					<ImagePlusIcon className="size-4" strokeWidth={1.75} />
					{photo.add}
				</button>
			)}
			<input
				ref={inputRef}
				type="file"
				accept="image/*"
				className="hidden"
				onChange={handleChange}
			/>
		</div>
	);
}
