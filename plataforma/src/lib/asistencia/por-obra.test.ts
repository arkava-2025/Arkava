import { describe, expect, it } from 'vitest';
import { asistenciaDelDia, type ObraAsistencia } from './por-obra';

const obra = (id: string, nombre: string): ObraAsistencia => ({ id, nombre, hora_entrada: '07:00', corte_puntos_min: 10, corte_tarde_min: 20, corte_grave_min: 30 });
const A = obra('a', 'Edificio Norte');
const B = obra('b', 'Casa Envigado');
const marca = (empleado_id: string, proyecto_id: string, estado = 'valida') => ({ id: `${empleado_id}-${proyecto_id}`, empleado_id, proyecto_id, estado });
const esperado = (empleado_id: string, nombre: string, permiso: string | null = null) => ({ empleado_id, nombre, obra: 'Edificio Norte', permiso });

describe('asistenciaDelDia', () => {
  it('cada obra con quienes llegaron a ella; sin obras vacías', () => {
    const d = asistenciaDelDia([marca('e1', 'a'), marca('e2', 'a'), marca('e3', 'b')], [A, B, obra('c', 'Local Sabaneta')], []);
    expect(d.obras.map((g) => [g.obra.nombre, g.llegaron])).toEqual([
      ['Casa Envigado', 1],
      ['Edificio Norte', 2],
    ]);
  });

  it('no asistieron: los asignados que no marcaron en ninguna obra, con su obra; con permiso aparte', () => {
    const d = asistenciaDelDia([marca('e1', 'b')], [A, B], [esperado('e1', 'Ana'), esperado('e3', 'Zoe'), esperado('e2', 'Carlos', 'Cita médica')]);
    expect(d.noAsistieron).toEqual([{ empleado_id: 'e3', nombre: 'Zoe', obra: 'Edificio Norte' }]);
    expect(d.conPermiso).toEqual([{ empleado_id: 'e2', nombre: 'Carlos', motivo: 'Cita médica' }]);
  });

  it('una marcación rechazada no cuenta como asistencia', () => {
    const d = asistenciaDelDia([marca('e1', 'a', 'rechazada')], [A], [esperado('e1', 'Ana')]);
    expect(d.noAsistieron.map((x) => x.nombre)).toEqual(['Ana']);
    expect(d.obras[0].llegaron).toBe(0);
  });
});
