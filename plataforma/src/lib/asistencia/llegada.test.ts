import { describe, expect, it } from 'vitest';
import { clasificarLlegada, horaBogota } from './llegada';

const OBRA = { hora_entrada: '07:00', corte_puntos_min: 10, corte_tarde_min: 20, corte_grave_min: 30 };

describe('clasificarLlegada', () => {
  it('aplica los cortes de la obra (los límites incluidos)', () => {
    expect(clasificarLlegada('06:40', OBRA)).toBe('a_tiempo_con_puntos');
    expect(clasificarLlegada('07:10', OBRA)).toBe('a_tiempo_con_puntos');
    expect(clasificarLlegada('07:11', OBRA)).toBe('a_tiempo');
    expect(clasificarLlegada('07:20', OBRA)).toBe('a_tiempo');
    expect(clasificarLlegada('07:21', OBRA)).toBe('tarde');
    expect(clasificarLlegada('07:30', OBRA)).toBe('tarde');
    expect(clasificarLlegada('07:31', OBRA)).toBe('tarde_grave');
  });

  it('usa la hora de entrada de cada obra', () => {
    expect(clasificarLlegada('06:45', { ...OBRA, hora_entrada: '06:30' })).toBe('a_tiempo');
  });
});

describe('horaBogota', () => {
  it('convierte a la hora de Bogotá', () => {
    expect(horaBogota('2027-02-01T12:05:00Z')).toBe('07:05');
    expect(horaBogota('2027-02-02T04:30:00Z')).toBe('23:30');
  });
});
