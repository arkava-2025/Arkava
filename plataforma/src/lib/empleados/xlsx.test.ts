import { deflateRawSync } from 'node:zlib';
import { describe, expect, it } from 'vitest';
import { aCsv, escribirXlsx, leerXlsx } from './xlsx';

/** Zip mínimo (sin CRC: el lector no lo revisa), comprimido o no. */
const zip = (archivos: Record<string, string>, comprimir = true): Uint8Array => {
  const locales: Buffer[] = [];
  const centrales: Buffer[] = [];
  let offset = 0;
  for (const [nombre, contenido] of Object.entries(archivos)) {
    const n = Buffer.from(nombre);
    const crudo = Buffer.from(contenido);
    const datos = comprimir ? deflateRawSync(crudo) : crudo;
    const local = Buffer.alloc(30);
    local.writeUInt32LE(0x04034b50, 0);
    local.writeUInt16LE(comprimir ? 8 : 0, 8);
    local.writeUInt32LE(datos.length, 18);
    local.writeUInt32LE(crudo.length, 22);
    local.writeUInt16LE(n.length, 26);
    const central = Buffer.alloc(46);
    central.writeUInt32LE(0x02014b50, 0);
    central.writeUInt16LE(comprimir ? 8 : 0, 10);
    central.writeUInt32LE(datos.length, 20);
    central.writeUInt32LE(crudo.length, 24);
    central.writeUInt16LE(n.length, 28);
    central.writeUInt32LE(offset, 42);
    locales.push(local, n, datos);
    centrales.push(central, n);
    offset += 30 + n.length + datos.length;
  }
  const dir = Buffer.concat(centrales);
  const fin = Buffer.alloc(22);
  fin.writeUInt32LE(0x06054b50, 0);
  fin.writeUInt16LE(Object.keys(archivos).length, 8);
  fin.writeUInt16LE(Object.keys(archivos).length, 10);
  fin.writeUInt32LE(dir.length, 12);
  fin.writeUInt32LE(offset, 16);
  return new Uint8Array(Buffer.concat([...locales, dir, fin]));
};

const libro = (hoja: string, extra: Record<string, string> = {}) => ({
  'xl/workbook.xml': '<workbook><sheets><sheet name="Empleados" sheetId="1" r:id="rId1"/></sheets></workbook>',
  'xl/_rels/workbook.xml.rels': '<Relationships><Relationship Id="rId1" Type="worksheet" Target="worksheets/sheet1.xml"/></Relationships>',
  'xl/worksheets/sheet1.xml': `<worksheet><sheetData>${hoja}</sheetData></worksheet>`,
  ...extra,
});

const compartidos =
  '<sst><si><t>Cédula</t></si><si><t>Nombres</t></si><si><r><t>José </t></r><r><t xml:space="preserve">María &amp; Cía</t></r></si><si><t>0012345678</t></si><si><t>Fecha ingreso</t></si></sst>';
const estilos =
  '<styleSheet><numFmts count="1"><numFmt numFmtId="164" formatCode="dd/mm/yyyy"/></numFmts><cellXfs count="3"><xf numFmtId="0"/><xf numFmtId="14"/><xf numFmtId="164"/></cellXfs></styleSheet>';

describe('leerXlsx', () => {
  it('lee textos compartidos, números largos sin notación científica y fechas', () => {
    const hoja =
      '<row r="1"><c r="A1" t="s"><v>0</v></c><c r="B1" t="s"><v>1</v></c><c r="C1" t="s"><v>4</v></c></row>' +
      '<row r="2"><c r="A2"><v>1036123456</v></c><c r="B2" t="s"><v>2</v></c><c r="C2" s="1"><v>46419</v></c></row>' +
      '<row r="3"><c r="A3" t="s"><v>3</v></c><c r="B3" t="inlineStr"><is><t>Ana</t></is></c><c r="C3" s="2"><v>46054</v></c></row>';
    expect(leerXlsx(zip(libro(hoja, { 'xl/sharedStrings.xml': compartidos, 'xl/styles.xml': estilos })))).toEqual([
      ['Cédula', 'Nombres', 'Fecha ingreso'],
      ['1036123456', 'José María & Cía', '01/02/2027'],
      ['0012345678', 'Ana', '01/02/2026'],
    ]);
  });

  it('rellena celdas saltadas, quita filas vacías y no muestra 1.2E+11', () => {
    const hoja =
      '<row r="1"><c r="A1" t="str"><v>a</v></c><c r="C1" t="str"><v>c</v></c></row>' +
      '<row r="2"/>' +
      '<row r="3"><c r="B3"><v>1.2345678901E+11</v></c><c r="D3"><v>80000.5</v></c></row>';
    expect(leerXlsx(zip(libro(hoja), false))).toEqual([
      ['a', '', 'c'],
      ['', '123456789010', '', '80000.5'],
    ]);
  });

  it('un archivo que no es xlsx falla', () => {
    expect(() => leerXlsx(new Uint8Array([1, 2, 3]))).toThrow();
    expect(() => leerXlsx(zip({ 'otro.txt': 'hola' }))).toThrow();
  });
});

describe('aCsv', () => {
  it('pone comillas solo donde hace falta', () => {
    expect(aCsv([['a', 'b;c', 'd"e'], ['1', '', '2']])).toBe('a;"b;c";"d""e"\n1;;2');
  });
});

describe('escribirXlsx', () => {
  it('lo que se escribe se vuelve a leer igual, con ceros iniciales y caracteres especiales', () => {
    const filas = [
      ['Cédula', 'Nombres', 'Número cuenta'],
      ['0012345678', 'Ana <María> & "Cía"', '01234567890'],
    ];
    expect(leerXlsx(escribirXlsx('Empleados', filas, new Set([0, 2])))).toEqual(filas);
  });
});
