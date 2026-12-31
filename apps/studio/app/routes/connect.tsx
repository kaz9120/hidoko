// AI アシスタントのつなぎ方。

import { Fill } from "app-kit/copy";
import { Button, Link } from "takibi-design-system";
import { copyText } from "~/lib/clipboard";
import { useCopy } from "~/lib/locale";
import { pageMeta } from "~/lib/page-meta";

const PLUGIN = `claude plugin marketplace add kaz9120/hidoko
claude plugin install brand-studio@y-kaz`;

export const meta = () => pageMeta((copy) => copy.connect.page);

export default function Connect() {
	const { connect } = useCopy();
	return (
		<div className="flex max-w-prose flex-col gap-10">
			<section className="flex flex-col gap-3">
				<h1 className="font-semibold text-2xl text-fg-strong">
					{connect.page}
				</h1>
				<p>
					<Fill
						text={connect.how}
						values={{
							settings: (
								<Link external href="https://claude.ai/customize/connectors">
									{connect.settings}
								</Link>
							),
						}}
					/>
				</p>
				<Snippet text={`${window.location.origin}/mcp`} />
			</section>
			<section className="flex flex-col gap-3">
				<h2 className="font-semibold text-fg-strong text-lg">
					{connect.claudeCode}
				</h2>
				<p>{connect.claudeCodeLead}</p>
				<Snippet text={PLUGIN} />
			</section>
		</div>
	);
}

function Snippet({ text }: { text: string }) {
	const copy = useCopy();
	return (
		<div className="flex items-start gap-3">
			<pre className="min-w-0 flex-1 overflow-x-auto rounded-lg border border-line-subtle bg-surface-raised px-3 py-2 text-fg-strong text-sm leading-relaxed">
				{text}
			</pre>
			<Button onClick={() => copyText(copy, text)} variant="secondary">
				{copy.connect.copy}
			</Button>
		</div>
	);
}
