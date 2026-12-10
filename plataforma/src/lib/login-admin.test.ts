import { describe, expect, it, vi } from 'vitest';
import { MENSAJE_BLOQUEO, resolverLoginAdmin, type AdminFila } from './login-admin';

const AHORA = new Date('2027-02-01T12:00:00Z');

const admin = (cambios: Partial<AdminFila> = {}): AdminFila => ({
  id: 'a1',
  email: 'ana@arkava.com.co',
  nombre: 'Ana',
  password_hash: 'hash-ana',
  activo: true,
  sesion_version: 1,
  bloqueado_hasta: null,
  ...cambios,
});

const deps = (fila: AdminFila | null, passwordCorrecta = 'secreto-largo-1') => ({
  buscar: vi.fn(async () => fila),
  verificar: vi.fn(async (pass: string, hash: string | null) => hash !== null && pass === passwordCorrecta),
  registrarIntento: vi.fn(async () => null),
  ahora: AHORA,
});

const GENERICO = 'Correo o contraseña incorrectos.';

describe('resolverLoginAdmin', () => {
  it('correo inexistente da error genérico y aun así corre bcrypt', async () => {
    const d = deps(null);
    expect(await resolverLoginAdmin({ email: 'x@y.co', password: 'a' }, d)).toEqual({ ok: false, error: GENERICO });
    expect(d.verificar).toHaveBeenCalledWith('a', null);
  });

  it('admin inactivo da error genérico', async () => {
    const d = deps(admin({ activo: false }));
    expect(await resolverLoginAdmin({ email: 'ana@arkava.com.co', password: 'secreto-largo-1' }, d)).toEqual({
      ok: false,
      error: GENERICO,
    });
  });

  it('bloqueado no verifica la contraseña', async () => {
    const d = deps(admin({ bloqueado_hasta: '2027-02-01T12:10:00Z' }));
    expect(await resolverLoginAdmin({ email: 'ana@arkava.com.co', password: 'secreto-largo-1' }, d)).toEqual({
      ok: false,
      error: MENSAJE_BLOQUEO,
    });
    expect(d.verificar).not.toHaveBeenCalled();
  });

  it('un bloqueo vencido ya no bloquea', async () => {
    const d = deps(admin({ bloqueado_hasta: '2027-02-01T11:00:00Z' }));
    const r = await resolverLoginAdmin({ email: 'ana@arkava.com.co', password: 'secreto-largo-1' }, d);
    expect(r.ok).toBe(true);
  });

  it('contraseña mala registra el fallo', async () => {
    const d = deps(admin());
    expect(await resolverLoginAdmin({ email: 'ana@arkava.com.co', password: 'otra' }, d)).toEqual({
      ok: false,
      error: GENERICO,
    });
    expect(d.registrarIntento).toHaveBeenCalledWith('a1', false);
  });

  it('el quinto fallo informa el bloqueo', async () => {
    const d = deps(admin());
    d.registrarIntento.mockResolvedValueOnce('2027-02-01T12:15:00Z' as never);
    expect(await resolverLoginAdmin({ email: 'ana@arkava.com.co', password: 'otra' }, d)).toEqual({
      ok: false,
      error: MENSAJE_BLOQUEO,
    });
  });

  it('contraseña correcta entra y reinicia el contador', async () => {
    const d = deps(admin());
    const r = await resolverLoginAdmin({ email: 'ana@arkava.com.co', password: 'secreto-largo-1' }, d);
    expect(r).toEqual({ ok: true, admin: admin() });
    expect(d.registrarIntento).toHaveBeenCalledWith('a1', true);
  });

  it('el correo se busca en minúsculas y sin espacios', async () => {
    const d = deps(admin());
    await resolverLoginAdmin({ email: '  ANA@Arkava.com.co ', password: 'secreto-largo-1' }, d);
    expect(d.buscar).toHaveBeenCalledWith('ana@arkava.com.co');
  });

  it('campos vacíos no consultan la base', async () => {
    const d = deps(admin());
    const r = await resolverLoginAdmin({ email: '', password: '' }, d);
    expect(r.ok).toBe(false);
    expect(d.buscar).not.toHaveBeenCalled();
  });
});
