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

/** 新しいパスワードと確認の入力。`password` は、2 つが揃って条件を満たすまで null。 */
export function useNewPassword() {
	const [value, setValue] = useState("");
	const [confirm, setConfirm] = useState("");
	return {
		value,
		setValue,
		confirm,
		setConfirm,
		password: isAcceptablePassword(value) && value === confirm ? value : null,
		reset() {
			setValue("");
			setConfirm("");
		},
	};
}

export function NewPasswordFields({
	state,
	error,
}: {
	state: ReturnType<typeof useNewPassword>;
	error: string | null;
}) {
	const copy = useCopy();
	const { value, setValue, confirm, setConfirm } = state;
	const mismatch = confirm.length > 0 && confirm !== value;
	const shared = {
		type: "password",
		autoComplete: "new-password",
		required: true,
		minLength: PASSWORD_MIN,
		maxLength: PASSWORD_MAX,
	} as const;
	return (
		<>
			<AuthField
				label={copy.common.newPassword}
				htmlFor="new-password"
				hint={copy.common.passwordRule}
			>
				<AuthInput
					{...shared}
					id="new-password"
					value={value}
					onChange={(e) => setValue(e.target.value)}
				/>
			</AuthField>
			{value ? <PasswordStrength score={scorePassword(value)} /> : null}
			<AuthField
				label={copy.common.confirmPassword}
				htmlFor="confirm-password"
				error={mismatch ? copy.common.passwordMismatch : error}
			>
				<AuthInput
					{...shared}
					id="confirm-password"
					hasError={mismatch || Boolean(error)}
					value={confirm}
					onChange={(e) => setConfirm(e.target.value)}
				/>
			</AuthField>
		</>
	);
}
