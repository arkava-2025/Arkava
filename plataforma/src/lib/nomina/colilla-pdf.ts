/**
 * Colilla de pago en PDF (formato provisional hasta confirmar la plantilla de Arkava,
 * pregunta N9). Conserva la estructura de hoy: obra · detalle · und · cantidad · V/U ·
 * total, deducciones, a pagar y firma del trabajador. Una página por colilla.
 */
import { PDFDocument, rgb, StandardFonts, type PDFFont, type PDFPage } from 'pdf-lib';
import { formatoCOP } from '@/lib/dinero';
import { fechaLarga, paraWinAnsi, partir } from '@/lib/llamados/memorando';

export interface LineaColillaPdf {
  clase: 'devengo' | 'deduccion';
  concepto: string;
  detalle: string;
  unidad: string;
  cantidad: number;
  valor_unitario: number;
  total: number;
}

export interface DatosColillaPdf {
  periodo: { inicio: string; fin: string };
  empleado: { nombre: string; documento: string; cargo: string | null };
  tipoPago: string;
  /** Banco y número enmascarado, o null si no tiene cuenta. */
  cuenta: string | null;
  lineas: LineaColillaPdf[];
  devengado: number;
  deducciones: number;
  neto: number;
  referencia: string;
  /** Colilla aún no cerrada: se marca como vista previa. */
  previa?: boolean;
}

/** Solo los últimos 4 dígitos: la colilla se imprime y circula. */
const normalizar = (t: string) => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim().toLowerCase();

/**
 * "Concepto · detalle" sin repetir: si el detalle ya dice el concepto, va solo el detalle.
 * Un concepto con alternativas ("Préstamo / adelanto") cuenta con cualquiera de ellas.
 */
export const textoLinea = (concepto: string, detalle: string): string => {
  const d = normalizar(detalle);
  if (!d) return concepto;
  const nombres = [concepto, ...concepto.split('/')].map(normalizar).filter(Boolean);
  return nombres.some((c) => d.startsWith(c)) ? detalle : `${concepto} · ${detalle}`;
};

export const enmascarar = (numero: string): string => `****${numero.slice(-4)}`;

const cantidad = (n: number) => (Number.isInteger(n) ? String(n) : n.toLocaleString('es-CO', { maximumFractionDigits: 3 }));

const MARGEN = 48;
const ANCHO = 612;
const ALTO = 792;
const MARCA = rgb(0.16, 0.2, 0.17);
const GRIS = rgb(0.45, 0.45, 0.45);
const TINTA = rgb(0.1, 0.1, 0.1);
// Columnas de la tabla: detalle | und | cantidad | V/U | total (x de inicio y ancho).
const COLUMNAS = [
  { x: MARGEN, ancho: 270, derecha: false },
  { x: MARGEN + 276, ancho: 34, derecha: false },
  { x: MARGEN + 312, ancho: 52, derecha: true },
  { x: MARGEN + 370, ancho: 70, derecha: true },
  { x: MARGEN + 446, ancho: 70, derecha: true },
];

const dibujarColilla = (doc: PDFDocument, d: DatosColillaPdf, normal: PDFFont, negrita: PDFFont) => {
  let pagina: PDFPage = doc.addPage([ANCHO, ALTO]);
  let y = ALTO - MARGEN;
  const texto = (t: string, x: number, opciones: { fuente?: PDFFont; tamano?: number; color?: ReturnType<typeof rgb>; derecha?: number } = {}) => {
    const fuente = opciones.fuente ?? normal;
    const tamano = opciones.tamano ?? 9;
    const limpio = paraWinAnsi(t);
    const xFinal = opciones.derecha !== undefined ? x + opciones.derecha - fuente.widthOfTextAtSize(limpio, tamano) : x;
    pagina.drawText(limpio, { x: xFinal, y, size: tamano, font: fuente, color: opciones.color ?? TINTA });
  };
  const regla = (grosor = 0.5, color = GRIS) => pagina.drawLine({ start: { x: MARGEN, y: y + 4 }, end: { x: ANCHO - MARGEN, y: y + 4 }, thickness: grosor, color });
  const nuevaPaginaSiHaceFalta = (alto: number) => {
    if (y - alto > MARGEN + 90) return;
    pagina = doc.addPage([ANCHO, ALTO]);
    y = ALTO - MARGEN;
    texto(`${d.empleado.nombre} · continuación`, MARGEN, { color: GRIS });
    y -= 18;
  };

  texto('ARKAVA', MARGEN, { fuente: negrita, tamano: 18, color: MARCA });
  texto('COLILLA DE PAGO', ANCHO - MARGEN - 200, { fuente: negrita, tamano: 11, derecha: 200 });
  y -= 13;
  texto('Aca-vamos S.A.S.', MARGEN, { tamano: 8, color: GRIS });
  texto(`Periodo del ${fechaLarga(d.periodo.inicio)} al ${fechaLarga(d.periodo.fin)}`, ANCHO - MARGEN - 300, { tamano: 9, derecha: 300 });
  y -= 10;
  regla(0.8, MARCA);
  y -= 14;
  if (d.previa) {
    texto('VISTA PREVIA: el periodo no está cerrado, no sirve para pagar ni firmar.', MARGEN, { fuente: negrita, tamano: 9, color: rgb(0.7, 0.1, 0.1) });
    y -= 16;
  }

  const dato = (etiqueta: string, valor: string, x: number) => {
    texto(etiqueta, x, { fuente: negrita, tamano: 8, color: GRIS });
    texto(valor, x + 70, { tamano: 9 });
  };
  dato('Trabajador', d.empleado.nombre, MARGEN);
  dato('Cédula', d.empleado.documento, MARGEN + 290);
  y -= 13;
  dato('Cargo', d.empleado.cargo ?? '—', MARGEN);
  dato('Tipo de pago', d.tipoPago, MARGEN + 290);
  y -= 13;
  dato('Cuenta', d.cuenta ?? 'Sin cuenta registrada', MARGEN);
  y -= 20;

  const tabla = (titulo: string, lineas: LineaColillaPdf[], total: number) => {
    nuevaPaginaSiHaceFalta(40);
    texto(titulo, MARGEN, { fuente: negrita, tamano: 10, color: MARCA });
    y -= 14;
    ['Concepto · detalle', 'Und', 'Cant.', 'V/U', 'Total'].forEach((t, i) =>
      texto(t, COLUMNAS[i].x, { fuente: negrita, tamano: 7.5, color: GRIS, derecha: COLUMNAS[i].derecha ? COLUMNAS[i].ancho : undefined }),
    );
    y -= 4;
    regla();
    y -= 10;
    if (!lineas.length) {
      texto('Sin movimientos', MARGEN, { color: GRIS });
      y -= 12;
    }
    for (const l of lineas) {
      const partes = partir(paraWinAnsi(textoLinea(l.concepto, l.detalle)), normal, 8.5, COLUMNAS[0].ancho);
      nuevaPaginaSiHaceFalta(partes.length * 11);
      partes.forEach((p, i) => {
        texto(p, COLUMNAS[0].x, { tamano: 8.5 });
        if (i === 0) {
          texto(l.unidad, COLUMNAS[1].x, { tamano: 8.5 });
          texto(cantidad(l.cantidad), COLUMNAS[2].x, { tamano: 8.5, derecha: COLUMNAS[2].ancho });
          texto(formatoCOP(l.valor_unitario), COLUMNAS[3].x, { tamano: 8.5, derecha: COLUMNAS[3].ancho });
          texto(formatoCOP(l.total), COLUMNAS[4].x, { tamano: 8.5, derecha: COLUMNAS[4].ancho });
        }
        y -= 11;
      });
    }
    regla();
    y -= 8;
    texto(`Total ${titulo.toLowerCase()}`, COLUMNAS[3].x - 60, { fuente: negrita, tamano: 9 });
    texto(formatoCOP(total), COLUMNAS[4].x, { fuente: negrita, tamano: 9, derecha: COLUMNAS[4].ancho });
    y -= 22;
  };
  tabla('Devengos', d.lineas.filter((l) => l.clase === 'devengo'), d.devengado);
  tabla('Deducciones', d.lineas.filter((l) => l.clase === 'deduccion'), d.deducciones);

  nuevaPaginaSiHaceFalta(30);
  regla(1, MARCA);
  y -= 12;
  texto('A PAGAR', MARGEN, { fuente: negrita, tamano: 12, color: MARCA });
  texto(formatoCOP(d.neto), COLUMNAS[4].x - 60, { fuente: negrita, tamano: 12, color: MARCA, derecha: COLUMNAS[4].ancho + 60 });

  // Firma del trabajador al pie de la última página.
  y = MARGEN + 50;
  pagina.drawLine({ start: { x: MARGEN, y }, end: { x: MARGEN + 220, y }, thickness: 0.6, color: GRIS });
  y -= 12;
  texto('Firma del trabajador', MARGEN, { fuente: negrita, tamano: 8.5 });
  y -= 11;
  texto(`C.C. ${d.empleado.documento}`, MARGEN, { tamano: 8.5 });
  y = MARGEN - 20;
  texto(`Ref. ${d.referencia}`, MARGEN, { tamano: 7, color: GRIS });
};

/** Una o varias colillas en un solo PDF (para imprimir todas las del periodo). */
export const pdfColillas = async (colillas: DatosColillaPdf[]): Promise<Uint8Array> => {
  const doc = await PDFDocument.create();
  doc.setTitle(paraWinAnsi(colillas.length === 1 ? `Colilla - ${colillas[0].empleado.nombre}` : 'Colillas de pago'));
  doc.setProducer('Arkava');
  const normal = await doc.embedFont(StandardFonts.Helvetica);
  const negrita = await doc.embedFont(StandardFonts.HelveticaBold);
  for (const c of colillas) dibujarColilla(doc, c, normal, negrita);
  return doc.save();
};
