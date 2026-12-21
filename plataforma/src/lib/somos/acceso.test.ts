import { describe, expect, it } from 'vitest';
import { destinoSomos } from './acceso';

describe('destinoSomos', () => {
  it('sin sesión válida → login; con empleado creado puede seguir', () => {
    expect(destinoSomos(null)).toBe('/login');
    expect(destinoSomos({ id: 'e1' })).toBeNull();
  });
});