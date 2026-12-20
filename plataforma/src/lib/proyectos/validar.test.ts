import { describe, expect, it } from 'vitest';
import {
  validarActividad,
  validarAsignacion,
  validarHorarioProyecto,
  validarObraDeEmpleado,
  validarProyecto,
  validarProyectoActividad,
  validarValoresActividad,
} from './validar';

const fd = (campos: Record<string, string>) => {
  const f = new FormData();
  for (const [k, v] of Object.entries(campos)) f.append(k, v);
  return f;
};

const UUID = '3f2b1c4d-5e6f-4a7b-8c9d-0e1f2a3b4c5d';
const HORARIO = { hora_entrada: '07:00', hora_salida: '16:30', hora_salida_sabado: '12:00', corte_puntos_min: '10', corte_tarde_min: '20', corte_grave_min: '30' };

describe('validarProyecto', () => {
  it('exige nombre y fechas coherentes', () => {
    expect(validarProyecto(fd({ nombre: '', tipo: 'residencial', estado: 'activo' })).ok).toBe(false);
    expect(
      validarProyecto(fd({ nombre: 'Apto 901', tipo: 'residencial', estado: 'activo', fecha_inicio: '2026-12-10', fecha_fin_estimada: '2026-12-01' })).ok,
    ).toBe(false);
    const r = validarProyecto(fd({ nombre: ' Apto 901 ', tipo: 'residencial', estado: 'activo' }));
    expect(r.ok && r.datos.nombre).toBe('Apto 901');
  });
});

describe('validarHorarioProyecto', () => {
  it('acepta el horario estándar', () => {
    const r = validarHorarioProyecto(fd(HORARIO));
    expect(r.ok && r.datos).toEqual({
      hora_entrada: '07:00',
      hora_salida: '16:30',
      hora_salida_sabado: '12:00',
      corte_puntos_min: 10,
      corte_tarde_min: 20,
      corte_grave_min: 30,
    });
  });

  it('rechaza cortes en desorden y salida antes de la entrada', () => {
    expect(validarHorarioProyecto(fd({ ...HORARIO, corte_tarde_min: '10' })).ok).toBe(false);
    expect(validarHorarioProyecto(fd({ ...HORARIO, corte_grave_min: '15' })).ok).toBe(false);
    expect(validarHorarioProyecto(fd({ ...HORARIO, hora_salida: '06:30' })).ok).toBe(false);
    expect(validarHorarioProyecto(fd({ ...HORARIO, hora_salida_sabado: '06:30' })).ok).toBe(false);
  });
});

describe('validarActividad', () => {
  it('exige nombre y unidad válida', () => {
    expect(validarActividad(fd({ nombre: 'Pintura de muros', unidad: 'm2' })).ok).toBe(true);
    expect(validarActividad(fd({ nombre: 'Pintura', unidad: 'km' })).ok).toBe(false);
  });
});

describe('validarProyectoActividad', () => {
  it('valor unitario en pesos; vacío = por definir', () => {
    const r = validarProyectoActividad(fd({ actividad_id: UUID, valor_unitario: '1.500', cantidad_meta: '320' }));
    expect(r.ok && r.datos).toMatchObject({ valor_unitario: 1500, cantidad_meta: 320 });
    const sinValor = validarProyectoActividad(fd({ actividad_id: UUID }));
    expect(sinValor.ok && sinValor.datos.valor_unitario).toBeNull();
  });

  it('rechaza texto en el valor y actividad inválida', () => {
    expect(validarProyectoActividad(fd({ actividad_id: UUID, valor_unitario: 'abc' })).ok).toBe(false);
    expect(validarProyectoActividad(fd({ actividad_id: 'x' })).ok).toBe(false);
  });
});

describe('validarAsignacion', () => {
  it('exige empleado, fecha válida y rol', () => {
    expect(validarAsignacion(fd({ empleado_id: UUID, desde: '2026-12-15', rol: 'trabajador' }), '2026-12-10').ok).toBe(true);
    expect(validarAsignacion(fd({ empleado_id: UUID, desde: '2026-02-31', rol: 'trabajador' }), '2026-12-10').ok).toBe(false);
    expect(validarAsignacion(fd({ empleado_id: UUID, desde: '2026-12-15', rol: 'jefe' }), '2026-12-10').ok).toBe(false);
  });
});

describe('validarObraDeEmpleado', () => {
  it('exige obra; sin fecha ni rol: hoy y trabajador', () => {
    expect(validarObraDeEmpleado(fd({ proyecto_id: UUID }), '2026-12-10')).toEqual({ ok: true, datos: { proyecto_id: UUID, desde: '2026-12-10', rol: 'trabajador' } });
    expect(validarObraDeEmpleado(fd({}), '2026-12-10').ok).toBe(false);
    expect(validarObraDeEmpleado(fd({ proyecto_id: UUID, desde_obra: '2026-02-31' }), '2026-12-10').ok).toBe(false);
  });

  it('al crear el empleado la obra es opcional', () => {
    expect(validarObraDeEmpleado(fd({ desde_obra: '2026-12-10' }), '2026-12-10', true)).toEqual({ ok: true, datos: null });
    expect(validarObraDeEmpleado(fd({ proyecto_id: 'x' }), '2026-12-10', true).ok).toBe(false);
  });
});

describe('validarValoresActividad', () => {
  it('valida meta y valor sin pedir la actividad', () => {
    const r = validarValoresActividad(fd({ cantidad_meta: '40,5', valor_unitario: '5.000' }));
    expect(r.ok && r.datos).toEqual({ descripcion: null, cantidad_meta: 40.5, valor_unitario: 5000 });
    expect(validarValoresActividad(fd({ cantidad_meta: '-1' })).ok).toBe(false);
  });
});
