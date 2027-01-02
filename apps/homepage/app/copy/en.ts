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
		promise:
			"I want to create as many moments as I can when “I wonder if this is possible” turns into “I did it!”",
	},

	sections: {
		about: "About",
		projects: "Projects",
		talks: "Talks",
		writing: "Writing",
		media: "Press",
	},

	about: {
		work: "I’m an engineering manager at MOSH. I started out building railway systems, moved to the web at 28, spent seven years on social media marketing tools, and joined MOSH in 2025.",
		shogi:
			"I discovered computer shogi in fifth grade and placed 9th at the 2015 World Computer Shogi Championship. After seven years away, I’m taking it on again, this time together with AI.",
		community:
			"I also run {name}, a place where engineering managers can talk openly.",
		likesLabel: "Likes",
		likes: {
			camping: "Camping",
			shogi: "Shogi",
			swallows: "Tokyo Yakult Swallows",
			dqw: "Dragon Quest Walk",
			travel: "Travel",
			puzzles: "Puzzle hunts",
		},
	},

	projects: {
		himawari: {
			name: "Himawari",
			description:
				"A shogi engine. AI writes the code and I make the calls, aiming for the World Computer Shogi Championship in May 2027.",
		},
		quiz: {
			name: "Kyoyo Quiz",
			description: "A general knowledge quiz, ten questions at a time.",
		},
		snapcrop: {
			name: "snapcrop",
			description: "Capture, crop, and annotate screenshots in the browser.",
		},
		noteOgp: {
			name: "note Cover Image",
			description: "Make a cover image for a note article in the browser.",
		},
	},

	talks: {
		next: "Up next",
	},

	contact: {
		title: "Come say hi",
		body: "For talks, writing, or anything about community, send me a DM on X.",
		button: "DM on X",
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
