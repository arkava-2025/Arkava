import { describe, expect, it } from 'vitest';
import { destinoSomos } from './acceso';

describe('destinoSomos', () => {
  const e = { pin_temporal: false };
  it('sin sesión válida → login; con PIN temporal → /pin salvo en la pantalla del PIN', () => {
    expect(destinoSomos(null, { permitirTemporal: false })).toBe('/login');
    expect(destinoSomos({ pin_temporal: true }, { permitirTemporal: false })).toBe('/pin');
    expect(destinoSomos({ pin_temporal: true }, { permitirTemporal: true })).toBeNull();
    expect(destinoSomos(e, { permitirTemporal: false })).toBeNull();
  });
});
