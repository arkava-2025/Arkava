import { describe, expect, it, vi } from 'vitest';
import { MENSAJE_BLOQUEO } from './login-admin';
import { resolverLoginSomos, validarSesionEmpleado, type EmpleadoFila } from './login-somos';

const AHORA = new Date('2027-02-01T12:00:00Z');
const GENERICO = 'Cédula o PIN incorrectos.';

const empleado = (cambios: Partial<EmpleadoFila> = {}): EmpleadoFila => ({
  id: 'e1',
  documento: '1036123456',
  nombres: 'Luis',
  apellidos: 'Gómez',
  estado: 'activo',
  pin_hash: 'hash-1234',
  sesion_version: 1,
  pin_bloqueado_hasta: null,
  ...cambios,
});

const deps = (fila: EmpleadoFila | null, { ipOk = true } = {}) => ({
  buscar: vi.fn(async (doc: string) => (fila && fila.documento === doc ? fila : null)),
  verificar: vi.fn(async (pin: string, hash: string | null) => hash !== null && pin === '1234'),
  registrarIntento: vi.fn(async () => null as string | null),
  ipPermitida: vi.fn(async () => ipOk),
  registrarFalloIp: vi.fn(async () => {}),
  ahora: AHORA,
});

const login = (documento: string, pin: string, d: ReturnType<typeof deps>) =>
  resolverLoginSomos({ documento, pin, ip: '1.2.3.4' }, d);

describe('resolverLoginSomos', () => {
  it('IP bloqueada no busca al empleado', async () => {
    const d = deps(empleado(), { ipOk: false });
    expect(await login('1036123456', '1234', d)).toEqual({ ok: false, error: MENSAJE_BLOQUEO });
    expect(d.buscar).not.toHaveBeenCalled();
  });

  it('PIN con formato inválido da error genérico y cuenta para la IP', async () => {
    const d = deps(empleado());
    expect(await login('1036123456', '12a4', d)).toEqual({ ok: false, error: GENERICO });
    expect(d.registrarFalloIp).toHaveBeenCalledWith('1.2.3.4');
    expect(d.buscar).not.toHaveBeenCalled();
  });

  it('la cédula con puntos y espacios encuentra al empleado', async () => {
    const d = deps(empleado());
    expect((await login(' 1.036.123.456 ', '1234', d)).ok).toBe(true);
  });

  it('cédula inexistente da error genérico, corre bcrypt y cuenta para la IP', async () => {
    const d = deps(empleado());
    expect(await login('999', '1234', d)).toEqual({ ok: false, error: GENERICO });
    expect(d.verificar).toHaveBeenCalledWith('1234', null);
    expect(d.registrarFalloIp).toHaveBeenCalled();
  });

  it('empleado retirado da error genérico', async () => {
    const d = deps(empleado({ estado: 'retirado' }));
    expect(await login('1036123456', '1234', d)).toEqual({ ok: false, error: GENERICO });
  });

  it('PIN malo registra el fallo del empleado y de la IP', async () => {
    const d = deps(empleado());
    expect(await login('1036123456', '9999', d)).toEqual({ ok: false, error: GENERICO });
    expect(d.registrarIntento).toHaveBeenCalledWith('e1', false);
    expect(d.registrarFalloIp).toHaveBeenCalled();
  });

  it('empleado bloqueado recibe el mensaje de bloqueo', async () => {
    const d = deps(empleado({ pin_bloqueado_hasta: 'infinity' }));
    expect(await login('1036123456', '1234', d)).toEqual({ ok: false, error: MENSAJE_BLOQUEO });
    expect(d.verificar).not.toHaveBeenCalled();
  });

  it('PIN correcto entra', async () => {
    const d = deps(empleado());
    expect(await login('1036123456', '1234', d)).toEqual({ ok: true, empleado: empleado() });
    expect(d.registrarIntento).toHaveBeenCalledWith('e1', true);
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
