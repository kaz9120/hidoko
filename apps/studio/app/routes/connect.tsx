// AI アシスタントのつなぎ方。

import { CHATGPT_CONNECT_GUIDE, claudeConnectorUrl, useDone } from "app-kit";
import { ArrowUpRightIcon, CheckIcon, CopyIcon } from "lucide-react";
import type { ReactNode } from "react";
import {
	InteractiveList,
	InteractiveListItem,
	ListItemButton,
	ListItemDescription,
	ListItemText,
	ListItemTitle,
	toast,
} from "takibi-design-system";
import { useCopy } from "~/lib/locale";
import { pageMeta } from "~/lib/page-meta";

const PLUGIN = `claude plugin marketplace add kaz9120/hidoko
claude plugin install brand-studio@y-kaz`;

export const meta = () => pageMeta((copy) => copy.connect.page);

export default function Connect() {
	const { connect, site } = useCopy();
	const url = `${window.location.origin}/mcp`;
	return (
		<div className="flex max-w-prose flex-col gap-10">
			<section className="flex flex-col gap-3">
				<h1 className="font-semibold text-2xl text-fg-strong">
					{connect.page}
				</h1>
				<InteractiveList>
					<AssistantLink href={claudeConnectorUrl(site.name, url)}>
						Claude
					</AssistantLink>
					<AssistantLink href={CHATGPT_CONNECT_GUIDE}>ChatGPT</AssistantLink>
					<CopyRow text={url}>
						<ListItemText>
							<ListItemTitle>{connect.url}</ListItemTitle>
							<ListItemDescription>{url}</ListItemDescription>
						</ListItemText>
					</CopyRow>
				</InteractiveList>
			</section>
			<section className="flex flex-col gap-3">
				<h2 className="font-semibold text-fg-strong text-lg">
					{connect.claudeCode}
				</h2>
				<p>{connect.claudeCodeLead}</p>
				<InteractiveList>
					<CopyRow text={PLUGIN}>
						<code className="min-w-0 whitespace-pre-wrap break-words text-fg-strong text-sm leading-relaxed">
							{PLUGIN}
						</code>
					</CopyRow>
				</InteractiveList>
			</section>
		</div>
	);
}

function AssistantLink({ href, children }: { href: string; children: string }) {
	return (
		<InteractiveListItem>
			<ListItemButton
				render={<a href={href} rel="noreferrer" target="_blank" />}
			>
				<ListItemTitle>{children}</ListItemTitle>
				<ArrowUpRightIcon className="ml-auto size-4 shrink-0 text-fg-muted" />
			</ListItemButton>
		</InteractiveListItem>
	);
}

/** 押すと、中身をコピーする行 */
function CopyRow({ text, children }: { text: string; children: ReactNode }) {
	const { common, errors } = useCopy();
	const [copied, markCopied] = useDone();
	const copy = async () => {
		try {
			await navigator.clipboard.writeText(text);
			markCopied();
		} catch {
			// 手で写せるように、中身を出す
			toast.add({
				title: errors.copyFailed,
				description: text,
				type: "danger",
			});
		}
	};
	return (
		<InteractiveListItem>
			<ListItemButton onClick={copy}>
				{children}
				{copied ? (
					<CheckIcon className="ml-auto size-4 shrink-0 text-success" />
				) : (
					<CopyIcon className="ml-auto size-4 shrink-0 text-fg-muted" />
				)}
			</ListItemButton>
			<span className="sr-only" role="status">
				{copied && common.copied}
			</span>
		</InteractiveListItem>
	);
}
