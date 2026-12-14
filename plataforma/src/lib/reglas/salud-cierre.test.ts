import { describe, expect, it } from 'vitest';
import { saludDelCierre } from './salud-cierre';

// 2027-02-10 08:00 en Bogotá.
const MANANA = new Date('2027-02-10T13:00:00Z');

describe('saludDelCierre', () => {
  it('cerró ayer y sin errores: bien', () => {
    expect(saludDelCierre({ ultimoCierre: '2027-02-09', ahora: MANANA, ultimaCorrida: { en: '2027-02-10T06:01:00Z', errores: {} } })).toEqual({ estado: 'ok' });
  });

  it('después de las 2 a. m. sin haber cerrado ayer: atrasado', () => {
    expect(saludDelCierre({ ultimoCierre: '2027-02-07', ahora: MANANA, ultimaCorrida: null })).toEqual({
      estado: 'atrasado',
      mensaje: 'El cierre nocturno no corre desde el 7 feb 2027: los puntos, novedades y alertas de los días siguientes no se han calculado.',
    });
  });

  it('antes de las 2 a. m. todavía no se espera el cierre de ayer', () => {
    expect(saludDelCierre({ ultimoCierre: '2027-02-08', ahora: new Date('2027-02-10T06:30:00Z'), ultimaCorrida: null }).estado).toBe('ok');
  });

  it('la última corrida (de las últimas 26 horas) trae errores: dice en qué pasos', () => {
    expect(
      saludDelCierre({ ultimoCierre: '2027-02-09', ahora: MANANA, ultimaCorrida: { en: '2027-02-10T06:01:00Z', errores: { alertas: 'timeout', fotos: 'x' } } }),
    ).toEqual({ estado: 'con_errores', mensaje: 'El cierre de anoche tuvo errores en: alertas, fotos. Los demás pasos sí corrieron; se reintenta esta noche.' });
    expect(saludDelCierre({ ultimoCierre: '2027-02-09', ahora: MANANA, ultimaCorrida: { en: '2027-02-08T06:01:00Z', errores: { alertas: 'x' } } }).estado).toBe('ok');
  });

  it('nunca ha corrido: pendiente', () => {
    expect(saludDelCierre({ ultimoCierre: null, ahora: MANANA, ultimaCorrida: null })).toEqual({ estado: 'pendiente', mensaje: 'El cierre nocturno aún no ha corrido. La primera vez corre a la 1:00 a. m.' });
  });
});
