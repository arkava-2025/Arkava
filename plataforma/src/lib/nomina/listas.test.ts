import { describe, expect, it } from 'vitest';
import { leerListaCaspete, leerSaldosIniciales } from './listas';

describe('leerListaCaspete', () => {
  it('lee cédula, monto y detalle; ignora encabezados y devuelve lo que no entiende', () => {
    const r = leerListaCaspete('Cédula;Valor;Detalle\n1.036.123.456;$ 35.000;Almuerzos\n1036000001\t12000\n1036000002;doce mil\n\n');
    expect(r.filas).toEqual([
      { documento: '1036123456', monto: 35000, detalle: 'Almuerzos' },
      { documento: '1036000001', monto: 12000, detalle: '' },
    ]);
    expect(r.invalidas).toEqual(['1036000002;doce mil']);
  });
});

describe('leerSaldosIniciales', () => {
  it('acepta los tipos con tilde o mayúsculas y rechaza los desconocidos', () => {
    const r = leerSaldosIniciales('1036123456;Préstamo;600.000;Resta del Excel\n1036000001;ARRIENDO;150000\n1036000002;retenido;48.500\n1036000003;bono;1000');
    expect(r.filas).toEqual([
      { documento: '1036123456', tipo: 'prestamo', monto: 600000, detalle: 'Resta del Excel' },
      { documento: '1036000001', tipo: 'arriendo', monto: 150000, detalle: '' },
      { documento: '1036000002', tipo: 'retenido', monto: 48500, detalle: '' },
    ]);
    expect(r.invalidas).toEqual(['1036000003;bono;1000']);
  });
});
