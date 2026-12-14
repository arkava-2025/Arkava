import { describe, expect, it } from 'vitest';
import { saludDelCierre } from './salud-cierre';

// 2027-02-10 08:00 en Bogotá.
const MANANA = new Date('2027-02-10T13:00:00Z');

describe('saludDelCierre', () => {
  it('cerró ayer y sin errores: bien', () => {
    expect(saludDelCierre({ primeraMarcacion: '2027-02-01', ultimoCierre: '2027-02-09', ahora: MANANA, ultimaCorrida: { en: '2027-02-10T06:01:00Z', errores: {} } })).toEqual({ estado: 'ok' });
  });

  it('después de las 2 a. m. sin haber cerrado ayer: atrasado', () => {
    expect(saludDelCierre({ primeraMarcacion: '2027-02-01', ultimoCierre: '2027-02-07', ahora: MANANA, ultimaCorrida: null })).toEqual({
      estado: 'atrasado',
      mensaje: 'El cierre nocturno no corre desde el 7 feb 2027: los puntos, novedades y alertas de los días siguientes no se han calculado.',
    });
  });

  it('antes de las 2 a. m. todavía no se espera el cierre de ayer', () => {
    expect(saludDelCierre({ primeraMarcacion: '2027-02-01', ultimoCierre: '2027-02-08', ahora: new Date('2027-02-10T06:30:00Z'), ultimaCorrida: null }).estado).toBe('ok');
  });

  it('la última corrida (de las últimas 26 horas) trae errores: dice en qué pasos', () => {
    expect(
      saludDelCierre({ primeraMarcacion: '2027-02-01', ultimoCierre: '2027-02-09', ahora: MANANA, ultimaCorrida: { en: '2027-02-10T06:01:00Z', errores: { alertas: 'timeout', fotos: 'x' } } }),
    ).toEqual({ estado: 'con_errores', mensaje: 'El cierre de anoche tuvo errores en: alertas, fotos. Los demás pasos sí corrieron; se reintenta esta noche.' });
    expect(saludDelCierre({ primeraMarcacion: '2027-02-01', ultimoCierre: '2027-02-09', ahora: MANANA, ultimaCorrida: { en: '2027-02-08T06:01:00Z', errores: { alertas: 'x' } } }).estado).toBe('ok');
  });

  it('nunca ha cerrado: pendiente si el sistema es nuevo; atrasado o con errores si ya debió correr', () => {
    expect(saludDelCierre({ primeraMarcacion: null, ultimoCierre: null, ahora: MANANA, ultimaCorrida: null })).toEqual({
      estado: 'pendiente',
      mensaje: 'El cierre nocturno aún no ha corrido. La primera vez corre a la 1:00 a. m.',
    });
    expect(saludDelCierre({ primeraMarcacion: '2027-02-09', ultimoCierre: null, ahora: MANANA, ultimaCorrida: null }).estado).toBe('pendiente');
    expect(saludDelCierre({ primeraMarcacion: '2027-02-05', ultimoCierre: null, ahora: MANANA, ultimaCorrida: null })).toEqual({
      estado: 'atrasado',
      mensaje: 'Hay marcaciones desde el 5 feb 2027 y el cierre nocturno nunca ha cerrado un día: revisa la tarea programada (CRON_SECRET) en Vercel.',
    });
    expect(
      saludDelCierre({ primeraMarcacion: '2027-02-09', ultimoCierre: null, ahora: MANANA, ultimaCorrida: { en: '2027-02-10T06:01:00Z', errores: { jornadas: 'x' } } }).estado,
    ).toBe('con_errores');
  });
});
