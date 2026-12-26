/**
 * Contenido de la guía de uso de los portales (/guia en admin).
 * Son datos, no pantallas: al terminar cada fase se actualiza aquí y se pasa
 * la sección de 'proximamente' a 'disponible'.
 */

export type EstadoSeccion = 'disponible' | 'proximamente';

export type CategoriaGuia = 'inicio' | 'acceso' | 'personas' | 'obras' | 'asistencia' | 'avances' | 'configuracion' | 'puntos' | 'nomina';

/** Temas para navegar la guía por funcionalidad, cruzando los tres portales. */
export const CATEGORIAS: { id: CategoriaGuia; titulo: string; descripcion: string }[] = [
  { id: 'inicio', titulo: 'Primeros pasos y rutina', descripcion: 'En qué orden se prepara todo, qué revisar cada día y cada catorcena, y qué muestra el inicio.' },
  { id: 'acceso', titulo: 'Entrar y seguridad', descripcion: 'Cómo entra cada quien a su portal y qué protege su cuenta.' },
  { id: 'personas', titulo: 'Empleados y PIN', descripcion: 'Fichas, tarifas, contratos, PIN, horarios especiales, permisos, llamados, alertas y retiros.' },
  { id: 'obras', titulo: 'Obras y equipos', descripcion: 'Crear obras, su horario y nombrar al encargado.' },
  { id: 'asistencia', titulo: 'Asistencia y tablets', descripcion: 'Preparar la tablet, marcar entrada y salida, y revisar la asistencia.' },
  { id: 'avances', titulo: 'Avances, destajo y novedades', descripcion: 'Actividades y valores, lo que reporta el encargado y cómo se mide.' },
  { id: 'configuracion', titulo: 'Calendario y configuración', descripcion: 'Festivos y ajustes generales.' },
  { id: 'puntos', titulo: 'Puntos y beneficios', descripcion: 'Cómo se ganan y se canjean los puntos.' },
  { id: 'nomina', titulo: 'Nómina', descripcion: 'Catorcenas, colillas pre-cargadas, préstamos, caspete, retenidos, cierre, pagos, costos por obra y paralelo con el Excel.' },
];

export interface SeccionGuia {
  id: string;
  categoria: CategoriaGuia;
  titulo: string;
  estado: EstadoSeccion;
  /** Fase en la que llega, si aún no está disponible. */
  fase?: string;
  intro?: string;
  pasos: string[];
  enlaces?: { texto: string; ruta: string }[];
}

export interface PortalGuia {
  id: 'admin' | 'obra' | 'somos';
  titulo: string;
  url: string;
  paraQuien: string;
  resumen: string;
  secciones: SeccionGuia[];
}

/** Pantallas que existen hoy en el panel admin (las comprueba el test de la guía). */
export const RUTAS_PANEL = ['/', '/tablero', '/nomina', '/nomina/parametros', '/nomina/prestamos', '/nomina/prestamos/saldos-iniciales', '/nomina/retenidos', '/nomina/costos', '/solicitudes', '/empleados', '/empleados/nuevo', '/empleados/importar', '/empleados/pines', '/asistencia/semana', '/guia/imprimir/empleado', '/guia/imprimir/encargado', '/proyectos', '/proyectos/nuevo', '/actividades', '/festivos', '/guia', '/tablets', '/asistencia', '/avances', '/novedades', '/puntos', '/permisos', '/llamados', '/alertas'];

export const GUIA: PortalGuia[] = [
  {
    id: 'admin',
    titulo: 'Admin',
    url: 'admin.arkava.com.co',
    paraQuien: 'Administración de Arkava',
    resumen:
      'Aquí se carga y se controla todo: empleados, obras, equipos, actividades y festivos. Todos los administradores ven toda la información y cada cambio sensible queda registrado con quién lo hizo.',
    secciones: [
      {
        id: 'primeros-pasos',
        categoria: 'inicio',
        titulo: 'Preparar la plataforma por primera vez',
        estado: 'disponible',
        intro: 'El orden importa: cada paso usa lo del anterior. Se hace una sola vez; después solo se agrega lo nuevo.',
        pasos: [
          'Festivos: genera los del año en curso (y en diciembre, los del siguiente). Sin ellos, un festivo cuenta como día normal para puntos y nómina.',
          'Obras: crea cada obra activa con su hora de entrada, salida entre semana y salida del sábado.',
          'Actividades: arma el catálogo (pintura, estuco, drywall…) y agrégalas a cada obra con su meta y su valor de destajo.',
          'Empleados: cárgalos desde Excel (o uno por uno) con tipo de pago, contrato, tarifa diaria y cuenta de pago. Al crearlos ya pueden entrar con los últimos 4 dígitos de su cédula. Si quieres, imprime la hoja de PIN.',
          'Encargados: en la ficha de cada obra asigna a su encargado con rol Encargado.',
          'Tablets: empareja una por obra con el código de 8 caracteres y pega al lado el instructivo del empleado.',
          'Puntos: elige la fecha de arranque oficial. Antes de esa fecha todo corre en modo prueba.',
          'Nómina: revisa los parámetros legales con el contador y decide si se encienden los adelantos (Nómina → Parámetros) y los canjes (Puntos).',
        ],
        enlaces: [
          { texto: 'Festivos', ruta: '/festivos' },
          { texto: 'Nueva obra', ruta: '/proyectos/nuevo' },
          { texto: 'Actividades', ruta: '/actividades' },
          { texto: 'Importar empleados', ruta: '/empleados/importar' },
          { texto: 'Tablets', ruta: '/tablets' },
        ],
      },
      {
        id: 'rutina',
        categoria: 'inicio',
        titulo: 'Rutina: qué revisar cada día y cada catorcena',
        estado: 'disponible',
        intro: 'El sistema cierra cada día a la 1:00 a. m. (puntos, ausencias, llamados propuestos y alertas). Lo que queda es revisar y decidir.',
        pasos: [
          'Cada día, desde el inicio del panel: aprueba o rechaza las marcaciones en revisión, mide los avances, atiende las novedades y responde las solicitudes. Cada tarjeta lleva a su lista.',
          'Cada día o dos: revisa los llamados pendientes. Anula los justificados y emite el memorando de los demás.',
          'Cada semana: mira el tablero de la semana (tardanzas y ausencias por persona) y las alertas nuevas.',
          'Cada catorcena, el lunes que empieza: Nómina → "Abrir periodo". Durante esos días carga el caspete y registra préstamos y devoluciones de retenido.',
          'Al terminar la catorcena: recalcula, revisa los avisos de cada colilla, agrega horas extra o bonos, compara con el Excel mientras dure el paralelo y aprueba.',
          'Para pagar: cierra el periodo, descarga los archivos de Bancolombia, Nequi y pagos a mano, haz las transferencias, pulsa "Marcar pagado" e imprime las colillas para firmar.',
          'En noviembre y diciembre: recuerda a todos que los puntos vencen el 31 de diciembre y genera los festivos del año siguiente.',
        ],
        enlaces: [
          { texto: 'Asistencia', ruta: '/asistencia' },
          { texto: 'Llamados', ruta: '/llamados' },
          { texto: 'Nómina', ruta: '/nomina' },
        ],
      },
      {
        id: 'inicio-panel',
        categoria: 'inicio',
        titulo: 'Qué muestra el inicio del panel',
        estado: 'disponible',
        pasos: [
          'Arriba, en rojo, aparece "Revisar el cierre nocturno" si el cierre de la 1:00 a. m. no corrió o falló. Mientras eso no se arregle, los puntos y las ausencias de esos días no se calculan.',
          'En noviembre y diciembre, un aviso de cuántos días faltan para que venzan los puntos.',
          'Tarjetas de pendientes: marcaciones en revisión, avances por medir, novedades abiertas, solicitudes por revisar, alertas nuevas y llamados por revisar. Las que tienen algo se ven resaltadas; tócalas para ir a la lista.',
          'Si un llamado ya emitido quedó con el hecho corregido (por ejemplo, se aprobó la marcación después), aparece una tarjeta para decidir si lo anulas.',
          'Abajo: cuántos empleados activos hay y cuántos cobran por día, destajo o mixto.',
        ],
        enlaces: [{ texto: 'Inicio', ruta: '/' }],
      },
      {
        id: 'tablero',
        categoria: 'inicio',
        titulo: 'Tablero: cómo va el mes',
        estado: 'disponible',
        intro: 'El inicio dice qué hay que hacer hoy; el tablero dice cómo va el mes. Elige el mes con las flechas.',
        pasos: [
          'Indicadores: asistencia (días laborales con entrada sobre los que debían venir, sin contar permisos), puntualidad (llegadas a tiempo en días laborales), salidas sin marcar, llamados emitidos, pasivo de puntos, última nómina cerrada y cuántos fueron puntuales todo el mes.',
          'Puntualidad día por día: una columna por día laboral. Pasa el mouse (o toca) un día para ver cuántos llegaron a tiempo, tarde o faltaron; "Ver los datos en tabla" muestra lo mismo en números.',
          'Asistencia por obra: personas, jornadas, tardanzas, salidas sin marcar y puntualidad de cada obra (la obra es donde marcó cada uno).',
          'Destajo por obra: lo medido a su valor contra el presupuesto (meta × valor de cada actividad), con los avances que faltan por medir. Si una obra no tiene meta o valor en sus actividades, no muestra porcentaje.',
          '"Para hablar con ellos" lista a quienes tuvieron tardanzas, ausencias o salidas sin marcar en el mes; "Puntuales del mes", a quienes no tuvieron ninguna, para reconocerlos. Toca un nombre para abrir su ficha.',
          'Los números salen de las mismas reglas que la tablet y el tablero de la semana. Hoy y los días que vienen no cuentan todavía.',
        ],
        enlaces: [{ texto: 'Tablero', ruta: '/tablero' }],
      },
      {
        id: 'entrar',
        categoria: 'acceso',
        titulo: 'Entrar al panel',
        estado: 'disponible',
        pasos: [
          'Abre admin.arkava.com.co y entra con tu correo y contraseña.',
          'Después de 5 intentos fallidos la cuenta se bloquea 15 minutos.',
          'La sesión dura 8 horas. Usa "Salir" al terminar si el computador es compartido.',
          'Los administradores nuevos los crea quien tenga acceso técnico (comando crear-admin). Pronto se podrá hacer desde el panel.',
        ],
      },
      {
        id: 'empleados',
        categoria: 'personas',
        titulo: 'Crear y gestionar empleados',
        estado: 'disponible',
        intro: 'La ficha del empleado reúne todo lo que antes estaba regado en el Excel.',
        pasos: [
          'Empleados → "Nuevo empleado". Llena datos personales, tipo de pago (por día, destajo o mixto), contrato y tarifa. La cuenta de pago es opcional y se puede agregar después.',
          'La cédula se puede escribir con o sin puntos. Si ya existe, el sistema avisa.',
          'Las tarifas no se editan: en la ficha usa "Nueva tarifa" con la fecha desde la que aplica. Así queda el historial. Las casillas de hora extra, dominical y festivo vacías se calcularán por ley en la nómina.',
          'Un contrato nuevo cierra el anterior el día previo a su inicio.',
          'La cuenta de pago siempre debe ser del propio empleado. En Nequi el número es el celular (10 dígitos).',
          'En la ficha editas los datos personales, el tipo de pago y la cuenta de pago ("Cambiar"). Una colilla ya cerrada conserva la cuenta con la que se cerró.',
          '"Ver Somos como este empleado" abre su portal en otra pestaña, tal como él lo ve, en solo lectura por una hora: una franja amarilla lo indica y no se puede pedir ni canjear. Cada vista queda en la auditoría.',
        ],
        enlaces: [
          { texto: 'Ver empleados', ruta: '/empleados' },
          { texto: 'Nuevo empleado', ruta: '/empleados/nuevo' },
        ],
      },
      {
        id: 'pin',
        categoria: 'personas',
        titulo: 'El PIN del empleado',
        estado: 'disponible',
        intro: 'El PIN de 4 dígitos sirve para marcar en la tablet y para entrar a Somos Arkava. Siempre son los últimos 4 dígitos de la cédula. No se genera y el empleado no lo cambia.',
        pasos: [
          'Al crear al empleado (uno por uno o desde Excel) ya puede marcar y entrar: no hay un paso extra de PIN.',
          'En la ficha, sección PIN, ves esos 4 dígitos y si está bloqueado por intentos.',
          'Si quedó bloqueado, "Desbloquear PIN". El PIN no cambia.',
          'Ojo: quien conozca la cédula de un compañero podría marcar por él. La foto de cada marcación lo deja ver en Asistencia.',
        ],
      },
      {
        id: 'horarios',
        categoria: 'personas',
        titulo: 'Horarios especiales',
        estado: 'disponible',
        pasos: [
          'Para alguien que entra o sale a otra hora de forma permanente (por ejemplo, estudia los martes): ficha del empleado → "Agregar horario".',
          'Elige los días, la hora de entrada y/o salida, el motivo y desde cuándo aplica.',
          'Mientras esté vigente no se le restan puntos por ese horario.',
          '"Terminar" lo deja sin efecto desde hoy; uno programado a futuro se cancela.',
        ],
      },
      {
        id: 'importar',
        categoria: 'personas',
        titulo: 'Cargar a todo el equipo desde Excel',
        estado: 'disponible',
        pasos: [
          'Empleados → "Importar desde Excel". Descarga la plantilla de Excel, llena una fila por persona y súbela tal cual (.xlsx); también sirve un CSV UTF-8.',
          'La plantilla ya trae cédula, teléfono y número de cuenta en formato Texto, para que Excel no les quite los ceros iniciales.',
          'Columna "Obra" (opcional): el nombre o el código de una obra activa. Columna "Rol": trabajador (si se deja vacía) o encargado, uno por obra. Queda asignado desde el inicio del contrato.',
          'Carga el archivo y pulsa "Revisar archivo": muestra cuántos están listos y, por fila, qué hay que corregir (cédula repetida o ya existente, falta un dato, obra que no existe, dos encargados en la misma obra).',
          'Pulsa "Crear…": se crean los válidos y se asignan a su obra. Cada uno entra con los últimos 4 dígitos de su cédula, sin generar PIN. Si alguno no se pudo asignar (por ejemplo, la obra ya tenía encargado), queda creado y el aviso dice cuál asignar a mano.',
          'Sale la hoja de PIN para imprimir: una tarjeta por persona con su PIN y cómo marcar y entrar a Somos.',
        ],
        enlaces: [{ texto: 'Importar empleados', ruta: '/empleados/importar' }],
      },
      {
        id: 'hoja-pin',
        categoria: 'personas',
        titulo: 'Hoja de PIN para repartir',
        estado: 'disponible',
        pasos: [
          'Empleados → "Hoja de PIN": elige a quiénes (por defecto, todos) e imprime.',
          'Sale una tarjeta por persona con los últimos 4 de su cédula, para recortar y entregar en mano. Imprimir no cambia el PIN.',
          'Para pegar junto a la tablet y repartir: Guía → instructivo del empleado y del encargado.',
        ],
        enlaces: [
          { texto: 'Hoja de PIN', ruta: '/empleados/pines' },
          { texto: 'Instructivo del empleado', ruta: '/guia/imprimir/empleado' },
          { texto: 'Instructivo del encargado', ruta: '/guia/imprimir/encargado' },
        ],
      },
      {
        id: 'retiro',
        categoria: 'personas',
        titulo: 'Retirar o reactivar a un empleado',
        estado: 'disponible',
        pasos: [
          'Ficha del empleado → "Retirar empleado", con fecha y motivo.',
          'Retirar no borra nada: cierra su contrato, su asignación a obra y sus sesiones, y liquida su saldo de puntos. El historial se conserva.',
          'Para reactivarlo: "Reactivar empleado". Vuelve sin contrato: regístrale uno. El PIN sigue siendo los últimos 4 de su cédula.',
        ],
      },
      {
        id: 'obras',
        categoria: 'obras',
        titulo: 'Crear una obra y su horario',
        estado: 'disponible',
        pasos: [
          'Obras → "Nueva obra". El código (ARK-año-número) se asigna solo.',
          'Por defecto la entrada es a las 7:00 y la salida a las 16:30, con cortes de 10, 20 y 30 minutos: hasta las 7:10 suma puntos, desde las 7:20 resta por minuto y después de las 7:30 hay llamado de atención. Todo se puede cambiar por obra.',
          'En la ficha de la obra, "Editar" cambia sus datos o su horario y cortes de puntualidad. El cambio de horario aplica desde el siguiente cierre: los días ya cerrados no cambian.',
          'Marcar la obra como "Terminado" cierra hoy la asignación de todo su equipo.',
        ],
        enlaces: [
          { texto: 'Ver obras', ruta: '/proyectos' },
          { texto: 'Nueva obra', ruta: '/proyectos/nuevo' },
        ],
      },
      {
        id: 'equipo',
        categoria: 'obras',
        titulo: 'El encargado de cada obra',
        estado: 'disponible',
        intro: 'No hace falta asignar a los trabajadores: cada uno llega a la obra que sabe y marca en esa tablet. La obra del día es donde marcó.',
        pasos: [
          'Lo que sí se asigna es el encargado: ficha de la obra → "Asignar empleado" con rol Encargado. Solo él puede entrar al modo encargado de esa tablet y reportar avances.',
          'También puedes asignar trabajadores si quieres llevar el registro de quién va a cada obra (aparecen en la ficha), pero no es necesario para marcar ni para los puntos.',
          'Elige la fecha desde la que trabaja ahí y el rol (trabajador o encargado). Si estaba en otra obra, esa se cierra sola el día anterior.',
          'Una persona está en una sola obra por día y cada obra tiene un solo encargado. Si las fechas chocan, el sistema avisa.',
          'Una asignación a futuro aparece en "Programadas" y se puede cancelar. Para sacar a alguien de la obra usa "Terminar" con su último día.',
        ],
        enlaces: [{ texto: 'Ver obras', ruta: '/proyectos' }],
      },
      {
        id: 'actividades',
        categoria: 'avances',
        titulo: 'Actividades y valores de destajo',
        estado: 'disponible',
        pasos: [
          'Actividades: crea el catálogo general (por ejemplo "Pintura de muros", en m²). No se borran, se desactivan.',
          'En la ficha de cada obra → "Agregar actividad", con su meta y su valor unitario para esa obra. Si aún no tienes el valor, déjalo vacío: queda "Por definir".',
          'Para repetir una actividad en la misma obra, usa una descripción distinta (por ejemplo "piso 2").',
          'El encargado reportará cantidades sin ver los precios.',
        ],
        enlaces: [{ texto: 'Catálogo de actividades', ruta: '/actividades' }],
      },
      {
        id: 'festivos',
        categoria: 'configuracion',
        titulo: 'Festivos',
        estado: 'disponible',
        pasos: [
          'Festivos → elige el año → "Generar festivos". Se calculan con las reglas de Colombia (Ley Emiliani y Semana Santa).',
          'Si el año ya tiene algunos, el botón dice "Completar con los oficiales" y agrega solo los que falten.',
          'Puedes agregar un día extra (por ejemplo un día cívico) o quitar uno.',
          'Los festivos funcionan como el domingo: trabajar suma puntos y no trabajar nunca resta.',
        ],
        enlaces: [{ texto: 'Festivos', ruta: '/festivos' }],
      },
      {
        id: 'tablets',
        categoria: 'asistencia',
        titulo: 'Emparejar y desactivar tablets',
        estado: 'disponible',
        pasos: [
          'Tablets → "Nueva tablet": ponle un nombre (ej. Tablet 01) y elige su obra. Aparece un código de 8 caracteres (XXXX-XXXX) que vence en 15 minutos y se muestra una sola vez.',
          'En la tablet abre obra.arkava.com.co y escribe el código. Queda emparejada por un año.',
          'Si la tablet pasa a otra obra, usa "Cambiar obra": no hace falta emparejarla de nuevo.',
          'Si se pierde o la roban, "Desactivar": deja de marcar al instante. Para volver a usarla, "Generar código" y emparejarla otra vez.',
          '"Re-emparejar" genera un código nuevo y desconecta la tablet actual (útil si se reinstaló o se borraron sus datos).',
        ],
        enlaces: [{ texto: 'Tablets', ruta: '/tablets' }],
      },
      {
        id: 'asistencia',
        categoria: 'asistencia',
        titulo: 'Revisar la asistencia del día',
        estado: 'disponible',
        pasos: [
          'Asistencia: elige la fecha. Arriba ves cuántos marcaron, cuántas marcaciones están en revisión y cuántos no asistieron. Si el cierre nocturno se atrasa o tiene errores, el inicio lo avisa en rojo.',
          'Una sección por obra con quienes llegaron a ella (a tiempo o tarde): entrada, estado de llegada, salida y horas, con la foto de cada marcación (tócala para ampliarla). La obra es donde marcó cada uno.',
          'Debajo de las obras, la tabla general "No asistieron": empleados activos que no marcaron en ninguna obra; los que tenían permiso aprobado van aparte. En domingos y festivos aparece como día opcional (no es falta).',
          'Las hechas sin internet aparecen "en revisión": mira la foto y pulsa Aprobar o Rechazar. Al rechazar una, las demás del día se reordenan (la más temprana queda como entrada).',
          'Si alguien no marcó salida, aparece "Sin salida" desde el día siguiente.',
          'Una rechazada por error se puede volver a aprobar desde la lista de rechazadas.',
        ],
        enlaces: [{ texto: 'Asistencia', ruta: '/asistencia' }],
      },
      {
        id: 'semana',
        categoria: 'asistencia',
        titulo: 'Tablero de la semana',
        estado: 'disponible',
        pasos: [
          'Asistencia → "Ver la semana": una fila por persona y una columna por día, de lunes a domingo.',
          'Cada casilla muestra la hora de entrada con su color: verde a tiempo, ámbar tarde, rojo muy tarde. También "Ausente", "Permiso", "En revisión" y "sin salida". Pasa el mouse para ver la obra y la salida.',
          'Al final de cada fila: días trabajados, llegadas tarde y ausencias de la semana. Usa "Anterior" y "Siguiente" para moverte.',
        ],
        enlaces: [{ texto: 'Asistencia de la semana', ruta: '/asistencia/semana' }],
      },
      {
        id: 'avances',
        categoria: 'avances',
        titulo: 'Medir los avances',
        estado: 'disponible',
        intro: 'Todo avance se mide en obra antes de pagar, y se paga sobre lo medido.',
        pasos: [
          'Avances → "Por medir": cada reporte con la cantidad, la cuadrilla, la nota y las fotos del encargado.',
          'Mide en obra y pulsa "Medir" con la cantidad real. Si coincide exactamente queda "Medido"; cualquier diferencia queda marcada ("Reportó de más" en rojo, "de menos" en ámbar).',
          'Si el trabajo no se hizo o quedó mal, "Rechazar" con el motivo: no se paga.',
          'Al final está la precisión de cada encargado: cuántos avances coincidieron y cuántas veces reportó de más.',
          'Si se mide menos de lo reportado, el sistema propone un llamado de atención al encargado ("Avance reportado de más"). Si vuelves a medir y coincide, el llamado se retira solo.',
        ],
        enlaces: [{ texto: 'Avances', ruta: '/avances' }],
      },
      {
        id: 'novedades',
        categoria: 'avances',
        titulo: 'Atender las novedades',
        estado: 'disponible',
        pasos: [
          'Novedades muestra lo que reportan los encargados (incidentes, equipo, material, ausencias…) con sus fotos.',
          'Cuando se atiende, "Resolver" y escribe cómo se resolvió; si no aplica, márcala como descartada.',
          'El inicio del panel muestra cuántas siguen abiertas.',
        ],
        enlaces: [{ texto: 'Novedades', ruta: '/novedades' }],
      },
      {
        id: 'evidencia',
        categoria: 'avances',
        titulo: 'Ver la evidencia en fotos de una obra',
        estado: 'disponible',
        intro: 'Todas las fotos que suben los encargados con sus avances y novedades, en una sola galería por obra.',
        pasos: [
          'Obras → abre la obra → "Evidencia en fotos" (o en Avances, filtra por obra y pulsa "Ver fotos de esta obra").',
          'Las fotos salen por día, de la más reciente a la más antigua, con la actividad, la cantidad, quién reportó y el estado (por medir, medido, rechazado, pagado; novedades: abierta, resuelta…).',
          'Con las flechas de arriba cambias de mes. Filtra por tipo (avances o novedades), actividad o encargado.',
          'Toca una foto para verla en grande y pasa a la siguiente con las flechas de la pantalla o del teclado; Escape la cierra.',
          'Desde la foto ampliada, "Ir a Avances" lleva a medir o rechazar ese reporte.',
        ],
        enlaces: [{ texto: 'Obras', ruta: '/proyectos' }],
      },
      {
        id: 'puntos',
        categoria: 'puntos',
        titulo: 'Puntos: cómo se calculan y se revisan',
        estado: 'disponible',
        intro: 'Cada noche (1:00 a. m.) el sistema cierra el día anterior y calcula los puntos desde la asistencia. Nadie tiene que digitarlos.',
        pasos: [
          'Llegar hasta el corte de puntos (7:10) y marcar salida suma 10. De 7:10 a 7:20 no suma ni resta. Desde 7:20 resta 1 por minuto, hasta −10. Después de 7:30 también hay llamado de atención.',
          'Salir antes de la hora sin permiso resta 1 por minuto, hasta −10, con llamado. El sábado se usa la hora de salida del sábado de la obra.',
          'Domingos y festivos suman si se trabaja a tiempo y nunca restan.',
          'Si un día cambia porque apruebas o rechazas una marcación, o registras un permiso, ese día se corrige al instante: el sistema anula lo anterior y registra lo nuevo. Los puntos nunca se editan. Un día con marcaciones sin internet espera tu revisión para puntuarse.',
          'En Puntos → Reglas cambias cuántos puntos da llegar a tiempo y cuánto restan por minuto la tardanza y la salida temprana (con su tope). Esto y el horario de una obra aplican desde el siguiente cierre; los días ya cerrados no cambian.',
          'Puntos → "Valor y topes" resume la escala por tramos, el tope de 2.400 puntos, el máximo por canje y cuánto costaría si todo el equipo llegara al tope. El empleado ve lo mismo en Somos → Puntos ("Cuánto valen y cómo se cobran").',
          'Puntos muestra el saldo de cada empleado, cuánto vale hoy con la escala y el pasivo total. Al entrar a un empleado ves sus movimientos y puedes hacer un ajuste manual con motivo (bonos o correcciones).',
          'Antes de la fecha de arranque oficial todo queda en modo prueba: tú lo ves, al empleado no le cuenta. Configúrala en Puntos → Arranque oficial (hoy o una fecha futura).',
          'Los puntos vencen el 31 de diciembre. En noviembre y diciembre el inicio y Puntos lo avisan. El 1 de enero el sistema deja los saldos en cero y registra cuánto valía lo que venció; si después se corrige un día de diciembre, también vence esa diferencia.',
          'Al retirar a un empleado su saldo se liquida solo, con su valor en pesos, y se paga en la siguiente nómina como "Liquidación de puntos" aunque ya no trabaje en ese periodo (un saldo negativo se cierra en cero). Si después cambia algo anterior al retiro, la ficha muestra "Puntos sin liquidar" para liquidarlo. Si el retiro fue un error y lo reactivas, sus puntos no vuelven solos: devuélvelos con un ajuste manual si la liquidación no se pagó.',
        ],
        enlaces: [{ texto: 'Puntos', ruta: '/puntos' }],
      },
      {
        id: 'canjes',
        categoria: 'puntos',
        titulo: 'Canje de puntos por dinero',
        estado: 'disponible',
        intro: 'El empleado canjea todo su saldo por un bono en dinero con la escala; se paga en la siguiente nómina.',
        pasos: [
          'Puntos → "Canje por bono en dinero": enciende los canjes y escribe las ventanas (una por línea, día/mes: 18/03 - 31/03). Se repiten cada año. Las fechas son una propuesta hasta que Arkava las confirme.',
          'Con "canjear en el tope" quien llega a 2.400 puntos puede canjear en cualquier momento. Puedes poner un mínimo de puntos para canjear.',
          'El empleado pide el canje en Somos → Puntos. Se canjea todo el saldo: queda en cero y los puntos quedan reservados (no vencen ni se cuentan dos veces).',
          'Lo apruebas o rechazas en Solicitudes. Rechazado o cancelado por el empleado, los puntos vuelven a su saldo. Aprobado no se deshace.',
          'Aprobado, entra solo como "Bono por puntos" en su siguiente colilla en borrador (si ya la aprobaste, va en la próxima nómina). No cobra seguridad social. Cuando cierras ese periodo, el canje queda pagado.',
        ],
        enlaces: [
          { texto: 'Puntos', ruta: '/puntos' },
          { texto: 'Solicitudes', ruta: '/solicitudes' },
        ],
      },
      {
        id: 'alertas',
        categoria: 'personas',
        titulo: 'Alertas',
        estado: 'disponible',
        intro: 'Avisan cuando algo se repite en el mismo mes, para actuar antes de que sea costumbre.',
        pasos: [
          'Cada noche el sistema cuenta por empleado y por mes: tardanzas (desde 5), ausencias (desde 3), salidas sin marcar (desde 3) y avances reportados de más por el encargado (desde 2).',
          'Al llegar al número aparece una alerta en Alertas → Nuevas y en el inicio. Si después baja (se justificó una ausencia, se aprobó una marcación), se retira sola; si vuelve a subir, reaparece.',
          'Márcala como vista o, cuando hagas algo (hablar con la persona, emitir un llamado), como atendida con una nota.',
          'En Alertas → Reglas cambias desde cuántas veces aparece cada alerta o la desactivas.',
        ],
        enlaces: [{ texto: 'Alertas', ruta: '/alertas' }],
      },
      {
        id: 'nomina',
        categoria: 'nomina',
        titulo: 'Liquidar una catorcena',
        estado: 'disponible',
        intro: 'Cada colilla llega pre-cargada con lo que registra la plataforma; tú la revisas, la completas y la apruebas.',
        pasos: [
          'Nómina → "Abrir periodo" con el lunes en que empieza la catorcena (sugiere el siguiente). Se calcula la colilla de cada persona.',
          'Por día y mixto: los días trabajados por obra con la tarifa vigente de cada día, domingos y festivos con su tarifa o el recargo legal, y el auxilio de transporte (contrato de obra o labor). Un permiso remunerado se paga como día.',
          'Destajo y mixto: cada avance medido del periodo por la parte de cada participante, con el retenido del 5 % por obra. Los avances sin medir no se pagan hasta medirlos.',
          'También entran solos los bonos por canje de puntos aprobados y la liquidación de puntos de quien se retiró (aunque ya no haya trabajado en el periodo).',
          'Deducciones: la seguridad social de Parámetros (o la propia de la persona), el retenido, el caspete cargado en el periodo y los préstamos, adelantos y arriendos activos. Si el neto no alcanza, el préstamo se descuenta hasta donde se pueda y el resto queda de saldo (la colilla lo avisa).',
          'Los avisos dicen qué revisar: días con marcaciones en revisión (no se pagan hasta aprobarlas), salidas sin marcar, posibles horas extra, personas sin tarifa.',
          'En la colilla agrega líneas manuales (horas extra, bonos, descuentos); al agregar o quitar una, los préstamos se ajustan solos. "Recalcular borradores" vuelve a traer los datos sin tocar las líneas manuales ni las colillas aprobadas.',
          'Aprueba cada colilla (o "Aprobar las que no tienen avisos"). Desde la colilla puedes ver la vista previa en PDF.',
        ],
        enlaces: [{ texto: 'Nómina', ruta: '/nomina' }],
      },
      {
        id: 'nomina-paralelo',
        categoria: 'nomina',
        titulo: 'Paralelo con el Excel y parámetros',
        estado: 'disponible',
        pasos: [
          'Mientras se liquida en los dos lados: en el periodo, "Comparar con el Excel" → pega la cédula y el neto de cada persona del "Resumen Nomina". Muestra quién coincide y la diferencia de los demás.',
          'Nómina → Parámetros: salario mínimo, auxilio de transporte, seguridad social por catorcena, recargos dominical, festivo y de hora extra, y el % de retenido, por vigencia. Valídalos con el contador y márcalos como confirmados.',
          'Si cambias un parámetro, recalcula los periodos abiertos.',
        ],
        enlaces: [{ texto: 'Parámetros de nómina', ruta: '/nomina/parametros' }],
      },
      {
        id: 'nomina-cierre',
        categoria: 'nomina',
        titulo: 'Cerrar, pagar y costos por obra',
        estado: 'disponible',
        intro: 'Un periodo cerrado ya no se edita: lo que falte o sobre se corrige con una línea en el siguiente.',
        pasos: [
          'Con todas las colillas aprobadas y ninguna en negativo, en el periodo marca la confirmación y pulsa "Cerrar periodo". Se guarda la cuenta de pago de cada persona y los avances pagados pasan a liquidados.',
          'En "Pagos y colillas" descarga el archivo de Bancolombia, la lista de Nequi y la de pagos a mano (otro banco o sin cuenta). Los formatos son provisionales hasta tener las plantillas del banco; revisa que el total coincida antes de subirlo.',
          '"Todas las colillas en PDF" sale con una página por persona y espacio para la firma del trabajador.',
          'Cuando hagas las transferencias, pulsa "Marcar pagado".',
          'Nómina → Costos por obra muestra lo devengado en cada obra en los últimos 6 periodos y, en el más reciente, cuánto fue por días y cuánto por destajo.',
        ],
        enlaces: [{ texto: 'Costos por obra', ruta: '/nomina/costos' }],
      },
      {
        id: 'nomina-prestamos',
        categoria: 'nomina',
        titulo: 'Préstamos, adelantos y arriendos',
        estado: 'disponible',
        intro: 'Cada préstamo es una cuenta con saldo real: la colilla descuenta sola y queda el registro de cada descuento.',
        pasos: [
          'Nómina → Préstamos → "Registrar": empleado, tipo, monto, motivo y desde cuándo se cobra. Sin cuota se descuenta todo en la siguiente nómina; con cuota, esa cantidad cada catorcena (excepciones y arriendos).',
          'En el detalle ves cada descuento por catorcena y el saldo. Ahí cambias la cuota, registras un pago aparte (efectivo) o condonas el saldo, siempre con motivo.',
          'Anular solo sirve para algo registrado por error que aún no se ha descontado en una colilla aprobada.',
          'Al empezar, "Cargar saldos del Excel": pega cédula;tipo;monto;detalle, revisa la vista previa y marca solo los saldos correctos. Los retenidos del Excel entran sin obra.',
          'Préstamos desde Somos: en Nómina → Parámetros decides si están habilitados, el tope en % del salario base de la catorcena (18 % por defecto; salario base = tarifa diaria × 12 días), un tope en pesos opcional y cuántos puede tener a la vez cada persona. El empleado ve en Somos → Pagos cuánto tiene disponible (el % menos lo que ya debe o pidió). Llegan a Solicitudes; aprobados, se descuentan completos en la siguiente nómina.',
        ],
        enlaces: [
          { texto: 'Préstamos', ruta: '/nomina/prestamos' },
          { texto: 'Cargar saldos del Excel', ruta: '/nomina/prestamos/saldos-iniciales' },
        ],
      },
      {
        id: 'nomina-caspete-retenidos',
        categoria: 'nomina',
        titulo: 'Caspete y retenidos',
        estado: 'disponible',
        pasos: [
          'Caspete: en el periodo abierto, "Caspete" → pega la lista de la tienda (cédula;monto;detalle). Cada cargo entra como descuento en la colilla. Para corregir uno, bórralo y cárgalo de nuevo; si la colilla ya está aprobada, devuélvela a borrador antes.',
          'Retenidos: Nómina → Retenidos muestra lo retenido a cada persona por obra (incluye lo de colillas aún abiertas), el saldo inicial y lo devuelto.',
          'Para devolverlo (fin de obra o fin de año): elige persona y obra, el periodo abierto en que se paga y el monto (no pasa del saldo). Entra como devengo en su colilla y no cobra seguridad social.',
        ],
        enlaces: [{ texto: 'Retenidos', ruta: '/nomina/retenidos' }],
      },
      {
        id: 'bandeja-solicitudes',
        categoria: 'personas',
        titulo: 'Aprobar solicitudes de los empleados',
        estado: 'disponible',
        pasos: [
          'Solicitudes (o la tarjeta del inicio) muestra los permisos, incapacidades, adelantos y canjes de puntos que pidieron los empleados desde Somos.',
          'En las incapacidades, "Ver soporte" abre la foto o el PDF.',
          'Aprobar: los días que ya pasaron se corrigen solos (no restan puntos, no cuentan como ausencia y el llamado propuesto se retira). Una incapacidad aprobada cuenta como permiso de día completo.',
          'Rechazar exige un comentario: el empleado lo ve en Somos.',
          'Un permiso o una incapacidad aprobados por error se anulan en Resueltas → "Anular (aprobada por error)", con el motivo. Los días se recalculan sin ellos y el empleado ve el motivo.',
          'Un adelanto aprobado queda como préstamo activo: entrégale el dinero y se descuenta solo en la siguiente nómina.',
          'Un canje aprobado se paga solo en la siguiente nómina; rechazado, los puntos vuelven al empleado.',
        ],
        enlaces: [{ texto: 'Solicitudes', ruta: '/solicitudes' }],
      },
      {
        id: 'permisos',
        categoria: 'personas',
        titulo: 'Registrar permisos',
        estado: 'disponible',
        pasos: [
          'Permisos → elige el empleado y el tipo: día(s) completo(s), salida temprana (con la hora) o llegada tarde (con la hora), y el motivo.',
          'La hora del permiso pasa a ser la hora de salida (o de llegada) de ese día: si sale a la hora del permiso no se resta; si sale antes, se resta desde esa hora. Un permiso de día completo evita la ausencia.',
          'Si el permiso cubre días que ya pasaron, esos días se corrigen de inmediato. Anularlo también recalcula.',
          'Para algo permanente (por ejemplo, estudia los martes) usa mejor un horario especial en la ficha del empleado.',
        ],
        enlaces: [{ texto: 'Permisos', ruta: '/permisos' }],
      },
      {
        id: 'llamados',
        categoria: 'personas',
        titulo: 'Llamados de atención',
        estado: 'disponible',
        intro: 'El sistema propone llamados; tú decides cuáles se emiten. Ninguno le llega al empleado sin que lo emitas.',
        pasos: [
          'Cada noche el cierre propone llamados por: llegar después del último corte (7:30), no marcar salida, salir antes sin permiso y faltar sin permiso. Al medir un avance con menos de lo reportado, propone uno al encargado.',
          'Llamados → Pendientes: entra a cada uno. Si estaba justificado, anúlalo con el motivo. Si no, revisa el texto (es lo que dirá el memorando; puedes corregirlo) y pulsa "Emitir memorando (PDF)".',
          'Imprime el memorando, hazlo firmar y márcalo como firmado. Puedes subir la foto o el escaneo del firmado (opcional).',
          'Si el día se corrige (apruebas una marcación o registras un permiso), el llamado pendiente se retira solo. Los emitidos y firmados no cambian, pero quedan marcados "Hecho corregido" (también en el inicio) para que decidas si anulas el emitido.',
          'Para hechos que el sistema no detecta, crea un llamado manual con la fecha, el motivo y qué pasó.',
          'Configura en Llamados quién firma los memorandos. El formato es provisional hasta tener la plantilla de Arkava.',
          'La ficha de cada empleado muestra sus llamados.',
        ],
        enlaces: [{ texto: 'Llamados', ruta: '/llamados' }],
      },
    ],
  },
  {
    id: 'obra',
    titulo: 'Obra (tablet)',
    url: 'obra.arkava.com.co',
    paraQuien: 'Tablet fija en cada obra, a cargo del encargado',
    resumen:
      'Cada obra tiene una tablet donde su equipo marca entrada y salida con el PIN; la tablet toma una foto en cada marcación. El encargado también la usará para reportar avances y novedades.',
    secciones: [
      {
        id: 'emparejar',
        categoria: 'asistencia',
        titulo: 'Preparar la tablet (una sola vez)',
        estado: 'disponible',
        pasos: [
          'En la tablet, abre obra.arkava.com.co con Chrome y escribe el código de emparejamiento (vence en 15 minutos).',
          'La tablet queda ligada a su obra durante un año.',
          'Instálala como app: menú de Chrome → "Agregar a pantalla de inicio". Así abre a pantalla completa. Para que abra sin internet, ábrela al menos una vez más con conexión después de emparejarla.',
          'La primera vez, permite el uso de la cámara.',
        ],
      },
      {
        id: 'marcar',
        categoria: 'asistencia',
        titulo: 'Marcar entrada y salida',
        estado: 'disponible',
        pasos: [
          'La pantalla muestra a todos los empleados activos (primero el encargado de la obra y quienes ya marcaron ahí). Cada uno busca y toca su nombre.',
          'Escribe su PIN de 4 dígitos. Al cuarto dígito la tablet toma la foto y registra.',
          'La primera marcación del día es la entrada y la segunda la salida. Una tercera no se permite.',
          'La pantalla confirma, por ejemplo "Entrada 06:58" y debajo el nombre y "A tiempo". Si alguien no aparece, no está activo o es nuevo: revisa su ficha en admin; en máximo 5 minutos aparece en la tablet (o recárgala).',
        ],
      },
      {
        id: 'mensajes',
        categoria: 'asistencia',
        titulo: 'Qué significa cada mensaje',
        estado: 'disponible',
        pasos: [
          '"A tiempo": llegó hasta el corte de puntos (por defecto 7:10).',
          '"A tiempo, sin puntos": llegó entre los dos primeros cortes (7:10 a 7:20).',
          '"Tarde": llegó después del corte de tardanza (7:20); resta un punto por minuto.',
          '"Tarde: habrá llamado de atención": llegó después del último corte (7:30).',
          '"Día opcional: sin puntos": domingo o festivo llegando tarde; no suma pero tampoco resta.',
          'Si la persona tiene un horario especial de entrada, los cortes se cuentan desde esa hora.',
          '"PIN incorrecto": puede intentar de nuevo. Tras 5 intentos fallidos el PIN se bloquea 15 minutos; tras 10 en el mismo día queda bloqueado hasta que administración lo restablezca.',
        ],
      },
      {
        id: 'sin-internet',
        categoria: 'asistencia',
        titulo: 'Si se va el internet',
        estado: 'disponible',
        pasos: [
          'Si la tablet detecta que no hay red, lo indica arriba ("Sin conexión") y sigue funcionando. Si hay WiFi pero el internet no responde, la marcación se guarda igual automáticamente.',
          'Se toca el nombre y luego "Tomar foto y marcar". Sin internet no se pide PIN.',
          'La marcación queda guardada en la tablet y se envía sola cuando vuelve la red. Arriba se ve cuántas faltan por enviar. Si alguna no se puede registrar (por ejemplo, la persona ya no estaba activa), la tablet muestra un aviso con el nombre y el motivo.',
          'Esas marcaciones quedan en revisión: administración las confirma con la foto.',
        ],
      },
      {
        id: 'encargado',
        categoria: 'avances',
        titulo: 'Modo encargado: avances y novedades',
        estado: 'disponible',
        intro: 'Solo el encargado asignado hoy a la obra puede entrar, con su propio PIN (los últimos 4 dígitos de su cédula). Necesita internet.',
        pasos: [
          'En la tablet, arriba a la derecha: "Modo encargado". La pantalla muestra quién es el encargado de hoy; escribe tu PIN de 4 dígitos. Arriba queda tu nombre mientras estás adentro.',
          'Avance: elige la actividad, escribe la cantidad (en su unidad: m², ml…), la fecha del trabajo (hoy o hasta 2 días atrás) y marca quiénes lo hicieron. Quienes marcaron entrada hoy ya vienen seleccionados. Puedes agregar una nota y hasta 3 fotos de evidencia, tomadas con la cámara o elegidas de la galería: administración las ve en Avances al medir.',
          'El pago del avance se reparte en partes iguales entre los marcados. La tablet nunca muestra precios.',
          'Novedad: elige el tipo (incidente, equipo, material, ausencia u otro), la persona si aplica, describe qué pasó y agrega fotos si sirven.',
          '"Historial" muestra todo lo que has reportado en esa obra, día por día, con sus fotos y su estado (por medir, medido, rechazado, pagado; las novedades: abierta, resuelta…). Lo reportado no se puede editar: si hay un error, avisa a administración.',
          'El modo se cierra con "Salir" o solo, tras 10 minutos sin tocar la pantalla.',
          'Administración mide cada avance antes de pagar y lo compara con lo reportado.',
        ],
      },
    ],
  },
  {
    id: 'somos',
    titulo: 'Somos Arkava',
    url: 'somos.arkava.com.co',
    paraQuien: 'Cada empleado, desde su celular',
    resumen: 'El portal del empleado: "El talento nos une". Aquí verá sus puntos, sus jornadas y hará sus solicitudes.',
    secciones: [
      {
        id: 'entrar',
        categoria: 'acceso',
        titulo: 'Entrar',
        estado: 'disponible',
        pasos: [
          'El empleado abre somos.arkava.com.co en su celular y entra con su cédula y el mismo PIN que usa en la tablet.',
          'Su PIN son siempre los últimos 4 dígitos de su cédula, en la tablet y en Somos. No se cambia.',
          'Si está creado y activo, entra con esos 4 dígitos. No hay un primer ingreso para elegir PIN.',
          'La sesión dura 30 días en ese celular.',
          'Si quedó bloqueado por intentos, administración lo desbloquea desde su ficha. El PIN sigue siendo el de la cédula.',
        ],
      },
      {
        id: 'consultar',
        categoria: 'puntos',
        titulo: 'Qué ve el empleado',
        estado: 'disponible',
        pasos: [
          'Inicio: su saldo, cuánto vale hoy en pesos y sus tres metas (800, 1.600 y 2.400 puntos, con lo que valen en dinero): las logradas marcadas, una barra con lo que le falta para la siguiente; su semana y cuántos llamados tiene.',
          'Racha: cuántos días laborales seguidos lleva llegando a tiempo y marcando la salida, su récord y cuánto le falta para el próximo hito (5, 10, 15, 20, 30, 50 y 100 días). Domingos, festivos, permisos e incapacidades aprobados y días en revisión no la cortan; una tardanza, una ausencia o una salida sin marcar sí. El día de hoy cuenta después del cierre de la noche.',
          'Al llegar a cada meta o a cada hito de la racha, la primera vez que entra ve una celebración con fuegos artificiales y un agradecimiento de Arkava. También al pedir un canje. Si el celular tiene activado reducir movimiento, ve solo el mensaje.',
          'Puntos: sus metas, cómo se ganan (tarjetas en verde lo que suma y en rojo lo que resta, con la hora de su obra), cómo se cobran y su historial explicado día por día ("Llegaste a tiempo y marcaste la salida: +10"). Las correcciones no se muestran: solo el resultado de cada día.',
          'Jornadas: entrada y salida de los últimos 45 días, ausencias y marcaciones que esperan revisión.',
          'Pagos: sus colillas de periodos cerrados en PDF (solo las suyas), los préstamos y adelantos que le faltan por descontar y su retenido por obra.',
          'Llamados: solo los que administración emitió o firmó, con su PDF. Los pendientes y los anulados no los ve.',
          'Mientras no haya fecha de arranque de los puntos ve el aviso "los puntos aún no cuentan"; en noviembre y diciembre, el de vencimiento.',
        ],
      },
      {
        id: 'solicitudes',
        categoria: 'personas',
        titulo: 'Pedir permisos, adelantos, canjes y reportar incapacidades',
        estado: 'disponible',
        pasos: [
          'En Somos, pestaña "Permisos": el empleado pide un permiso (día completo, salida temprana o llegada tarde, con el motivo) o reporta una incapacidad con la foto del soporte y la EPS o ARL.',
          'Puede justificar hasta 7 días atrás y pedir hasta 90 días adelante. Ve el estado de cada solicitud y el comentario de administración, y puede cancelar las que siguen pendientes.',
          'Préstamos: en Pagos ve cuánto tiene disponible (si administración los habilitó) y pide uno con el monto y el motivo. Ve si está en revisión, por descontar (con lo que falta) o pagado, y puede cancelarlo mientras está en revisión. Se descuenta completo en su siguiente pago.',
          'Canjes: en Puntos, si los canjes están habilitados y hay ventana abierta (o llegó al tope de 2.400), canjea todo su saldo por el bono en dinero. Ve si está en revisión, aprobado o pagado, y puede cancelarlo mientras está en revisión.',
        ],
      },
    ],
  },
];

export const PREGUNTAS: { pregunta: string; respuesta: string }[] = [
  {
    pregunta: 'Un empleado olvidó su PIN o quedó bloqueado',
    respuesta: 'El PIN son los últimos 4 dígitos de su cédula: recuérdaselo. Si quedó bloqueado, abre su ficha → PIN → "Desbloquear PIN".',
  },
  {
    pregunta: 'En la tablet alguien no aparece en la lista',
    respuesta: 'La tablet muestra a todos los empleados activos; usa el buscador. Si no aparece, revisa en admin que esté activo (o que ya esté creado) y recarga la tablet.',
  },
  {
    pregunta: 'Asigné a alguien a la obra equivocada',
    respuesta:
      'Si la asignación empieza en el futuro, cancélala en "Programadas". Si ya empezó, usa "Terminar" con el último día correcto y asígnalo a la obra que corresponde desde el día siguiente.',
  },
  {
    pregunta: '¿Cómo se ganan y se pierden puntos?',
    respuesta:
      'Llegar hasta las 7:10 y marcar la salida suma 10 puntos. De 7:10 a 7:20 no suma ni resta. De 7:20 a 7:30 resta un punto por minuto. Después de las 7:30 resta 10 (el tope) y se propone un llamado de atención. No marcar salida hace perder los 10 del día. Domingos y festivos suman si trabaja a tiempo y nunca restan. Los puntos vencen el 31 de diciembre.',
  },
  {
    pregunta: 'El encargado no puede entrar al modo encargado',
    respuesta:
      'Revisa en la ficha de la obra que esté asignado hoy con rol Encargado (cada obra tiene uno solo). Si dice "PIN incorrecto" o "bloqueado", desbloquea el PIN desde su ficha. El PIN sigue siendo los últimos 4 de su cédula. El modo necesita internet.',
  },
  {
    pregunta: 'Se robaron o se perdió una tablet',
    respuesta:
      'Entra a Tablets y pulsa "Desactivar": deja de marcar al instante. La tablet no guarda los PIN de nadie, así que no expone el acceso de los empleados.',
  },
  {
    pregunta: '¿Qué pasa si se borra algo por error?',
    respuesta:
      'En el panel casi nada se borra: los empleados se retiran, las actividades se desactivan y las tarifas se reemplazan por otras nuevas. Todo cambio importante queda registrado con quién lo hizo y cuándo; por ahora ese registro lo consulta el soporte técnico.',
  },
  {
    pregunta: 'Un empleado dice que llegó a tiempo pero salió tarde',
    respuesta:
      'Revisa su marcación y la foto en Asistencia (elige el día). Si hubo una causa justificada, registra en Permisos una llegada tarde con la hora: el día se recalcula al instante, no resta puntos y el llamado propuesto se retira.',
  },
  {
    pregunta: 'Alguien olvidó marcar la salida',
    respuesta:
      'Las marcaciones solo se hacen en la tablet: no se pueden agregar a mano. Ese día no suma los 10 puntos y se propone un llamado; si había una razón, anúlalo en Llamados. En la nómina el día sí se paga, con un aviso para que lo revises.',
  },
  {
    pregunta: 'Encontré un error en una colilla de un periodo ya cerrado',
    respuesta:
      'Un periodo cerrado no se edita. Corrígelo en la siguiente catorcena: en la colilla de esa persona agrega una línea manual (un devengo si le faltó, u "Otro descuento" si se le pagó de más) con un detalle que explique a qué periodo corresponde.',
  },
  {
    pregunta: 'Un empleado pagó parte de un préstamo en efectivo',
    respuesta: 'Nómina → Préstamos → abre el préstamo → "Registrar abono" de tipo pago, con la fecha y el motivo. El saldo baja y la siguiente colilla descuenta solo lo que falte.',
  },
  {
    pregunta: 'A alguien le subieron el pago por día',
    respuesta:
      'En su ficha → "Nueva tarifa" con la fecha desde la que aplica. La nómina usa la tarifa vigente de cada día. Si afecta un periodo abierto, pulsa "Recalcular borradores" en ese periodo.',
  },
  {
    pregunta: 'Un empleado cambió de banco o de número de cuenta',
    respuesta: 'En su ficha → Cuenta de pago → "Cambiar". Aplica a las colillas que aún no se cierran; las cerradas conservan la cuenta con la que se pagaron.',
  },
  {
    pregunta: 'Un trabajador se pasó a otra obra',
    respuesta:
      'No hay que hacer nada: cada uno marca en la tablet de la obra donde está y esa es su obra del día. Solo si es el encargado, asígnalo con rol Encargado en la ficha de la nueva obra.',
  },
  {
    pregunta: '¿Cómo agrego otro administrador?',
    respuesta: 'Por ahora lo crea quien tiene el acceso técnico (comando crear-admin), con el correo de la persona. Ella elige su contraseña y entra por admin.arkava.com.co.',
  },
];

export interface SeccionConPortal {
  portal: PortalGuia;
  seccion: SeccionGuia;
}

/** Secciones de un tema, de todos los portales, en el orden de la guía. */
export const seccionesPorCategoria = (categoria: CategoriaGuia): (SeccionGuia & { portal: PortalGuia })[] =>
  GUIA.flatMap((portal) => portal.secciones.filter((s) => s.categoria === categoria).map((s) => ({ ...s, portal })));

const plano = (s: string) => s.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase();

/** Preguntas frecuentes que contienen todas las palabras de la búsqueda. */
export const buscarPreguntas = (consulta: string): typeof PREGUNTAS => {
  const palabras = plano(consulta).split(/\s+/).filter((p) => p.length > 1);
  if (palabras.length === 0) return [];
  return PREGUNTAS.filter((p) => palabras.every((w) => plano(`${p.pregunta} ${p.respuesta}`).includes(w)));
};

/** Búsqueda simple: todas las palabras deben aparecer en el título, la intro o los pasos. */
export const buscarEnGuia = (consulta: string): SeccionConPortal[] => {
  const palabras = plano(consulta).split(/\s+/).filter((p) => p.length > 1);
  if (palabras.length === 0) return [];
  return GUIA.flatMap((portal) =>
    portal.secciones
      .filter((s) => {
        const texto = plano([s.titulo, s.intro ?? '', ...s.pasos].join(' '));
        return palabras.every((p) => texto.includes(p));
      })
      .map((seccion) => ({ portal, seccion })),
  );
};
