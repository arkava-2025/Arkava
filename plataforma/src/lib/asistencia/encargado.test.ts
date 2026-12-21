import { describe, expect, it, vi } from 'vitest';
import { resolverModoEncargado, validarSesionEncargado, type DepsEncargado } from './encargado';

const AHORA = new Date('2027-02-10T13:00:00Z');

const deps = (cambios: Partial<DepsEncargado> = {}): DepsEncargado => ({
  dispositivo: { id: 'd1', proyecto_id: 'p1' },
  encargadoHoy: vi.fn(async () => ({ id: 'enc', sesion_version: 3 })),
  buscarDocumento: vi.fn(async () => '1036121357'),
  verificar: vi.fn(async (pin: string, documento: string | null) => documento === '1036121357' && pin === '1357'),
  reservarIntento: vi.fn(async () => true),
  confirmarIntento: vi.fn(async () => {}),
  ahora: AHORA,
  ...cambios,
});

describe('resolverModoEncargado', () => {
  it('el PIN del encargado vigente abre el modo', async () => {
    const d = deps();
    expect(await resolverModoEncargado({ pin: '1357' }, d)).toEqual({ ok: true, encargado: { id: 'enc', sesion_version: 3 } });
    expect(d.encargadoHoy).toHaveBeenCalledWith('p1', '2027-02-10');
    expect(d.confirmarIntento).toHaveBeenCalledWith('enc');
  });

  it('el PIN de otro (un trabajador) falla como PIN incorrecto y cuenta para el encargado', async () => {
    const d = deps();
    expect(await resolverModoEncargado({ pin: '2468' }, d)).toEqual({ ok: false, status: 403, error: 'PIN incorrecto.' });
    expect(d.reservarIntento).toHaveBeenCalledWith('enc');
  });

  it('obra sin encargado hoy: error claro sin gastar intentos', async () => {
    const d = deps({ encargadoHoy: vi.fn(async () => null) });
    expect(await resolverModoEncargado({ pin: '1357' }, d)).toMatchObject({ ok: false, error: 'Esta obra no tiene encargado asignado hoy.' });
    expect(d.reservarIntento).not.toHaveBeenCalled();
  });

  it('bloqueado no verifica', async () => {
    const d = deps({ reservarIntento: vi.fn(async () => false) });
    expect((await resolverModoEncargado({ pin: '1357' }, d)).ok).toBe(false);
    expect(d.verificar).not.toHaveBeenCalled();
  });

  it('tablet sin emparejar o sin obra', async () => {
    expect((await resolverModoEncargado({ pin: '1357' }, deps({ dispositivo: null }))).ok).toBe(false);
    expect((await resolverModoEncargado({ pin: '1357' }, deps({ dispositivo: { id: 'd1', proyecto_id: null } }))).ok).toBe(false);
  });

  it('PIN con formato inválido no consulta nada', async () => {
    const d = deps();
    expect((await resolverModoEncargado({ pin: '12' }, d)).ok).toBe(false);
    expect(d.encargadoHoy).not.toHaveBeenCalled();
  });
});

describe('validarSesionEncargado', () => {
  const carga = { sub: 'enc', portal: 'encargado' as const, v: 3, d: 'd1' };

  it('vale si sigue siendo el encargado, en la misma tablet y con el mismo PIN', () => {
    expect(validarSesionEncargado(carga, { id: 'enc', sesion_version: 3 }, 'd1')).toBe(true);
  });

  it('se invalida si cambió el encargado, la tablet o el PIN', () => {
    expect(validarSesionEncargado(carga, { id: 'otro', sesion_version: 3 }, 'd1')).toBe(false);
    expect(validarSesionEncargado(carga, { id: 'enc', sesion_version: 3 }, 'd2')).toBe(false);
    expect(validarSesionEncargado(carga, { id: 'enc', sesion_version: 4 }, 'd1')).toBe(false);
    expect(validarSesionEncargado(carga, null, 'd1')).toBe(false);
    expect(validarSesionEncargado(null, { id: 'enc', sesion_version: 3 }, 'd1')).toBe(false);
  });
});
