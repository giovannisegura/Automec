import { PRIVACY_VERSION, TERMS_VERSION } from '@/constants/legal';

import type { Profile } from './types';

/** Verdadero si la persona aún no acepta los documentos vigentes. */
export function needsLegalAcceptance(profile: Profile) {
  return (
    profile.accepted_terms_version !== TERMS_VERSION ||
    profile.accepted_privacy_version !== PRIVACY_VERSION ||
    (profile.role === 'provider' && !profile.provider_declaration_at)
  );
}
