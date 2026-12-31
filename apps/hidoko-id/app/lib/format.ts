export function formatDate(at: number): string {
	return new Date(at).toLocaleDateString("ja-JP");
}

export function formatDateTime(at: number): string {
	return new Date(at).toLocaleString("ja-JP", {
		dateStyle: "short",
		timeStyle: "short",
	});
}
