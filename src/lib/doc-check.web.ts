import type { DocType } from './documents';

export type DocCheck = 'ok' | 'mismatch' | 'unreadable' | 'wrong_number';

/** En el navegador no se puede leer el texto de la foto: lo revisa el administrador. */
export async function checkDocument(type: DocType, _uri: string, _dni?: string | null): Promise<DocCheck> {
  // El DNI siempre pasa por revisión manual: es el candado de identidad.
  return type === 'dni_front' ? 'unreadable' : 'ok';
}
