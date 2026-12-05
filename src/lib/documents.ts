import { shrink, type Picked } from './shrink';
import { supabase } from './supabase';

export const DOCS_BUCKET = 'provider-docs';

export type DocType =
  | 'dni_front'
  | 'dni_back'
  | 'selfie'
  | 'license'
  | 'vehicle_card'
  | 'soat'
  | 'vehicle_photo'
  | 'ruc'
  | 'criminal_record'
  | 'tech_review'
  | 'workshop';

export type DocSpec = { type: DocType; label: string; hint: string };

/**
 * Documentos que un proveedor puede presentar. Ninguno es obligatorio: cada uno que
 * presenta aparece como un check ante el chofer, que nunca ve el documento en sí.
 */
export const DOCS: DocSpec[] = [
  { type: 'dni_front', label: 'DNI (frente)', hint: 'Foto nítida, sin reflejos.' },
  { type: 'dni_back', label: 'DNI (reverso)', hint: 'Foto nítida, sin reflejos.' },
  { type: 'license', label: 'Licencia de conducir', hint: 'Vigente y de la categoría de tu vehículo.' },
  { type: 'vehicle_card', label: 'Tarjeta de propiedad', hint: 'Tarjeta de identificación vehicular (TIVe).' },
  { type: 'soat', label: 'SOAT vigente', hint: 'Debe verse la placa y la fecha de vigencia.' },
  { type: 'vehicle_photo', label: 'Foto del vehículo', hint: 'De frente o de costado, con la placa visible.' },
  { type: 'ruc', label: 'Ficha RUC', hint: 'Si tienes negocio formal, da más confianza.' },
  {
    type: 'criminal_record',
    label: 'Certificado de antecedentes',
    hint: 'Certificado Único Laboral o antecedentes policiales. Importa mucho si eres cerrajero o mecánico.',
  },
  { type: 'tech_review', label: 'Revisión técnica', hint: 'Certificado de inspección técnica vigente (para grúas).' },
  {
    type: 'workshop',
    label: 'Taller o certificado técnico',
    hint: 'Foto de tu taller con su letrero, o tu certificado (SENATI u otro).',
  },
];

/** Los checks que ve el chofer (el DNI cuenta como uno solo, con sus dos caras). */
export type Check = { label: string; types: DocType[] };

export const CHECKS: Check[] = [
  { label: 'DNI', types: ['dni_front', 'dni_back'] },
  { label: 'Licencia de conducir', types: ['license'] },
  { label: 'Tarjeta de propiedad', types: ['vehicle_card'] },
  { label: 'SOAT', types: ['soat'] },
  { label: 'Foto del vehículo', types: ['vehicle_photo'] },
  { label: 'RUC', types: ['ruc'] },
  { label: 'Antecedentes', types: ['criminal_record'] },
  { label: 'Revisión técnica', types: ['tech_review'] },
  { label: 'Taller o certificado', types: ['workshop'] },
];

/** Documentos que puede presentar quien pide ayuda (también opcionales). */
const DRIVER_TYPES: DocType[] = ['dni_front', 'dni_back', 'license', 'vehicle_card', 'soat'];
export const DRIVER_DOCS = DOCS.filter((spec) => DRIVER_TYPES.includes(spec.type));
export const DRIVER_CHECKS = CHECKS.filter((check) =>
  check.types.every((type) => DRIVER_TYPES.includes(type)),
);

export type DocOwner = 'provider' | 'driver';

export function docLabel(type: string) {
  return DOCS.find((spec) => spec.type === type)?.label ?? type;
}

/** Sube la foto y la anota como documento de la persona. Lanza un error si algo falla. */
export async function uploadDocument(
  userId: string,
  type: DocType,
  picked: Picked,
  owner: DocOwner = 'provider',
  /** El teléfono no pudo comprobar la foto: queda sin check hasta que el administrador la apruebe. */
  needsReview = false,
) {
  if (!['image/jpeg', 'image/png', 'image/webp'].includes(picked.mimeType ?? 'image/jpeg')) {
    throw new Error('FORMATO');
  }
  // Lo bastante grande para leer el documento, lo bastante liviano para no llenar el servidor.
  const asset = await shrink(picked, 1600, 0.6);
  const contentType = asset.mimeType ?? 'image/jpeg';
  const body = await (await fetch(asset.uri)).arrayBuffer();
  const path = `${userId}/${type}`;
  const uploaded = await supabase.storage
    .from(DOCS_BUCKET)
    .upload(path, body, { contentType, upsert: true });
  if (uploaded.error) throw uploaded.error;
  const saved = await supabase.rpc(
    owner === 'driver' ? 'save_driver_document' : 'save_provider_document',
    needsReview ? { doc: type, file_path: path, needs_review: true } : { doc: type, file_path: path },
  );
  if (saved.error) throw saved.error;
}

/** Enlace temporal (10 minutos) para ver un documento. */
export async function documentUrl(path: string) {
  const { data, error } = await supabase.storage.from(DOCS_BUCKET).createSignedUrl(path, 600);
  if (error || !data) throw error ?? new Error('sin enlace');
  return data.signedUrl;
}

/** Borra las fotos de un proveedor (al eliminar su cuenta). */
export async function removeDocuments(userId: string) {
  const { data } = await supabase.storage.from(DOCS_BUCKET).list(userId);
  if (data && data.length > 0) {
    await supabase.storage.from(DOCS_BUCKET).remove(data.map((file) => `${userId}/${file.name}`));
  }
}
