// /account/passkeys — パスキーの登録と削除。

import { KeyRound, Plus } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { AuthButton } from "~/components/auth-button";
import { Mark } from "~/components/mark";
import {
	deletePasskey,
	fetchPasskeys,
	type Passkey,
	redirectForReauth,
} from "~/lib/account-api";
import {
	passkeyErrorMessage,
	registerPasskey,
	supportsPasskeys,
} from "~/lib/passkeys";

const PATH = "/account/passkeys";

export function meta() {
	return [
		{ title: "パスキー｜アカウント" },
		{ name: "robots", content: "noindex,nofollow" },
	];
}

function formatDate(at: number): string {
	return new Date(at).toLocaleDateString("ja-JP");
}

export default function AccountPasskeysRoute() {
	const [passkeys, setPasskeys] = useState<Passkey[] | null>(null);
	const [error, setError] = useState<string | null>(null);
	/** 処理中のパスキーの ID。登録中は "new"。 */
	const [busy, setBusy] = useState<string | null>(null);

	const load = useCallback(async () => {
		try {
			setPasskeys(await fetchPasskeys());
		} catch (err) {
			setError(passkeyErrorMessage(err, "パスキーを取得できなかった"));
		}
	}, []);

	useEffect(() => {
		load();
	}, [load]);

	async function run(
		id: string,
		action: () => Promise<void>,
		fallback: string,
	): Promise<void> {
		setBusy(id);
		setError(null);
		try {
			await action();
			await load();
		} catch (err) {
			if (redirectForReauth(err, PATH)) return;
			setError(passkeyErrorMessage(err, fallback));
		} finally {
			setBusy(null);
		}
	}

	return (
		<div className="flex flex-col gap-6">
			<header>
				<Mark tone="ember">パスキー</Mark>
				<h1 className="mt-2 mb-1 font-medium text-[22px] text-fg-strong tracking-[-0.01em]">
					顔や指紋でサインインする
				</h1>
				<p className="m-0 text-[13px] text-fg-muted leading-[1.7]">
					パスワードの代わりに、端末の顔認証、指紋、PIN
					を使う。偽のサイトでは使えないので、パスワードより安全
				</p>
			</header>

			{error ? (
				<p role="alert" className="m-0 text-[12px] text-danger">
					{error}
				</p>
			) : null}

			{passkeys == null ? (
				error ? null : (
					<p className="m-0 text-[13px] text-fg-subtle">読み込み中…</p>
				)
			) : passkeys.length === 0 ? (
				<p className="m-0 text-[13px] text-fg-subtle">
					登録したパスキーはまだない
				</p>
			) : (
				<ul className="m-0 flex flex-col gap-2.5 p-0">
					{passkeys.map((item) => (
						<li
							key={item.id}
							className="flex items-start gap-4 rounded-md border border-line bg-surface-overlay px-4 py-3.5"
						>
							<KeyRound aria-hidden className="mt-1 size-4 text-brand" />
							<div className="min-w-0 flex-1">
								<p className="m-0 break-words text-[14px] text-fg-strong">
									{item.name}
								</p>
								<p className="mt-1 mb-0 text-[12px] text-fg-subtle">
									{formatDate(item.createdAt)} に登録・
									{item.lastUsedAt
										? `${formatDate(item.lastUsedAt)} に使用`
										: "まだ使っていない"}
								</p>
							</div>
							<AuthButton
								size="sm"
								variant="ghost"
								aria-label={`${item.name}（${formatDate(item.createdAt)} に登録）を削除`}
								disabled={busy !== null}
								onClick={() =>
									run(
										item.id,
										() => deletePasskey(item.id),
										"パスキーを削除できなかった",
									)
								}
							>
								{busy === item.id ? "削除中…" : "削除"}
							</AuthButton>
						</li>
					))}
				</ul>
			)}

			{supportsPasskeys() ? (
				<div>
					<AuthButton
						variant="primary"
						disabled={busy !== null || passkeys == null}
						onClick={() =>
							run("new", registerPasskey, "パスキーを登録できなかった")
						}
					>
						<Plus aria-hidden className="size-4" />
						{busy === "new" ? "登録中…" : "パスキーを登録"}
					</AuthButton>
				</div>
			) : (
				<p className="m-0 text-[13px] text-fg-muted">
					このブラウザはパスキーに対応していない
				</p>
			)}

			<p className="m-0 text-[12px] text-fg-subtle leading-[1.7]">
				端末をなくしたときは、ここから削除する。パスワードを再設定すると、登録したパスキーはすべて消える
			</p>
		</div>
	);
}
