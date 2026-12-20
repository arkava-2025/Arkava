import { describe, expect, it } from 'vitest';
import { ESCALA_POR_DEFECTO } from '@/lib/reglas/valor';
import { historialEmpleado, metasPuntos, reglasVisibles, type MovimientoEmpleado } from './puntos';
import { REGLAS_POR_DEFECTO } from '@/lib/reglas/jornada';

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

describe('reglasVisibles', () => {
  const OBRA = { hora_entrada: '07:00', hora_salida: '16:30', hora_salida_sabado: '12:00', corte_puntos_min: 10, corte_tarde_min: 20, corte_grave_min: 30 };

  it('usa la hora y los cortes de la obra', () => {
    const r = reglasVisibles(OBRA, REGLAS_POR_DEFECTO);
    expect(r.map((x) => [x.tono, x.valor])).toEqual([
      ['suma', '+10'],
      ['neutro', '0'],
      ['resta', '−1 / min'],
      ['resta', '−1 / min'],
      ['suma', 'Suma'],
      ['neutro', 'Sin resta'],
    ]);
    expect(r[0].detalle).toBe('Entrada hasta las 07:10. Cada día que cumplas.');
    expect(r[2].titulo).toBe('Llegas después de las 07:20');
    expect(r[2].detalle).toBe('Máximo −10 al día. Ejemplo: a las 07:25 pierdes 5.');
    expect(reglasVisibles({ ...OBRA, hora_entrada: '06:30' }, REGLAS_POR_DEFECTO)[0].detalle).toBe('Entrada hasta las 06:40. Cada día que cumplas.');
  });
});

describe('metasPuntos', () => {
  it('metas al final de cada tramo con su valor, la que va en curso y su avance', () => {
    expect(metasPuntos(1200, ESCALA_POR_DEFECTO)).toEqual([
      { puntos: 800, valor: 120_000, estado: 'lograda', faltan: 0, avance: 100 },
      { puntos: 1600, valor: 360_000, estado: 'en_curso', faltan: 400, avance: 50 },
      { puntos: 2400, valor: 760_000, estado: 'pendiente', faltan: 1200, avance: 0 },
    ]);
  });

  it('sin puntos o en negativo la primera meta va en 0; en el tope todas logradas', () => {
    expect(metasPuntos(-20, ESCALA_POR_DEFECTO)[0]).toEqual({ puntos: 800, valor: 120_000, estado: 'en_curso', faltan: 800, avance: 0 });
    expect(metasPuntos(2400, ESCALA_POR_DEFECTO).every((m) => m.estado === 'lograda')).toBe(true);
  });
});
