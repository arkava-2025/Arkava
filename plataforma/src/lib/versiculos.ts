/**
 * Versículo del día de los tres portales. Texto de la Reina-Valera 1960.
 * El mismo día muestra el mismo versículo en Admin, Somos y la tablet de obra.
 */

export type TemaVersiculo = 'liderazgo' | 'trabajo' | 'sabiduria' | 'familia' | 'bondad' | 'animo';

export type Versiculo = {
  tema: TemaVersiculo;
  texto: string;
  cita: string;
  mensaje: string;
};

export const ETIQUETA_TEMA: Record<TemaVersiculo, string> = {
  liderazgo: 'Liderazgo',
  trabajo: 'Trabajo bien hecho',
  sabiduria: 'Sabiduría',
  familia: 'Familia',
  bondad: 'Ser buena persona',
  animo: 'Ánimo y fe',
};

const POR_TEMA: Record<TemaVersiculo, Omit<Versiculo, 'tema'>[]> = {
  liderazgo: [
    {
      texto: 'Mira que te mando que te esfuerces y seas valiente; no temas ni desmayes, porque Jehová tu Dios estará contigo en dondequiera que vayas.',
      cita: 'Josué 1:9',
      mensaje: 'Liderar también es dar el primer paso cuando otros dudan. No vas solo.',
    },
    {
      texto: 'El que quiera hacerse grande entre vosotros será vuestro servidor, y el que de vosotros quiera ser el primero, será siervo de todos.',
      cita: 'Marcos 10:43-44',
      mensaje: 'El mejor líder es el que sirve primero a su equipo.',
    },
    {
      texto: 'Donde no hay dirección sabia, caerá el pueblo; mas en la multitud de consejeros hay seguridad.',
      cita: 'Proverbios 11:14',
      mensaje: 'Pedir consejo no es debilidad: es la forma de llegar más lejos juntos.',
    },
    {
      texto: 'Ninguno tenga en poco tu juventud, sino sé ejemplo de los creyentes en palabra, conducta, amor, espíritu, fe y pureza.',
      cita: '1 Timoteo 4:12',
      mensaje: 'No importa la edad ni el cargo: tu ejemplo enseña más que cualquier instrucción.',
    },
    {
      texto: 'Nada hagáis por contienda o por vanagloria; antes bien con humildad, estimando cada uno a los demás como superiores a él mismo.',
      cita: 'Filipenses 2:3',
      mensaje: 'La humildad une equipos. Hoy reconoce el trabajo de alguien más.',
    },
    {
      texto: 'Hierro con hierro se aguza; y así el hombre aguza el rostro de su amigo.',
      cita: 'Proverbios 27:17',
      mensaje: 'Rodéate de quienes te hacen mejor, y sé tú esa persona para otros.',
    },
    {
      texto: 'Así alumbre vuestra luz delante de los hombres, para que vean vuestras buenas obras.',
      cita: 'Mateo 5:16',
      mensaje: 'Que tu trabajo y tu trato hablen bien de ti y de todo el equipo.',
    },
    {
      texto: 'El que es fiel en lo muy poco, también en lo más es fiel.',
      cita: 'Lucas 16:10',
      mensaje: 'Las grandes responsabilidades llegan a quien cuida bien las pequeñas.',
    },
    {
      texto: 'Cada uno según el don que ha recibido, minístrelo a los otros, como buenos administradores de la multiforme gracia de Dios.',
      cita: '1 Pedro 4:10',
      mensaje: 'Cada talento del equipo suma. Pon el tuyo al servicio de los demás.',
    },
    {
      texto: 'Los pensamientos son frustrados donde no hay consejo; mas en la multitud de consejeros se afirman.',
      cita: 'Proverbios 15:22',
      mensaje: 'Los buenos planes se construyen escuchando a varios.',
    },
  ],
  trabajo: [
    {
      texto: 'Y todo lo que hagáis, hacedlo de corazón, como para el Señor y no para los hombres.',
      cita: 'Colosenses 3:23',
      mensaje: 'Cada acabado, cada detalle, hecho con el corazón se nota.',
    },
    {
      texto: '¿Has visto hombre solícito en su trabajo? Delante de los reyes estará.',
      cita: 'Proverbios 22:29',
      mensaje: 'El trabajo bien hecho abre puertas que ninguna recomendación abre.',
    },
    {
      texto: 'Todo lo que te viniere a la mano para hacer, hazlo según tus fuerzas.',
      cita: 'Eclesiastés 9:10',
      mensaje: 'Dar lo mejor hoy es la mejor forma de construir el mañana.',
    },
    {
      texto: 'En toda labor hay fruto; mas las vanas palabras de los labios empobrecen.',
      cita: 'Proverbios 14:23',
      mensaje: 'Menos promesas, más obra terminada. El esfuerzo siempre da fruto.',
    },
    {
      texto: 'No nos cansemos, pues, de hacer bien; porque a su tiempo segaremos, si no desmayamos.',
      cita: 'Gálatas 6:9',
      mensaje: 'Los resultados llegan. Sigue haciendo las cosas bien aunque nadie lo vea.',
    },
    {
      texto: 'La mano de los diligentes señoreará; mas la negligencia será tributaria.',
      cita: 'Proverbios 12:24',
      mensaje: 'La constancia te da autoridad. El descuido siempre cobra.',
    },
    {
      texto: '¿Quién de vosotros, queriendo edificar una torre, no se sienta primero y calcula los gastos, a ver si tiene lo que necesita para acabarla?',
      cita: 'Lucas 14:28',
      mensaje: 'Planear bien antes de empezar es parte de construir bien.',
    },
    {
      texto: 'Cualquiera, pues, que me oye estas palabras, y las hace, le compararé a un hombre prudente, que edificó su casa sobre la roca.',
      cita: 'Mateo 7:24',
      mensaje: 'Lo que se construye sobre buenas bases resiste cualquier tormenta.',
    },
    {
      texto: 'Si Jehová no edificare la casa, en vano trabajan los que la edifican.',
      cita: 'Salmos 127:1',
      mensaje: 'Pon a Dios en tu obra y el esfuerzo tendrá sentido.',
    },
    {
      texto: 'Los pensamientos del diligente ciertamente tienden a la abundancia; mas todo el que se apresura alocadamente, de cierto va a la pobreza.',
      cita: 'Proverbios 21:5',
      mensaje: 'Sin afán y con orden: así sale bien el trabajo.',
    },
    {
      texto: 'Si, pues, coméis o bebéis, o hacéis otra cosa, hacedlo todo para la gloria de Dios.',
      cita: '1 Corintios 10:31',
      mensaje: 'Hasta la tarea más sencilla puede hacerse con excelencia.',
    },
    {
      texto: 'La mano negligente empobrece; mas la mano de los diligentes enriquece.',
      cita: 'Proverbios 10:4',
      mensaje: 'El cuidado en lo que haces hoy es lo que te hace crecer.',
    },
  ],
  sabiduria: [
    {
      texto: 'Y si alguno de vosotros tiene falta de sabiduría, pídala a Dios, el cual da a todos abundantemente y sin reproche, y le será dada.',
      cita: 'Santiago 1:5',
      mensaje: 'Cuando no sepas qué hacer, pide guía. Nadie lo sabe todo.',
    },
    {
      texto: 'Fíate de Jehová de todo tu corazón, y no te apoyes en tu propia prudencia. Reconócelo en todos tus caminos, y él enderezará tus veredas.',
      cita: 'Proverbios 3:5-6',
      mensaje: 'Confía y da el paso. El camino se va enderezando.',
    },
    {
      texto: 'Sabiduría ante todo; adquiere sabiduría; y sobre todas tus posesiones adquiere inteligencia.',
      cita: 'Proverbios 4:7',
      mensaje: 'Aprender algo nuevo cada día es la mejor inversión.',
    },
    {
      texto: 'El camino del necio es derecho en su opinión; mas el que obedece al consejo es sabio.',
      cita: 'Proverbios 12:15',
      mensaje: 'Escuchar una corrección a tiempo ahorra muchos errores.',
    },
    {
      texto: 'La blanda respuesta quita la ira; mas la palabra áspera hace subir el furor.',
      cita: 'Proverbios 15:1',
      mensaje: 'Una palabra amable resuelve más que un grito.',
    },
    {
      texto: 'Todo hombre sea pronto para oír, tardo para hablar, tardo para airarse.',
      cita: 'Santiago 1:19',
      mensaje: 'Escucha primero. Casi siempre hay más detrás de lo que parece.',
    },
    {
      texto: 'El corazón del hombre piensa su camino; mas Jehová endereza sus pasos.',
      cita: 'Proverbios 16:9',
      mensaje: 'Haz tus planes con cuidado y deja espacio para lo que Dios quiera mostrarte.',
    },
    {
      texto: 'Escucha el consejo, y recibe la corrección, para que seas sabio en tu vejez.',
      cita: 'Proverbios 19:20',
      mensaje: 'Los que hoy te enseñan te están regalando experiencia.',
    },
    {
      texto: 'Mejor es el que tarda en airarse que el fuerte; y el que se enseñorea de su espíritu, que el que toma una ciudad.',
      cita: 'Proverbios 16:32',
      mensaje: 'La verdadera fuerza está en mantener la calma.',
    },
    {
      texto: 'Enséñanos de tal modo a contar nuestros días, que traigamos al corazón sabiduría.',
      cita: 'Salmos 90:12',
      mensaje: 'Cada día cuenta. Vívelo con propósito.',
    },
    {
      texto: 'El que anda con sabios, sabio será; mas el que se junta con necios será quebrantado.',
      cita: 'Proverbios 13:20',
      mensaje: 'Las personas de las que te rodeas te van formando.',
    },
  ],
  familia: [
    {
      texto: 'Pero yo y mi casa serviremos a Jehová.',
      cita: 'Josué 24:15',
      mensaje: 'Tu familia es tu mayor obra. Construye en ella con amor.',
    },
    {
      texto: 'Instruye al niño en su camino, y aun cuando fuere viejo no se apartará de él.',
      cita: 'Proverbios 22:6',
      mensaje: 'Lo que tus hijos ven en ti hoy es lo que serán mañana.',
    },
    {
      texto: 'Honra a tu padre y a tu madre, para que tus días se alarguen en la tierra que Jehová tu Dios te da.',
      cita: 'Éxodo 20:12',
      mensaje: 'Una llamada, un abrazo, una visita: honrar a los padres empieza con gestos sencillos.',
    },
    {
      texto: 'He aquí, herencia de Jehová son los hijos; cosa de estima el fruto del vientre.',
      cita: 'Salmos 127:3',
      mensaje: 'Todo el esfuerzo de la semana tiene rostro: los que esperan en casa.',
    },
    {
      texto: 'Y vosotros, padres, no provoquéis a ira a vuestros hijos, sino criadlos en disciplina y amonestación del Señor.',
      cita: 'Efesios 6:4',
      mensaje: 'Corregir con paciencia también es una forma de amar.',
    },
    {
      texto: 'Y sobre todas estas cosas vestíos de amor, que es el vínculo perfecto.',
      cita: 'Colosenses 3:14',
      mensaje: 'El amor es lo que mantiene unida a una familia y a un equipo.',
    },
    {
      texto: '¡Mirad cuán bueno y cuán delicioso es habitar los hermanos juntos en armonía!',
      cita: 'Salmos 133:1',
      mensaje: 'En la casa y en la obra, la armonía hace todo más liviano.',
    },
    {
      texto: 'En todo tiempo ama el amigo, y es como un hermano en tiempo de angustia.',
      cita: 'Proverbios 17:17',
      mensaje: 'Sé el compañero con el que otros saben que pueden contar.',
    },
  ],
  bondad: [
    {
      texto: 'Oh hombre, él te ha declarado lo que es bueno, y qué pide Jehová de ti: solamente hacer justicia, y amar misericordia, y humillarte ante tu Dios.',
      cita: 'Miqueas 6:8',
      mensaje: 'Ser justo, ser compasivo y ser humilde: no hace falta más para ser buena persona.',
    },
    {
      texto: 'Antes sed benignos unos con otros, misericordiosos, perdonándoos unos a otros, como Dios también os perdonó a vosotros en Cristo.',
      cita: 'Efesios 4:32',
      mensaje: 'Perdonar libera. Hoy es buen día para soltar un rencor.',
    },
    {
      texto: 'Así que, todas las cosas que queráis que los hombres hagan con vosotros, así también haced vosotros con ellos.',
      cita: 'Mateo 7:12',
      mensaje: 'Trata a cada compañero como te gustaría que te trataran a ti.',
    },
    {
      texto: 'Mas el fruto del Espíritu es amor, gozo, paz, paciencia, benignidad, bondad, fe, mansedumbre, templanza.',
      cita: 'Gálatas 5:22-23',
      mensaje: 'Elige una de estas virtudes y practícala hoy.',
    },
    {
      texto: 'El amor es sufrido, es benigno; el amor no tiene envidia, el amor no es jactancioso, no se envanece.',
      cita: '1 Corintios 13:4',
      mensaje: 'La paciencia y la amabilidad son amor en acción.',
    },
    {
      texto: 'No seas vencido de lo malo, sino vence con el bien el mal.',
      cita: 'Romanos 12:21',
      mensaje: 'Responder con bien a lo malo es de valientes.',
    },
    {
      texto: 'De más estima es el buen nombre que las muchas riquezas, y la buena fama más que la plata y el oro.',
      cita: 'Proverbios 22:1',
      mensaje: 'Tu palabra y tu honestidad valen más que cualquier pago.',
    },
    {
      texto: 'El que camina en integridad anda confiado; mas el que pervierte sus caminos será quebrantado.',
      cita: 'Proverbios 10:9',
      mensaje: 'Quien hace las cosas bien duerme tranquilo.',
    },
    {
      texto: 'Y de hacer bien y de la ayuda mutua no os olvidéis; porque de tales sacrificios se agrada Dios.',
      cita: 'Hebreos 13:16',
      mensaje: 'Una mano a tiempo a un compañero hace la diferencia.',
    },
    {
      texto: 'No detengas el bien de sus dueños, cuando tuvieres poder para hacerlo.',
      cita: 'Proverbios 3:27',
      mensaje: 'Si puedes ayudar hoy, no lo dejes para mañana.',
    },
    {
      texto: 'Amaos los unos a los otros con amor fraternal; en cuanto a honra, prefiriéndoos los unos a los otros.',
      cita: 'Romanos 12:10',
      mensaje: 'Celebra los logros de los demás como si fueran tuyos.',
    },
    {
      texto: 'Bienaventurados los pacificadores, porque ellos serán llamados hijos de Dios.',
      cita: 'Mateo 5:9',
      mensaje: 'Donde hay tensión, sé tú quien trae calma.',
    },
  ],
  animo: [
    {
      texto: 'Todo lo puedo en Cristo que me fortalece.',
      cita: 'Filipenses 4:13',
      mensaje: 'Ningún reto de hoy es más grande que la fuerza que te acompaña.',
    },
    {
      texto: 'No temas, porque yo estoy contigo; no desmayes, porque yo soy tu Dios que te esfuerzo; siempre te ayudaré, siempre te sustentaré con la diestra de mi justicia.',
      cita: 'Isaías 41:10',
      mensaje: 'En los días pesados, recuerda que no cargas solo.',
    },
    {
      texto: 'Porque yo sé los pensamientos que tengo acerca de vosotros, dice Jehová, pensamientos de paz, y no de mal, para daros el fin que esperáis.',
      cita: 'Jeremías 29:11',
      mensaje: 'Lo que viene para ti es bueno. Sigue adelante.',
    },
    {
      texto: 'Encomienda a Jehová tu camino, y confía en él; y él hará.',
      cita: 'Salmos 37:5',
      mensaje: 'Haz tu parte con esmero y confía en que lo demás llegará.',
    },
    {
      texto: 'Por la misericordia de Jehová no hemos sido consumidos, porque nunca decayeron sus misericordias. Nuevas son cada mañana; grande es tu fidelidad.',
      cita: 'Lamentaciones 3:22-23',
      mensaje: 'Cada mañana es una nueva oportunidad para empezar bien.',
    },
    {
      texto: 'Este es el día que hizo Jehová; nos gozaremos y alegraremos en él.',
      cita: 'Salmos 118:24',
      mensaje: 'Hoy es un buen día para dar gracias y trabajar con alegría.',
    },
    {
      texto: 'Así que, no os afanéis por el día de mañana, porque el día de mañana traerá su afán. Basta a cada día su propio mal.',
      cita: 'Mateo 6:34',
      mensaje: 'Concéntrate en hacer bien lo de hoy.',
    },
    {
      texto: 'Pero los que esperan a Jehová tendrán nuevas fuerzas; levantarán alas como las águilas; correrán, y no se cansarán; caminarán, y no se fatigarán.',
      cita: 'Isaías 40:31',
      mensaje: 'Cuando el cansancio pese, renueva tus fuerzas y sigue.',
    },
    {
      texto: 'Y sabemos que a los que aman a Dios, todas las cosas les ayudan a bien.',
      cita: 'Romanos 8:28',
      mensaje: 'Incluso lo difícil de hoy puede convertirse en algo bueno.',
    },
    {
      texto: 'El corazón alegre constituye buen remedio; mas el espíritu triste seca los huesos.',
      cita: 'Proverbios 17:22',
      mensaje: 'Una sonrisa en la obra contagia a todo el equipo.',
    },
    {
      texto: 'Dad gracias en todo, porque esta es la voluntad de Dios para con vosotros en Cristo Jesús.',
      cita: '1 Tesalonicenses 5:18',
      mensaje: 'Agradecer cambia la manera de ver el día.',
    },
  ],
};

const ORDEN_TEMAS: TemaVersiculo[] = ['liderazgo', 'trabajo', 'animo', 'sabiduria', 'familia', 'bondad'];

/** Se alternan los temas (uno de cada uno por vuelta) para que dos días seguidos no repitan tema. */
export const VERSICULOS: Versiculo[] = (() => {
  const lista: Versiculo[] = [];
  const mayor = Math.max(...ORDEN_TEMAS.map((t) => POR_TEMA[t].length));
  for (let i = 0; i < mayor; i++) {
    for (const tema of ORDEN_TEMAS) {
      const v = POR_TEMA[tema][i];
      if (v) lista.push({ tema, ...v });
    }
  }
  return lista;
})();

/** Versículo de un día 'YYYY-MM-DD' (hora de Bogotá). Cambia a medianoche y recorre toda la lista. */
export const versiculoDelDia = (fecha: string): Versiculo => {
  const dia = Math.floor(Date.parse(`${fecha.slice(0, 10)}T00:00:00Z`) / 86_400_000);
  const n = VERSICULOS.length;
  return VERSICULOS[((dia % n) + n) % n];
};
