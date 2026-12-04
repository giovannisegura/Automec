import { LegalDocument } from '@/components/legal-document';
import { TERMS, TERMS_VERSION } from '@/constants/legal';

export default function Terms() {
  return <LegalDocument title="Términos y Condiciones" version={TERMS_VERSION} sections={TERMS} />;
}
