import { describe, expect, it } from 'vitest';
import { enmascararCuenta, errorCambioTipoPago, estadoPin, horarioVigente } from './ficha';

const AHORA = new Date('2026-12-10T15:00:00Z');

describe('estadoPin', () => {
  it('el PIN de la cédula está activo salvo bloqueo vigente', () => {
    expect(estadoPin({ pin_bloqueado_hasta: null }, AHORA)).toBe('activo');
  });

  it('un bloqueo vigente o indefinido gana; uno vencido no', () => {
    expect(estadoPin({ pin_bloqueado_hasta: 'infinity' }, AHORA)).toBe('bloqueado');
    expect(estadoPin({ pin_bloqueado_hasta: '2026-12-10T15:10:00Z' }, AHORA)).toBe('bloqueado');
    expect(estadoPin({ pin_bloqueado_hasta: '2026-12-10T14:00:00Z' }, AHORA)).toBe('activo');
  });
});

describe('enmascararCuenta', () => {
  it('muestra solo los últimos 4', () => {
    expect(enmascararCuenta('12345678901')).toBe('•••• 8901');
    expect(enmascararCuenta('12')).toBe('•••• 12');
  });
});

describe('horarioVigente', () => {
  it('vigente entre desde y hasta (incluidos); sin hasta, indefinido', () => {
    expect(horarioVigente({ desde: '2026-12-01', hasta: null }, '2026-12-10')).toBe(true);
    expect(horarioVigente({ desde: '2026-12-01', hasta: '2026-12-10' }, '2026-12-10')).toBe(true);
    expect(horarioVigente({ desde: '2026-12-01', hasta: '2026-12-09' }, '2026-12-10')).toBe(false);
    expect(horarioVigente({ desde: '2026-12-11', hasta: null }, '2026-12-10')).toBe(false);
  });
});

describe('errorCambioTipoPago', () => {
  it('por día o mixto exige una tarifa diaria vigente', () => {
    expect(errorCambioTipoPago('dia', null)).toBeTruthy();
    expect(errorCambioTipoPago('mixto', { diaria: null })).toBeTruthy();
    expect(errorCambioTipoPago('dia', { diaria: 80000 })).toBeNull();
  });

  it('destajo no exige diaria', () => {
    expect(errorCambioTipoPago('destajo', null)).toBeNull();
  });
});
