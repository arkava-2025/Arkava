import { describe, expect, it } from 'vitest';
import { ESCALA_POR_DEFECTO } from '@/lib/reglas/valor';
import { historialEmpleado, progresoTramos, reglasEnPalabras, type MovimientoEmpleado } from './puntos';
import { REGLAS_POR_DEFECTO } from '@/lib/reglas/jornada';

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
  solicitado: 10,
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

describe('historialEmpleado — en el tope', () => {
  it('en el tope no muestra "−0": explica que ya no suma; si cupo una parte, lo dice', () => {
    expect(historialEmpleado([m({ cantidad: 0 })])[0]).toEqual({
      fecha: '2027-02-02',
      puntos: 0,
      detalle: ['Llegaste a tiempo y marcaste la salida, pero estás en el tope de 2.400: ese día no suma'],
    });
    expect(historialEmpleado([m({ cantidad: 3 })])[0].detalle).toEqual(['Llegaste a tiempo y marcaste la salida: +3 (llegaste al tope de 2.400)']);
  });
});

describe('reglasEnPalabras', () => {
  const OBRA = { hora_entrada: '07:00', hora_salida: '16:30', hora_salida_sabado: '12:00', corte_puntos_min: 10, corte_tarde_min: 20, corte_grave_min: 30 };

  it('usa la hora y los cortes de la obra y los valores de las reglas', () => {
    expect(reglasEnPalabras(OBRA, REGLAS_POR_DEFECTO)).toEqual([
      'Llegar hasta las 07:10 y marcar la salida: +10 por día.',
      'Llegar entre las 07:10 y las 07:20: no suma ni resta.',
      'Después de las 07:20 resta 1 punto por cada minuto (máximo 10). Ejemplo: llegar a las 07:25 resta 5.',
      'Salir antes de la hora sin permiso resta 1 punto por minuto (máximo 10).',
      'Con un permiso aprobado no se resta.',
    ]);
  });

  it('otra obra con entrada a las 6:30', () => {
    expect(reglasEnPalabras({ ...OBRA, hora_entrada: '06:30' }, REGLAS_POR_DEFECTO)[0]).toBe('Llegar hasta las 06:40 y marcar la salida: +10 por día.');
  });
});
