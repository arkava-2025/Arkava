import { PDFDocument } from 'pdf-lib';
import { describe, expect, it } from 'vitest';
import { fechaLarga, paraWinAnsi, pdfMemorando, textoMemorando, type DatosMemorando } from './memorando';

const DATOS: DatosMemorando = {
  empleado: { nombre: 'Luis Gómez', documento: '1036123456', cargo: 'Oficial' },
  fechaHecho: '2027-02-02',
  fechaEmision: '2027-02-04',
  motivo: 'tardanza_grave',
  descripcion: 'Llegada a las 07:45, después del corte de las 07:00 + 30 min.',
  firmante: 'María Pérez',
  referencia: 'a1b2c3d4',
};

describe('textoMemorando', () => {
  it('arma el memorando con el asunto del motivo y las fechas en letras', () => {
    const t = textoMemorando(DATOS);
    expect(t.lugarFecha).toBe('Medellín, 4 de febrero de 2027');
    expect(t.para).toEqual(['Luis Gómez', 'C.C. 1036123456', 'Oficial']);
    expect(t.asunto).toBe('Llamado de atención por llegada tarde');
    expect(t.cuerpo.join(' ')).toContain('2 de febrero de 2027');
    expect(t.cuerpo.join(' ')).toContain(DATOS.descripcion);
    expect(t.firmante).toEqual(['María Pérez', 'Administración']);
  });

  it('la descripción con varias líneas queda en párrafos y el recordatorio depende del motivo', () => {
    const t = textoMemorando({ ...DATOS, descripcion: 'Primera.\r\n\r\nSegunda.' });
    expect(t.cuerpo.slice(1, 3)).toEqual(['Primera.', 'Segunda.']);
    expect(t.cuerpo.join(' ')).toContain('horario');
    expect(textoMemorando({ ...DATOS, motivo: 'avance_inflado' }).cuerpo.join(' ')).toContain('cantidad realmente ejecutada');
    expect(textoMemorando({ ...DATOS, motivo: 'otro' }).cuerpo.join(' ')).not.toContain('horario');
    expect(t.cuerpo.join(' ')).toContain('no implica aceptación');
  });

  it('cada motivo tiene su asunto; sin cargo ni firmante no deja líneas vacías', () => {
    expect(textoMemorando({ ...DATOS, motivo: 'avance_inflado' }).asunto).toBe('Llamado de atención por reporte de avance mayor al medido');
    expect(textoMemorando({ ...DATOS, motivo: 'otro' }).asunto).toBe('Llamado de atención');
    const t = textoMemorando({ ...DATOS, empleado: { ...DATOS.empleado, cargo: null }, firmante: '' });
    expect(t.para).toEqual(['Luis Gómez', 'C.C. 1036123456']);
    expect(t.firmante).toEqual(['Administración']);
  });
});

describe('fechaLarga y paraWinAnsi', () => {
  it('fecha en letras', () => {
    expect(fechaLarga('2027-12-31')).toBe('31 de diciembre de 2027');
  });

  it('los saltos de línea separan palabras y las tildes descompuestas se conservan', () => {
    expect(paraWinAnsi('Llegó tarde.\r\nNo avisó.')).toBe('Llegó tarde. No avisó.');
    expect(paraWinAnsi('Jose\u0301')).toBe('José');
  });

  it('cambia lo que la fuente del PDF no puede escribir', () => {
    expect(paraWinAnsi('−10 → ok ñ á “x”')).toBe('-10 -> ok ñ á “x”');
    expect(paraWinAnsi('obra 🏗 norte')).toBe('obra  norte');
  });
});

describe('pdfMemorando', () => {
  it('genera un PDF de una página, también con caracteres raros', async () => {
    const bytes = await pdfMemorando({ ...DATOS, descripcion: `${'Texto con tildes y ñ. '.repeat(10)} −5 → 🏗` });
    expect(new TextDecoder().decode(bytes.slice(0, 5))).toBe('%PDF-');
    expect((await PDFDocument.load(bytes)).getPageCount()).toBe(1);
  });

  it('nombres largos y palabras sin espacios no rompen el PDF', async () => {
    const bytes = await pdfMemorando({ ...DATOS, empleado: { ...DATOS.empleado, nombre: 'María Fernanda de los Ángeles Restrepo Villamizar' }, firmante: 'X'.repeat(120), descripcion: 'a'.repeat(300) });
    expect((await PDFDocument.load(bytes)).getPageCount()).toBe(1);
  });

  it('si la descripción es muy larga, las firmas pasan a otra página en vez de encimarse', async () => {
    const bytes = await pdfMemorando({ ...DATOS, descripcion: 'Texto largo con tildes y ñ. '.repeat(60) });
    expect((await PDFDocument.load(bytes)).getPageCount()).toBe(2);
  });
});
