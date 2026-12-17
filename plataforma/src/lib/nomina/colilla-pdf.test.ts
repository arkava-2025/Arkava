import { PDFDocument } from 'pdf-lib';
import { describe, expect, it } from 'vitest';
import { enmascarar, pdfColillas, textoLinea, type DatosColillaPdf } from './colilla-pdf';

const COLILLA: DatosColillaPdf = {
  periodo: { inicio: '2027-02-01', fin: '2027-02-14' },
  empleado: { nombre: 'Luis Gómez', documento: '1036123456', cargo: null },
  tipoPago: 'Destajo',
  cuenta: `Bancolombia ${enmascarar('12345678901')}`,
  lineas: [
    { clase: 'devengo', concepto: 'Destajo', detalle: 'Placa piso 7 · Edificio Norte · 3 feb (50 %)', unidad: 'M2', cantidad: 33, valor_unitario: 5000, total: 165000 },
    { clase: 'deduccion', concepto: 'Préstamo / adelanto', detalle: 'Préstamo · Mercado · resta $ 0', unidad: 'UND', cantidad: 1, valor_unitario: 50000, total: 50000 },
  ],
  devengado: 165000,
  deducciones: 50000,
  neto: 115000,
  referencia: 'abcd1234',
};

describe('colilla PDF', () => {
  it('enmascara la cuenta y genera una página por colilla, también con muchas líneas', async () => {
    expect(enmascarar('12345678901')).toBe('****8901');
    const muchas = { ...COLILLA, lineas: Array.from({ length: 80 }, () => COLILLA.lineas[0]) };
    const pdf = await PDFDocument.load(await pdfColillas([COLILLA, COLILLA]));
    expect(pdf.getPageCount()).toBe(2);
    expect((await PDFDocument.load(await pdfColillas([muchas]))).getPageCount()).toBeGreaterThan(1);
  });
});

describe('textoLinea', () => {
  it('no repite el concepto cuando el detalle ya lo dice', () => {
    expect(textoLinea('Auxilio de transporte', 'Auxilio de transporte')).toBe('Auxilio de transporte');
    expect(textoLinea('Seguridad social', 'seguridad social ')).toBe('seguridad social ');
    expect(textoLinea('Liquidación de puntos', 'Liquidacion de puntos por retiro · 120 puntos')).toBe('Liquidacion de puntos por retiro · 120 puntos');
    expect(textoLinea('Arriendo', 'Arriendo · Apto 301 · resta $ 200.000')).toBe('Arriendo · Apto 301 · resta $ 200.000');
    expect(textoLinea('Préstamo / adelanto', 'Préstamo · Moto · resta $ 0')).toBe('Préstamo · Moto · resta $ 0');
    expect(textoLinea('Préstamo / adelanto', 'Adelanto · Mercado · resta $ 0')).toBe('Adelanto · Mercado · resta $ 0');
  });

  it('junta concepto y detalle cuando dicen cosas distintas', () => {
    expect(textoLinea('Básico (días)', 'Días trabajados · Edificio Norte')).toBe('Básico (días) · Días trabajados · Edificio Norte');
    expect(textoLinea('Bono por puntos', 'Canje de puntos · 2.400 puntos')).toBe('Bono por puntos · Canje de puntos · 2.400 puntos');
    expect(textoLinea('Otro', '')).toBe('Otro');
  });
});
