import { extractTextFromImage, isSupported } from 'expo-text-extractor';

import type { DocType } from './documents';

/**
 * Palabras que deben leerse en la foto de cada documento peruano.
 * Basta con encontrar `min` de ellas (la lectura de una foto nunca es perfecta).
 */
const EXPECTED: Partial<Record<DocType, { words: string[]; min: number }>> = {
  dni_front: {
    words: ['DOCUMENTO', 'NACIONAL', 'IDENTIDAD', 'REPUBLICA', 'PERU', 'RENIEC', 'APELLIDO', 'NOMBRES', 'DNI'],
    min: 2,
  },
  dni_back: {
    words: [
      'DEPARTAMENTO', 'PROVINCIA', 'DISTRITO', 'DIRECCION', 'DOMICILIO', 'UBIGEO', 'VOTACION',
      'DONACION', 'ORGANOS', 'INSCRIPCION', 'EMISION', 'CADUCIDAD', 'ESTADO CIVIL', 'RENIEC',
    ],
    min: 2,
  },
  license: {
    words: ['LICENCIA', 'CONDUCIR', 'CATEGORIA', 'CLASE', 'MTC', 'TRANSPORTES', 'REVALIDACION', 'RESTRICCIONES'],
    min: 2,
  },
  vehicle_card: {
    words: ['TARJETA', 'IDENTIFICACION', 'VEHICULAR', 'SUNARP', 'PLACA', 'PROPIEDAD', 'MOTOR', 'CARROCERIA', 'MARCA', 'MODELO', 'SERIE'],
    min: 3,
  },
  soat: {
    words: ['SOAT', 'SEGURO', 'OBLIGATORIO', 'ACCIDENTES', 'TRANSITO', 'POLIZA', 'CERTIFICADO', 'VIGENCIA', 'PLACA', 'ASEGURADO'],
    min: 2,
  },
  ruc: {
    words: ['RUC', 'SUNAT', 'CONTRIBUYENTE', 'FICHA', 'RAZON SOCIAL', 'TRIBUTARIA', 'DOMICILIO FISCAL', 'ACTIVIDAD'],
    min: 2,
  },
  tech_review: {
    words: ['INSPECCION', 'TECNICA', 'VEHICULAR', 'CERTIFICADO', 'CITV', 'REVISION', 'PLACA', 'VIGENCIA', 'APROBADO'],
    min: 3,
  },
};

/** Mayúsculas y sin tildes, para comparar sin fijarse en cómo se escribió. */
function normalize(text: string) {
  return text
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toUpperCase();
}

/** Cuenta cuántas de las palabras esperadas aparecen en el texto leído. */
export function matches(type: DocType, text: string) {
  const rule = EXPECTED[type];
  if (!rule) return true;
  const read = normalize(text);
  return rule.words.filter((word) => read.includes(word)).length >= rule.min;
}

export type DocCheck = 'ok' | 'mismatch' | 'unreadable' | 'wrong_number';

/** ¿Aparece el número de DNI registrado entre los números leídos en la foto? */
export function hasNumber(text: string, dni: string) {
  return text.replace(/\D/g, '').includes(dni);
}

/**
 * Lee el texto de la foto en el propio teléfono (sin enviarla a ningún lado) y
 * comprueba que parezca el documento que se pide.
 * - 'mismatch': se leyó texto, pero no es de ese documento.
 * - 'unreadable': no se pudo leer casi nada (foto borrosa, oscura o de otra cosa).
 * - 'wrong_number': parece un DNI, pero no se lee el número que la persona registró.
 * Si el teléfono no puede leer texto, se deja pasar: lo revisa el administrador.
 */
export async function checkDocument(type: DocType, uri: string, dni?: string | null): Promise<DocCheck> {
  if (!EXPECTED[type] || !isSupported) return 'ok';
  let lines: string[];
  try {
    // La librería espera una ruta de archivo, sin el prefijo file://.
    lines = await extractTextFromImage(uri.replace(/^file:\/\//, ''));
  } catch {
    return 'ok';
  }
  const text = lines.join(' ');
  if (text.replace(/\s/g, '').length < 12) return 'unreadable';
  if (!matches(type, text)) return 'mismatch';
  if (type === 'dni_front' && dni && !hasNumber(text, dni)) return 'wrong_number';
  return 'ok';
}
