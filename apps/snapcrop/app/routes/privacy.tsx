import { LegalPage } from "~/components/layout/legal-page";
import {
	PRIVACY_LAST_UPDATED,
	PrivacyContent,
} from "~/components/legal/privacy-content";
import { useCopy } from "~/lib/locale";
import { pageMeta } from "~/lib/site";

export const meta = pageMeta(({ legal }) => legal.privacy);

export default function Privacy() {
	return (
		<LegalPage
			lastUpdated={PRIVACY_LAST_UPDATED}
			title={useCopy().legal.privacy}
		>
			<PrivacyContent />
		</LegalPage>
	);
}
