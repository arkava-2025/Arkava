import { describe, expect, it, vi } from 'vitest';
import { sha256Hex } from './dispositivo-token';
import { MENSAJE_BLOQUEO_IP } from './login-admin';
import { resolverEmparejamiento, type DispositivoFila } from './emparejar';

const AHORA = new Date('2027-02-01T12:00:00Z');
const INVALIDO = 'Código inválido o vencido.';

const tablet = (cambios: Partial<DispositivoFila> = {}): DispositivoFila => ({
  id: 'd1',
  nombre: 'Tablet 01',
  proyecto_id: 'p1',
  activo: true,
  codigo_expira_en: '2027-02-01T12:10:00Z',
  ...cambios,
});

const deps = (fila: DispositivoFila | null, { ipOk = true } = {}) => ({
  buscarPorCodigo: vi.fn(async (hash: string) => (hash === sha256Hex('AB3K7M2Q') ? fila : null)),
  guardarToken: vi.fn(async () => {}),
  reservarIp: vi.fn(async () => ipOk),
  liberarIp: vi.fn(async () => {}),
  ahora: AHORA,
});

const emparejar = (codigo: string, d: ReturnType<typeof deps>) => resolverEmparejamiento({ codigo, ip: '1.2.3.4' }, d);

describe('resolverEmparejamiento', () => {
  it('normaliza el código antes de buscarlo', async () => {
    const d = deps(tablet());
    expect((await emparejar('ab3k-7m2q ', d)).ok).toBe(true);
  });

  it('código inexistente cuenta para la IP (no la libera)', async () => {
    const d = deps(tablet());
    expect(await emparejar('ZZZZZZZZ', d)).toEqual({ ok: false, error: INVALIDO });
    expect(d.reservarIp).toHaveBeenCalledWith('1.2.3.4');
    expect(d.liberarIp).not.toHaveBeenCalled();
  });

  it('código vencido se rechaza', async () => {
    const d = deps(tablet({ codigo_expira_en: '2027-02-01T11:59:00Z' }));
    expect(await emparejar('AB3K7M2Q', d)).toEqual({ ok: false, error: INVALIDO });
    expect(d.guardarToken).not.toHaveBeenCalled();
  });

  it('dispositivo inactivo se rechaza', async () => {
    const d = deps(tablet({ activo: false }));
    expect(await emparejar('AB3K7M2Q', d)).toEqual({ ok: false, error: INVALIDO });
  });

  it('IP bloqueada no busca el código', async () => {
    const d = deps(tablet(), { ipOk: false });
    expect(await emparejar('AB3K7M2Q', d)).toEqual({ ok: false, error: MENSAJE_BLOQUEO_IP });
    expect(d.buscarPorCodigo).not.toHaveBeenCalled();
  });

  it('en la base solo se guarda el hash del token', async () => {
    const d = deps(tablet());
    const r = await emparejar('AB3K7M2Q', d);
    if (!r.ok) throw new Error('debía emparejar');
    expect(d.guardarToken).toHaveBeenCalledWith('d1', sha256Hex(r.token));
    expect(d.guardarToken).not.toHaveBeenCalledWith('d1', r.token);
    expect(d.liberarIp).toHaveBeenCalledWith('1.2.3.4');
  });
});
