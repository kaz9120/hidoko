import { useRef, useState, useSyncExternalStore } from "react";
import { toast } from "takibi-design-system";
import { useSnapcrop } from "~/contexts/snapcrop-context";
import { readImageFromClipboard } from "~/lib/clipboard";
import { useCopy } from "~/lib/locale";
import { captureScreen, isScreenCaptureSupported } from "~/lib/screen-capture";

const noop = () => () => {};

/** 画像を取り込む 3 つの方法。ヘッダーのアイコンと、開いた直後の画面のボタンで使う */
export function useImageImport() {
	const { open } = useCopy();
	const { loadImageFromBlob } = useSnapcrop();
	const [isCapturing, setIsCapturing] = useState(false);
	const inputRef = useRef<HTMLInputElement>(null);
	// prerender の HTML では「撮れる」として描き、開いてから確かめる
	const canCapture = useSyncExternalStore(
		noop,
		isScreenCaptureSupported,
		() => true,
	);

	const capture = async () => {
		if (isCapturing) return;
		setIsCapturing(true);
		try {
			const blob = await captureScreen();
			if (blob) await loadImageFromBlob(blob, "screen-capture");
		} finally {
			setIsCapturing(false);
		}
	};

	const paste = async () => {
		const blob = await readImageFromClipboard();
		if (blob) {
			await loadImageFromBlob(blob, "clipboard");
		} else {
			toast.add({ title: open.nothingToPaste, type: "danger" });
		}
	};

	return {
		canCapture,
		isCapturing,
		capture,
		paste,
		openFile: () => inputRef.current?.click(),
		/** openFile が使う。画面のどこかに 1 つ置く */
		fileInput: (
			<input
				accept="image/*"
				className="hidden"
				onChange={async (event) => {
					const input = event.currentTarget;
					const file = input.files?.[0];
					if (file) await loadImageFromBlob(file);
					input.value = "";
				}}
				ref={inputRef}
				type="file"
			/>
		),
	};
}
