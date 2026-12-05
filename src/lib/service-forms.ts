import { CHECKS, DRIVER_CHECKS, type Check } from './documents';

/** Pregunta propia de un servicio: sin estas respuestas el proveedor no puede dar un precio real. */
export type Question = {
  key: string;
  /** Cómo se le pregunta al chofer. */
  label: string;
  /** Cómo lo lee el proveedor en la solicitud. */
  short: string;
  /** Opciones para elegir; si no hay, se escribe. */
  options?: string[];
  placeholder?: string;
  required?: boolean;
};

const VEHICLE_KIND: Question = {
  key: 'kind',
  label: '¿Qué vehículo es?',
  short: 'Tipo de vehículo',
  options: ['Auto', 'Camioneta o SUV', 'Van o minibús', 'Camión', 'Moto'],
  required: true,
};

export const QUESTIONS: Record<string, Question[]> = {
  tow: [
    {
      key: 'destination',
      label: '¿A dónde llevamos tu vehículo?',
      short: 'Destino',
      placeholder: 'Ej. Taller en Av. Angamos 1200, Surquillo',
      required: true,
    },
    VEHICLE_KIND,
    { key: 'wheels', label: '¿Las ruedas giran?', short: 'Ruedas giran', options: ['Sí', 'No', 'No sé'] },
    {
      key: 'place',
      label: '¿Dónde está el vehículo?',
      short: 'Está en',
      options: ['En la calle', 'En cochera o sótano', 'Fuera de la pista'],
    },
    {
      key: 'crane',
      label: '¿Qué grúa prefieres?',
      short: 'Grúa',
      options: ['Cualquiera', 'Plataforma', 'De arrastre'],
    },
  ],
  mechanic: [
    {
      key: 'symptom',
      label: '¿Qué le pasa?',
      short: 'Síntoma',
      options: ['No enciende', 'Se recalienta', 'Sale humo', 'Ruido extraño', 'Se apagó andando', 'Otro'],
      required: true,
    },
  ],
  locksmith: [
    {
      key: 'case',
      label: '¿Qué pasó con la llave?',
      short: 'Caso',
      options: ['Llaves adentro', 'Perdí la llave', 'Chapa malograda', 'Llave rota'],
      required: true,
    },
  ],
  battery: [
    {
      key: 'need',
      label: '¿Qué necesitas?',
      short: 'Necesita',
      options: ['Pasar corriente', 'Batería nueva', 'No sé'],
      required: true,
    },
  ],
  tire: [
    { key: 'spare', label: '¿Tienes llanta de repuesto?', short: 'Repuesto', options: ['Sí', 'No'], required: true },
    { key: 'tools', label: '¿Tienes gata y llave de ruedas?', short: 'Gata y llave', options: ['Sí', 'No'] },
    {
      key: 'need',
      label: '¿Qué necesitas?',
      short: 'Necesita',
      options: ['Cambiar por el repuesto', 'Parchar', 'Inflar'],
    },
  ],
  fuel: [
    {
      key: 'fuel',
      label: '¿Qué combustible?',
      short: 'Combustible',
      options: ['Regular', 'Premium', 'Diésel'],
      required: true,
    },
    { key: 'gallons', label: '¿Cuántos galones?', short: 'Galones', options: ['1', '2', '3', '5'], required: true },
  ],
  electric: [
    {
      key: 'symptom',
      label: '¿Qué le pasa?',
      short: 'Síntoma',
      options: [
        'Luz encendida en el tablero',
        'No carga la batería',
        'Luces no funcionan',
        'Alarma o seguros',
        'Necesito un escaneo',
        'Otro',
      ],
      required: true,
    },
  ],
  gas: [
    { key: 'system', label: '¿Qué sistema tienes?', short: 'Sistema', options: ['GNV', 'GLP'], required: true },
    {
      key: 'symptom',
      label: '¿Qué le pasa?',
      short: 'Problema',
      options: ['No cambia a gas', 'Huele a gas', 'Jalonea o se apaga', 'Otro'],
    },
  ],
  rescue: [
    {
      key: 'stuck',
      label: '¿Dónde quedó atascado?',
      short: 'Atascado en',
      options: ['Arena', 'Barro', 'Cuneta o zanja', 'Otro'],
      required: true,
    },
    VEHICLE_KIND,
  ],
  moto: [
    {
      key: 'kind',
      label: '¿Qué vehículo es?',
      short: 'Vehículo',
      options: ['Moto lineal', 'Mototaxi', 'Scooter'],
      required: true,
    },
    {
      key: 'need',
      label: '¿Qué necesitas?',
      short: 'Necesita',
      options: ['Mecánico en el lugar', 'Traslado', 'Llanta', 'Batería', 'Combustible'],
      required: true,
    },
  ],
  driver: [
    {
      key: 'destination',
      label: '¿A dónde hay que llevar el vehículo?',
      short: 'Destino',
      placeholder: 'Ej. Mi casa en Los Olivos',
      required: true,
    },
    { key: 'gearbox', label: '¿Qué caja tiene?', short: 'Caja', options: ['Mecánica', 'Automática'], required: true },
  ],
};

/** Aviso que ve el chofer antes de pedir ciertos servicios. */
/** Declaración que el chofer debe aceptar antes de pedir ciertos servicios. */
export const DRIVER_DECLARATION: Record<string, string> = {
  driver:
    'Declaro que el vehículo es mío o tengo permiso de su dueño, que tiene SOAT vigente y está en condiciones de circular, y que autorizo a la persona que yo elija a conducirlo bajo mi responsabilidad. Entiendo que Automec solo nos pone en contacto y no responde por choques, daños, multas ni pérdidas.',
};

/** Declaración que el proveedor debe aceptar antes de ofertar en ciertos servicios. */
export const PROVIDER_DECLARATION: Record<string, string> = {
  driver:
    'Declaro que tengo licencia de conducir vigente de la categoría de este vehículo, que no he consumido alcohol ni drogas, y que respondo personalmente por las infracciones y los daños que cause mientras conduzco.',
};

export const SERVICE_NOTICE: Record<string, string> = {
  locksmith:
    'Por seguridad, el cerrajero te pedirá demostrar que el vehículo es tuyo (tarjeta de propiedad o DNI que coincida) antes de abrirlo. Si subes tu tarjeta de propiedad en "Mis documentos", lo verá validado.',
  fuel: 'El precio de la oferta incluye el combustible y el traslado. Confírmalo con el proveedor.',
  driver:
    'Elige a alguien con DNI y licencia validados, y pídele que te muestre su licencia al llegar. Acompaña el viaje o avisa a un familiar. No dejes objetos de valor en el vehículo.',
};

const pick = (...labels: string[]) => CHECKS.filter((check) => labels.includes(check.label));

/**
 * Documentos que importan en cada servicio. Así un cerrajero no queda "con menos
 * documentos" que una grúa solo por no tener SOAT de un vehículo que no usa.
 */
const PROVIDER_CHECKS: Record<string, Check[]> = {
  tow: pick('DNI', 'Licencia de conducir', 'Tarjeta de propiedad', 'SOAT', 'Revisión técnica', 'Foto del vehículo'),
  rescue: pick('DNI', 'Licencia de conducir', 'Tarjeta de propiedad', 'SOAT'),
  fuel: pick('DNI', 'Licencia de conducir', 'SOAT'),
  driver: pick('DNI', 'Licencia de conducir'),
  locksmith: pick('DNI', 'RUC'),
  mechanic: pick('DNI', 'Taller o certificado', 'RUC'),
  electric: pick('DNI', 'Taller o certificado', 'RUC'),
  gas: pick('DNI', 'Taller o certificado', 'RUC'),
  moto: pick('DNI', 'Taller o certificado'),
  battery: pick('DNI'),
  tire: pick('DNI'),
};

export function providerChecks(serviceId: string | undefined) {
  return (serviceId && PROVIDER_CHECKS[serviceId]) || CHECKS;
}

/** Documentos del chofer que le importan a quien ofrece ese servicio. */
export function driverChecks(serviceId: string | undefined) {
  if (serviceId === 'locksmith' || serviceId === 'driver') {
    return DRIVER_CHECKS.filter((check) => check.label !== 'Licencia de conducir');
  }
  return DRIVER_CHECKS;
}

/** Cuántos de los documentos que importan presentó la persona. */
export function countChecks(docTypes: string[], checks: Check[]) {
  return checks.filter((check) => check.types.every((type) => docTypes.includes(type))).length;
}

export type RequestDetail = { label: string; value: string };

/** Convierte las respuestas en lo que se guarda con la solicitud. */
export function buildDetails(serviceId: string, answers: Record<string, string>): RequestDetail[] {
  return (QUESTIONS[serviceId] ?? [])
    .map((question) => ({ label: question.short, value: (answers[question.key] ?? '').trim() }))
    .filter((detail) => detail.value !== '');
}

/** Primera pregunta obligatoria sin responder, si la hay. */
export function missingAnswer(serviceId: string, answers: Record<string, string>) {
  return (QUESTIONS[serviceId] ?? []).find(
    (question) => question.required && (answers[question.key] ?? '').trim().length < (question.options ? 1 : 4),
  );
}
