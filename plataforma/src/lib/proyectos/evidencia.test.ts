import { describe, expect, it } from 'vitest';
import { armarEvidencia, type ReporteConFotos } from './evidencia';

const r = (id: string, fecha: string, extra: Partial<ReporteConFotos> = {}): ReporteConFotos => ({
  tipo: 'avance',
  id,
  fecha,
  creado_en: `${fecha}T15:00:00Z`,
  titulo: 'Estuco',
  detalle: '20 m²',
  estado: 'reportado',
  actividad_id: 'estuco',
  reportante_id: 'carlos',
  reportante: 'Carlos Restrepo',
  fotos: [`${id}/1.jpg`],
  ...extra,
});

const reportes = [
  r('a', '2027-03-01', { fotos: ['a/1.jpg', 'a/2.jpg'] }),
  r('b', '2027-03-03', { titulo: 'Pintura', actividad_id: 'pintura', reportante_id: 'ana', reportante: 'Ana Gómez' }),
  r('c', '2027-03-03', { creado_en: '2027-03-03T20:00:00Z', tipo: 'novedad', titulo: 'Material', actividad_id: null, estado: 'abierta' }),
  r('d', '2027-03-02', { fotos: [] }),
];

describe('armarEvidencia', () => {
  it('agrupa por día, lo más reciente primero, y numera las fotos de cada reporte', () => {
    const e = armarEvidencia(reportes);
    expect(e.dias.map((d) => [d.fecha, d.fotos.map((f) => f.ruta)])).toEqual([
      ['2027-03-03', ['c/1.jpg', 'b/1.jpg']],
      ['2027-03-01', ['a/1.jpg', 'a/2.jpg']],
    ]);
    expect(e.dias[1].fotos.map((f) => f.n)).toEqual([1, 2]);
    expect([e.totalFotos, e.reportes]).toEqual([4, 3]);
  });

  it('los reportes sin fotos no aparecen ni en los filtros', () => {
    const e = armarEvidencia([r('d', '2027-03-02', { fotos: [], actividad_id: 'drywall', titulo: 'Drywall' })]);
    expect([e.dias, e.actividades]).toEqual([[], []]);
  });

  it('filtra por tipo, actividad y persona, y las opciones no dependen del filtro', () => {
    expect(armarEvidencia(reportes, { tipo: 'novedad' }).dias.flatMap((d) => d.fotos.map((f) => f.reporte.id))).toEqual(['c']);
    expect(armarEvidencia(reportes, { actividad: 'estuco' }).reportes).toBe(1);
    const ana = armarEvidencia(reportes, { persona: 'ana' });
    expect(ana.dias.flatMap((d) => d.fotos.map((f) => f.reporte.id))).toEqual(['b']);
    expect(ana.actividades).toEqual([
      { id: 'estuco', nombre: 'Estuco' },
      { id: 'pintura', nombre: 'Pintura' },
    ]);
    expect(ana.personas.map((p) => p.nombre)).toEqual(['Ana Gómez', 'Carlos Restrepo']);
  });
});
