import { describe, expect, it } from 'vitest';
import { lunesDe, tableroSemana, type DatosSemana } from './semana';

const OBRA = { nombre: 'Edificio Norte', hora_entrada: '07:00', corte_puntos_min: 10, corte_tarde_min: 20, corte_grave_min: 30 };
// Semana del lunes 1 al domingo 7 de febrero de 2027; hoy es jueves 4.
const DIAS = ['2027-02-01', '2027-02-02', '2027-02-03', '2027-02-04', '2027-02-05', '2027-02-06', '2027-02-07'];
const m = (fecha: string, tipo: 'entrada' | 'salida', hhmm: string, estado = 'valida') => {
  const [h, mi] = hhmm.split(':').map(Number);
  return { empleado_id: 'e1', proyecto_id: 'p1', fecha, tipo, hora: new Date(Date.parse(`${fecha}T00:00:00Z`) + ((h + 5) * 60 + mi) * 60_000).toISOString(), estado };
};
const datos = (c: Partial<DatosSemana> = {}): DatosSemana => ({
  dias: DIAS,
  hoy: '2027-02-04',
  empleados: [{ id: 'e1', nombre: 'Ana Ruiz', fecha_ingreso: null, fecha_retiro: null }],
  marcaciones: [],
  obras: { p1: OBRA },
  permisos: [],
  festivos: [],
  ...c,
});

describe('lunesDe', () => {
  it('el lunes de la semana de cualquier fecha', () => {
    expect(lunesDe('2027-02-04')).toBe('2027-02-01');
    expect(lunesDe('2027-02-07')).toBe('2027-02-01');
    expect(lunesDe('2027-02-01')).toBe('2027-02-01');
  });
});

describe('tableroSemana', () => {
  it('estado de cada día y totales de la semana', () => {
    const t = tableroSemana(
      datos({
        marcaciones: [m('2027-02-01', 'entrada', '06:55'), m('2027-02-01', 'salida', '16:40'), m('2027-02-02', 'entrada', '07:25'), m('2027-02-02', 'salida', '16:35'), m('2027-02-04', 'entrada', '07:45')],
        permisos: [{ empleado_id: 'e1', tipo: 'dias', fecha_inicio: '2027-02-03', fecha_fin: '2027-02-03' }],
      }),
    );
    expect(t[0].celdas.map((c) => [c.fecha.slice(8), c.estado, c.entrada ?? null, c.sinSalida])).toEqual([
      ['01', 'a_tiempo', '06:55', false],
      ['02', 'tarde', '07:25', false],
      ['03', 'permiso', null, false],
      ['04', 'muy_tarde', '07:45', false],
      ['05', 'futuro', null, false],
      ['06', 'futuro', null, false],
      ['07', 'futuro', null, false],
    ]);
    expect(t[0].resumen).toEqual({ trabajados: 3, tardes: 2, ausencias: 0 });
  });

  it('ausente en día laboral pasado; domingo o festivo sin venir es opcional; sin salida desde el día siguiente', () => {
    const t = tableroSemana(
      datos({ hoy: '2027-02-08', festivos: ['2027-02-02'], marcaciones: [m('2027-02-03', 'entrada', '06:58'), m('2027-02-05', 'entrada', '07:00', 'en_revision')] }),
    );
    expect(t[0].celdas.map((c) => [c.estado, c.sinSalida])).toEqual([
      ['ausente', false],
      ['opcional', false],
      ['a_tiempo', true],
      ['ausente', false],
      ['revision', false],
      ['ausente', false],
      ['opcional', false],
    ]);
    expect(t[0].resumen).toEqual({ trabajados: 2, tardes: 0, ausencias: 3 });
  });

  it('hoy sin marcar todavía no es ausencia; fuera de su vinculación no cuenta', () => {
    const t = tableroSemana(datos({ empleados: [{ id: 'e1', nombre: 'Ana Ruiz', fecha_ingreso: '2027-02-03', fecha_retiro: null }] }));
    expect(t[0].celdas.slice(0, 4).map((c) => c.estado)).toEqual(['no_vinculado', 'no_vinculado', 'ausente', 'pendiente']);
  });

  it('la celda dice en qué obra marcó', () => {
    const t = tableroSemana(datos({ marcaciones: [m('2027-02-01', 'entrada', '06:55')] }));
    expect(t[0].celdas[0].obra).toBe('Edificio Norte');
  });
});
