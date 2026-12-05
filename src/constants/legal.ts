/**
 * Textos legales de Automec.
 *
 * IMPORTANTE: son un borrador de trabajo. Un abogado debe revisarlos antes del
 * lanzamiento.
 *
 * Al cambiar un texto, cambia también su versión: la app volverá a pedir la
 * aceptación a todas las personas la próxima vez que entren.
 */
export const TERMS_VERSION = '2026-12-07';
export const PRIVACY_VERSION = '2026-12-07';

/** Datos de quien opera Automec, según su ficha RUC. */
export const OPERATOR = {
  /** Nombre comercial, para mostrar en la app. */
  brand: 'Grupo Dragodara',
  legalName: 'Grupo Dragodara S.A.C.S.',
  ruc: '20614058502',
  address:
    'Jr. Los Álamos Mz. D Lote 6, A.H. Luis Felipe de las Casas, Ventanilla, Provincia Constitucional del Callao, Perú',
  email: 'contacto@grupodragodara.com',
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
      'Debes registrar datos verdaderos, incluido tu número de DNI o carné de extranjería, y mantenerlos actualizados. Eres responsable de lo que se haga con tu cuenta y de mantener tu contraseña en reserva.',
      'Cada persona puede tener una sola cuenta de chofer y una sola de proveedor, a su nombre y con su propio documento. Está prohibido prestar, alquilar o vender la cuenta, o usar el documento de otra persona.',
      'Podemos suspender o cerrar cuentas que entreguen información falsa, incumplan estos Términos o pongan en riesgo a otras personas. Cuando una cuenta se bloquea por una falta grave, el número de documento y el celular de esa persona quedan registrados y no pueden volver a usarse para abrir otra cuenta.',
    ],
  },
  {
    title: '4. Cómo funciona el servicio',
    paragraphs: [
      'El chofer publica una solicitud con su ubicación y la descripción del problema. Los proveedores interesados envían una oferta con su precio y su tiempo estimado de llegada. El chofer elige libremente la oferta que prefiera.',
      'Al aceptar una oferta se forma un acuerdo directo entre el chofer y el proveedor. Automec no es parte de ese acuerdo.',
      'Desde ese momento, y solo para coordinar ese servicio, cada uno ve el nombre y el celular del otro y pueden comunicarse por llamada, por WhatsApp o por el chat de la aplicación. Al enviar una oferta o aceptarla, ambos consienten compartir esos datos entre sí. Está prohibido usarlos para otro fin.',
      'Los tiempos de llegada y las distancias que muestra la aplicación son estimaciones y pueden variar.',
    ],
  },
  {
    title: '5. Precios y pagos',
    paragraphs: [
      'El precio lo fija cada proveedor en su oferta. El pago se realiza directamente entre el chofer y el proveedor, en efectivo o por los medios que el proveedor indique aceptar (por ejemplo, Yape o Plin). Automec no recibe, custodia ni transfiere ese dinero.',
      'El chofer paga el servicio directamente al proveedor. Automec no cobra, no recibe ni custodia ese dinero. Por eso Automec no hace reembolsos, devoluciones ni compensaciones por un servicio mal hecho, incompleto, tardío o no prestado, ni por cobros indebidos del proveedor: cualquier devolución debe pedirse al proveedor que cobró.',
      'Automec es un servicio de intermediación con fines comerciales. Para el chofer es gratuito. Al proveedor, Automec le cobra una comisión por cada servicio terminado que consiguió a través de la aplicación; el porcentaje vigente se muestra en la aplicación, en "Pagos", y cualquier cambio se informa allí antes de aplicarse. La comisión nunca se cobra al chofer por encima del precio ofertado.',
      'Los primeros 3 meses de cada proveedor, contados desde su registro, son gratuitos: en ese periodo no se cobra comisión.',
      'La comisión paga únicamente el uso de la plataforma (poner en contacto al proveedor con choferes). No convierte a Automec en parte del acuerdo, ni en prestador, garante o responsable del servicio de auxilio, que sigue siendo del proveedor.',
      'Si en el futuro se habilita el pago con tarjeta dentro de la aplicación, será procesado por una pasarela de pagos autorizada y se informarán sus condiciones antes de usarlo.',
      'Cualquier cobro adicional al monto ofertado debe ser acordado expresamente por el chofer antes de que se realice el trabajo. Si al revisar el vehículo el trabajo resulta distinto, el proveedor puede proponer un precio nuevo en la aplicación; solo vale si el chofer lo acepta allí.',
      'El precio referencial que muestra la aplicación es solo informativo: se calcula con servicios ya realizados y no obliga a nadie.',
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
    title: '8. Foto, documentos y "checks"',
    paragraphs: [
      'Para pedir u ofrecer un servicio es obligatorio subir una foto real y reciente de tu rostro y una foto del frente de tu DNI o carné de extranjería, cuyo número debe coincidir con el que registraste. Además, choferes y proveedores pueden subir voluntariamente otros documentos (licencia de conducir, tarjeta de propiedad, SOAT y otros).',
      'La foto y los documentos se piden con un único fin: dar seguridad a ambas partes. La otra persona nunca ve tus documentos: solo ve tu foto y una marca ("check") que indica qué documentos presentaste. Con esa información cada quien decide libremente si acepta una oferta o si ofrece su servicio.',
      'Un check indica únicamente que la persona subió una imagen de ese documento. Automec revisa a los proveedores antes de habilitarlos y puede descartar documentos que no correspondan, pero no certifica la autenticidad, vigencia ni validez de ningún documento, ni la identidad, los antecedentes o la conducta de ninguna persona. Esa revisión reduce riesgos; no es una garantía.',
      'Está prohibido subir fotos o documentos falsos, ajenos o adulterados. Quien lo haga responde personalmente por ello y su cuenta será cerrada.',
    ],
  },
  {
    title: '9. Responsabilidad',
    paragraphs: [
      'Los servicios de auxilio son prestados por proveedores independientes. En la medida en que la ley lo permita, Automec no responde por la calidad, oportunidad o resultado de esos servicios; por daños al vehículo, a las personas o a sus bienes ocurridos durante su prestación; ni por el incumplimiento de lo acordado entre chofer y proveedor.',
      'Automec no garantiza que siempre haya proveedores disponibles ni que la aplicación funcione sin interrupciones. En una emergencia que ponga en riesgo la vida o la seguridad, comunícate primero con los servicios de emergencia (Policía 105, Bomberos 116, SAMU 106).',
      'Automec no participa en el acuerdo ni en el pago entre chofer y proveedor. En la medida en que la ley lo permita, Automec no responde por estafas, fraudes, engaños, suplantaciones de identidad, robos, cobros indebidos ni por cualquier otro acto ilícito o daño cometido por un usuario contra otro o contra terceros. Cada usuario es responsable de sus propios actos y de la decisión de contratar o de atender a otra persona.',
      'Antes de aceptar una oferta u ofrecer un servicio, revisa la foto, los checks y las calificaciones de la otra persona, y confirma que quien llega es quien aparece en la aplicación. Si algo no te da confianza, no continúes. Si eres víctima de un delito, denúncialo ante la Policía Nacional (105); Automec colaborará con las autoridades que lo requieran conforme a ley.',
      'Automec solo ofrece la plataforma que pone en contacto a choferes y proveedores. No presta el servicio de auxilio, no lo supervisa y no garantiza su resultado. Si el servicio no fue satisfactorio, el reclamo y cualquier devolución corresponden al proveedor que lo prestó; Automec puede recibir el reclamo, trasladarlo al proveedor y tomar medidas sobre su cuenta, pero no paga indemnizaciones ni devuelve dinero por él.',
      'Nada de lo indicado limita los derechos que la ley reconoce a los consumidores, ni la responsabilidad de Automec por sus propios actos cuando medie dolo o culpa inexcusable.',
    ],
  },
  {
    title: '10. Propiedad del vehículo y legalidad de lo que se pide',
    paragraphs: [
      'Antes de enviar cada solicitud, el chofer declara y acepta en la aplicación que el vehículo es suyo o que cuenta con autorización de su propietario, que puede demostrarlo, y que lo que solicita es legal. Esto vale para todos los servicios y, en especial, para abrir el vehículo (cerrajería), trasladarlo (grúa o rescate) o conducirlo (chofer de reemplazo).',
      'Antes de enviar cada oferta, el proveedor declara y acepta en la aplicación que presta el servicio por su cuenta, con sus permisos y documentos en regla, y que antes de abrir, mover o conducir un vehículo comprobará que quien lo pide demuestre ser su dueño o estar autorizado. Si la persona no puede demostrarlo, el proveedor no debe prestar el servicio.',
      'Automec guarda el texto de cada declaración aceptada junto con la solicitud o la oferta, con su fecha y hora, y puede entregarlo a las autoridades que lo requieran conforme a ley.',
      'Automec no verifica la propiedad de los vehículos ni la legalidad de cada encargo, y no interviene en el servicio. En la medida en que la ley lo permita, Automec no responde por la apertura, el traslado o la conducción de un vehículo sin derecho, por su hurto o uso indebido, ni por cualquier servicio pedido o prestado con información falsa. Quien declare algo falso responde personalmente, también ante la ley penal, y su cuenta será cerrada.',
      'El servicio de combustible es solo de emergencia: la cantidad mínima para que el vehículo encienda y llegue a un grifo. El servicio de GNV/GLP se limita al diagnóstico en el lugar y al traslado; las reparaciones del sistema de gas corresponden a talleres autorizados.',
    ],
  },
  {
    title: '11. Chofer de reemplazo',
    paragraphs: [
      'En el servicio "Chofer de reemplazo" un proveedor independiente conduce el vehículo del chofer que lo solicita. Automec no es empresa de transporte ni empleador del conductor: solo pone en contacto a las partes.',
      'Quien solicita el servicio declara que el vehículo es suyo o que cuenta con autorización de su propietario, que tiene SOAT vigente y está en condiciones de circular, y que entrega la conducción voluntariamente a la persona que eligió.',
      'Quien ofrece el servicio declara que tiene licencia de conducir vigente de la categoría que corresponde, que conduce sin haber consumido alcohol ni drogas, y que responde personalmente por las infracciones de tránsito y los daños que cause mientras conduce.',
      'En la medida en que la ley lo permita, Automec no responde por accidentes, daños al vehículo o a terceros, multas, pérdida de objetos ni cualquier otro hecho ocurrido durante el traslado. Cualquier reclamo por esos hechos se resuelve entre las partes y, de ser el caso, con el seguro del vehículo.',
    ],
  },
  {
    title: '12. Calificaciones, conducta y tratos por fuera de la aplicación',
    paragraphs: [
      'Todo servicio que nace de una solicitud hecha en Automec debe acordarse, atenderse y terminarse dentro de la aplicación. Está prohibido —tanto para el chofer como para el proveedor— cancelar o abandonar una solicitud para realizar el mismo servicio por fuera, proponer o aceptar ese trato, cobrar un monto distinto del registrado en la aplicación, o usar los datos de contacto obtenidos en Automec para evitar la plataforma o su comisión.',
      'Antes de que una oferta sea aceptada no se pueden intercambiar números de teléfono ni otros datos de contacto: la aplicación los comparte sola cuando corresponde.',
      'Para proteger a la comunidad, Automec registra el momento y el motivo de las cancelaciones, la cercanía entre las partes al cancelar y los avisos de otros usuarios, y revisa esos casos. Quien incumpla esta regla pierde su cuenta de forma definitiva y no podrá volver a registrarse con su documento ni con su celular; además, el proveedor deberá pagar la comisión que correspondía al servicio. Si alguien te propone un trato por fuera, repórtalo desde la misma solicitud: reportar no te perjudica.',
      'Si eliminas tu cuenta mientras tienes reportes o revisiones pendientes, tu número de documento queda retenido hasta que el caso se resuelva.',
      'Las calificaciones deben reflejar experiencias reales. Está prohibido usar la aplicación para fines ilícitos, acosar o amenazar a otras personas, publicar solicitudes u ofertas falsas, o intentar vulnerar la seguridad de la plataforma.',
    ],
  },
  {
    title: '13. Cancelaciones',
    paragraphs: [
      'El chofer puede cancelar su solicitud mientras el trabajo no haya empezado; si ya aceptó una oferta, debe indicar el motivo. Si el proveedor ya se desplazó, las partes pueden acordar entre ellas una compensación por ese desplazamiento.',
      'Si el proveedor elegido no puede llegar, debe indicarlo en la aplicación: la solicitud vuelve a abrirse para que el chofer elija otra oferta. Hacerlo de forma repetida puede llevar al cierre de la cuenta.',
      'Las solicitudes no quedan abiertas indefinidamente: se cierran solas si pasan 3 horas sin que el chofer elija una oferta, o 12 horas sin que un servicio aceptado avance.',
    ],
  },
  {
    title: '14. Eliminar tu cuenta',
    paragraphs: [
      'Puedes eliminar tu cuenta en cualquier momento desde "Mi cuenta", siempre que no tengas un servicio en curso.',
    ],
  },
  {
    title: '15. Reclamos',
    paragraphs: [
      `Automec cuenta con un Libro de Reclamaciones virtual dentro de la aplicación, en "Ayuda y reclamos". También puedes escribir a ${OPERATOR.email}. Responderemos los reclamos y quejas en un plazo máximo de 15 días hábiles, conforme al Código de Protección y Defensa del Consumidor.`,
      'Los reclamos sobre el trabajo o el cobro de un proveedor se dirigen a ese proveedor. Automec los registra, se los traslada y puede suspender o cerrar su cuenta, pero no devuelve dinero ni compensa por servicios de terceros.',
    ],
  },
  {
    title: '16. Ley aplicable',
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
      'Datos de registro: nombre, número de DNI o carné de extranjería, número de celular, correo electrónico y, si eres proveedor, el nombre de tu negocio y los servicios que ofreces.',
      'Ubicación: la posición del chofer al pedir un servicio, y la posición del proveedor mientras tiene la aplicación abierta y está disponible o atendiendo un servicio.',
      'Datos del servicio: referencia del lugar, descripción del problema, respuestas propias de cada servicio (por ejemplo, el destino de una grúa), datos del vehículo, ofertas, montos, estados del servicio y calificaciones.',
      'Foto del problema: si decides tomarla al pedir un servicio. Evita que aparezcan personas o datos que no quieras mostrar.',
      'Mensajes que intercambias con la otra parte dentro de la aplicación durante un servicio.',
      'Las declaraciones que aceptas al pedir o al ofrecer un servicio, y los reclamos o solicitudes que presentes.',
      'Datos para prevenir fraudes: el motivo y el momento en que cancelas un servicio, la distancia entre chofer y proveedor al cancelar, el monto que el chofer confirma haber pagado, y los reportes que otros usuarios hagan sobre ti.',
      'Foto de perfil: una foto de tu rostro, obligatoria para pedir u ofrecer servicios.',
      'Foto del frente de tu DNI o carné de extranjería: obligatoria para pedir u ofrecer servicios; sirve para comprobar que el número que registraste es el tuyo.',
      'Otros documentos que decidas subir (son voluntarios): reverso del DNI, licencia de conducir, tarjeta de propiedad, SOAT, foto del vehículo, ficha RUC, revisión técnica o foto del taller.',
      'Datos de pago: la forma de pago usada en cada servicio (efectivo, Yape o Plin), el monto y, en el caso de los proveedores, la comisión que corresponda. No recogemos datos de tarjetas ni de cuentas bancarias de los usuarios.',
      'Identificador de tu teléfono para enviarte notificaciones sobre tus servicios.',
    ],
  },
  {
    title: '3. Para qué los usamos',
    paragraphs: [
      'Para crear y administrar tu cuenta; poner en contacto a choferes y proveedores; mostrar la ubicación y el avance del servicio; verificar a los proveedores; calcular y mostrar calificaciones; atender consultas y reclamos; prevenir fraudes; y cumplir obligaciones legales.',
      'Tu foto y tus documentos se usan exclusivamente para garantizar la seguridad de ambas partes: permitir que chofer y proveedor se reconozcan, que cada uno decida con información si acepta o brinda el servicio, y prevenir suplantaciones y fraudes. No se usan con fines publicitarios ni para ningún otro fin.',
      'Las notificaciones se usan solo para avisarte de solicitudes, ofertas y cambios en tus servicios.',
      'Solo si lo autorizas de forma separada, te enviaremos novedades y promociones. Puedes retirar esa autorización cuando quieras desde "Mi cuenta".',
    ],
  },
  {
    title: '4. Con quién se comparten',
    paragraphs: [
      'Con la otra parte del servicio: el proveedor ve la ubicación y los datos de la solicitud, así como la foto del chofer y los checks de sus documentos; el chofer ve el nombre del negocio, su foto, los checks de sus documentos, su calificación, las opiniones escritas por otros choferes (sin indicar quién las escribió) y su distancia. La foto del problema la ven los proveedores que pueden ofertar en esa solicitud. Los mensajes solo los ven el chofer y el proveedor elegido, y el equipo de Automec si se presenta un reporte o reclamo. El nombre y el celular de cada uno solo se muestran al otro cuando la oferta ha sido aceptada.',
      'Las imágenes de tus documentos no se muestran nunca a otros usuarios: solo las ve el equipo de Automec encargado de la revisión. Los demás solo ven el check que indica que presentaste ese documento.',
      'Con los proveedores tecnológicos que alojan y operan la plataforma, que actúan como encargados de tratamiento siguiendo nuestras instrucciones.',
      `Con las autoridades (Policía Nacional, Ministerio Público, Poder Judicial u otras competentes), cuando lo requieran conforme a ley. Pueden dirigir sus requerimientos a ${OPERATOR.email}.`,
      'Tu número de documento no se muestra a otros usuarios: solo lo ve el equipo de Automec, para identificarte ante un reclamo, un reporte o un requerimiento de la autoridad.',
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
      'Mientras tu cuenta esté activa. Si la eliminas, borramos tus datos de acceso y de contacto, tu foto y tus documentos, y conservamos los registros de los servicios realizados sin datos que te identifiquen, por el tiempo que exijan las obligaciones legales.',
      'Excepción: si tu cuenta fue bloqueada por una falta grave, o la eliminas teniendo reportes o revisiones pendientes, conservamos únicamente tu número de documento y tu celular en una lista de bloqueo, con el solo fin de impedir un nuevo registro y prevenir fraudes. Puedes pedir la revisión de ese bloqueo por los canales de la sección 7.',
    ],
  },
  {
    title: '7. Tus derechos',
    paragraphs: [
      `Puedes ejercer tus derechos de acceso, rectificación, cancelación y oposición (derechos ARCO), así como revocar tu consentimiento, de forma gratuita: dentro de la aplicación, en "Ayuda y reclamos" → "Mis datos personales", o escribiendo a ${OPERATOR.email}. Responderemos dentro de los plazos que establece la ley.`,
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
