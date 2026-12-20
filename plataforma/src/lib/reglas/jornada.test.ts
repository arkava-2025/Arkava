import { describe, expect, it } from 'vitest';
import { evaluarDia, REGLAS_POR_DEFECTO, type EntradaDia } from './jornada';

const OBRA = { hora_entrada: '07:00', hora_salida: '16:30', hora_salida_sabado: '12:00', corte_puntos_min: 10, corte_tarde_min: 20, corte_grave_min: 30 };

/** Martes laboral por defecto. */
const dia = (cambios: Partial<EntradaDia> = {}): EntradaDia => ({
  fecha: '2027-02-02',
  diaSemana: 2,
  festivo: false,
  obra: OBRA,
  especial: null,
  permisos: [],
  entrada: '07:00',
  salida: '16:30',
  ...cambios,
});

const ev = (c: Partial<EntradaDia> = {}) => evaluarDia(dia(c), REGLAS_POR_DEFECTO);
const puntos = (c: Partial<EntradaDia> = {}) => ev(c).movimientos;
const motivos = (c: Partial<EntradaDia> = {}) => ev(c).llamados.map((l) => l.motivo);
const novedades = (c: Partial<EntradaDia> = {}) => ev(c).novedades.map((n) => n.tipo);

describe('evaluarDia — día laboral', () => {
  it('7:00 a 16:30 → +10', () => {
    expect(puntos()).toEqual([{ regla: 'puntualidad_diaria', cantidad: 10 }]);
    expect(motivos()).toEqual([]);
  });

  it('hasta el corte de puntos (7:10) todavía suma', () => {
    expect(puntos({ entrada: '07:10' })).toEqual([{ regla: 'puntualidad_diaria', cantidad: 10 }]);
  });

  it('7:15 → 0, sin penalización ni novedad', () => {
    expect(puntos({ entrada: '07:15' })).toEqual([]);
    expect(novedades({ entrada: '07:15' })).toEqual([]);
  });

  it('7:25 → −5 y novedad de tardanza', () => {
    expect(puntos({ entrada: '07:25' })).toEqual([{ regla: 'tardanza_minuto', cantidad: -5 }]);
    expect(novedades({ entrada: '07:25' })).toEqual(['tardanza']);
    expect(motivos({ entrada: '07:25' })).toEqual([]);
  });

  it('7:30 → −10 sin llamado; 7:45 → −10 (tope) y llamado de tardanza grave', () => {
    expect(puntos({ entrada: '07:30' })).toEqual([{ regla: 'tardanza_minuto', cantidad: -10 }]);
    expect(motivos({ entrada: '07:30' })).toEqual([]);
    expect(puntos({ entrada: '07:45' })).toEqual([{ regla: 'tardanza_minuto', cantidad: -10 }]);
    expect(motivos({ entrada: '07:45' })).toEqual(['tardanza_grave']);
  });

  it('sin salida: pierde los +10, novedad y llamado; la tardanza sí aplica', () => {
    expect(puntos({ salida: undefined })).toEqual([]);
    expect(novedades({ salida: undefined })).toEqual(['sin_salida']);
    expect(motivos({ salida: undefined })).toEqual(['sin_salida']);
    expect(puntos({ entrada: '07:25', salida: undefined })).toEqual([{ regla: 'tardanza_minuto', cantidad: -5 }]);
  });

  it('salida 16:20 sin permiso → +10 y −10 con llamado de salida temprana', () => {
    expect(puntos({ salida: '16:20' })).toEqual([
      { regla: 'puntualidad_diaria', cantidad: 10 },
      { regla: 'salida_temprana_minuto', cantidad: -10 },
    ]);
    expect(motivos({ salida: '16:20' })).toEqual(['salida_temprana']);
    expect(puntos({ salida: '16:27' })).toContainEqual({ regla: 'salida_temprana_minuto', cantidad: -3 });
    expect(puntos({ salida: '14:00' })).toContainEqual({ regla: 'salida_temprana_minuto', cantidad: -10 });
  });

  it('con permiso de salida temprana no resta', () => {
    const c = { salida: '15:00', permisos: [{ tipo: 'salida_temprana' as const }] };
    expect(puntos(c)).toEqual([{ regla: 'puntualidad_diaria', cantidad: 10 }]);
    expect(motivos(c)).toEqual([]);
  });

  it('con permiso de llegada tarde no resta ni hay llamado', () => {
    const c = { entrada: '09:00', permisos: [{ tipo: 'llegada_tarde' as const }] };
    expect(puntos(c)).toEqual([]);
    expect(motivos(c)).toEqual([]);
  });

  it('horario especial de salida 15:00: salir a las 15:00 no resta', () => {
    expect(puntos({ salida: '15:00', especial: { hora_salida: '15:00' } })).toEqual([{ regla: 'puntualidad_diaria', cantidad: 10 }]);
  });

  it('horario especial de entrada 9:00: llegar 9:05 suma', () => {
    expect(puntos({ entrada: '09:05', especial: { hora_entrada: '09:00' } })).toEqual([{ regla: 'puntualidad_diaria', cantidad: 10 }]);
  });

  it('ausente en día laboral → novedad y llamado, sin puntos', () => {
    const c = { entrada: undefined, salida: undefined };
    expect(puntos(c)).toEqual([]);
    expect(novedades(c)).toEqual(['ausencia']);
    expect(motivos(c)).toEqual(['ausencia']);
  });

  it('sin obra asignada ese día: no marcar no es ausencia', () => {
    const c = { entrada: undefined, salida: undefined, sinObra: true };
    expect(ev(c)).toMatchObject({ movimientos: [], novedades: [], llamados: [] });
  });

  it('con permiso de día: ausente sin consecuencias', () => {
    const c = { entrada: undefined, salida: undefined, permisos: [{ tipo: 'dias' as const }] };
    expect(ev(c)).toMatchObject({ movimientos: [], novedades: [], llamados: [] });
  });
});

describe('evaluarDia — sábado, domingo y festivos', () => {
  it('sábado usa la salida del sábado (12:00)', () => {
    expect(puntos({ diaSemana: 6, salida: '12:00' })).toEqual([{ regla: 'puntualidad_diaria', cantidad: 10 }]);
    expect(puntos({ diaSemana: 6, salida: '11:50' })).toContainEqual({ regla: 'salida_temprana_minuto', cantidad: -10 });
  });

  it('domingo a tiempo suma; tarde no resta; sin trabajar nada', () => {
    expect(puntos({ diaSemana: 7 })).toEqual([{ regla: 'puntualidad_diaria', cantidad: 10 }]);
    expect(puntos({ diaSemana: 7, entrada: '07:45' })).toEqual([]);
    expect(motivos({ diaSemana: 7, entrada: '07:45' })).toEqual([]);
    expect(ev({ diaSemana: 7, entrada: undefined, salida: undefined })).toMatchObject({ movimientos: [], novedades: [], llamados: [] });
  });

  it('festivo sin trabajar → nada; salir temprano un festivo no resta', () => {
    expect(ev({ festivo: true, entrada: undefined, salida: undefined })).toMatchObject({ movimientos: [], novedades: [], llamados: [] });
    expect(puntos({ festivo: true, salida: '14:00' })).toEqual([{ regla: 'puntualidad_diaria', cantidad: 10 }]);
  });
});

describe('evaluarDia — reglas configurables', () => {
  it('usa los valores de puntos_reglas', () => {
    const r = evaluarDia(dia({ entrada: '07:45' }), { ...REGLAS_POR_DEFECTO, puntualidad: 15, tardanzaTope: 5 });
    expect(r.movimientos).toEqual([{ regla: 'tardanza_minuto', cantidad: -5 }]);
    expect(evaluarDia(dia(), { ...REGLAS_POR_DEFECTO, puntualidad: 15 }).movimientos).toEqual([{ regla: 'puntualidad_diaria', cantidad: 15 }]);
  });
});

describe('evaluarDia — la hora del permiso cuenta', () => {
  it('permiso de salida a las 15:00: salir a las 15:00 no resta; a las 14:00 sí', () => {
    const permiso = [{ tipo: 'salida_temprana' as const, hora: '15:00' }];
    expect(puntos({ salida: '15:00', permisos: permiso })).toEqual([{ regla: 'puntualidad_diaria', cantidad: 10 }]);
    expect(puntos({ salida: '14:00', permisos: permiso })).toContainEqual({ regla: 'salida_temprana_minuto', cantidad: -10 });
    expect(motivos({ salida: '14:00', permisos: permiso })).toEqual(['salida_temprana']);
  });

  it('permiso de llegada a las 9:00: los cortes se cuentan desde esa hora', () => {
    const permiso = [{ tipo: 'llegada_tarde' as const, hora: '09:00' }];
    expect(puntos({ entrada: '09:05', permisos: permiso })).toEqual([{ regla: 'puntualidad_diaria', cantidad: 10 }]);
    expect(puntos({ entrada: '09:25', permisos: permiso })).toEqual([{ regla: 'tardanza_minuto', cantidad: -5 }]);
    expect(motivos({ entrada: '11:00', permisos: permiso })).toEqual(['tardanza_grave']);
  });
});

describe('evaluarDia — descripciones para el memorando', () => {
  it('la tardanza grave dice la hora de entrada y el límite', () => {
    const r = ev({ entrada: '07:45' });
    expect(r.llamados[0].descripcion).toBe('Llegó a las 07:45. La hora de entrada era las 07:00 y el límite sin llamado de atención, las 07:30.');
  });
});
