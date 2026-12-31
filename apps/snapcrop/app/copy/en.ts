// 英語の文言。画面はまずここで作り、日本語（ja.ts）はその訳から始める。
// ここを変えても、人が直した日本語は書き換えない（AGENTS.md の「文言」）。

export const en = {
	site: {
		tagline: "Capture, annotate, share",
		description:
			"Capture your screen, crop it, add arrows and text, then share. Everything happens in your browser.",
		author: "@kyamamoto9120",
		otherLanguage: "日本語",
	},

	open: {
		capture: "Capture screen",
		captureUnavailable: "Screen capture isn’t available in this browser",
		file: "Open image",
		paste: "Paste",
		orDrop: "or paste or drop an image",
		drop: "Drop to open",
		dropToReplace: "Drop to replace",
		nothingToPaste: "There’s no image on the clipboard.",
	},

	header: {
		undo: "Undo",
		redo: "Redo",
		zoomOut: "Zoom out",
		zoomIn: "Zoom in",
		zoomLevel: "Zoom level",
		zoomFit: "Fit to window",
		toLight: "Switch to light mode",
		toDark: "Switch to dark mode",
	},

	save: {
		download: "Download PNG",
		downloadFailed: "Couldn’t save the image. Please try again.",
		copy: "Copy",
		copied: "Copied",
		copyFailed: "Couldn’t copy. Try downloading instead.",
		share: "Share",
	},

	tools: {
		label: "Tools",
		crop: "Crop",
		rect: "Rectangle",
		arrow: "Arrow",
		text: "Text",
		highlight: "Highlighter",
		mosaic: "Pixelate",
		style: "Style: {name}",
		styles: {
			clean: "Clean",
			sketch: "Hand-drawn",
			emphasis: "Bold",
			soft: "Soft",
		},
		color: "Color",
		shapeColor: "Shapes and text",
		colorValue: "Color {value}",
	},

	crop: {
		ratio: "Aspect ratio",
		free: "Free",
		golden: "Golden ratio (1.618:1)",
		silver: "Silver ratio (1.414:1)",
		portrait: "Portrait",
		width: "Width (px)",
		height: "Height (px)",
		apply: "Crop",
		adjust: "Adjust",
		reset: "Reset",
	},

	selection: {
		label: "Options",
		thickness: "Thickness",
		thin: "Thin",
		medium: "Medium",
		thick: "Thick",
		align: "Alignment",
		left: "Align left",
		center: "Align center",
		right: "Align right",
		bold: "Bold",
		italic: "Italic",
		duplicate: "Duplicate",
		forward: "Bring forward",
		backward: "Send backward",
		delete: "Delete",
	},

	canvas: {
		image: "Image being edited",
		textInput: "Text",
		output: "Output",
	},

	shortcuts: {
		title: "Keyboard shortcuts",
		drag: "Drag",
		image: "Image",
		cropAll: "Crop to the whole image",
		view: "View",
		actualSize: "Actual size",
		pan: "Move around",
		tools: "Tools",
		style: "Change style",
		shapes: "Shapes",
		constrain: "Keep proportions or angle",
		cancel: "Cancel or deselect",
		duplicateDrag: "Duplicate and move",
		toFront: "Bring to front",
		toBack: "Send to back",
		move: "Move 1 px",
		moveMore: "Move 10 px",
		resize: "Resize rectangle",
	},

	legal: {
		privacy: "Privacy Policy",
		terms: "Terms of Use",
		back: "Back to snapcrop",
		updated: "Last updated: {date}",
		recipient: "Recipient",
		sent: "Information sent",
		purpose: "Purpose",
	},

	error: {
		notFound: "Page not found",
		unexpected: "Something went wrong. Please reload the page.",
	},
} as const;
