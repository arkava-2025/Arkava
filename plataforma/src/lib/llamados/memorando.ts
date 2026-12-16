/**
 * Memorando de llamado de atención (formato provisional hasta recibir la
 * plantilla de Arkava). textoMemorando es puro; pdfMemorando lo dibuja con pdf-lib.
 */
import { PDFDocument, rgb, StandardFonts, type PDFFont, type PDFPage } from 'pdf-lib';

export type MotivoLlamado = 'tardanza_grave' | 'sin_salida' | 'salida_temprana' | 'ausencia' | 'avance_inflado' | 'otro';

export const ETIQUETA_MOTIVO: Record<MotivoLlamado, string> = {
  tardanza_grave: 'Llegada tarde',
  sin_salida: 'Sin marcar salida',
  salida_temprana: 'Salida temprana',
  ausencia: 'Ausencia',
  avance_inflado: 'Avance reportado de más',
  otro: 'Otro',
};

const ASUNTO: Record<MotivoLlamado, string | null> = {
  tardanza_grave: 'llegada tarde',
  sin_salida: 'no registrar la salida',
  salida_temprana: 'salida antes de la hora sin permiso',
  ausencia: 'ausencia sin permiso',
  avance_inflado: 'reporte de avance mayor al medido',
  otro: null,
};

export interface DatosMemorando {
  empleado: { nombre: string; documento: string; cargo: string | null };
  fechaHecho: string;
  fechaEmision: string;
  motivo: MotivoLlamado;
  descripcion: string;
  firmante: string;
  referencia: string;
}

const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];

export const fechaLarga = (iso: string): string => {
  const [a, m, d] = iso.split('-').map(Number);
  return `${d} de ${MESES[m - 1]} de ${a}`;
};

const RECORDATORIO: Record<MotivoLlamado, string> = {
  tardanza_grave: 'Le recordamos la importancia de cumplir el horario de trabajo y las normas internas de la empresa.',
  sin_salida: 'Le recordamos que debe registrar la entrada y la salida de cada jornada, conforme a las normas internas de la empresa.',
  salida_temprana: 'Le recordamos la importancia de cumplir el horario de trabajo y de solicitar permiso antes de retirarse.',
  ausencia: 'Le recordamos que toda ausencia debe solicitarse o justificarse con anticipación, conforme a las normas internas de la empresa.',
  avance_inflado: 'Le recordamos que los avances deben reportarse con la cantidad realmente ejecutada, porque con ellos se liquida el pago del equipo.',
  otro: 'Le recordamos la importancia de cumplir las normas internas de la empresa.',
};

export const textoMemorando = (d: DatosMemorando) => {
  const asunto = ASUNTO[d.motivo];
  const descripcion = d.descripcion.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  return {
    lugarFecha: `Medellín, ${fechaLarga(d.fechaEmision)}`,
    para: [d.empleado.nombre, `C.C. ${d.empleado.documento}`, ...(d.empleado.cargo ? [d.empleado.cargo] : [])],
    asunto: asunto ? `Llamado de atención por ${asunto}` : 'Llamado de atención',
    cuerpo: [
      `Por medio del presente le hacemos un llamado de atención por el hecho ocurrido el ${fechaLarga(d.fechaHecho)}:`,
      ...descripcion,
      `${RECORDATORIO[d.motivo]} La repetición de esta conducta podrá dar lugar a las medidas previstas en el reglamento interno de trabajo.`,
      'Le solicitamos firmar este documento como constancia de recibido. La firma no implica aceptación de su contenido.',
    ],
    firmante: [...(d.firmante.trim() ? [d.firmante.trim()] : []), 'Administración'],
  };
};

// Helvetica estándar solo escribe WinAnsi (Latin-1 y algunos signos de cp1252).
const CP1252 = new Set('€‚ƒ„…†‡ˆ‰Š‹ŒŽ‘’“”•–—˜™š›œžŸ');
const REEMPLAZOS: Record<string, string> = { '−': '-', '→': '->', '←': '<-', '≤': '<=', '≥': '>=', '×': 'x', '\t': ' ', '\n': ' ', '\r': '' };

export const paraWinAnsi = (s: string): string =>
  [...s.replace(/\r\n/g, '\n').normalize('NFC')]
    .map((c) => REEMPLAZOS[c] ?? c)
    .filter((c) => {
      const n = c.codePointAt(0) ?? 0;
      return (n >= 0x20 && n < 0x7f) || (n >= 0xa0 && n <= 0xff) || CP1252.has(c);
    })
    .join('');

export const partir = (texto: string, fuente: PDFFont, tamano: number, ancho: number): string[] => {
  const lineas: string[] = [];
  let actual = '';
  const palabras = texto.split(/\s+/).filter(Boolean).flatMap((p) => {
    // Una palabra más ancha que la línea se corta por caracteres.
    if (fuente.widthOfTextAtSize(p, tamano) <= ancho) return [p];
    const trozos: string[] = [];
    let trozo = '';
    for (const c of p) {
      if (trozo && fuente.widthOfTextAtSize(trozo + c, tamano) > ancho) {
        trozos.push(trozo);
        trozo = '';
      }
      trozo += c;
    }
    return trozo ? [...trozos, trozo] : trozos;
  });
  for (const palabra of palabras) {
    const prueba = actual ? `${actual} ${palabra}` : palabra;
    if (fuente.widthOfTextAtSize(prueba, tamano) <= ancho || !actual) actual = prueba;
    else {
      lineas.push(actual);
      actual = palabra;
    }
  }
  if (actual) lineas.push(actual);
  return lineas;
};

const MARGEN = 72;
const MARCA = rgb(0.16, 0.2, 0.17);
const GRIS = rgb(0.45, 0.45, 0.45);

export const pdfMemorando = async (d: DatosMemorando): Promise<Uint8Array> => {
  const t = textoMemorando(d);
  const doc = await PDFDocument.create();
  doc.setTitle(paraWinAnsi(`Memorando - ${d.empleado.nombre}`));
  doc.setProducer('Arkava');
  const normal = await doc.embedFont(StandardFonts.Helvetica);
  const negrita = await doc.embedFont(StandardFonts.HelveticaBold);
  let pagina: PDFPage = doc.addPage([612, 792]);
  const ancho = 612 - MARGEN * 2;
  let y = 792 - MARGEN;

  const escribir = (texto: string, opciones: { fuente?: PDFFont; tamano?: number; color?: ReturnType<typeof rgb>; despues?: number } = {}) => {
    const fuente = opciones.fuente ?? normal;
    const tamano = opciones.tamano ?? 11;
    for (const linea of partir(paraWinAnsi(texto), fuente, tamano, ancho)) {
      if (y < MARGEN + 40) {
        pagina = doc.addPage([612, 792]);
        y = 792 - MARGEN;
      }
      pagina.drawText(linea, { x: MARGEN, y, size: tamano, font: fuente, color: opciones.color ?? rgb(0.1, 0.1, 0.1) });
      y -= tamano * 1.45;
    }
    y -= opciones.despues ?? 0;
  };

  escribir('ARKAVA', { fuente: negrita, tamano: 20, color: MARCA });
  escribir('Aca-vamos S.A.S. · Acabados arquitectónicos y remodelación', { tamano: 9, color: GRIS, despues: 6 });
  pagina.drawLine({ start: { x: MARGEN, y: y + 6 }, end: { x: 612 - MARGEN, y: y + 6 }, thickness: 0.8, color: MARCA });
  y -= 18;
  escribir('MEMORANDO', { fuente: negrita, tamano: 14, despues: 4 });
  escribir(t.lugarFecha, { despues: 12 });
  escribir('Para:', { fuente: negrita });
  for (const l of t.para) escribir(l);
  y -= 8;
  escribir('De:', { fuente: negrita });
  escribir('Administración', { despues: 8 });
  escribir(`Asunto: ${t.asunto}`, { fuente: negrita, despues: 12 });
  for (const parrafo of t.cuerpo) escribir(parrafo, { despues: 8 });

  y -= 40;
  if (y < MARGEN + 140) {
    pagina = doc.addPage([612, 792]);
    y = 792 - MARGEN - 40;
  }
  const yFirmas = y;
  const columna = (x: number, lineas: string[]) => {
    pagina.drawLine({ start: { x, y: yFirmas }, end: { x: x + 200, y: yFirmas }, thickness: 0.6, color: GRIS });
    let yLinea = yFirmas - 14;
    lineas.forEach((l, i) => {
      const fuente = i === 0 ? negrita : normal;
      for (const parte of partir(paraWinAnsi(l), fuente, 10, 200)) {
        pagina.drawText(parte, { x, y: yLinea, size: 10, font: fuente });
        yLinea -= 13;
      }
    });
  };
  columna(MARGEN, t.firmante);
  columna(612 - MARGEN - 200, ['Recibido por el empleado', d.empleado.nombre, `C.C. ${d.empleado.documento}`, 'Fecha: ____________']);

  pagina.drawText(paraWinAnsi(`Ref. ${d.referencia}`), { x: MARGEN, y: MARGEN - 30, size: 8, font: normal, color: GRIS });
  return doc.save();
};
