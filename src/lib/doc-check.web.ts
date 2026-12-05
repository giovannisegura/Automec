import type { DocType } from './documents';

export type DocCheck = 'ok' | 'mismatch' | 'unreadable';

/** En el navegador no se puede leer el texto de la foto: lo revisa el administrador. */
export async function checkDocument(_type: DocType, _uri: string): Promise<DocCheck> {
  return 'ok';
}
