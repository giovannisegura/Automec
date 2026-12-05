export type ClaimKind = 'reclamo' | 'queja' | 'arco' | 'ayuda';

export type Claim = {
  id: number;
  code: string;
  kind: ClaimKind;
  full_name: string;
  doc_number: string;
  address: string;
  phone: string;
  email: string;
  subject: string;
  amount: number | null;
  detail: string;
  request: string;
  created_at: string;
  response: string;
  responded_at: string | null;
};

export const CLAIM_LABEL: Record<ClaimKind, string> = {
  reclamo: 'Reclamo',
  queja: 'Queja',
  arco: 'Datos personales',
  ayuda: 'Ayuda',
};

export function claimDate(iso: string) {
  return new Date(iso).toLocaleString('es-PE', { dateStyle: 'short', timeStyle: 'short' });
}
