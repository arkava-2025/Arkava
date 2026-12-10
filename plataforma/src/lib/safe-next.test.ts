import { describe, expect, it } from 'vitest';
import { safeNext } from '@/lib/safe-next';

describe('safeNext', () => {
  it('deja pasar rutas internas con su query', () => {
    expect(safeNext('/proyectos')).toBe('/proyectos');
    expect(safeNext('/proyectos/CD-2026-003?tab=fotos')).toBe('/proyectos/CD-2026-003?tab=fotos');
  });

  it('manda al inicio lo que no es una ruta', () => {
    expect(safeNext(null)).toBe('/');
    expect(safeNext('')).toBe('/');
    expect(safeNext('proyectos')).toBe('/');
    expect(safeNext('https://evil.com')).toBe('/');
  });

  it('rechaza los trucos que el navegador convierte en otro dominio', () => {
    expect(safeNext('//evil.com')).toBe('/');
    expect(safeNext('/\\evil.com')).toBe('/');
    expect(safeNext('/\\/evil.com')).toBe('/');
    expect(safeNext('/\t/evil.com')).toBe('/');
    expect(safeNext('/\n/evil.com')).toBe('/');
  });
});
