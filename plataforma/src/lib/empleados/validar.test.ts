import { describe, expect, it } from 'vitest';
import {
  mensajeErrorBd,
  validarCuenta,
  validarHorario,
  validarNuevoEmpleado,
  validarRetiro,
  validarTarifa,
} from './validar';

const fd = (campos: Record<string, string | string[]>) => {
  const f = new FormData();
  for (const [k, v] of Object.entries(campos)) {
    for (const valor of Array.isArray(v) ? v : [v]) f.append(k, valor);
  }
  return f;
};

const BASE = {
  documento: '1.036.123.456',
  nombres: ' Luis ',
  apellidos: 'Gómez',
  tipo_pago: 'dia',
  contrato_tipo: 'obra_labor',
  contrato_fecha_inicio: '2026-12-01',
  tarifa_diaria: '80.000',
};

const HOY = '2026-12-10';

describe('validarNuevoEmpleado', () => {
  it('normaliza la cédula y limpia espacios', () => {
    const r = validarNuevoEmpleado(fd(BASE), HOY);
    if (!r.ok) throw new Error(JSON.stringify(r.errores));
    expect(r.datos.documento).toBe('1036123456');
    expect(r.datos.nombres).toBe('Luis');
    expect(r.datos.tarifa).toEqual({
      vigente_desde: '2026-12-01',
      diaria: 80000,
      hora_extra: null,
      dominical: null,
      festivo: null,
      auxilio_transporte_dia: null,
    });
    expect(r.datos.cuenta).toBeNull();
  });

  it('una cédula muy corta es un error del campo', () => {
    const r = validarNuevoEmpleado(fd({ ...BASE, documento: '12' }), HOY);
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.errores.documento).toBeDefined();
  });

  it('por día sin tarifa diaria es error; destajo sin diaria no', () => {
    const sinDiaria = { ...BASE, tarifa_diaria: '' };
    const r1 = validarNuevoEmpleado(fd(sinDiaria), HOY);
    expect(r1.ok).toBe(false);
    if (!r1.ok) expect(r1.errores.tarifa_diaria).toBeDefined();
    const r2 = validarNuevoEmpleado(fd({ ...sinDiaria, tipo_pago: 'destajo' }), HOY);
    expect(r2.ok).toBe(true);
    if (r2.ok) expect(r2.datos.tarifa).toBeNull();
  });

  it('correo con formato inválido es error', () => {
    const r = validarNuevoEmpleado(fd({ ...BASE, email: 'luis@' }), HOY);
    expect(r.ok).toBe(false);
  });

  it('si viene número de cuenta exige banco y tipo', () => {
    const r = validarNuevoEmpleado(fd({ ...BASE, cuenta_numero: '123456' }), HOY);
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.errores.cuenta_banco).toBeDefined();
  });
});

describe('validarTarifa', () => {
  it('monto negativo es error', () => {
    const r = validarTarifa(fd({ tarifa_diaria: '-5', tarifa_vigente_desde: HOY }), 'dia', HOY);
    expect(r.ok).toBe(false);
  });

  it('los recargos son opcionales y se leen en pesos', () => {
    const r = validarTarifa(fd({ tarifa_diaria: '90.000', tarifa_hora_extra: '13.000', tarifa_vigente_desde: HOY }), 'mixto', HOY);
    expect(r.ok && r.datos.hora_extra).toBe(13000);
  });
});

describe('montos sospechosos', () => {
  it('rechaza valores con letras y montos implausiblemente bajos', () => {
    expect(validarTarifa(fd({ tarifa_diaria: '8O.000', tarifa_vigente_desde: HOY }), 'dia', HOY).ok).toBe(false);
    expect(validarTarifa(fd({ tarifa_diaria: '80', tarifa_vigente_desde: HOY }), 'dia', HOY).ok).toBe(false);
    expect(validarTarifa(fd({ tarifa_diaria: '1.50', tarifa_vigente_desde: HOY }), 'dia', HOY).ok).toBe(false);
  });

  it('80,000 se lee como ochenta mil', () => {
    const r = validarTarifa(fd({ tarifa_diaria: '80,000', tarifa_vigente_desde: HOY }), 'dia', HOY);
    expect(r.ok && r.datos.diaria).toBe(80000);
  });
});

describe('validarCuenta', () => {
  it('Nequi exige un celular de 10 dígitos', () => {
    expect(validarCuenta(fd({ cuenta_banco: 'nequi', cuenta_tipo: 'deposito', cuenta_numero: '300123456' })).ok).toBe(false);
    expect(validarCuenta(fd({ cuenta_banco: 'nequi', cuenta_tipo: 'deposito', cuenta_numero: '300 123 4567' })).ok).toBe(true);
  });
});

describe('validarRetiro', () => {
  it('fecha futura o sin motivo es error', () => {
    expect(validarRetiro(fd({ fecha: '2026-12-11', motivo: 'x' }), HOY).ok).toBe(false);
    expect(validarRetiro(fd({ fecha: HOY, motivo: '' }), HOY).ok).toBe(false);
    expect(validarRetiro(fd({ fecha: HOY, motivo: 'Terminó la obra' }), HOY).ok).toBe(true);
  });
});

describe('validarHorario', () => {
  it('sin días es error', () => {
    expect(validarHorario(fd({ hora_salida: '15:00', motivo: 'Estudio', desde: HOY }), HOY).ok).toBe(false);
  });

  it('con días y hora es válido', () => {
    const r = validarHorario(fd({ dias: ['1', '3'], hora_salida: '15:00', motivo: 'Estudio', desde: HOY }), HOY);
    expect(r.ok && r.datos.dias_semana).toEqual([1, 3]);
  });

  it('hasta antes de desde es error', () => {
    const r = validarHorario(fd({ dias: ['1'], hora_salida: '15:00', motivo: 'x', desde: HOY, hasta: '2026-12-01' }), HOY);
    expect(r.ok).toBe(false);
  });
});

describe('mensajeErrorBd', () => {
  it('traduce la cédula duplicada', () => {
    expect(mensajeErrorBd({ code: '23505', message: 'duplicate key value violates unique constraint "empleados_documento_key"' })).toBe(
      'Ya existe un empleado con esa cédula.',
    );
    expect(mensajeErrorBd({ code: '23505', message: 'contratos_un_vigente' })).toBe('Ese registro ya existe.');
    expect(mensajeErrorBd({ message: 'boom' })).toBe('No se pudo guardar. Intenta de nuevo.');
  });
});

describe('mensajeErrorBd con asignaciones', () => {
  it('traduce los choques de fechas de las asignaciones', () => {
    expect(mensajeErrorBd({ code: '23P01', message: 'conflicting key value violates exclusion constraint "asignaciones_una_obra_por_dia"' })).toBe(
      'Ese empleado ya está asignado a otra obra en esas fechas.',
    );
    expect(mensajeErrorBd({ code: '23P01', message: 'violates exclusion constraint "asignaciones_un_encargado"' })).toBe(
      'La obra ya tiene encargado en esas fechas. Termina primero su asignación.',
    );
    expect(mensajeErrorBd({ code: 'P0001', message: 'El empleado ya tiene una asignación desde esa fecha' })).toBe(
      'El empleado ya tiene una asignación desde esa fecha',
    );
  });
});
