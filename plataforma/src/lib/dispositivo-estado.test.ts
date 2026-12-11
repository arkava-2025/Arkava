import { describe, expect, it } from 'vitest';
import { estadoTablet } from './dispositivo-estado';

const AHORA = new Date('2027-02-10T13:00:00Z');

describe('estadoTablet', () => {
  it('desactivada gana sobre todo', () => {
    expect(estadoTablet({ activo: false, emparejada: true, codigo_expira_en: null }, AHORA)).toBe('desactivada');
  });

  it('emparejada, con código vigente o pendiente', () => {
    expect(estadoTablet({ activo: true, emparejada: true, codigo_expira_en: null }, AHORA)).toBe('emparejada');
    expect(estadoTablet({ activo: true, emparejada: false, codigo_expira_en: '2027-02-10T13:10:00Z' }, AHORA)).toBe('codigo_vigente');
    expect(estadoTablet({ activo: true, emparejada: false, codigo_expira_en: '2027-02-10T12:50:00Z' }, AHORA)).toBe('sin_emparejar');
    expect(estadoTablet({ activo: true, emparejada: false, codigo_expira_en: null }, AHORA)).toBe('sin_emparejar');
  });
});
