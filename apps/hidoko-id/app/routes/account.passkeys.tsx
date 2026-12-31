// 前のパスキーの画面の URL。ログイン方法の画面にまとめたので、そこへ送る。

import { redirect } from "react-router";

export const clientLoader = () => redirect("/account/credentials");

export default function AccountPasskeysRedirect() {
	return null;
}
