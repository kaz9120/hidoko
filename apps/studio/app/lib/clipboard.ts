import { toast } from "takibi-design-system";
import type { Copy } from "~/copy";

export async function copyText(
	{ common, errors }: Copy,
	text: string,
	description?: string,
) {
	try {
		await navigator.clipboard.writeText(text);
		toast.add({ title: common.copied, description });
	} catch {
		toast.add({ title: errors.copyFailed, type: "danger" });
	}
}
