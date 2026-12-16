import { describe, expect, it } from 'vitest';
import { estadoCanje, leerVentanas, normalizarReglasCanjes, textoVentana } from './canjes';

const REGLAS = normalizarReglasCanjes({
  habilitados: true,
  ventanas: [
    { desde: '03-18', hasta: '03-31' },
    { desde: '06-17', hasta: '06-30' },
  ],
  libre_en_tope: true,
  minimo: null,
});

describe('estadoCanje', () => {
  it('dentro de una ventana se puede; fuera, dice cuál es la próxima', () => {
    expect(estadoCanje(REGLAS, 500, '2027-03-20')).toEqual({ puede: true, porTope: false, ventana: { desde: '03-18', hasta: '03-31' } });
    expect(estadoCanje(REGLAS, 500, '2027-04-02')).toEqual({ puede: false, razon: 'fuera', proxima: { desde: '06-17', hasta: '06-30' } });
    // Después de la última del año, la próxima es la primera.
    expect(estadoCanje(REGLAS, 500, '2027-08-01')).toMatchObject({ proxima: { desde: '03-18' } });
  });

  it('con el saldo en el tope se puede en cualquier momento si la regla lo permite', () => {
    expect(estadoCanje(REGLAS, 2400, '2027-04-02')).toEqual({ puede: true, porTope: true, ventana: null });
    expect(estadoCanje({ ...REGLAS, libre_en_tope: false }, 2400, '2027-04-02')).toMatchObject({ puede: false, razon: 'fuera' });
  });

  it('apagado, sin saldo o bajo el mínimo no se puede', () => {
    expect(estadoCanje({ ...REGLAS, habilitados: false }, 900, '2027-03-20')).toMatchObject({ puede: false, razon: 'apagado' });
    expect(estadoCanje(REGLAS, 0, '2027-03-20')).toMatchObject({ puede: false, razon: 'sin_saldo' });
    expect(estadoCanje({ ...REGLAS, minimo: 300 }, 299, '2027-03-20')).toMatchObject({ puede: false, razon: 'minimo' });
  });
});

describe('normalizarReglasCanjes', () => {
  it('descarta lo que no entiende y apaga por defecto', () => {
    expect(normalizarReglasCanjes(null)).toEqual({ habilitados: false, ventanas: [], libre_en_tope: false, minimo: null });
    expect(normalizarReglasCanjes({ ventanas: [{ desde: '13-01', hasta: '03-31' }, { desde: '03-18', hasta: '03-31' }], minimo: 0 }).ventanas).toEqual([{ desde: '03-18', hasta: '03-31' }]);
  });
});

describe('leerVentanas', () => {
  it('lee una ventana por línea con día/mes y las ordena', () => {
    expect(leerVentanas('1/12 - 14/12\n18/03 al 31/03\n')).toEqual({
      ventanas: [
        { desde: '03-18', hasta: '03-31' },
        { desde: '12-01', hasta: '12-14' },
      ],
    });
    expect(leerVentanas('')).toEqual({ ventanas: [] });
  });

  it('rechaza formatos, fechas imposibles y ventanas al revés', () => {
    expect(leerVentanas('marzo')).toHaveProperty('error');
    expect(leerVentanas('31/02 - 03/03')).toHaveProperty('error');
    expect(leerVentanas('20/12 - 05/01')).toHaveProperty('error');
  });

  it('texto legible', () => {
    expect(textoVentana({ desde: '03-18', hasta: '03-31' })).toBe('18 de marzo al 31 de marzo');
  });
});
