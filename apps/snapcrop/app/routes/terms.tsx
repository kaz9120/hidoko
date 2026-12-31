import { LegalPage } from "~/components/layout/legal-page";
import {
	TERMS_LAST_UPDATED,
	TermsContent,
} from "~/components/legal/terms-content";
import { useCopy } from "~/lib/locale";
import { pageMeta } from "~/lib/site";

export const meta = pageMeta(({ legal }) => legal.terms);

export default function Terms() {
	return (
		<LegalPage lastUpdated={TERMS_LAST_UPDATED} title={useCopy().legal.terms}>
			<TermsContent />
		</LegalPage>
	);
}
