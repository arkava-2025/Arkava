/**
 * Lector mínimo de .xlsx (la primera hoja) a filas de texto, sin dependencias: un
 * .xlsx es un zip de XML. Así admin sube el archivo de Excel tal cual y no se dañan
 * las cédulas ni las cuentas al pasar por CSV. Las fechas salen como dd/mm/aaaa.
 */
import { crc32, inflateRawSync } from 'node:zlib';

/** Archivos del zip por nombre (solo los que se piden). */
const leerZip = (zip: Uint8Array, quiero: (nombre: string) => boolean): Map<string, string> => {
  const dv = new DataView(zip.buffer, zip.byteOffset, zip.byteLength);
  // Fin del directorio central: firma 0x06054b50 en los últimos 64 KB.
  let fin = -1;
  for (let i = zip.length - 22; i >= Math.max(0, zip.length - 65_557); i--) {
    if (dv.getUint32(i, true) === 0x06054b50) {
      fin = i;
      break;
    }
  }
  if (fin < 0) throw new Error('no es zip');
  const total = dv.getUint16(fin + 10, true);
  let p = dv.getUint32(fin + 16, true);
  const archivos = new Map<string, string>();
  const texto = new TextDecoder();
  for (let n = 0; n < total; n++) {
    if (dv.getUint32(p, true) !== 0x02014b50) throw new Error('zip dañado');
    const metodo = dv.getUint16(p + 10, true);
    const comprimido = dv.getUint32(p + 20, true);
    const largoNombre = dv.getUint16(p + 28, true);
    const largoExtra = dv.getUint16(p + 30, true);
    const largoComentario = dv.getUint16(p + 32, true);
    const local = dv.getUint32(p + 42, true);
    const nombre = texto.decode(zip.subarray(p + 46, p + 46 + largoNombre));
    p += 46 + largoNombre + largoExtra + largoComentario;
    if (!quiero(nombre)) continue;
    const inicio = local + 30 + dv.getUint16(local + 26, true) + dv.getUint16(local + 28, true);
    const datos = zip.subarray(inicio, inicio + comprimido);
    if (metodo === 0) archivos.set(nombre, texto.decode(datos));
    else if (metodo === 8) archivos.set(nombre, texto.decode(inflateRawSync(datos)));
    else throw new Error('compresión no soportada');
  }
  return archivos;
};

const ENTIDADES: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" };
const decodificar = (s: string) =>
  s.replace(/&(#x[0-9a-f]+|#\d+|amp|lt|gt|quot|apos);/gi, (_, e: string) =>
    e[0] === '#' ? String.fromCodePoint(e[1].toLowerCase() === 'x' ? parseInt(e.slice(2), 16) : Number(e.slice(1))) : ENTIDADES[e.toLowerCase()],
  );

/** Texto de un <si> o <is>: todos sus <t>, sin las guías fonéticas (<rPh>). */
const textoDe = (xml: string) =>
  [...xml.replace(/<rPh\b[\s\S]*?<\/rPh>/g, '').matchAll(/<t\b[^>]*>([\s\S]*?)<\/t>/g)].map((m) => decodificar(m[1])).join('');

const atributo = (etiqueta: string, nombre: string) => new RegExp(`\\b${nombre}="([^"]*)"`).exec(etiqueta)?.[1];

/** Formatos de número que son fecha: los de Excel (14–22, 45–47) y los propios con d, m o y. */
const estilosFecha = (styles: string | undefined): Set<number> => {
  const fecha = new Set<number>();
  if (!styles) return fecha;
  const propios = new Map<number, string>();
  for (const m of styles.matchAll(/<numFmt\b[^>]*>/g)) propios.set(Number(atributo(m[0], 'numFmtId')), decodificar(atributo(m[0], 'formatCode') ?? ''));
  const esFecha = (id: number) => (id >= 14 && id <= 22) || (id >= 45 && id <= 47) || /[dmy]/i.test((propios.get(id) ?? '').replace(/"[^"]*"|\[[^\]]*\]/g, ''));
  const xfs = /<cellXfs\b[^>]*>([\s\S]*?)<\/cellXfs>/.exec(styles)?.[1] ?? '';
  [...xfs.matchAll(/<xf\b[^>]*>/g)].forEach((m, i) => {
    if (esFecha(Number(atributo(m[0], 'numFmtId') ?? 0))) fecha.add(i);
  });
  return fecha;
};

/** Número de serie de Excel (días desde 1899-12-30) → dd/mm/aaaa. */
const fechaDeSerie = (serie: number) => {
  const d = new Date(Date.UTC(1899, 11, 30) + Math.round(serie * 86_400_000));
  return `${String(d.getUTCDate()).padStart(2, '0')}/${String(d.getUTCMonth() + 1).padStart(2, '0')}/${d.getUTCFullYear()}`;
};

/** Sin notación científica ni decimales de coma flotante en enteros (cédulas, cuentas). */
const numero = (v: string) => {
  const n = Number(v);
  if (!Number.isFinite(n)) return v;
  return Number.isInteger(n) ? n.toFixed(0) : String(Math.round(n * 1e6) / 1e6);
};

const columna = (ref: string) => [...(/^[A-Z]+/.exec(ref)?.[0] ?? 'A')].reduce((s, c) => s * 26 + c.charCodeAt(0) - 64, 0) - 1;

/** Filas de la primera hoja, con las celdas como texto (vacías como ''), sin filas vacías. */
export const leerXlsx = (zip: Uint8Array): string[][] => {
  const a = leerZip(zip, (n) => /^xl\/(workbook\.xml|_rels\/workbook\.xml\.rels|sharedStrings\.xml|styles\.xml|worksheets\/[^/]+\.xml)$/.test(n));
  const libro = a.get('xl/workbook.xml');
  if (!libro) throw new Error('no es xlsx');
  const rid = /<sheet\b[^>]*\br:id="([^"]+)"/.exec(libro)?.[1];
  const rel = rid ? new RegExp(`<Relationship\\b[^>]*\\bId="${rid}"[^>]*>`).exec(a.get('xl/_rels/workbook.xml.rels') ?? '')?.[0] : undefined;
  const destino = rel ? atributo(rel, 'Target') : undefined;
  const ruta = destino ? (destino.startsWith('/') ? destino.slice(1) : `xl/${destino}`) : 'xl/worksheets/sheet1.xml';
  const hoja = a.get(ruta) ?? a.get('xl/worksheets/sheet1.xml');
  if (!hoja) throw new Error('sin hojas');

  const compartidos = [...(a.get('xl/sharedStrings.xml') ?? '').matchAll(/<si\b[^>]*>([\s\S]*?)<\/si>/g)].map((m) => textoDe(m[1]));
  const fechas = estilosFecha(a.get('xl/styles.xml'));
  const filas: string[][] = [];
  for (const f of hoja.matchAll(/<row\b[^>]*>([\s\S]*?)<\/row>|<row\b[^>]*\/>/g)) {
    const fila: string[] = [];
    for (const c of (f[1] ?? '').matchAll(/<c\b([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g)) {
      const attrs = c[1];
      const dentro = c[2] ?? '';
      const tipo = atributo(attrs, 't') ?? 'n';
      const v = /<v>([\s\S]*?)<\/v>/.exec(dentro)?.[1];
      let valor = '';
      if (tipo === 's') valor = compartidos[Number(v)] ?? '';
      else if (tipo === 'inlineStr') valor = textoDe(dentro);
      else if (tipo === 'str' || tipo === 'e') valor = v === undefined ? '' : decodificar(v);
      else if (tipo === 'b') valor = v === '1' ? 'VERDADERO' : 'FALSO';
      else if (v !== undefined) valor = fechas.has(Number(atributo(attrs, 's') ?? 0)) ? fechaDeSerie(Number(v)) : numero(v);
      const ref = atributo(attrs, 'r');
      const pos = ref ? columna(ref) : fila.length;
      while (fila.length < pos) fila.push('');
      fila[pos] = valor.trim();
    }
    if (fila.some(Boolean)) filas.push(fila.map((x) => x ?? ''));
  }
  return filas;
};

/** Filas → CSV con `;` (para guardar el archivo entre la revisión y la creación). */
export const aCsv = (filas: string[][]): string =>
  filas.map((f) => f.map((c) => (/[;"\n\r]/.test(c) ? `"${c.replaceAll('"', '""')}"` : c)).join(';')).join('\n');

const escapar = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const letra = (i: number): string => (i < 26 ? String.fromCharCode(65 + i) : letra(Math.floor(i / 26) - 1) + String.fromCharCode(65 + (i % 26)));

/** Zip sin compresión (Excel sí revisa el CRC de cada archivo). */
const zipSimple = (archivos: [string, string][]): Uint8Array => {
  const partes: Buffer[] = [];
  const centrales: Buffer[] = [];
  let offset = 0;
  for (const [nombre, contenido] of archivos) {
    const n = Buffer.from(nombre);
    const datos = Buffer.from(contenido);
    const crc = crc32(datos);
    const local = Buffer.alloc(30);
    local.writeUInt32LE(0x04034b50, 0);
    local.writeUInt16LE(20, 4);
    local.writeUInt32LE(crc, 14);
    local.writeUInt32LE(datos.length, 18);
    local.writeUInt32LE(datos.length, 22);
    local.writeUInt16LE(n.length, 26);
    const central = Buffer.alloc(46);
    central.writeUInt32LE(0x02014b50, 0);
    central.writeUInt16LE(20, 4);
    central.writeUInt16LE(20, 6);
    central.writeUInt32LE(crc, 16);
    central.writeUInt32LE(datos.length, 20);
    central.writeUInt32LE(datos.length, 24);
    central.writeUInt16LE(n.length, 28);
    central.writeUInt32LE(offset, 42);
    partes.push(local, n, datos);
    centrales.push(central, n);
    offset += 30 + n.length + datos.length;
  }
  const dir = Buffer.concat(centrales);
  const fin = Buffer.alloc(22);
  fin.writeUInt32LE(0x06054b50, 0);
  fin.writeUInt16LE(archivos.length, 8);
  fin.writeUInt16LE(archivos.length, 10);
  fin.writeUInt32LE(dir.length, 12);
  fin.writeUInt32LE(offset, 16);
  return new Uint8Array(Buffer.concat([...partes, dir, fin]));
};

/**
 * Un .xlsx de una hoja. Las columnas en `comoTexto` quedan con formato Texto, para que
 * Excel no dañe cédulas ni cuentas (ceros iniciales, 1,23E+11) al escribirlas.
 */
export const escribirXlsx = (hoja: string, filas: string[][], comoTexto: Set<number>, anchos: number[] = []): Uint8Array => {
  const columnas = Math.max(...filas.map((f) => f.length), 1);
  const cols = Array.from({ length: columnas }, (_, i) => `<col min="${i + 1}" max="${i + 1}" width="${anchos[i] ?? 16}" customWidth="1"${comoTexto.has(i) ? ' style="2"' : ''}/>`).join('');
  const datos = filas
    .map(
      (f, r) =>
        `<row r="${r + 1}">${f
          .map((v, c) => `<c r="${letra(c)}${r + 1}" t="inlineStr" s="${r === 0 ? 1 : comoTexto.has(c) ? 2 : 0}"><is><t xml:space="preserve">${escapar(v)}</t></is></c>`)
          .join('')}</row>`,
    )
    .join('');
  const ns = 'xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"';
  const nsR = 'xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"';
  return zipSimple([
    [
      '[Content_Types].xml',
      '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/></Types>',
    ],
    [
      '_rels/.rels',
      '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>',
    ],
    [
      'xl/workbook.xml',
      `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook ${ns} ${nsR}><sheets><sheet name="${escapar(hoja)}" sheetId="1" r:id="rId1"/></sheets></workbook>`,
    ],
    [
      'xl/_rels/workbook.xml.rels',
      '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>',
    ],
    [
      'xl/styles.xml',
      `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><styleSheet ${ns}><fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font></fonts><fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills><borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="3"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="49" fontId="1" fillId="0" borderId="0" xfId="0" applyFont="1" applyNumberFormat="1"/><xf numFmtId="49" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/></cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>`,
    ],
    [
      'xl/worksheets/sheet1.xml',
      `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet ${ns}><sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><cols>${cols}</cols><sheetData>${datos}</sheetData></worksheet>`,
    ],
  ]);
};
