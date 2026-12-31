import { useState } from "react";
import { AuthField, AuthInput } from "~/components/auth-input";
import { PasswordStrength } from "~/components/password-strength";
import { useCopy } from "~/lib/locale";
import {
	isAcceptablePassword,
	PASSWORD_MAX,
	PASSWORD_MIN,
} from "~/lib/password";
import { scorePassword } from "~/lib/strength";

/** 新しいパスワードの入力。`password` は、条件を満たすまで null。 */
export function useNewPassword() {
	const [value, setValue] = useState("");
	return {
		value,
		setValue,
		password: isAcceptablePassword(value) ? value : null,
		reset: () => setValue(""),
	};
}

export function NewPasswordFields({
	state: { value, setValue },
	error,
}: {
	state: ReturnType<typeof useNewPassword>;
	error: string | null;
}) {
	const copy = useCopy();
	return (
		<>
			<AuthField
				label={copy.common.newPassword}
				htmlFor="new-password"
				hint={copy.common.passwordRule}
				error={error}
			>
				<AuthInput
					id="new-password"
					type="password"
					autoComplete="new-password"
					required
					minLength={PASSWORD_MIN}
					maxLength={PASSWORD_MAX}
					hasError={Boolean(error)}
					value={value}
					onChange={(e) => setValue(e.target.value)}
				/>
			</AuthField>
			{value ? <PasswordStrength score={scorePassword(value)} /> : null}
		</>
	);
}
