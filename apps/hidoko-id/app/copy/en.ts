// 英語の文言。画面はまずここで作り、日本語（ja.ts）はその訳から始める。
// ここを変えても、人が直した日本語は書き換えない（AGENTS.md の「文言」）。

export const en = {
	common: {
		site: "Account",
		email: "Email",
		password: "Password",
		newPassword: "New password",
		confirmPassword: "Confirm password",
		passwordRule: "At least 12 characters, with letters and numbers",
		passwordMismatch: "Passwords don’t match.",
		passwordStrength: "Password strength",
		login: "Log in",
		logout: "Log out",
		createAccount: "Create account",
		google: "Continue with Google",
		or: "or",
		send: "Send",
		save: "Save",
		backToLogin: "Back to log in",
		loading: "Loading…",
		listSeparator: " · ",
		otherLanguage: "日本語",
	},

	apps: {
		"note-ogp": "note Cover Image",
		quiz: "Kyoyo Quiz",
	},

	authorize: {
		page: "Connect an app",
		title: "Allow {client} to connect?",
		permissions: "It will be able to",
		useApp: "Use your {app} data",
		account: "Account",
		provider: "Provider",
		redirect: "Redirects to",
		loopback:
			"This request comes from an app on this device. If you didn’t start it, cancel.",
		cancel: "Cancel",
		approve: "Allow",
		revocable: "You can disconnect it anytime in your account settings.",
		failed: "Couldn’t connect",
		failedReason: "Go back to the app and try again.",
	},

	scopes: {
		profile: "See your display name and avatar",
		email: "See your email address",
	},

	login: {
		verified: "Your email address is verified.",
		forgot: "Forgot your password?",
		passkey: "Log in with a passkey",
		googleFailed: "Couldn’t log in with Google. Please try again.",
	},

	signup: {
		agree: "I agree to the {terms} and {privacy}",
		terms: "Terms of Service",
		privacy: "Privacy Policy",
	},

	mailSent: {
		title: "Check your email",
		verify: "Open the link sent to {email} within 24 hours.",
		reset: "Open the link sent to {email} within 1 hour.",
		openInbox: "Open inbox",
		resend: "Resend",
		resendWait: "Resend ({seconds}s)",
		otherEmail: "Use a different email",
	},

	setPassword: {
		title: "Set a password",
		verify:
			"You’re in a different browser from the one you signed up with, so please set your password again.",
		reset:
			"This logs you out of your other devices and connected apps, and removes your passkeys.",
		submit: "Set password",
		linkDead: "This link doesn’t work",
		linkDeadReason: "It has expired or has already been used.",
		retry: "Start over",
	},

	reset: {
		title: "Reset your password",
		lead: "We’ll email you a reset link.",
		done: "Password changed",
	},

	returning: {
		title: "Redirecting…",
		manual: "Not redirected? Continue here",
		blocked: "Couldn’t redirect you",
		blockedReason: "Go back to the app and log in again.",
	},

	account: {
		nav: {
			label: "Account settings",
			profile: "Profile",
			credentials: "Email and password",
			passkeys: "Passkeys",
			apps: "Connected apps",
			sessions: "Your devices",
			delete: "Delete account",
		},
		profile: {
			edit: "Edit",
			editTitle: "Edit profile",
			displayName: "Display name",
			avatarUrl: "Avatar image URL",
			unset: "Not set",
			saved: "Saved",
		},
		email: {
			lead: "The change takes effect when you open the link sent to your new address.",
			newEmail: "New email",
			submit: "Send link",
			sent: "We sent a link to {email}.",
			changed: "Your email address has been changed.",
		},
		password: {
			lead: "Changing it logs you out of your other devices and connected apps.",
			current: "Current password",
			submit: "Change password",
			changed: "Your password has been changed.",
		},
		passkeys: {
			lead: "Log in with your face, fingerprint, or PIN.",
			empty: "No passkeys yet.",
			created: "Added {date}",
			lastUsed: "Last used {date}",
			add: "Add a passkey",
			remove: "Remove",
			removeLabel: "Remove {name} (added {date})",
			unsupported: "This browser doesn’t support passkeys.",
		},
		apps: {
			empty: "No connected apps.",
			created: "Connected {date}",
			disconnect: "Disconnect",
			disconnectLabel: "Disconnect {name}",
		},
		sessions: {
			current: "This device",
			lastSeen: "Last active {time}",
			unknownDevice: "Unknown device",
			unknownBrowser: "Browser",
			logoutOthers: "Log out other devices",
			logoutOthersConfirm: "Log out other devices ({count})?",
		},
		delete: {
			lead: "This deletes all your account data and can’t be undone.",
			confirm: "To confirm, type {email}",
			submit: "Delete account",
		},
	},

	errors: {
		default: "Something went wrong. Please try again later.",
		rate_limited: "Too many attempts. Wait about a minute and try again.",
		bot_check_failed: "Verification failed. Reload the page and try again.",
		unauthenticated: "Please log in.",
		reauth_required: "For your security, please log in again.",
		invalid_email: "Enter a valid email address.",
		invalid_password:
			"Use at least 12 characters, with both letters and numbers.",
		invalid_credentials: "Incorrect email or password.",
		token_expired: "This link is invalid or has expired. Please start over.",
		current_password_required: "Enter your current password.",
		current_password_mismatch: "Your current password is incorrect.",
		email_unchanged: "That’s already your email address.",
		email_taken: "This email address is already in use.",
		confirm_email_mismatch: "The email address doesn’t match.",
		invalid_avatar: "Enter a URL that starts with https://.",
		invalid_passkey: "Couldn’t verify the passkey. Please try again.",
		unknown_passkey: "This passkey isn’t registered. Log in another way.",
		already_registered: "This device already has a passkey.",
		too_many_passkeys:
			"You’ve reached the passkey limit. Remove one you don’t use.",
		email_not_verified:
			"Your Google account’s email isn’t verified. Verify it with Google and try again.",
		link_requires_password:
			"This email already has an account. Log in with your password.",
		page_not_found: "Page not found.",
	},

	passkeyNames: {
		service: "y-kaz.com",
		unknown: "Passkey",
		apple: "Apple Passwords",
		google: "Google Password Manager",
		macChrome: "Chrome on Mac",
		windows: "Windows Hello",
		onePassword: "1Password",
		bitwarden: "Bitwarden",
	},

	mail: {
		ignore: "If this wasn’t you, you can ignore this email.",
		secure: "If this wasn’t you, reset your password right away.",
		verify: {
			subject: "Verify your email address",
			body: "Open this link within 24 hours to finish creating your account.",
		},
		reset: {
			subject: "Reset your password",
			body: "Open this link within 1 hour to set a new password.",
		},
		accountExists: {
			subject: "You already have an account",
			body: "This email address already has an account. Use this link to log in or reset your password.",
		},
		emailChange: {
			subject: "Confirm your new email address",
			body: "Open this link within 24 hours to change your account’s email address from {email} to this one.",
		},
		emailChangeNotice: {
			subject: "Your email address is being changed",
			body: "The new address is {email}. The change takes effect when the link sent there is opened.",
		},
		passkeyAdded: {
			subject: "A passkey was added",
			body: "A passkey was added to your account.",
		},
		passkeyRemoved: {
			subject: "A passkey was removed",
			body: "A passkey was removed from your account.",
		},
	},
} as const;
