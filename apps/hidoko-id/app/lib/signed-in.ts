import { useCallback } from "react";
import { useNavigate } from "react-router";
import { resetAccount } from "./account-data";
import type { SigninResponse } from "./auth-api";

/** サインインのあとに移る。このサイトのアカウントの画面へは、読み込み直さずに切り替える。 */
export function useSignedIn(): (res: SigninResponse) => void {
	const navigate = useNavigate();
	return useCallback(
		({ redirectTo, me }) => {
			if (!me) {
				window.location.href = redirectTo;
				return;
			}
			resetAccount(me);
			navigate(redirectTo === "/" ? "/account" : redirectTo);
		},
		[navigate],
	);
}
