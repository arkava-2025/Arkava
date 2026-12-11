import { describe, expect, it } from 'vitest';
import { armarJornadas } from './jornadas';

const CORTES = { hora_entrada: '07:00', corte_puntos_min: 10, corte_tarde_min: 20, corte_grave_min: 30 };
const m = (empleado_id: string, tipo: 'entrada' | 'salida', hora: string, estado = 'valida', nombre = empleado_id) => ({
  id: `${empleado_id}-${tipo}-${hora}`,
  empleado_id,
  nombre,
  tipo,
  hora,
  estado,
});

describe('armarJornadas', () => {
  it('entrada, salida, horas y estado de llegada', () => {
    const [j] = armarJornadas([m('a', 'entrada', '2027-02-01T11:58:00Z'), m('a', 'salida', '2027-02-01T21:30:00Z')], CORTES);
    expect(j).toMatchObject({ empleado_id: 'a', llegada: 'a_tiempo_con_puntos', horas: 9.53, sinSalida: false, enRevision: false });
  });

  it('sin salida y en revisión se marcan', () => {
    const [j] = armarJornadas([m('a', 'entrada', '2027-02-01T12:25:00Z', 'en_revision')], CORTES);
    expect(j).toMatchObject({ llegada: 'tarde', sinSalida: true, enRevision: true, horas: null });
  });

  it('ignora las rechazadas y ordena por nombre', () => {
    const lista = armarJornadas(
      [m('b', 'entrada', '2027-02-01T12:00:00Z', 'valida', 'Zoe'), m('a', 'entrada', '2027-02-01T12:00:00Z', 'rechazada', 'Ana')],
      CORTES,
    );
    expect(lista.map((j) => j.nombre)).toEqual(['Zoe']);
  });
});
