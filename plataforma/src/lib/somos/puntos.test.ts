import { describe, expect, it } from 'vitest';
import { ESCALA_POR_DEFECTO } from '@/lib/reglas/valor';
import { historialEmpleado, progresoTramos, type MovimientoEmpleado } from './puntos';

describe('progresoTramos', () => {
  it('saldo dentro del primer tramo', () => {
    expect(progresoTramos(500, ESCALA_POR_DEFECTO)).toEqual({ tramo: 1, valorPunto: 150, faltan: 301, siguienteValor: 300, porcentaje: 21 });
  });

  it('al pasar de tramo cambia el valor del siguiente punto', () => {
    expect(progresoTramos(800, ESCALA_POR_DEFECTO)).toMatchObject({ tramo: 1, faltan: 1, siguienteValor: 300 });
    expect(progresoTramos(801, ESCALA_POR_DEFECTO)).toMatchObject({ tramo: 2, valorPunto: 300, faltan: 800, siguienteValor: 500 });
  });

  it('en el tope no hay siguiente; en cero o negativo, tramo 0', () => {
    expect(progresoTramos(2400, ESCALA_POR_DEFECTO)).toEqual({ tramo: 3, valorPunto: 500, faltan: 0, siguienteValor: null, porcentaje: 100 });
    expect(progresoTramos(-20, ESCALA_POR_DEFECTO)).toEqual({ tramo: 0, valorPunto: 150, faltan: 21, siguienteValor: 150, porcentaje: 0 });
  });
});

const m = (c: Partial<MovimientoEmpleado>): MovimientoEmpleado => ({
  cantidad: 10,
  tipo: 'acumulacion',
  regla: 'puntualidad_diaria',
  referencia: 'jornada:2027-02-02',
  motivo: null,
  anulado: false,
  creado_en: '2027-02-03T06:00:00Z',
  ...c,
});

describe('historialEmpleado', () => {
  it('un renglón por día con el neto y sin mostrar las correcciones', () => {
    const h = historialEmpleado([
      m({ cantidad: -5, tipo: 'penalizacion', regla: 'tardanza_minuto', anulado: true }),
      m({ cantidad: 5, tipo: 'reverso', regla: 'tardanza_minuto' }),
      m({}),
      m({ referencia: 'jornada:2027-02-03', cantidad: -10, tipo: 'penalizacion', regla: 'salida_temprana_minuto' }),
      m({ referencia: 'jornada:2027-02-03' }),
      m({ referencia: 'jornada:2027-02-04', cantidad: -3, tipo: 'penalizacion', regla: 'tardanza_minuto', anulado: true }),
      m({ referencia: 'jornada:2027-02-04', cantidad: 3, tipo: 'reverso', regla: 'tardanza_minuto' }),
    ]);
    expect(h).toEqual([
      { fecha: '2027-02-03', puntos: 0, detalle: ['Llegaste a tiempo y marcaste la salida: +10', 'Saliste antes de la hora sin permiso: −10'] },
      { fecha: '2027-02-02', puntos: 10, detalle: ['Llegaste a tiempo y marcaste la salida: +10'] },
    ]);
  });

  it('ajustes, vencimientos y liquidación con su explicación; la suma es el saldo', () => {
    const movs = [
      m({}),
      m({ cantidad: 50, tipo: 'ajuste', regla: 'ajuste_manual', referencia: null, motivo: 'Bono por orden en la obra', creado_en: '2027-02-05T15:00:00Z' }),
      m({ cantidad: -60, tipo: 'vencimiento', regla: 'vencimiento_anual', referencia: 'vencimiento:2027', creado_en: '2028-01-01T06:00:00Z' }),
    ];
    const h = historialEmpleado(movs);
    expect(h.map((x) => [x.fecha, x.puntos, x.detalle[0]])).toEqual([
      ['2028-01-01', -60, 'Vencieron los puntos de 2027'],
      ['2027-02-05', 50, 'Ajuste de administración: Bono por orden en la obra'],
      ['2027-02-02', 10, 'Llegaste a tiempo y marcaste la salida: +10'],
    ]);
    expect(h.reduce((t, x) => t + x.puntos, 0)).toBe(movs.reduce((t, x) => t + x.cantidad, 0));
  });

  it('la fecha de lo que no es jornada es la de Bogotá', () => {
    expect(historialEmpleado([m({ cantidad: 5, tipo: 'ajuste', regla: 'ajuste_manual', referencia: null, motivo: 'x', creado_en: '2027-02-06T03:00:00Z' })])[0].fecha).toBe('2027-02-05');
  });
});
