import { describe, expect, it } from 'vitest';
import { agruparPorObra, type AsignadoDia, type ObraAsistencia } from './por-obra';

const obra = (id: string, nombre: string): ObraAsistencia => ({ id, nombre, hora_entrada: '07:00', corte_puntos_min: 10, corte_tarde_min: 20, corte_grave_min: 30 });
const A = obra('a', 'Edificio Norte');
const B = obra('b', 'Casa Envigado');
const asignado = (empleado_id: string, nombre: string, o: ObraAsistencia, permiso: string | null = null): AsignadoDia => ({ empleado_id, nombre, obra: o, permiso });
const marca = (empleado_id: string, proyecto_id: string, estado = 'valida') => ({ id: `${empleado_id}-${proyecto_id}`, empleado_id, nombre: empleado_id, proyecto_id, tipo: 'entrada' as const, hora: '2027-02-02T12:00:00Z', estado });

describe('agruparPorObra', () => {
  it('una sección por obra con asignados, aunque nadie haya marcado; ordenadas por nombre', () => {
    const g = agruparPorObra([marca('e1', 'a')], [asignado('e1', 'Ana', A), asignado('e2', 'Beto', B)]);
    expect(g.map((x) => [x.obra.nombre, x.marcaron, x.total])).toEqual([
      ['Casa Envigado', 0, 1],
      ['Edificio Norte', 1, 1],
    ]);
  });

  it('los que no marcaron van debajo de su obra; con permiso aparte y sin contar como falta', () => {
    const g = agruparPorObra([marca('e1', 'a')], [asignado('e1', 'Ana', A), asignado('e3', 'Zoe', A), asignado('e2', 'Carlos', A, 'Cita médica')]);
    expect(g[0].noMarcaron).toEqual([{ empleado_id: 'e3', nombre: 'Zoe' }]);
    expect(g[0].conPermiso).toEqual([{ empleado_id: 'e2', nombre: 'Carlos', motivo: 'Cita médica' }]);
  });

  it('una marcación rechazada no cuenta; quien marcó en otra obra no sale como faltante', () => {
    const g = agruparPorObra([marca('e1', 'a', 'rechazada'), marca('e2', 'b')], [asignado('e1', 'Ana', A), asignado('e2', 'Beto', A)], [B]);
    const norte = g.find((x) => x.obra.id === 'a')!;
    expect(norte.noMarcaron.map((x) => x.nombre)).toEqual(['Ana']);
    expect(g.find((x) => x.obra.id === 'b')?.marcaron).toBe(1);
  });
});

describe('agruparPorObra — totales', () => {
  it('quien marcó sin estar en la lista de asignados igual cuenta en el total', () => {
    const g = agruparPorObra([marca('e1', 'a'), marca('e9', 'a')], [asignado('e1', 'Ana', A), asignado('e2', 'Beto', A)]);
    expect([g[0].marcaron, g[0].total, g[0].noMarcaron.length]).toEqual([2, 3, 1]);
  });
});
