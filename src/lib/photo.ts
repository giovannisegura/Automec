import { shrink, type Picked } from './shrink';
import { supabase } from './supabase';

const BUCKET = 'profile-photos';

/** Sube la foto de la persona y la anota en su perfil. Lanza un error si algo falla. */
export async function uploadProfilePhoto(userId: string, picked: Picked) {
  if (!['image/jpeg', 'image/png', 'image/webp'].includes(picked.mimeType ?? 'image/jpeg')) {
    throw new Error('FORMATO');
  }
  const asset = await shrink(picked, 640, 0.7);
  const contentType = asset.mimeType ?? 'image/jpeg';
  const body = await (await fetch(asset.uri)).arrayBuffer();
  const path = `${userId}/photo`;
  const uploaded = await supabase.storage.from(BUCKET).upload(path, body, { contentType, upsert: true });
  if (uploaded.error) throw uploaded.error;
  const saved = await supabase.rpc('set_profile_photo', { file_path: path });
  if (saved.error) throw saved.error;
}

/** Enlace temporal a la foto de una persona, o null si no tiene o no puedo verla. */
export async function profilePhotoUrl(userId: string) {
  const { data } = await supabase.storage.from(BUCKET).createSignedUrl(`${userId}/photo`, 3600);
  return data?.signedUrl ?? null;
}

export async function removeProfilePhoto(userId: string) {
  await supabase.storage.from(BUCKET).remove([`${userId}/photo`]);
}
