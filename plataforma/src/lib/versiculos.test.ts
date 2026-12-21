import { describe, expect, it } from 'vitest';
import { VERSICULOS, versiculoDelDia } from './versiculos';

const sumarDias = (fecha: string, n: number) => new Date(Date.parse(`${fecha}T00:00:00Z`) + n * 86_400_000).toISOString().slice(0, 10);

describe('versículo del día', () => {
  it('el mismo día da siempre el mismo versículo', () => {
    expect(versiculoDelDia('2027-03-15')).toBe(versiculoDelDia('2027-03-15'));
  });

  it('cambia cada día y no repite tema dos días seguidos', () => {
    for (let i = 0; i < VERSICULOS.length; i++) {
      const hoy = versiculoDelDia(sumarDias('2027-01-01', i));
      const manana = versiculoDelDia(sumarDias('2027-01-01', i + 1));
      expect(manana).not.toBe(hoy);
    }
    const temas = Array.from({ length: VERSICULOS.length * 2 }, (_, i) => versiculoDelDia(sumarDias('2027-01-01', i)).tema);
    temas.slice(1).forEach((t, i) => expect(t).not.toBe(temas[i]));
  });

  it('recorre todos los versículos antes de repetir', () => {
    const vistos = new Set(Array.from({ length: VERSICULOS.length }, (_, i) => versiculoDelDia(sumarDias('2027-01-01', i)).cita));
    expect(vistos.size).toBe(VERSICULOS.length);
  });

  it('cada versículo tiene texto, cita y mensaje', () => {
    for (const v of VERSICULOS) {
      expect(v.texto.length).toBeGreaterThan(10);
      expect(v.cita).toMatch(/\d+:\d+/);
      expect(v.mensaje.length).toBeGreaterThan(10);
    }
  });
});
