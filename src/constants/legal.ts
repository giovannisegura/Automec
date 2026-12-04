/**
 * Textos legales de Automec.
 *
 * IMPORTANTE: son un borrador de trabajo. Un abogado debe revisarlos antes del
 * lanzamiento, y hay que completar los datos de OPERATOR.
 *
 * Al cambiar un texto, cambia también su versión: la app volverá a pedir la
 * aceptación a todas las personas la próxima vez que entren.
 */
export const TERMS_VERSION = '2026-12-04';
export const PRIVACY_VERSION = '2026-12-04';

/** Datos de quien opera Automec. Hay que completarlos antes de lanzar. */
export const OPERATOR = {
  /** Nombre comercial, para mostrar en la app. */
  brand: 'Grupo Dragodara',
  // Razón social y RUC tomados de un directorio público: confirmar con la ficha RUC de SUNAT.
  legalName: 'Grupo Dragodara S.A.C.S.',
  ruc: '20614058502',
  address: '[DOMICILIO EN PERÚ — POR COMPLETAR]',
  email: '[CORREO DE CONTACTO — POR COMPLETAR]',
};

export type LegalSection = { title: string; paragraphs: string[] };

export const TERMS: LegalSection[] = [
  {
    title: '1. Qué es Automec',
    paragraphs: [
      `Automec es una plataforma digital operada por ${OPERATOR.legalName}, con RUC ${OPERATOR.ruc} y domicilio en ${OPERATOR.address} (en adelante, "Automec").`,
      'Automec pone en contacto a personas que necesitan auxilio vial ("choferes") con mecánicos, grúas, cerrajeros y otros prestadores independientes ("proveedores"). Automec no presta servicios mecánicos, de remolque, de cerrajería ni de ningún otro tipo: su función es únicamente facilitar el contacto.',
    ],
  },
  {
    title: '2. Aceptación',
    paragraphs: [
      'Para crear una cuenta debes ser mayor de 18 años y aceptar estos Términos y la Política de Privacidad. Si no estás de acuerdo, no uses la aplicación.',
      'Podemos actualizar estos Términos. Cuando lo hagamos, la aplicación te pedirá aceptarlos de nuevo antes de continuar.',
    ],
  },
  {
    title: '3. Tu cuenta',
    paragraphs: [
      'Debes registrar datos verdaderos y mantenerlos actualizados. Eres responsable de lo que se haga con tu cuenta y de mantener tu contraseña en reserva.',
      'Podemos suspender o cerrar cuentas que entreguen información falsa, incumplan estos Términos o pongan en riesgo a otras personas.',
    ],
  },
  {
    title: '4. Cómo funciona el servicio',
    paragraphs: [
      'El chofer publica una solicitud con su ubicación y la descripción del problema. Los proveedores interesados envían una oferta con su precio y su tiempo estimado de llegada. El chofer elige libremente la oferta que prefiera.',
      'Al aceptar una oferta se forma un acuerdo directo entre el chofer y el proveedor. Automec no es parte de ese acuerdo.',
      'Los tiempos de llegada y las distancias que muestra la aplicación son estimaciones y pueden variar.',
    ],
  },
  {
    title: '5. Precios y pagos',
    paragraphs: [
      'El precio lo fija cada proveedor en su oferta. El pago se realiza directamente entre el chofer y el proveedor, por ahora en efectivo. Automec no recibe, custodia ni transfiere ese dinero.',
      'Cualquier cobro adicional al monto ofertado debe ser acordado expresamente por el chofer antes de que se realice el trabajo.',
      'La emisión del comprobante de pago que corresponda es obligación del proveedor.',
    ],
  },
  {
    title: '6. Obligaciones del chofer',
    paragraphs: [
      'Indicar su ubicación real y describir el problema con veracidad; estar presente cuando llegue el proveedor; pagar el monto acordado por el servicio recibido; y tratar con respeto al proveedor.',
    ],
  },
  {
    title: '7. Obligaciones del proveedor',
    paragraphs: [
      'El proveedor declara que actúa de forma independiente, por su cuenta y riesgo, y que no existe relación laboral, de sociedad ni de representación con Automec.',
      'El proveedor declara que cuenta con los conocimientos, herramientas, licencias, permisos, autorizaciones y seguros que exige la ley para los servicios que ofrece, y que cumplirá sus obligaciones tributarias.',
      'El proveedor es el único responsable de la calidad, seguridad y resultado de su trabajo, y de los daños que cause al vehículo, al chofer o a terceros.',
    ],
  },
  {
    title: '8. Verificación de proveedores',
    paragraphs: [
      'Automec revisa la información de los proveedores antes de habilitarlos. Esa revisión reduce riesgos, pero no constituye una garantía sobre la persona ni sobre su trabajo.',
    ],
  },
  {
    title: '9. Responsabilidad',
    paragraphs: [
      'Los servicios de auxilio son prestados por proveedores independientes. En la medida en que la ley lo permita, Automec no responde por la calidad, oportunidad o resultado de esos servicios; por daños al vehículo, a las personas o a sus bienes ocurridos durante su prestación; ni por el incumplimiento de lo acordado entre chofer y proveedor.',
      'Automec no garantiza que siempre haya proveedores disponibles ni que la aplicación funcione sin interrupciones. En una emergencia que ponga en riesgo la vida o la seguridad, comunícate primero con los servicios de emergencia (Policía 105, Bomberos 116, SAMU 106).',
      'Nada de lo indicado limita los derechos que la ley reconoce a los consumidores, ni la responsabilidad de Automec por sus propios actos cuando medie dolo o culpa inexcusable.',
    ],
  },
  {
    title: '10. Calificaciones y conducta',
    paragraphs: [
      'Las calificaciones deben reflejar experiencias reales. Está prohibido usar la aplicación para fines ilícitos, acosar o amenazar a otras personas, publicar solicitudes u ofertas falsas, o intentar vulnerar la seguridad de la plataforma.',
    ],
  },
  {
    title: '11. Cancelaciones',
    paragraphs: [
      'El chofer puede cancelar su solicitud mientras el trabajo no haya empezado. Si el proveedor ya se desplazó, las partes pueden acordar entre ellas una compensación por ese desplazamiento.',
    ],
  },
  {
    title: '12. Eliminar tu cuenta',
    paragraphs: [
      'Puedes eliminar tu cuenta en cualquier momento desde "Mi cuenta", siempre que no tengas un servicio en curso.',
    ],
  },
  {
    title: '13. Reclamos',
    paragraphs: [
      `Puedes presentar quejas o reclamos escribiendo a ${OPERATOR.email}. Los atenderemos conforme al Código de Protección y Defensa del Consumidor.`,
    ],
  },
  {
    title: '14. Ley aplicable',
    paragraphs: [
      'Estos Términos se rigen por las leyes de la República del Perú. Las controversias se someten a los jueces y tribunales competentes del Perú, sin perjuicio de las vías que la ley reconoce a los consumidores.',
    ],
  },
];

export const PRIVACY: LegalSection[] = [
  {
    title: '1. Quién es responsable de tus datos',
    paragraphs: [
      `${OPERATOR.legalName}, con RUC ${OPERATOR.ruc} y domicilio en ${OPERATOR.address}, es el titular del banco de datos personales de los usuarios de Automec.`,
      'Tratamos tus datos conforme a la Ley N.° 29733, Ley de Protección de Datos Personales, y su Reglamento.',
    ],
  },
  {
    title: '2. Qué datos recogemos',
    paragraphs: [
      'Datos de registro: nombre, número de celular, correo electrónico y, si eres proveedor, el nombre de tu negocio y los servicios que ofreces.',
      'Ubicación: la posición del chofer al pedir un servicio, y la posición del proveedor mientras tiene la aplicación abierta y está disponible o atendiendo un servicio.',
      'Datos del servicio: referencia del lugar, descripción del problema, datos del vehículo, ofertas, montos, estados del servicio y calificaciones.',
      'No recogemos datos de tarjetas ni de cuentas bancarias.',
    ],
  },
  {
    title: '3. Para qué los usamos',
    paragraphs: [
      'Para crear y administrar tu cuenta; poner en contacto a choferes y proveedores; mostrar la ubicación y el avance del servicio; verificar a los proveedores; calcular y mostrar calificaciones; atender consultas y reclamos; prevenir fraudes; y cumplir obligaciones legales.',
      'Solo si lo autorizas de forma separada, te enviaremos novedades y promociones. Puedes retirar esa autorización cuando quieras desde "Mi cuenta".',
    ],
  },
  {
    title: '4. Con quién se comparten',
    paragraphs: [
      'Con la otra parte del servicio: el proveedor ve la ubicación y los datos de la solicitud; el chofer ve el nombre del negocio, su calificación y su distancia. El nombre y el celular de cada uno solo se muestran al otro cuando la oferta ha sido aceptada.',
      'Con los proveedores tecnológicos que alojan y operan la plataforma, que actúan como encargados de tratamiento siguiendo nuestras instrucciones.',
      'Con las autoridades, cuando la ley lo exija.',
      'No vendemos tus datos personales.',
    ],
  },
  {
    title: '5. Transferencia fuera del Perú',
    paragraphs: [
      'Los datos se almacenan en servidores ubicados fuera del Perú (actualmente en Brasil), operados por nuestro proveedor de infraestructura. Al aceptar esta Política autorizas ese flujo transfronterizo, que se realiza con medidas de seguridad adecuadas.',
    ],
  },
  {
    title: '6. Cuánto tiempo los conservamos',
    paragraphs: [
      'Mientras tu cuenta esté activa. Si la eliminas, borramos tus datos de acceso y de contacto, y conservamos los registros de los servicios realizados sin datos que te identifiquen, por el tiempo que exijan las obligaciones legales.',
    ],
  },
  {
    title: '7. Tus derechos',
    paragraphs: [
      `Puedes ejercer tus derechos de acceso, rectificación, cancelación y oposición, así como revocar tu consentimiento, escribiendo a ${OPERATOR.email}. Responderemos dentro de los plazos que establece la ley.`,
      'También puedes eliminar tu cuenta directamente desde la aplicación, en "Mi cuenta".',
      'Si consideras que no hemos atendido tu solicitud, puedes acudir a la Autoridad Nacional de Protección de Datos Personales del Ministerio de Justicia y Derechos Humanos.',
    ],
  },
  {
    title: '8. Seguridad',
    paragraphs: [
      'Aplicamos medidas técnicas y organizativas para proteger tus datos: conexiones cifradas, control de acceso por usuario y contraseñas almacenadas de forma cifrada. Ningún sistema es infalible; si ocurre un incidente que te afecte, te lo comunicaremos conforme a ley.',
    ],
  },
  {
    title: '9. Menores de edad',
    paragraphs: ['Automec está dirigida a mayores de 18 años. No recogemos a sabiendas datos de menores.'],
  },
  {
    title: '10. Cambios',
    paragraphs: [
      'Si modificamos esta Política, la aplicación te pedirá aceptarla nuevamente antes de continuar.',
    ],
  },
];
