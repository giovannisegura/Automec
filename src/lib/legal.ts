import { PRIVACY_VERSION, TERMS_VERSION } from '@/constants/legal';

import type { Profile } from './types';

/** Verdadero si la persona aún no acepta los documentos vigentes. */
export function needsDocuments(profile: Profile) {
  return (
    profile.accepted_terms_version !== TERMS_VERSION ||
    profile.accepted_privacy_version !== PRIVACY_VERSION ||
    (profile.role === 'provider' && !profile.provider_declaration_at)
  );
}

/** Verdadero si falta aceptar los documentos o registrar el número de DNI. */
export function needsLegalAcceptance(profile: Profile) {
  return needsDocuments(profile) || (profile.role !== 'admin' && !profile.has_id);
}

/** Mensaje para un número de documento mal escrito, o null si está bien. */
export function invalidDni(value: string) {
  return /^\d{8,9}$/.test(value) ? null : 'Escribe tu DNI (8 números) o carné de extranjería (9 números).';
}
