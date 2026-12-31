// y-kaz.com in English. The source for ja.ts, in the order of the page.

export const en = {
	site: {
		title: "y-kaz.com — Kazumasa Yamamoto",
		description:
			"The personal site of Kazumasa Yamamoto, an engineer who loves campfires.",
		otherLanguage: "日本語",
	},

	profile: {
		name: "Kazumasa Yamamoto",
		otherName: "山本 一将",
		tagline: "An engineer who loves campfires.",
	},

	sections: {
		about: "About",
		writing: "Writing",
		talks: "Talks",
		media: "Press",
		projects: "Projects",
	},

	about: {
		work: "Work",
		community: "Community",
		background: "Background",
		likes: "Likes",
		role: "Engineering Manager at MOSH",
		lineApi: "LINE API Platform Evangelist",
		emOasis: "EM Oasis organizer",
		shogiChampionship: "9th place, 2015 World Computer Shogi Championship",
		swallows: "Tokyo Yakult Swallows",
		shogi: "Shogi",
		camping: "Camping",
		dqw: "Dragon Quest Walk",
		travel: "Travel",
		puzzles: "Puzzle hunts",
	},

	projects: {
		snapcrop: {
			name: "snapcrop",
			description: "Capture, crop, and annotate screenshots in the browser.",
		},
		noteOgp: {
			name: "note Cover Image",
			description: "Make a cover image for a note article in the browser.",
		},
	},

	legal: {
		privacy: "Privacy Policy",
		updated: "Last updated: {date}",
	},

	error: {
		notFound: "Page not found",
		unexpected: "Something went wrong. Please reload the page.",
		home: "Back to y-kaz.com",
	},
} as const;
