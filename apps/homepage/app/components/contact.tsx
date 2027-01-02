import { SendIcon } from "lucide-react";
import { buttonVariants, cn } from "takibi-design-system";
import { External } from "~/components/external";
import { X_URL } from "~/data/profile";
import { useCopy } from "~/lib/locale";

export function Contact() {
	const { contact } = useCopy();
	return (
		<section
			className="ykz-glow border-t border-line-subtle px-[var(--ykz-pad)] py-[clamp(80px,12vh,136px)] text-center"
			id="contact"
		>
			<h2 className="m-0 text-3xl font-semibold text-fg-strong [word-break:auto-phrase]">
				{contact.title}
			</h2>
			<p className="mx-auto mt-4 mb-8 max-w-[32em] text-base leading-[1.9] text-balance text-fg-muted [word-break:auto-phrase]">
				{contact.body}
			</p>
			<External
				className={cn(buttonVariants({ size: "lg" }), "motion-press")}
				href={X_URL}
			>
				<SendIcon aria-hidden="true" />
				{contact.button}
			</External>
		</section>
	);
}
