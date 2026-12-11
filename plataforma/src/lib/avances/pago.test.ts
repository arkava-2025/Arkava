import { describe, expect, it } from 'vitest';
import { montoAPagar } from './pago';

describe('montoAPagar', () => {
  it('medido × valor unitario guardado en el avance', () => {
    expect(montoAPagar({ estado: 'medido', cantidad_medida: 40, valor_unitario: 5000 })).toBe(200000);
    expect(montoAPagar({ estado: 'con_diferencia', cantidad_medida: 34, valor_unitario: 5000 })).toBe(170000);
  });

  it('nada si está rechazado, sin medir o sin valor guardado', () => {
    expect(montoAPagar({ estado: 'rechazado', cantidad_medida: 40, valor_unitario: 5000 })).toBeNull();
    expect(montoAPagar({ estado: 'reportado', cantidad_medida: null, valor_unitario: 5000 })).toBeNull();
    expect(montoAPagar({ estado: 'medido', cantidad_medida: 40, valor_unitario: null })).toBeNull();
  });
});
