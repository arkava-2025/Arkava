import { describe, expect, it } from 'vitest';
import { destinoSomos } from './acceso';

describe('destinoSomos', () => {
  it('sin sesión válida → login; con el PIN inicial puede seguir (cambiarlo es opcional)', () => {
    expect(destinoSomos(null)).toBe('/login');
    expect(destinoSomos({ pin_temporal: true })).toBeNull();
    expect(destinoSomos({ pin_temporal: false })).toBeNull();
  });
});
