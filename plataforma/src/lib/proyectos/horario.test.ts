import { describe, expect, it } from 'vitest';
import { describirCortes, sumarMinutos } from './horario';

describe('horario', () => {
  it('suma minutos a una hora', () => {
    expect(sumarMinutos('07:00', 10)).toBe('7:10');
    expect(sumarMinutos('06:45', 30)).toBe('7:15');
  });

  it('describe los cortes con las horas reales', () => {
    expect(describirCortes({ hora_entrada: '07:00', corte_puntos_min: 10, corte_tarde_min: 20, corte_grave_min: 30 })).toBe(
      'Hasta las 7:10 suma puntos · desde las 7:20 resta por minuto · después de las 7:30 hay llamado de atención',
    );
  });
});
