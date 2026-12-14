import { describe, expect, it } from 'vitest';
import { validarPermiso } from './permisos';

const UUID = '3f2b1c4d-5e6f-4a7b-8c9d-0e1f2a3b4c5d';
const fd = (c: Record<string, string>) => {
  const f = new FormData();
  for (const [k, v] of Object.entries(c)) f.append(k, v);
  return f;
};

describe('validarPermiso', () => {
  it('permiso de días con rango', () => {
    const r = validarPermiso(fd({ empleado_id: UUID, tipo: 'dias', fecha_inicio: '2027-02-02', fecha_fin: '2027-02-04', motivo: 'Cita médica' }));
    expect(r.ok && r.datos).toMatchObject({ tipo: 'dias', fecha_inicio: '2027-02-02', fecha_fin: '2027-02-04', hora: null, remunerado: false });
  });

  it('salida temprana o llegada tarde: un solo día con hora', () => {
    const r = validarPermiso(fd({ empleado_id: UUID, tipo: 'salida_temprana', fecha_inicio: '2027-02-02', hora: '15:00', motivo: 'Diligencia', remunerado: 'on' }));
    expect(r.ok && r.datos).toMatchObject({ fecha_fin: '2027-02-02', hora: '15:00', remunerado: true });
    expect(validarPermiso(fd({ empleado_id: UUID, tipo: 'salida_temprana', fecha_inicio: '2027-02-02', motivo: 'x' })).ok).toBe(false);
  });

  it('rechaza fin antes del inicio, sin motivo o tipo inválido', () => {
    expect(validarPermiso(fd({ empleado_id: UUID, tipo: 'dias', fecha_inicio: '2027-02-04', fecha_fin: '2027-02-02', motivo: 'x' })).ok).toBe(false);
    expect(validarPermiso(fd({ empleado_id: UUID, tipo: 'dias', fecha_inicio: '2027-02-02', motivo: ' ' })).ok).toBe(false);
    expect(validarPermiso(fd({ empleado_id: UUID, tipo: 'vacaciones', fecha_inicio: '2027-02-02', motivo: 'x' })).ok).toBe(false);
  });
});
