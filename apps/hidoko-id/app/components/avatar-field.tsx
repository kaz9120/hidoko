import { UserRound } from "lucide-react";
import { useRef, useState } from "react";
import { useRevalidator } from "react-router";
import { AuthButton } from "~/components/auth-button";
import { deleteAvatar, uploadAvatar } from "~/lib/account-api";
import { ApiError, errorMessage } from "~/lib/auth-api";
import { squareJpeg } from "~/lib/image";
import { useCopy } from "~/lib/locale";

/** アバター画像。選ぶとすぐに保存する。 */
export function AvatarField({ url }: { url: string | null }) {
	const copy = useCopy();
	const text = copy.account.profile;
	const { revalidate } = useRevalidator();
	const input = useRef<HTMLInputElement>(null);
	const [busy, setBusy] = useState(false);
	const [error, setError] = useState<string | null>(null);

	async function run(action: () => Promise<void>) {
		setBusy(true);
		setError(null);
		try {
			await action();
			await revalidate();
		} catch (err) {
			setError(errorMessage(err));
		} finally {
			setBusy(false);
		}
	}

	async function upload(file: File) {
		const image = await squareJpeg(file).catch(() => {
			throw new ApiError(400, "invalid_avatar");
		});
		await uploadAvatar(image);
	}

	return (
		<div className="flex flex-col gap-2">
			<div className="flex items-center gap-4">
				<span className="grid size-16 shrink-0 place-items-center overflow-hidden rounded-full border border-line bg-surface-overlay text-fg-subtle">
					{url ? (
						<img src={url} alt={text.avatar} className="size-full" />
					) : (
						<UserRound aria-hidden className="size-7" />
					)}
				</span>
				<input
					ref={input}
					type="file"
					// HEIC を外しておくと、iPhone が JPEG に直して渡してくれる。
					accept="image/jpeg,image/png,image/webp"
					aria-label={text.avatar}
					className="hidden"
					onChange={(event) => {
						const file = event.target.files?.[0];
						event.target.value = "";
						if (file) run(() => upload(file));
					}}
				/>
				<AuthButton
					size="sm"
					disabled={busy}
					onClick={() => input.current?.click()}
				>
					{text.chooseAvatar}
				</AuthButton>
				{url ? (
					<AuthButton
						size="sm"
						variant="ghost"
						disabled={busy}
						onClick={() => run(deleteAvatar)}
					>
						{text.removeAvatar}
					</AuthButton>
				) : null}
			</div>
			{error ? (
				<p role="alert" className="m-0 text-[12px] text-danger">
					{error}
				</p>
			) : null}
		</div>
	);
}
