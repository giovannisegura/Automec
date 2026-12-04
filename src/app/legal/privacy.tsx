import { LegalDocument } from '@/components/legal-document';
import { PRIVACY, PRIVACY_VERSION } from '@/constants/legal';

export default function Privacy() {
  return (
    <LegalDocument title="Política de Privacidad" version={PRIVACY_VERSION} sections={PRIVACY} />
  );
}
