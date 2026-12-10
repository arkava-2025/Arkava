import { describe, expect, it, vi } from 'vitest';
import { MENSAJE_ADMIN, resolverLoginAdmin, type AdminFila } from './login-admin';

const admin = (cambios: Partial<AdminFila> = {}): AdminFila => ({
  id: 'a1',
  email: 'ana@arkava.com.co',
  nombre: 'Ana',
  password_hash: 'hash-ana',
  activo: true,
  sesion_version: 1,
  ...cambios,
});

const deps = (fila: AdminFila | null, { permitido = true } = {}) => ({
  buscar: vi.fn(async () => fila),
  verificar: vi.fn(async (pass: string, hash: string | null) => hash !== null && pass === 'secreto-largo-1'),
  reservarIntento: vi.fn(async () => permitido),
  confirmarIntento: vi.fn(async () => {}),
});

const login = (email: string, password: string, d: ReturnType<typeof deps>) => resolverLoginAdmin({ email, password }, d);

describe('resolverLoginAdmin', () => {
  it('correo inexistente da el mensaje genérico y aun así corre bcrypt', async () => {
    const d = deps(null);
    expect(await login('x@y.co', 'a', d)).toEqual({ ok: false, error: MENSAJE_ADMIN });
    expect(d.verificar).toHaveBeenCalledWith('a', null);
  });

  it('admin inactivo da el mensaje genérico', async () => {
    const d = deps(admin({ activo: false }));
    expect(await login('ana@arkava.com.co', 'secreto-largo-1', d)).toEqual({ ok: false, error: MENSAJE_ADMIN });
  });

  it('el intento se reserva antes de verificar la contraseña', async () => {
    const d = deps(admin());
    await login('ana@arkava.com.co', 'otra', d);
    expect(d.reservarIntento.mock.invocationCallOrder[0]).toBeLessThan(d.verificar.mock.invocationCallOrder[0]);
  });

  it('bloqueado responde igual que una contraseña mala (no revela que el correo existe)', async () => {
    const d = deps(admin(), { permitido: false });
    expect(await login('ana@arkava.com.co', 'secreto-largo-1', d)).toEqual({ ok: false, error: MENSAJE_ADMIN });
    // bcrypt contra el hash falso: mismo tiempo que un correo inexistente.
    expect(d.verificar).toHaveBeenCalledWith('secreto-largo-1', null);
    expect(d.confirmarIntento).not.toHaveBeenCalled();
  });

  it('contraseña mala no confirma el intento', async () => {
    const d = deps(admin());
    expect(await login('ana@arkava.com.co', 'otra', d)).toEqual({ ok: false, error: MENSAJE_ADMIN });
    expect(d.confirmarIntento).not.toHaveBeenCalled();
  });

  it('contraseña correcta entra y confirma el intento', async () => {
    const d = deps(admin());
    expect(await login('ana@arkava.com.co', 'secreto-largo-1', d)).toEqual({ ok: true, admin: admin() });
    expect(d.confirmarIntento).toHaveBeenCalledWith('a1');
  });

  it('el correo se busca en minúsculas y sin espacios', async () => {
    const d = deps(admin());
    await login('  ANA@Arkava.com.co ', 'secreto-largo-1', d);
    expect(d.buscar).toHaveBeenCalledWith('ana@arkava.com.co');
  });

  it('campos vacíos no consultan la base', async () => {
    const d = deps(admin());
    expect((await login('', '', d)).ok).toBe(false);
    expect(d.buscar).not.toHaveBeenCalled();
  });
});
