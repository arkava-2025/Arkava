/**
 * Política de tratamiento de datos personales de trabajadores y colaboradores de
 * Arkava, con la autorización que cada uno acepta en Somos Arkava.
 * Marco: Constitución (art. 15), Ley 1581 de 2012 y Decreto 1377 de 2013
 * (compilado en el Decreto 1074 de 2015, libro 2, parte 2, título 2, capítulo 25).
 *
 * Cambiar el documento de forma que cambie lo que el empleado autoriza (datos
 * nuevos, finalidades nuevas, otro país de almacenamiento) obliga a subir
 * VERSION: todos vuelven a ver el modal y aceptan la versión nueva. Corregir
 * redacción o los datos de contacto no necesita versión nueva.
 */
export const VERSION_AUTORIZACION_DATOS = '2026-12-27';

/** Fecha desde la que rige el documento (se muestra en la sección de vigencia). */
export const VIGENTE_DESDE = '27 de diciembre de 2026';

/** Si alguna vez se publica un borrador, Somos lo marca para que nadie lo tome por definitivo. */
export const esBorrador = (version: string): boolean => version.startsWith('borrador');

/**
 * Identificación del responsable (art. 13 del Decreto 1377 de 2013). Razón
 * social, NIT y dirección se muestran cuando están definidos.
 */
export const RESPONSABLE = {
  nombre: 'ARKAVA',
  razonSocial: null as string | null,
  nit: null as string | null,
  direccion: null as string | null,
  ciudad: 'Medellín, Antioquia, Colombia',
  correo: 'contacto@arkava.com.co',
  telefono: '320 767 2761',
};

export interface SeccionDocumento {
  titulo: string;
  parrafos?: string[];
  lista?: string[];
}

export const TITULO_AUTORIZACION_DATOS = 'Política de tratamiento de datos personales y autorización';

export const RESUMEN_AUTORIZACION_DATOS = [
  'Arkava usa tus datos solo para manejar tu trabajo con nosotros: contrato, asistencia en obra, nómina, pagos, seguridad social y el programa de puntos.',
  'Al marcar en la tablet se toma una foto como prueba de asistencia. No se usa para reconocimiento facial y se borra a los 90 días.',
  'Tus datos se guardan en servidores seguros fuera de Colombia (Brasil y Estados Unidos) y solo los ve el equipo de administración de Arkava.',
  'No vendemos tus datos. Solo los compartimos con bancos para pagarte, con la seguridad social y con autoridades cuando la ley lo pida.',
  `Puedes ver, corregir o actualizar tus datos cuando quieras: habla con administración o escribe a ${RESPONSABLE.correo}.`,
];

const identificacion = (): string[] => {
  const r = RESPONSABLE;
  const lineas = [
    `Responsable del tratamiento: ${r.razonSocial ?? r.nombre}${r.razonSocial ? ` (${r.nombre})` : ''}${r.nit ? `, NIT ${r.nit}` : ''}.`,
    `Domicilio: ${r.direccion ? `${r.direccion}, ` : ''}${r.ciudad}.`,
    `Correo: ${r.correo}. Teléfono y WhatsApp: ${r.telefono}.`,
    'Área que atiende consultas y reclamos: administración de Arkava, en persona, por los canales anteriores o desde Somos Arkava.',
  ];
  return lineas;
};

export const SECCIONES_AUTORIZACION_DATOS: SeccionDocumento[] = [
  {
    titulo: '1. Quién es el responsable',
    parrafos: identificacion(),
  },
  {
    titulo: '2. A quién aplica y marco legal',
    parrafos: [
      'Esta política aplica a los datos personales de los trabajadores, contratistas y colaboradores de Arkava, y de quienes participan en un proceso de vinculación. Se rige por el artículo 15 de la Constitución Política, la Ley 1581 de 2012, el Decreto 1377 de 2013 (compilado en el Decreto 1074 de 2015) y las demás normas que los modifiquen o complementen.',
    ],
  },
  {
    titulo: '3. Definiciones',
    lista: [
      'Dato personal: cualquier información que identifica o puede identificar a una persona.',
      'Dato sensible: el que afecta la intimidad o puede generar discriminación, como los datos de salud.',
      'Titular: la persona dueña de los datos; en este documento, tú.',
      'Tratamiento: recoger, guardar, usar, actualizar, compartir o borrar datos personales.',
      'Responsable: quien decide sobre el tratamiento; aquí, Arkava.',
      'Encargado: quien trata datos por cuenta del responsable, como el proveedor de servidores.',
      'Autorización: tu consentimiento previo, expreso e informado para el tratamiento.',
      'Transmisión: comunicar datos a un encargado, dentro o fuera de Colombia, para que los trate por cuenta de Arkava.',
    ],
  },
  {
    titulo: '4. Principios',
    parrafos: [
      'Arkava trata tus datos con legalidad, para una finalidad legítima que te informa, con tu libertad para autorizar, procurando que sean veraces y actualizados, con transparencia sobre su uso, con acceso restringido solo a quien lo necesita, con medidas de seguridad y con confidencialidad, también después de terminada la relación.',
    ],
  },
  {
    titulo: '5. Qué datos tratamos',
    lista: [
      'Identificación y contacto: nombres, apellidos, tipo y número de documento, teléfono y dirección y, si nos los entregas, fecha de nacimiento, contacto de emergencia y hoja de vida.',
      'Datos laborales: contrato, cargo, obra asignada, tarifa, jornadas, horas, permisos, novedades, llamados de atención y puntos del programa de reconocimiento.',
      'Datos de pago: banco, tipo y número de cuenta o Nequi, préstamos, adelantos, descuentos y lo que se paga en cada nómina.',
      'Asistencia en obra: hora, obra y tablet de cada marcación, con una fotografía tomada en el momento de marcar.',
      'Seguridad social: EPS, fondo de pensiones, ARL y caja de compensación, y los datos de beneficiarios que entregues para afiliarlos.',
      'Incapacidades: el soporte médico que entregas para justificar una ausencia.',
      'Datos técnicos de Somos Arkava: fecha, hora, dirección IP y navegador con los que entras o aceptas documentos.',
    ],
  },
  {
    titulo: '6. Para qué los usamos',
    lista: [
      'Administrar la relación laboral o de prestación de servicios y cumplir las obligaciones laborales, de seguridad social, contables y tributarias.',
      'Controlar la asistencia en cada obra y calcular jornadas, horas, recargos y pagos.',
      'Liquidar y pagar la nómina, los préstamos, los adelantos y los bonos, y entregarte tus comprobantes.',
      'Afiliarte y reportarte a la seguridad social y tramitar incapacidades y accidentes de trabajo.',
      'Llevar el programa de puntos y premios de Arkava.',
      'Gestionar permisos, llamados de atención y procesos disciplinarios conforme al reglamento y la ley.',
      'Comunicarte información sobre tu trabajo, pagos, permisos y novedades.',
      'Proteger la seguridad de las personas y de las obras, y atender requerimientos de autoridades.',
      'Expedir certificaciones laborales y referencias que tú solicites.',
    ],
  },
  {
    titulo: '7. Tu imagen',
    parrafos: [
      'Cada marcación en la tablet toma una fotografía que sirve solo como prueba de que la persona que marcó estaba en la obra. La foto no se procesa para identificarte de forma automática: no hay reconocimiento facial ni datos biométricos. Las fotos se borran solas a los 90 días, salvo las de marcaciones que estén en revisión, que se guardan hasta que administración las resuelva.',
      'Arkava puede tomar fotos de las obras y de sus avances. Si apareces en ellas, no se usarán para publicidad sin pedirte antes una autorización aparte.',
      'Si en el futuro Arkava quiere usar reconocimiento facial, te pedirá una autorización especial y voluntaria, y podrás seguir marcando con tu PIN.',
    ],
  },
  {
    titulo: '8. Datos sensibles',
    parrafos: [
      'Los soportes de incapacidad y los datos de salud son datos sensibles. Solo se usan para justificar la ausencia y para los trámites ante la EPS y la ARL, y solo los ve administración. No estás obligado a autorizar el tratamiento de datos sensibles distintos de los que exige la ley para la relación laboral, y ninguna actividad depende de que los entregues.',
    ],
  },
  {
    titulo: '9. Datos de tus familiares y de menores de edad',
    parrafos: [
      'Si entregas datos de tus beneficiarios, incluidos niños, niñas y adolescentes, Arkava los usa solo para afiliarlos a la seguridad social y a la caja de compensación, respetando sus derechos y su interés superior. Al entregarlos declaras que tienes la facultad de hacerlo.',
    ],
  },
  {
    titulo: '10. Dónde se guardan y quién los ve',
    parrafos: [
      'La información se guarda en la plataforma interna de Arkava. La base de datos está alojada por Supabase en servidores ubicados en São Paulo (Brasil) y la plataforma funciona sobre servidores de Vercel en Estados Unidos. Estos proveedores actúan como encargados: tratan los datos solo por cuenta de Arkava y con medidas de seguridad. Al aceptar autorizas esta transmisión internacional de datos.',
      'Dentro de Arkava ven tus datos solo las personas de administración que los necesitan para su trabajo. El encargado de tu obra ve tu nombre y la asistencia de su equipo. Arkava no vende ni alquila tus datos.',
      'Arkava puede compartir tus datos con: los bancos y Nequi para hacer los pagos; la EPS, el fondo de pensiones, la ARL y la caja de compensación; el contador o asesores que apoyan la nómina, con deber de confidencialidad; y las autoridades judiciales o administrativas cuando la ley lo exija.',
    ],
  },
  {
    titulo: '11. Cómo los protegemos',
    parrafos: [
      'Las conexiones van cifradas, el acceso a la plataforma exige usuario y clave, cada portal tiene su propia sesión, las fotos se guardan en almacenamiento privado y se consultan con enlaces temporales, queda registro de quién cambia la información y las claves de acceso se guardan cifradas. Tu PIN es personal: no lo compartas.',
    ],
  },
  {
    titulo: '12. Cuánto tiempo los guardamos',
    parrafos: [
      'Los datos se conservan mientras dure tu relación con Arkava y, después, el tiempo que exijan las normas laborales, de seguridad social, contables y tributarias, y el necesario para atender posibles reclamaciones. Las fotos de marcación se borran a los 90 días, como se explica arriba. Cumplidos esos plazos, los datos se eliminan o se dejan de forma que ya no te identifiquen.',
    ],
  },
  {
    titulo: '13. Tus derechos',
    lista: [
      'Conocer, actualizar y corregir tus datos personales, también cuando estén incompletos o induzcan a error.',
      'Pedir prueba de la autorización que diste.',
      'Saber, si lo pides, qué uso se ha dado a tus datos.',
      'Revocar la autorización o pedir que se borren tus datos cuando no exista un deber legal o contractual de conservarlos.',
      'Consultar tus datos de forma gratuita, al menos una vez al mes y cada vez que esta política cambie de forma sustancial.',
      'Presentar quejas ante la Superintendencia de Industria y Comercio, después de haber hecho tu consulta o reclamo ante Arkava.',
    ],
  },
  {
    titulo: '14. Cómo hacer una consulta o un reclamo',
    parrafos: [
      `Puedes hacerla en persona con administración, desde Somos Arkava, al correo ${RESPONSABLE.correo} o al WhatsApp ${RESPONSABLE.telefono}. Indica tu nombre, tu número de documento, lo que pides y cómo quieres recibir la respuesta. También pueden hacerla tus causahabientes o un representante con poder.`,
      'Consultas: se responden en máximo 10 días hábiles desde que se reciben. Si no es posible en ese plazo, te informamos el motivo y la nueva fecha, que no superará 5 días hábiles más.',
      'Reclamos (corrección, actualización, supresión o incumplimiento): se responden en máximo 15 días hábiles. Si falta información, te la pedimos dentro de los 5 días siguientes; si no la completas en 2 meses, se entiende que desististe. Si no es posible responder en el plazo, te informamos el motivo y la nueva fecha, que no superará 8 días hábiles más. Mientras se resuelve, tus datos quedan marcados como "reclamo en trámite".',
    ],
  },
  {
    titulo: '15. Deberes de Arkava',
    parrafos: [
      'Arkava se compromete a garantizar tus derechos, conservar la prueba de tu autorización, informarte para qué se usan tus datos, mantenerlos seguros y actualizados, corregirlos cuando corresponda, tramitar tus consultas y reclamos en los plazos de ley, exigir a sus encargados que cumplan estas mismas reglas e informar a la Superintendencia de Industria y Comercio si ocurre una violación de seguridad que afecte tus datos.',
    ],
  },
  {
    titulo: '16. Vigencia y cambios',
    parrafos: [
      `Esta política rige desde el ${VIGENTE_DESDE}. Las bases de datos se mantienen mientras Arkava desarrolle su actividad. Si la política cambia de forma sustancial, te lo informaremos en Somos Arkava antes de aplicar el cambio y, cuando cambie lo que autorizas, te pediremos una nueva autorización.`,
    ],
  },
];

export const DECLARACION_AUTORIZACION_DATOS =
  'Leí la política de tratamiento de datos personales de Arkava y autorizo, de forma previa, expresa e informada, el tratamiento de mis datos y de mi imagen para las finalidades descritas, incluida su transmisión a servidores fuera de Colombia. Entiendo que puedo consultar, corregir y revocar esta autorización en los términos de la ley.';
