import { cn } from "takibi-design-system";
import { useCopy } from "~/lib/locale";
import type { StrengthScore } from "~/lib/strength";

// 4 セグメントの強度メーター。暗い橙から明るい橙へ、弱→強 を表す。
// score 0 のセグメントだけは、空欄/baseline 未達なので落ち着いた色に寄せる。
const SEGMENT_TONES = [
	"bg-danger-solid",
	"bg-brand-active",
	"bg-brand",
	"bg-brand-hover",
] as const;

/** パスワード強度メーター。`scorePassword` の結果をそのまま受ける。 */
export function PasswordStrength({ score }: { score: StrengthScore }) {
	const copy = useCopy();
	const lit = score + 1;
	return (
		<div
			className="flex gap-1"
			role="progressbar"
			aria-valuemin={0}
			aria-valuemax={4}
			aria-valuenow={lit}
			aria-label={copy.common.passwordStrength}
		>
			{SEGMENT_TONES.map((tone, i) => (
				<span
					key={tone}
					className={cn(
						"h-1.5 flex-1 rounded-full transition-colors",
						i < lit ? tone : "bg-line",
					)}
				/>
			))}
		</div>
	);
}
