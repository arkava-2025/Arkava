import { describe, expect, it } from 'vitest';
import { equipoEnFecha, vigenteEn } from './equipo';

const a = (desde: string, hasta: string | null, rol: 'trabajador' | 'encargado' = 'trabajador', nombre = 'X') => ({
  desde,
  hasta,
  rol,
  nombre,
});

describe('vigenteEn', () => {
  it('incluye el primer y el último día; sin hasta es abierta', () => {
    expect(vigenteEn(a('2026-12-01', null), '2026-12-10')).toBe(true);
    expect(vigenteEn(a('2026-12-01', '2026-12-10'), '2026-12-10')).toBe(true);
    expect(vigenteEn(a('2026-12-01', '2026-12-09'), '2026-12-10')).toBe(false);
    expect(vigenteEn(a('2026-12-11', null), '2026-12-10')).toBe(false);
  });
});

describe('equipoEnFecha', () => {
  it('solo vigentes, encargado primero y luego por nombre', () => {
    const lista = [a('2026-12-01', null, 'trabajador', 'Zoe'), a('2026-12-01', null, 'encargado', 'Mario'),
      a('2026-12-01', '2026-12-05', 'trabajador', 'Ana'), a('2026-12-01', null, 'trabajador', 'Beto')];
    expect(equipoEnFecha(lista, '2026-12-10').map((x) => x.nombre)).toEqual(['Mario', 'Beto', 'Zoe']);
  });
});
