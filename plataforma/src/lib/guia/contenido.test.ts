import { describe, expect, it } from 'vitest';
import { GUIA, PREGUNTAS, RUTAS_PANEL } from './contenido';

describe('guía de los portales', () => {
  it('cubre los tres portales', () => {
    expect(GUIA.map((p) => p.id)).toEqual(['admin', 'obra', 'somos']);
  });

  it('toda sección tiene pasos y las próximas dicen en qué fase llegan', () => {
    for (const portal of GUIA) {
      for (const s of portal.secciones) {
        expect(s.pasos.length, `${portal.id}/${s.id}`).toBeGreaterThan(0);
        if (s.estado === 'proximamente') expect(s.fase, `${portal.id}/${s.id}`).toBeTruthy();
      }
    }
  });

  it('los enlaces de secciones disponibles apuntan a pantallas que existen', () => {
    for (const portal of GUIA) {
      for (const s of portal.secciones.filter((x) => x.estado === 'disponible')) {
        for (const e of s.enlaces ?? []) expect(RUTAS_PANEL, `${portal.id}/${s.id}`).toContain(e.ruta);
      }
    }
  });

  it('ids de sección únicos (se usan como anclas)', () => {
    const ids = GUIA.flatMap((p) => p.secciones.map((s) => `${p.id}-${s.id}`));
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('hay preguntas frecuentes con respuesta', () => {
    expect(PREGUNTAS.length).toBeGreaterThanOrEqual(5);
    for (const p of PREGUNTAS) expect(p.respuesta.length).toBeGreaterThan(20);
  });
});
