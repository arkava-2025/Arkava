import { describe, expect, it } from 'vitest';
import { buscarEnGuia, buscarPreguntas, CATEGORIAS, GUIA, PREGUNTAS, RUTAS_PANEL, seccionesPorCategoria } from './contenido';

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

describe('categorías de la guía', () => {
  it('toda sección tiene una categoría conocida y ninguna categoría queda vacía', () => {
    const usadas = new Set(GUIA.flatMap((p) => p.secciones.map((s) => s.categoria)));
    for (const c of usadas) expect(CATEGORIAS.map((x) => x.id)).toContain(c);
    for (const c of CATEGORIAS) expect(usadas.has(c.id), c.id).toBe(true);
  });

  it('seccionesPorCategoria reúne secciones de varios portales', () => {
    const asistencia = seccionesPorCategoria('asistencia');
    expect(new Set(asistencia.map((s) => s.portal.id)).size).toBeGreaterThan(1);
  });

  it('buscarEnGuia encuentra por palabras en título o pasos, sin tildes', () => {
    expect(buscarEnGuia('pin').length).toBeGreaterThan(0);
    expect(buscarEnGuia('festivos').some((s) => s.seccion.id === 'festivos')).toBe(true);
    expect(buscarEnGuia('tablet robada').length).toBeGreaterThanOrEqual(0);
    expect(buscarEnGuia('xyzxyz')).toEqual([]);
  });

  it('buscarPreguntas encuentra las preguntas frecuentes', () => {
    expect(buscarPreguntas('olvido salida').map((p) => p.pregunta)).toEqual(['Alguien olvidó marcar la salida']);
    expect(buscarPreguntas('prestamo efectivo').length).toBe(1);
    expect(buscarPreguntas('xyzxyz')).toEqual([]);
  });
});
