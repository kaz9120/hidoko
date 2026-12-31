// note Cover Image in English. The source for ja.ts, in the order of the screen.

export const en = {
	site: {
		name: "note Cover Image",
		tagline: "A photo, a title, done",
		description:
			"Make a cover image for your note.com article right in the browser. Add a photo and a title, pick a layout, and download the PNG.",
		otherLanguage: "日本語",
	},

	header: {
		toLight: "Light mode",
		toDark: "Dark mode",
	},

	sample: {
		title: "Why I Write Code Late at Night",
		brand: "Your Name",
	},

	preview: {
		inFeed: "Preview in feed",
		showPanel: "Show settings",
		hidePanel: "Hide settings",
	},

	photo: {
		heading: "Photo",
		add: "Add a photo",
		alt: "Your photo",
		replace: "Replace",
		remove: "Remove",
	},

	title: {
		heading: "Title",
		tooSmall: "Too small to read in the note feed. Try a shorter title.",
		issue: "Issue",
		date: "Date",
		openCalendar: "Open calendar",
	},

	layout: {
		heading: "Layout",
		kind: "Cover type",
		regular: "Regular",
		milestone: "Milestone",
		names: {
			a1: "Classic",
			b1: "Headline",
			b7: "Top right",
			c1: "Right column",
			c11: "Center column",
			d5: "Title page",
			d6: "Centered, big number",
			e7: "Off-center",
			f7: "Floating band",
			g7: "Table of contents",
			g10: "Diagonal, big number",
			h1: "Auto",
		},
		milestones: {
			watermark: "Watermark number",
			hero: "Hero number",
			kanji: "Kanji number",
		},
		darken: "Darken photo",
		darkenAuto: "Auto",
		darkenAlways: "Always",
	},

	series: {
		heading: "Series",
		brand: "Name on the cover",
		mark: "Flame mark",
		show: "Show",
		hide: "Hide",
	},

	save: {
		download: "Download PNG",
		saving: "Saving…",
		downloaded: "Downloaded",
		failed: "Couldn’t save the image. Please try again.",
	},

	reset: {
		button: "Start over",
		title: "Start over?",
		body: "Everything goes back to the defaults, and your photo is removed. This can’t be undone.",
		cancel: "Cancel",
	},

	legal: {
		privacy: "Privacy",
		terms: "Terms",
		back: "Back to note Cover Image",
		updated: "Last updated: {date}",
	},

	error: {
		notFound: "Page not found",
		unexpected: "Something went wrong. Please reload the page.",
	},
} as const;
