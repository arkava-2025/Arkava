import { describe, expect, it } from 'vitest';
import { festivosColombia, pascua } from './festivos';

describe('pascua', () => {
  it('calcula el domingo de Pascua', () => {
    expect(pascua(2026)).toBe('2026-04-05');
    expect(pascua(2027)).toBe('2027-03-28');
    expect(pascua(2025)).toBe('2025-04-20');
  });
});

describe('festivosColombia', () => {
  it('2026 son exactamente los 18 festivos oficiales', () => {
    expect(festivosColombia(2026).map((f) => f.fecha)).toEqual([
      '2026-01-01', '2026-01-12', '2026-03-23', '2026-04-02', '2026-04-03', '2026-05-01',
      '2026-05-18', '2026-06-08', '2026-06-15', '2026-06-29', '2026-07-20', '2026-08-07',
      '2026-08-17', '2026-10-12', '2026-11-02', '2026-11-16', '2026-12-08', '2026-12-25',
    ]);
  });

  it('2027 tiene 18 y los trasladables caen en lunes', () => {
    const lista = festivosColombia(2027);
    expect(lista).toHaveLength(18);
    const trasladables = ['Reyes Magos', 'San José', 'San Pedro y San Pablo', 'Asunción de la Virgen', 'Día de la Raza',
      'Todos los Santos', 'Independencia de Cartagena', 'Ascensión del Señor', 'Corpus Christi', 'Sagrado Corazón'];
    for (const f of lista.filter((x) => trasladables.includes(x.nombre))) {
      expect(new Date(`${f.fecha}T12:00:00Z`).getUTCDay()).toBe(1);
    }
    expect(lista.find((f) => f.nombre === 'Viernes Santo')?.fecha).toBe('2027-03-26');
  });
});
