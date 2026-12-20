import { describe, expect, it } from 'vitest';
import { armarDias, diaSemanaIso, fechasPorCerrar, ventanaDeCierre, type DatosCierre } from './dias';

const OBRA = { hora_entrada: '07:00', hora_salida: '16:30', hora_salida_sabado: '12:00', corte_puntos_min: 10, corte_tarde_min: 20, corte_grave_min: 30 };

const datos = (cambios: Partial<DatosCierre> = {}): DatosCierre => ({
  empleados: [{ id: 'e1', fecha_ingreso: '2027-02-01', fecha_retiro: null }],
  asignaciones: [{ empleado_id: 'e1', proyecto_id: 'p1', desde: '2027-02-01', hasta: null }],
  marcaciones: [
    { empleado_id: 'e1', proyecto_id: 'p1', fecha: '2027-02-02', tipo: 'entrada', hora: '2027-02-02T12:05:00Z', estado: 'valida' },
    { empleado_id: 'e1', proyecto_id: 'p1', fecha: '2027-02-02', tipo: 'salida', hora: '2027-02-02T21:31:00Z', estado: 'valida' },
  ],
  festivos: [],
  especiales: [],
  permisos: [],
  obras: { p1: OBRA },
  arranque: '2027-01-01',
  ...cambios,
});

describe('diaSemanaIso', () => {
  it('lunes 1 … domingo 7', () => {
    expect(diaSemanaIso('2027-02-01')).toBe(1);
    expect(diaSemanaIso('2027-02-06')).toBe(6);
    expect(diaSemanaIso('2027-02-07')).toBe(7);
  });
});

describe('armarDias', () => {
  it('arma el día con las horas de Bogotá de las marcaciones válidas', () => {
    const [d] = armarDias(['2027-02-02'], datos());
    expect(d).toMatchObject({ empleado: 'e1', fecha: '2027-02-02', proyecto: 'p1', prueba: false });
    expect(d.entrada).toMatchObject({ entrada: '07:05', salida: '16:31', diaSemana: 2, festivo: false, obra: OBRA });
  });

  it('antes del ingreso o después del retiro no hay nada que evaluar; el día del retiro sí', () => {
    expect(armarDias(['2027-01-20'], datos())).toEqual([]);
    const retirado = datos({ empleados: [{ id: 'e1', fecha_ingreso: null, fecha_retiro: '2027-02-02' }] });
    expect(armarDias(['2027-02-02', '2027-02-03'], retirado).map((x) => x.fecha)).toEqual(['2027-02-02']);
  });

  it('sin marcar: la ausencia va a la obra asignada ese día', () => {
    const [dia] = armarDias(['2027-02-03'], datos());
    expect(dia).toMatchObject({ empleado: 'e1', fecha: '2027-02-03', proyecto: 'p1' });
    expect(dia.entrada).toMatchObject({ entrada: undefined, sinObra: false });
  });

  it('sin marcar y sin obra asignada ese día: se emite sin obra (no genera ausencia)', () => {
    const d = datos({ asignaciones: [{ empleado_id: 'e1', proyecto_id: 'p1', desde: '2027-02-01', hasta: '2027-02-02' }] });
    const [dia] = armarDias(['2027-02-03'], d);
    expect(dia).toMatchObject({ proyecto: null, entrada: { sinObra: true } });
  });

  it('si marcó en otra obra (revisión aprobada), la obra del día es donde marcó', () => {
    const d = datos({
      obras: { p1: OBRA, p2: { ...OBRA, hora_entrada: '06:30' } },
      marcaciones: [{ empleado_id: 'e1', proyecto_id: 'p2', fecha: '2027-02-03', tipo: 'entrada', hora: '2027-02-03T11:35:00Z', estado: 'valida' }],
    });
    const [dia] = armarDias(['2027-02-03'], d);
    expect(dia).toMatchObject({ proyecto: 'p2', entrada: { sinObra: false, obra: { hora_entrada: '06:30' } } });
  });

  it('un día con marcaciones en revisión se deja quieto hasta que admin las revise', () => {
    const d = datos({ marcaciones: [{ empleado_id: 'e1', proyecto_id: 'p1', fecha: '2027-02-02', tipo: 'entrada', hora: '2027-02-02T12:05:00Z', estado: 'en_revision' }] });
    expect(armarDias(['2027-02-02'], d)).toEqual([]);
  });

  it('las rechazadas no cuentan: sin marcaciones válidas queda ausente', () => {
    const d = datos({ marcaciones: [{ empleado_id: 'e1', proyecto_id: 'p1', fecha: '2027-02-02', tipo: 'entrada', hora: '2027-02-02T12:05:00Z', estado: 'rechazada' }] });
    const [dia] = armarDias(['2027-02-02'], d);
    expect(dia.entrada.entrada).toBeUndefined();
  });

  it('festivos, horario especial del día de la semana y permisos aprobados', () => {
    const d = datos({
      festivos: ['2027-02-02'],
      especiales: [{ empleado_id: 'e1', dias_semana: [2], hora_entrada: null, hora_salida: '15:00', desde: '2027-01-01', hasta: null }],
      permisos: [
        { empleado_id: 'e1', tipo: 'salida_temprana', fecha_inicio: '2027-02-02', fecha_fin: '2027-02-02', hora: '15:00' },
        { empleado_id: 'e1', tipo: 'dias', fecha_inicio: '2027-03-01', fecha_fin: '2027-03-05', hora: null },
      ],
    });
    const [dia] = armarDias(['2027-02-02'], d);
    expect(dia.entrada).toMatchObject({ festivo: true, especial: { hora_entrada: null, hora_salida: '15:00' }, permisos: [{ tipo: 'salida_temprana', hora: '15:00' }] });
  });

  it('antes de la fecha de arranque (o sin fecha) es prueba', () => {
    expect(armarDias(['2027-02-02'], datos({ arranque: '2027-03-01' }))[0].prueba).toBe(true);
    expect(armarDias(['2027-02-02'], datos({ arranque: null }))[0].prueba).toBe(true);
  });

  it('la obra del día es donde marcó la entrada (cada día puede ser otra)', () => {
    const d = datos({
      obras: { p1: OBRA, p2: { ...OBRA, hora_entrada: '06:30' } },
      marcaciones: [
        { empleado_id: 'e1', proyecto_id: 'p1', fecha: '2027-02-02', tipo: 'entrada', hora: '2027-02-02T12:05:00Z', estado: 'valida' },
        { empleado_id: 'e1', proyecto_id: 'p2', fecha: '2027-02-03', tipo: 'entrada', hora: '2027-02-03T11:35:00Z', estado: 'valida' },
      ],
    });
    const dias = armarDias(['2027-02-02', '2027-02-03'], d);
    expect(dias.map((x) => [x.fecha, x.proyecto, x.entrada.obra.hora_entrada])).toEqual([
      ['2027-02-02', 'p1', '07:00'],
      ['2027-02-03', 'p2', '06:30'],
    ]);
  });
});

describe('ventanaDeCierre', () => {
  it('los 7 días cerrados, de ayer hacia atrás, cruzando meses y años', () => {
    expect(ventanaDeCierre('2027-03-03')).toEqual(['2027-03-02', '2027-03-01', '2027-02-28', '2027-02-27', '2027-02-26', '2027-02-25', '2027-02-24']);
    expect(ventanaDeCierre('2027-01-01')[0]).toBe('2026-12-31');
  });
});

describe('fechasPorCerrar', () => {
  it('normalmente solo ayer', () => {
    expect(fechasPorCerrar('2027-02-08', '2027-02-10')).toEqual(['2027-02-09']);
  });

  it('si alguna noche falló, recupera los días que faltan (máximo 7)', () => {
    expect(fechasPorCerrar('2027-02-06', '2027-02-10')).toEqual(['2027-02-07', '2027-02-08', '2027-02-09']);
    expect(fechasPorCerrar('2027-01-01', '2027-02-10')).toHaveLength(7);
    expect(fechasPorCerrar(null, '2027-02-10')).toEqual(['2027-02-09']);
  });

  it('si ya se cerró ayer, no hay nada que cerrar', () => {
    expect(fechasPorCerrar('2027-02-09', '2027-02-10')).toEqual([]);
  });
});
