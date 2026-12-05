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
    { key: 'gallons', label: '¿Cuántos galones?', short: 'Galones', options: ['1', '2'], required: true },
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
const DRIVER_BASE =
  'Declaro que el vehículo es mío o que tengo autorización de su propietario para pedir este servicio, que puedo demostrarlo si me lo piden, y que lo que solicito es legal. Entiendo que Automec solo me pone en contacto con proveedores independientes que el pago es directo al proveedor, y que Automec no responde por el servicio, por daños o pérdidas, ni por el uso indebido de la aplicación, y no hace reembolsos ni devoluciones.';

const DRIVER_EXTRA: Record<string, string> = {
  tow: 'Autorizo el traslado del vehículo al destino que indiqué.',
  locksmith: 'Autorizo que se abra el vehículo y mostraré mi DNI y la tarjeta de propiedad cuando me los pidan.',
  fuel: 'Pido solo el combustible necesario para que el vehículo encienda y llegue a un grifo.',
  gas: 'Entiendo que en el lugar solo se hace el diagnóstico; las reparaciones del sistema de gas se hacen en un taller autorizado.',
  driver:
    'El vehículo tiene SOAT vigente y está en condiciones de circular, y autorizo a la persona que yo elija a conducirlo bajo mi responsabilidad.',
};

const PROVIDER_BASE =
  'Declaro que brindo este servicio por mi cuenta, con mis propios medios y con mis permisos y documentos en regla; que antes de actuar comprobaré que quien lo pide demuestre ser dueño del vehículo o tener autorización; y que respondo personalmente por mi trabajo y por los daños que cause. Entiendo que Automec solo nos pone en contacto y no responde por el servicio, y que cualquier devolución o reclamo del chofer por mi trabajo me corresponde a mí.';

const PROVIDER_EXTRA: Record<string, string> = {
  tow: 'No trasladaré el vehículo si la persona no demuestra que es suyo o que está autorizada.',
  locksmith: 'No abriré el vehículo si la persona no demuestra que es suyo o que está autorizada.',
  fuel: 'Llevaré solo la cantidad mínima necesaria, en un envase adecuado y cerrado.',
  gas: 'En el lugar solo haré el diagnóstico; no intervendré el sistema de gas fuera de un taller autorizado.',
  driver:
    'Tengo licencia de conducir vigente de la categoría de este vehículo, no he consumido alcohol ni drogas, y respondo por las infracciones y los daños que cause mientras conduzco.',
};

/** Texto que debe aceptar quien pide un servicio. Se guarda tal cual con la solicitud. */
export function driverDeclaration(serviceId: string) {
  return [DRIVER_BASE, DRIVER_EXTRA[serviceId]].filter(Boolean).join(' ');
}

/** Texto que debe aceptar quien oferta. Se guarda tal cual con la oferta. */
export function providerDeclaration(serviceId: string) {
  return [PROVIDER_BASE, PROVIDER_EXTRA[serviceId]].filter(Boolean).join(' ');
}

export const SERVICE_NOTICE: Record<string, string> = {
  locksmith:
    'Por seguridad, el cerrajero te pedirá demostrar que el vehículo es tuyo (tarjeta de propiedad o DNI que coincida) antes de abrirlo. Si subes tu tarjeta de propiedad en "Mis documentos", lo verá validado.',
  fuel: 'Es combustible de emergencia: solo lo justo para que tu carro encienda y llegues al grifo más cercano. El precio de la oferta incluye el combustible y el traslado.',
  gas: 'En el lugar solo se revisa y diagnostica. Si hay que reparar el sistema de gas, se hace en un taller autorizado.',
  tow: 'El proveedor puede pedirte tu DNI y la tarjeta de propiedad antes de llevarse el vehículo.',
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
