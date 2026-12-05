import { shrink, type Picked } from './shrink';
import { supabase } from './supabase';

const BUCKET = 'request-photos';

/** Sube la foto del problema y devuelve su ruta, para guardarla con la solicitud. */
export async function uploadRequestPhoto(userId: string, picked: Picked) {
  const asset = await shrink(picked, 1024, 0.5);
  const body = await (await fetch(asset.uri)).arrayBuffer();
  const path = `${userId}/${Date.now()}.jpg`;
  const uploaded = await supabase.storage
    .from(BUCKET)
    .upload(path, body, { contentType: asset.mimeType ?? 'image/jpeg' });
  if (uploaded.error) throw uploaded.error;
  return path;
}

/** Enlace temporal a la foto del problema, o null si no puedo verla. */
export async function requestPhotoUrl(path: string) {
  const { data } = await supabase.storage.from(BUCKET).createSignedUrl(path, 3600);
  return data?.signedUrl ?? null;
}

const WEEK = 7 * 24 * 60 * 60 * 1000;

/**
 * Borra mis fotos de problemas de hace más de una semana: ya cumplieron su función
 * y así no ocupan espacio en el servidor. (El nombre del archivo es la fecha en que se subió.)
 */
export async function removeOldRequestPhotos(userId: string) {
  const { data } = await supabase.storage.from(BUCKET).list(userId);
  const old = (data ?? []).filter((file) => {
    const uploaded = Number(file.name.split('.')[0]);
    return Number.isFinite(uploaded) && Date.now() - uploaded > WEEK;
  });
  if (old.length > 0) {
    await supabase.storage.from(BUCKET).remove(old.map((file) => `${userId}/${file.name}`));
  }
}

/** Borra las fotos de problemas de una persona (al eliminar su cuenta). */
export async function removeRequestPhotos(userId: string) {
  const { data } = await supabase.storage.from(BUCKET).list(userId);
  if (data && data.length > 0) {
    await supabase.storage.from(BUCKET).remove(data.map((file) => `${userId}/${file.name}`));
  }
}
