// 前の編集画面の URL。編集は /account に移したので、そこへ送る。

import { redirect } from "react-router";

export const clientLoader = () => redirect("/account");

export default function AccountProfileRedirect() {
	return null;
}
