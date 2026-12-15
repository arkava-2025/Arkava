import { describe, expect, it } from 'vitest';
import { calcularColilla, type EntradaColilla } from './calculo';

const PARAM = { vigente_desde: '2026-07-01', auxilio_transporte_mes: 200000, seguridad_social_periodo: null, recargo_dominical: 0.9, recargo_festivo: 0.9, recargo_extra_diurna: 0.25, porcentaje_retenido: 0.05, tolerancia_extra_min: 30 };
const TARIFA = { vigente_desde: '2026-01-01', diaria: 80000, hora_extra: null, dominical: null, festivo: null, auxilio_transporte_dia: null };
const dia = (fecha: string, c: Partial<EntradaColilla['jornadas'][number]> = {}) => ({
  fecha,
  proyecto_id: 'p1',
  obra: 'Edificio Norte',
  entrada: '06:55',
  salida: '16:40',
  horaSalidaObra: '16:30',
  enRevision: false,
  ...c,
});
const entrada = (c: Partial<EntradaColilla> = {}): EntradaColilla => ({
  periodo: { inicio: '2027-02-01', fin: '2027-02-14' },
  empleado: { tipo_pago: 'dia', tipo_contrato: 'obra_labor' },
  tarifas: [TARIFA],
  parametros: [PARAM],
  festivos: [],
  jornadas: [],
  avances: [],
  permisosRemunerados: [],
  recurrentes: [],
  ...c,
});
const resumen = (r: ReturnType<typeof calcularColilla>) => r.lineas.map((l) => [l.concepto, l.cantidad, l.valor_unitario]);

describe('calcularColilla — por día', () => {
  it('básico por obra con la tarifa diaria y auxilio de transporte por día', () => {
    const r = calcularColilla(entrada({ jornadas: ['2027-02-01', '2027-02-02', '2027-02-03'].map((f) => dia(f)).concat(dia('2027-02-04', { proyecto_id: 'p2', obra: 'Casa Envigado' })) }));
    expect(resumen(r)).toEqual([
      ['basico', 3, 80000],
      ['basico', 1, 80000],
      ['auxilio_transporte', 4, 6667],
    ]);
    expect(r.lineas[1].detalle).toContain('Casa Envigado');
  });

  it('domingo y festivo trabajados se pagan con recargo (o la tarifa propia)', () => {
    const r = calcularColilla(entrada({ festivos: ['2027-02-08'], jornadas: [dia('2027-02-07'), dia('2027-02-08')] }));
    expect(resumen(r).slice(0, 2)).toEqual([
      ['dominical', 1, 152000],
      ['festivo', 1, 152000],
    ]);
    const propia = calcularColilla(entrada({ tarifas: [{ ...TARIFA, dominical: 120000 }], jornadas: [dia('2027-02-07')] }));
    expect(resumen(propia)[0]).toEqual(['dominical', 1, 120000]);
  });

  it('si la tarifa cambia a mitad del periodo, una línea por tarifa', () => {
    const r = calcularColilla(entrada({ tarifas: [TARIFA, { ...TARIFA, vigente_desde: '2027-02-08', diaria: 90000 }], jornadas: [dia('2027-02-05'), dia('2027-02-09'), dia('2027-02-10')] }));
    expect(resumen(r).filter((l) => l[0] === 'basico')).toEqual([
      ['basico', 1, 80000],
      ['basico', 2, 90000],
    ]);
  });

  it('en revisión no se paga; sin salida se paga; posibles horas extra solo como aviso', () => {
    const r = calcularColilla(entrada({ jornadas: [dia('2027-02-01', { enRevision: true }), dia('2027-02-02', { salida: null }), dia('2027-02-03', { salida: '18:15' })] }));
    expect(resumen(r).filter((l) => l[0] === 'basico')).toEqual([['basico', 2, 80000]]);
    expect(r.avisos).toEqual([
      '1 día con marcaciones en revisión no se paga hasta que las apruebes (1 feb 2027).',
      'Sin salida marcada el 2 feb 2027: se pagó el día; revisa.',
      'Posibles horas extra el 3 feb 2027: salió a las 18:15 (salida de la obra 16:30). Si aplican, agrégalas como línea.',
    ]);
  });

  it('permiso remunerado en día laboral sin marcación', () => {
    const r = calcularColilla(entrada({ jornadas: [dia('2027-02-01')], permisosRemunerados: [{ fecha_inicio: '2027-02-02', fecha_fin: '2027-02-07' }] }));
    // 2 al 6 (lunes a sábado: mar–sáb = 5 días); el domingo 7 no.
    expect(resumen(r).find((l) => l[0] === 'permiso_remunerado')).toEqual(['permiso_remunerado', 5, 80000]);
  });

  it('prestación de servicios no lleva auxilio de transporte; sin tarifa diaria avisa', () => {
    const r = calcularColilla(entrada({ empleado: { tipo_pago: 'dia', tipo_contrato: 'prestacion_servicios' }, jornadas: [dia('2027-02-01')] }));
    expect(resumen(r)).toEqual([['basico', 1, 80000]]);
    const sin = calcularColilla(entrada({ tarifas: [], jornadas: [dia('2027-02-01')] }));
    expect(sin.lineas).toEqual([]);
    expect(sin.avisos).toEqual(['Sin tarifa diaria vigente el 1 feb 2027: ese día no se liquidó. Agrega la tarifa en su ficha.']);
  });
});

describe('calcularColilla — destajo', () => {
  const avance = (c: Partial<EntradaColilla['avances'][number]> = {}) => ({
    id: 'a1',
    fecha: '2027-02-03',
    proyecto_id: 'p1',
    obra: 'Edificio Norte',
    actividad: 'Pintura de muros',
    unidad: 'm2',
    cantidad_medida: 40,
    valor_unitario: 12000,
    porcentaje: 50,
    ...c,
  });

  it('cada avance medido por su parte de la cuadrilla, con retenido 5 % por obra', () => {
    const r = calcularColilla(entrada({ empleado: { tipo_pago: 'destajo', tipo_contrato: 'obra_labor' }, avances: [avance(), avance({ id: 'a2', cantidad_medida: 10, porcentaje: 100 })] }));
    expect(resumen(r)).toEqual([
      ['destajo', 20, 12000],
      ['destajo', 10, 12000],
      ['retenido', 1, 18000],
    ]);
    expect(r.lineas[0]).toMatchObject({ unidad: 'm2', referencia: 'avance:a1' });
  });

  it('quien cobra por día no cobra el destajo; el mixto cobra ambos y se le avisa', () => {
    expect(calcularColilla(entrada({ avances: [avance()] })).lineas).toEqual([]);
    const mixto = calcularColilla(entrada({ empleado: { tipo_pago: 'mixto', tipo_contrato: 'obra_labor' }, jornadas: [dia('2027-02-01')], avances: [avance()] }));
    expect(resumen(mixto).map((l) => l[0])).toEqual(['basico', 'auxilio_transporte', 'destajo', 'retenido']);
    expect(mixto.avisos).toContain('Pago mixto: revisa que los días pagados a destajo no se paguen también como básico.');
  });
});

describe('calcularColilla — deducciones', () => {
  it('seguridad social del parámetro o la propia de la persona; solo si hay devengo', () => {
    const conParam = calcularColilla(entrada({ parametros: [{ ...PARAM, seguridad_social_periodo: 60000 }], jornadas: [dia('2027-02-01')] }));
    expect(resumen(conParam).at(-1)).toEqual(['seguridad_social', 1, 60000]);
    const propia = calcularColilla(entrada({ parametros: [{ ...PARAM, seguridad_social_periodo: 60000 }], recurrentes: [{ concepto: 'seguridad_social', monto: 0 }], jornadas: [dia('2027-02-01')] }));
    expect(resumen(propia).find((l) => l[0] === 'seguridad_social')).toBeUndefined();
    expect(calcularColilla(entrada({ parametros: [{ ...PARAM, seguridad_social_periodo: 60000 }] })).lineas).toEqual([]);
  });

  it('avisa si el neto queda negativo', () => {
    const r = calcularColilla(entrada({ jornadas: [dia('2027-02-01')], recurrentes: [{ concepto: 'arriendo', monto: 500000 }] }));
    expect(r.avisos).toContain('El neto queda negativo: revisa los descuentos.');
  });
});

describe('calcularColilla — casos que no deben pasar en silencio', () => {
  it('un día con salida pero sin entrada válida no se paga, avisa y no lo cubre un permiso', () => {
    const r = calcularColilla(entrada({ jornadas: [dia('2027-02-01', { entrada: null })], permisosRemunerados: [{ fecha_inicio: '2027-02-01', fecha_fin: '2027-02-01' }] }));
    expect(r.lineas).toEqual([]);
    expect(r.avisos.join(' ')).toMatch(/sin entrada válida el 1 feb 2027/i);
  });

  it('a quien cobra a destajo no le avisa de días en revisión', () => {
    const r = calcularColilla(entrada({ empleado: { tipo_pago: 'destajo', tipo_contrato: 'obra_labor' }, jornadas: [dia('2027-02-01', { enRevision: true })] }));
    expect(r.avisos).toEqual([]);
  });

  it('avisa del permiso sin tarifa y de la falta de contrato (sin auxilio)', () => {
    const permiso = calcularColilla(entrada({ tarifas: [], permisosRemunerados: [{ fecha_inicio: '2027-02-02', fecha_fin: '2027-02-02' }] }));
    expect(permiso.avisos.join(' ')).toMatch(/permiso remunerado.*sin tarifa/i);
    const sinContrato = calcularColilla(entrada({ empleado: { tipo_pago: 'dia', tipo_contrato: null }, jornadas: [dia('2027-02-01')] }));
    expect(resumen(sinContrato).map((l) => l[0])).toEqual(['basico']);
    expect(sinContrato.avisos.join(' ')).toMatch(/sin contrato vigente/i);
  });
});
