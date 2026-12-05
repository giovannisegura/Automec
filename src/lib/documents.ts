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
  | 'ruc';

export type DocSpec = {
  type: DocType;
  label: string;
  hint: string;
  /** 'always': obligatorio para todos; 'vehicle': obligatorio si ofrece servicios con vehículo. */
  required: 'always' | 'vehicle' | 'never';
};

/** Lo que se pide a cada proveedor para verificarlo. */
export const DOCS: DocSpec[] = [
  { type: 'dni_front', label: 'DNI (frente)', hint: 'Foto nítida, sin reflejos.', required: 'always' },
  { type: 'dni_back', label: 'DNI (reverso)', hint: 'Foto nítida, sin reflejos.', required: 'always' },
  {
    type: 'selfie',
    label: 'Foto tuya con tu DNI',
    hint: 'Tu rostro y el DNI deben verse en la misma foto.',
    required: 'always',
  },
  {
    type: 'license',
    label: 'Licencia de conducir',
    hint: 'Vigente y de la categoría de tu vehículo.',
    required: 'vehicle',
  },
  {
    type: 'vehicle_card',
    label: 'Tarjeta de propiedad',
    hint: 'Tarjeta de identificación vehicular (TIVe).',
    required: 'vehicle',
  },
  { type: 'soat', label: 'SOAT vigente', hint: 'Debe verse la placa y la fecha de vigencia.', required: 'vehicle' },
  {
    type: 'vehicle_photo',
    label: 'Foto del vehículo',
    hint: 'De frente o de costado, con la placa visible.',
    required: 'vehicle',
  },
  {
    type: 'ruc',
    label: 'Ficha RUC',
    hint: 'Opcional. Si tienes negocio formal, da más confianza.',
    required: 'never',
  },
];

/** Servicios que se prestan con un vehículo propio y exigen sus papeles. */
const VEHICLE_SERVICES = ['tow', 'fuel'];

export function isRequired(spec: DocSpec, serviceIds: string[]) {
  if (spec.required === 'always') return true;
  if (spec.required === 'vehicle') return serviceIds.some((id) => VEHICLE_SERVICES.includes(id));
  return false;
}

export function docLabel(type: string) {
  return DOCS.find((spec) => spec.type === type)?.label ?? type;
}

/** Sube la foto y la anota como documento del proveedor. Lanza un error si algo falla. */
export async function uploadDocument(
  userId: string,
  type: DocType,
  asset: { uri: string; mimeType?: string | null },
) {
  const contentType = asset.mimeType ?? 'image/jpeg';
  if (!['image/jpeg', 'image/png', 'image/webp'].includes(contentType)) {
    throw new Error('FORMATO');
  }
  const body = await (await fetch(asset.uri)).arrayBuffer();
  const path = `${userId}/${type}`;
  const uploaded = await supabase.storage
    .from(DOCS_BUCKET)
    .upload(path, body, { contentType, upsert: true });
  if (uploaded.error) throw uploaded.error;
  const saved = await supabase.rpc('save_provider_document', { doc: type, file_path: path });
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
