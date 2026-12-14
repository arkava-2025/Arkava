import { describe, expect, it, vi } from 'vitest';
import { MENSAJE_BLOQUEO_IP } from './login-admin';
import { MENSAJE_SOMOS, resolverLoginSomos, validarSesionEmpleado, type EmpleadoFila } from './login-somos';

const empleado = (cambios: Partial<EmpleadoFila> = {}): EmpleadoFila => ({
  id: 'e1',
  documento: '1036123456',
  nombres: 'Luis',
  apellidos: 'Gómez',
  estado: 'activo',
  pin_hash: 'hash-1234',
  pin_temporal: false,
  sesion_version: 1,
  ...cambios,
});

const deps = (fila: EmpleadoFila | null, { ipOk = true, permitido = true } = {}) => ({
  buscar: vi.fn(async (doc: string) => (fila && fila.documento === doc ? fila : null)),
  verificar: vi.fn(async (pin: string, hash: string | null) => hash !== null && pin === '1234'),
  reservarIntento: vi.fn(async () => permitido),
  confirmarIntento: vi.fn(async () => {}),
  reservarIp: vi.fn(async () => ipOk),
  liberarIp: vi.fn(async () => {}),
});

const login = (documento: string, pin: string, d: ReturnType<typeof deps>) =>
  resolverLoginSomos({ documento, pin, ip: '1.2.3.4' }, d);

describe('resolverLoginSomos', () => {
  it('IP sin cupo no busca al empleado', async () => {
    const d = deps(empleado(), { ipOk: false });
    expect(await login('1036123456', '1234', d)).toEqual({ ok: false, error: MENSAJE_BLOQUEO_IP });
    expect(d.buscar).not.toHaveBeenCalled();
  });

  it('PIN con formato inválido da el mensaje genérico sin consultar al empleado', async () => {
    const d = deps(empleado());
    expect(await login('1036123456', '12a4', d)).toEqual({ ok: false, error: MENSAJE_SOMOS });
    expect(d.buscar).not.toHaveBeenCalled();
    expect(d.liberarIp).not.toHaveBeenCalled();
  });

  it('la cédula con puntos y espacios encuentra al empleado', async () => {
    const d = deps(empleado());
    expect((await login(' 1.036.123.456 ', '1234', d)).ok).toBe(true);
  });

  it('cédula inexistente da el mensaje genérico y corre bcrypt', async () => {
    const d = deps(empleado());
    expect(await login('999', '1234', d)).toEqual({ ok: false, error: MENSAJE_SOMOS });
    expect(d.verificar).toHaveBeenCalledWith('1234', null);
    expect(d.liberarIp).not.toHaveBeenCalled();
  });

  it('empleado retirado da el mensaje genérico', async () => {
    const d = deps(empleado({ estado: 'retirado' }));
    expect(await login('1036123456', '1234', d)).toEqual({ ok: false, error: MENSAJE_SOMOS });
  });

  it('el intento se reserva antes de verificar el PIN', async () => {
    const d = deps(empleado());
    await login('1036123456', '9999', d);
    expect(d.reservarIntento.mock.invocationCallOrder[0]).toBeLessThan(d.verificar.mock.invocationCallOrder[0]);
  });

  it('bloqueado responde igual que un PIN malo (no revela que la cédula existe)', async () => {
    const d = deps(empleado(), { permitido: false });
    expect(await login('1036123456', '1234', d)).toEqual({ ok: false, error: MENSAJE_SOMOS });
    expect(d.verificar).toHaveBeenCalledWith('1234', null);
    expect(d.confirmarIntento).not.toHaveBeenCalled();
  });

  it('PIN malo no confirma ni libera', async () => {
    const d = deps(empleado());
    expect(await login('1036123456', '9999', d)).toEqual({ ok: false, error: MENSAJE_SOMOS });
    expect(d.confirmarIntento).not.toHaveBeenCalled();
    expect(d.liberarIp).not.toHaveBeenCalled();
  });

  it('PIN correcto entra, confirma el intento y libera la IP', async () => {
    const d = deps(empleado());
    expect(await login('1036123456', '1234', d)).toEqual({ ok: true, empleado: empleado() });
    expect(d.confirmarIntento).toHaveBeenCalledWith('e1');
    expect(d.liberarIp).toHaveBeenCalledWith('1.2.3.4');
  });
});

describe('validarSesionEmpleado', () => {
  const carga = { sub: 'e1', portal: 'somos' as const, v: 1 };

  it('acepta empleado activo con la misma versión', () => {
    expect(validarSesionEmpleado(carga, empleado())).toBe(true);
  });

  it('rechaza si cambió el PIN (sesion_version)', () => {
    expect(validarSesionEmpleado(carga, empleado({ sesion_version: 2 }))).toBe(false);
  });

  it('rechaza empleado inactivo o inexistente', () => {
    expect(validarSesionEmpleado(carga, empleado({ estado: 'inactivo' }))).toBe(false);
    expect(validarSesionEmpleado(carga, null)).toBe(false);
    expect(validarSesionEmpleado(null, empleado())).toBe(false);
  });
});
