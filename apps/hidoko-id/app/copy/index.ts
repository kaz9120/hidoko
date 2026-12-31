import { defineCopy } from "app-kit/copy";
import { en } from "./en";
import { ja } from "./ja";

export type Copy = typeof en;

export const getCopy = defineCopy(en, ja);

/** エラーコードに対応する文言。なければ `fallback`。 */
export function errorText(
	{ errors }: Copy,
	code: string | null | undefined,
	fallback: string = errors.default,
): string {
	return code && Object.hasOwn(errors, code)
		? errors[code as keyof typeof errors]
		: fallback;
}
