import { Fill } from "app-kit/copy";
import { External } from "~/components/external";
import { EM_OASIS_URL, LIKES } from "~/data/profile";
import portrait from "~/images/profile.webp";
import { useCopy } from "~/lib/locale";

export function About() {
	const { about, profile } = useCopy();
	return (
		<div className="grid gap-8 min-[880px]:grid-cols-[200px_1fr] min-[880px]:gap-14">
			<img
				alt={profile.name}
				className="size-28 rounded-full object-cover min-[880px]:size-[200px]"
				decoding="async"
				height={400}
				loading="lazy"
				src={portrait}
				width={400}
			/>
			<div className="max-w-[40em] text-base leading-[2] text-fg">
				<p className="m-0">{about.work}</p>
				<p className="mt-5 mb-0">{about.shogi}</p>
				<p className="mt-5 mb-0">
					<Fill
						text={about.community}
						values={{
							name: (
								<External
									className="text-brand underline-offset-4 hover:underline"
									href={EM_OASIS_URL}
								>
									EM Oasis
								</External>
							),
						}}
					/>
				</p>
				<ul
					aria-label={about.likesLabel}
					className="mt-8 mb-0 flex list-none flex-wrap gap-2 p-0"
				>
					{LIKES.map((like) => (
						<li
							className="rounded-full border px-3.5 py-1 text-sm leading-normal text-fg-muted"
							key={like}
						>
							{about.likes[like]}
						</li>
					))}
				</ul>
			</div>
		</div>
	);
}
