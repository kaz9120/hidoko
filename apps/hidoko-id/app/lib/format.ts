import type { Locale } from "app-kit/copy";

export function formatDate(locale: Locale, at: number): string {
	return new Date(at).toLocaleDateString(locale, { dateStyle: "medium" });
}

export function formatDateTime(locale: Locale, at: number): string {
	return new Date(at).toLocaleString(locale, {
		dateStyle: "medium",
		timeStyle: "short",
	});
}
