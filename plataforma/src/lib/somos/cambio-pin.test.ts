import { describe, expect, it, vi } from 'vitest';
import { resolverCambioPin } from './cambio-pin';

const EMPLEADO = { id: 'e1', documento: '1036123456', pin_hash: 'HASH', pin_temporal: false, sesion_version: 3 };
const deps = (c: Partial<Parameters<typeof resolverCambioPin>[1]> = {}) => ({
  verificar: vi.fn(async (pin: string) => pin === '4817'),
  reservarIntento: vi.fn(async () => true),
  confirmarIntento: vi.fn(async () => {}),
  hash: vi.fn(async (pin: string) => `h(${pin})`),
  guardar: vi.fn(async () => 4),
  ...c,
});

describe('resolverCambioPin', () => {
  it('con PIN definido pide el actual, guarda el nuevo y devuelve la nueva versión de sesión', async () => {
    const d = deps();
    expect(await resolverCambioPin({ empleado: EMPLEADO, actual: '4817', nuevo: '5930', confirmacion: '5930' }, d)).toEqual({ ok: true, version: 4 });
    expect(d.guardar).toHaveBeenCalledWith('e1', 'h(5930)', 3);
    expect(d.confirmarIntento).toHaveBeenCalled();
  });

  it('PIN actual errado: cuenta el intento y no guarda', async () => {
    const d = deps();
    expect(await resolverCambioPin({ empleado: EMPLEADO, actual: '0001', nuevo: '5930', confirmacion: '5930' }, d)).toEqual({ ok: false, error: 'Tu PIN actual no es correcto.' });
    expect(d.reservarIntento).toHaveBeenCalled();
    expect(d.guardar).not.toHaveBeenCalled();
  });

  it('bloqueado por intentos: no verifica', async () => {
    const d = deps({ reservarIntento: vi.fn(async () => false) });
    expect((await resolverCambioPin({ empleado: EMPLEADO, actual: '4817', nuevo: '5930', confirmacion: '5930' }, d)).ok).toBe(false);
    expect(d.verificar).not.toHaveBeenCalled();
  });

  it('con PIN temporal no pide el actual, pero el nuevo debe ser distinto', async () => {
    const temporal = { ...EMPLEADO, pin_temporal: true };
    expect(await resolverCambioPin({ empleado: temporal, nuevo: '5930', confirmacion: '5930' }, deps())).toEqual({ ok: true, version: 4 });
    expect(await resolverCambioPin({ empleado: temporal, nuevo: '4817', confirmacion: '4817' }, deps())).toEqual({ ok: false, error: 'El PIN nuevo debe ser distinto del actual.' });
  });

  it('PIN nuevo inválido o predecible: no gasta intentos', async () => {
    const d = deps();
    expect((await resolverCambioPin({ empleado: EMPLEADO, actual: '4817', nuevo: '1234', confirmacion: '1234' }, d)).ok).toBe(false);
    expect(d.reservarIntento).not.toHaveBeenCalled();
  });

  it('si la sesión cambió mientras tanto, no guarda', async () => {
    expect(await resolverCambioPin({ empleado: EMPLEADO, actual: '4817', nuevo: '5930', confirmacion: '5930' }, deps({ guardar: vi.fn(async () => null) }))).toEqual({
      ok: false,
      error: 'Tu sesión cambió. Vuelve a entrar e inténtalo de nuevo.',
    });
  });
});
