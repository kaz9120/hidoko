// 英語の文言。画面はまずここで作り、日本語（ja.ts）はその訳から始める。
// ここを変えても、人が直した日本語は書き換えない（AGENTS.md の「文言」）。

export const en = {
	site: {
		name: "Brand Studio",
		title: "Brand Studio — Write articles and slides with AI",
		description:
			"A place for your articles and slides. Connect your AI assistant, and write together.",
	},

	common: {
		cancel: "Cancel",
		copyLink: "Copy link",
		copied: "Copied",
		otherLanguage: "日本語",
	},

	welcome: {
		lead: "Write articles and slides with your AI assistant.",
		login: "Log in",
		notMember: "Brand Studio isn’t open to everyone yet",
	},

	menu: {
		open: "Menu",
		guides: "Writing guides",
		connect: "Connect AI",
		plan: "Plan",
		account: "Account",
		logout: "Log out",
	},

	works: {
		page: "Works",
		search: "Search",
		kind: "Kind",
		all: "All",
		articles: "Articles",
		talks: "Slides",
		create: "New article",
		untitled: "Untitled",
		draft: "Draft",
		empty: "Nothing here yet",
		connect: "Connect AI",
		noMatch: "No matches",
	},

	article: {
		title: "Title",
		view: "View",
		edit: "Edit",
		preview: "Preview",
		body: "Text",
		save: "Save",
		saved: "Saved",
		addImage: "Add image",
		more: "More",
		copyForNote: "Copy for note",
		imagesLeft: "Add the images on note: {count}",
		noteImage: "(Image {number}/{total}: {file})",
		noteCaption: "(Image {number}/{total}: {file} | Caption: {caption})",
		openNote: "Open on note",
		importNote: "Get published version",
		noteUrl: "note URL",
		importAction: "Get",
		conflict: "Someone else changed this article",
		conflictLead: "If you load the new one, your changes are lost.",
		keepMine: "Keep mine",
		keepTheirs: "Load the new one",
	},

	talk: {
		play: "Play",
		presenter: "Presenter view",
		publish: "Publish",
		published: "Published",
		audience: "Who can see it",
		link: "Anyone with the link",
		everyone: "Everyone",
		address: "Address",
		addressTaken: "This address is already used",
		addressInvalid: "Use lowercase letters, numbers, and hyphens",
		update: "Publish changes",
		preparing: "The PDF will be ready in a few minutes",
		stop: "Unpublish",
		stopTitle: "Unpublish these slides?",
		stopLead: "The link will stop working.",
	},

	player: {
		previous: "Previous",
		next: "Next",
		overview: "Overview",
		fullscreen: "Full screen",
		copyText: "Copy text",
		copied: "Copied",
		pdf: "PDF",
		keys: "n: notes ・ o: overview ・ p: presenter view ・ f: full screen",
		resetTimer: "r: reset timer",
		upNext: "Next",
		end: "End",
		notes: "Notes",
	},

	slidesSite: {
		description:
			"Slides by Kazumasa Yamamoto, an engineer who loves campfires.",
		owner: "Kazumasa Yamamoto",
		empty: "No slides yet",
		notFound: "Page not found",
		home: "All slides",
		speaker: "Speaker",
		event: "Event",
		date: "Date",
		summary: "Summary",
		onScreen: "On screen",
		said: "Said",
	},

	remove: {
		action: "Delete",
		title: "Delete “{title}”?",
		lead: "You can’t undo this.",
	},

	guides: {
		page: "Writing guides",
		lead: "Your AI assistant reads these before it writes.",
		file: "Guide",
	},

	connect: {
		page: "Connect AI",
		url: "MCP URL",
		claudeCode: "Claude Code",
		claudeCodeLead: "Adds the connection and the writing skills.",
	},

	plan: {
		page: "Plan",
		storage: "Storage",
		checks: "AI slide checks this month",
		used: "{used} of {limit}",
		free: "Free",
		plus: "Plus",
		unlimited: "Unlimited",
		freePrice: "¥0",
		plusPrice: "¥500 a month",
		checksLimit: "{count} AI slide checks a month",
		current: "Current plan",
		soon: "Coming soon",
	},

	errors: {
		default: "Something went wrong. Try again.",
		offline: "Couldn’t connect. Check your connection and try again.",
		loginFailed: "Couldn’t log in. Try again.",
		notFound: "Page not found",
		workNotFound: "This work doesn’t exist",
		tooLarge: "Images can be up to 20 MB",
		storageFull:
			"Your storage is full. Delete images or works you no longer need.",
		notImage: "This file type isn’t supported",
		notNote: "Enter the URL of a published note article",
		copyFailed: "Couldn’t copy",
		retry: "Try again",
		home: "Back to works",
	},
};
