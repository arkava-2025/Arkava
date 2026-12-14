import { describe, expect, it, vi } from 'vitest';
import { ErrorNegocio, procesarMarcacion, type DepsMarcacion } from './marcar';

const ID = '3f2b1c4d-5e6f-4a7b-8c9d-0e1f2a3b4c5d';
const EMPLEADO = '11111111-2222-4333-8444-555555555555';
const AHORA = new Date('2027-02-01T11:58:00Z'); // 6:58 en Bogotá
const FOTO = new Uint8Array(30_000);

const deps = (cambios: Partial<DepsMarcacion> = {}): DepsMarcacion => ({
  dispositivo: { id: 'd1', proyecto_id: 'p1' },
  proyecto: { hora_entrada: '07:00', corte_puntos_min: 10, corte_tarde_min: 20, corte_grave_min: 30 },
  asignadoHoy: vi.fn(async () => true),
  buscarPinHash: vi.fn(async () => 'hash'),
  verificar: vi.fn(async (pin: string) => pin === '4821'),
  reservarIntento: vi.fn(async () => true),
  confirmarIntento: vi.fn(async () => {}),
  subirFoto: vi.fn(async () => {}),
  registrar: vi.fn(async () => ({ id: ID, tipo: 'entrada' as const, hora: AHORA.toISOString(), estado: 'valida' as const, nueva: true })),
  ahora: AHORA,
  ...cambios,
});

const entrada = (cambios = {}) => ({
  id: ID,
  empleadoId: EMPLEADO,
  pin: '4821',
  foto: FOTO,
  horaDispositivo: AHORA.toISOString(),
  offline: false,
  ...cambios,
});

describe('procesarMarcacion', () => {
  it('tablet no emparejada o sin obra es 401 (la tablet debe conservar su cola)', async () => {
    expect((await procesarMarcacion(entrada(), deps({ dispositivo: null }))).status).toBe(401);
    expect((await procesarMarcacion(entrada(), deps({ dispositivo: { id: 'd1', proyecto_id: null }, proyecto: null }))).status).toBe(401);
  });

  it('sin conexión con el reloj de la tablet adelantado se acepta (queda en revisión)', async () => {
    const r = await procesarMarcacion(entrada({ pin: undefined, offline: true, horaDispositivo: '2027-02-01T13:30:00Z' }), deps());
    expect(r.status).toBe(200);
  });

  it('id o foto inválidos son 400', async () => {
    expect((await procesarMarcacion(entrada({ id: 'x' }), deps())).status).toBe(400);
    expect((await procesarMarcacion(entrada({ foto: new Uint8Array(0) }), deps())).status).toBe(400);
    expect((await procesarMarcacion(entrada({ foto: new Uint8Array(300_000) }), deps())).status).toBe(400);
  });

  it('quien no está asignado hoy a la obra no marca (y no gasta intentos de PIN)', async () => {
    const d = deps({ asignadoHoy: vi.fn(async () => false) });
    const r = await procesarMarcacion(entrada(), d);
    expect(r).toMatchObject({ status: 403, cuerpo: { error: 'No estás asignado a esta obra hoy.' } });
    expect(d.reservarIntento).not.toHaveBeenCalled();
  });

  it('PIN incorrecto es 403 y no registra', async () => {
    const d = deps();
    const r = await procesarMarcacion(entrada({ pin: '0000' }), d);
    expect(r).toMatchObject({ status: 403, cuerpo: { error: 'PIN incorrecto.' } });
    expect(d.registrar).not.toHaveBeenCalled();
    expect(d.confirmarIntento).not.toHaveBeenCalled();
  });

  it('PIN bloqueado es 423 sin verificar', async () => {
    const d = deps({ reservarIntento: vi.fn(async () => false) });
    expect((await procesarMarcacion(entrada(), d)).status).toBe(423);
    expect(d.verificar).not.toHaveBeenCalled();
  });

  it('en línea exige PIN de 4 dígitos', async () => {
    expect((await procesarMarcacion(entrada({ pin: undefined }), deps())).status).toBe(400);
  });

  it('entrada en línea correcta: 200 con la hora de Bogotá y el estado de llegada', async () => {
    const d = deps();
    const r = await procesarMarcacion(entrada(), d);
    expect(r).toEqual({ status: 200, cuerpo: { tipo: 'entrada', hora: '06:58', llegada: 'A tiempo', estado: 'valida', nueva: true } });
    expect(d.confirmarIntento).toHaveBeenCalledWith(EMPLEADO);
    expect(d.subirFoto).toHaveBeenCalledWith(`2027-02-01/p1/${ID}.jpg`, FOTO);
    expect(d.registrar).toHaveBeenCalledWith(expect.objectContaining({ offline: false, fotoPath: `2027-02-01/p1/${ID}.jpg` }));
  });

  it('sin conexión no pide PIN y usa el día del dispositivo', async () => {
    const d = deps();
    const r = await procesarMarcacion(entrada({ pin: undefined, offline: true, horaDispositivo: '2027-01-31T12:00:00Z' }), d);
    expect(r.status).toBe(200);
    expect(d.verificar).not.toHaveBeenCalled();
    expect(d.asignadoHoy).toHaveBeenCalledWith(EMPLEADO, 'p1', '2027-01-31');
    expect(d.registrar).toHaveBeenCalledWith(expect.objectContaining({ offline: true }));
  });

  it('sin conexión usa la obra donde se marcó, aunque la tablet ya esté en otra', async () => {
    const d = deps({ dispositivo: { id: 'd1', proyecto_id: 'p2' } });
    const OTRA = '99999999-2222-4333-8444-555555555555';
    const r = await procesarMarcacion(
      entrada({ pin: undefined, offline: true, horaDispositivo: '2027-01-31T12:00:00Z', proyectoId: OTRA }),
      d,
    );
    expect(r.status).toBe(200);
    expect(d.asignadoHoy).toHaveBeenCalledWith(EMPLEADO, OTRA, '2027-01-31');
    expect(d.registrar).toHaveBeenCalledWith(expect.objectContaining({ proyectoId: OTRA }));
  });

  it('en línea siempre manda la obra actual de la tablet', async () => {
    const d = deps();
    await procesarMarcacion(entrada({ proyectoId: '99999999-2222-4333-8444-555555555555' }), d);
    expect(d.registrar).toHaveBeenCalledWith(expect.objectContaining({ proyectoId: 'p1' }));
  });

  it('una marcación sin conexión de hace más de 7 días se rechaza', async () => {
    expect((await procesarMarcacion(entrada({ pin: undefined, offline: true, horaDispositivo: '2027-01-20T12:00:00Z' }), deps())).status).toBe(400);
  });

  it('un error de negocio de la base es 409 con su mensaje', async () => {
    const d = deps({ registrar: vi.fn(async () => Promise.reject(new ErrorNegocio('Ya registraste entrada y salida hoy'))) });
    expect(await procesarMarcacion(entrada(), d)).toEqual({ status: 409, cuerpo: { error: 'Ya registraste entrada y salida hoy' } });
  });

  it('la etiqueta usa el horario especial del empleado ese día', async () => {
    // 9:15 con entrada especial a las 9:00 → a tiempo sin puntos (con la general de 7:00 sería llamado).
    const llegada = new Date('2027-02-01T14:15:00Z');
    const d = deps({ ahora: llegada, ajustesDelDia: vi.fn(async () => ({ horaEntrada: '09:00', opcional: false })) });
    d.registrar = vi.fn(async () => ({ id: ID, tipo: 'entrada' as const, hora: llegada.toISOString(), estado: 'valida' as const, nueva: true }));
    expect((await procesarMarcacion(entrada({ horaDispositivo: llegada.toISOString() }), d)).cuerpo).toMatchObject({ llegada: 'A tiempo, sin puntos' });
  });

  it('en domingo o festivo una llegada tarde no anuncia llamado', async () => {
    const tarde = new Date('2027-02-07T12:45:00Z'); // 7:45
    const d = deps({ ahora: tarde, ajustesDelDia: vi.fn(async () => ({ horaEntrada: null, opcional: true })) });
    d.registrar = vi.fn(async () => ({ id: ID, tipo: 'entrada' as const, hora: tarde.toISOString(), estado: 'valida' as const, nueva: true }));
    expect((await procesarMarcacion(entrada({ horaDispositivo: tarde.toISOString() }), d)).cuerpo).toMatchObject({ llegada: 'Día opcional: sin puntos' });
  });

  it('la salida no lleva estado de llegada', async () => {
    const d = deps({ registrar: vi.fn(async () => ({ id: ID, tipo: 'salida' as const, hora: '2027-02-01T21:35:00Z', estado: 'valida' as const, nueva: true })) });
    expect((await procesarMarcacion(entrada(), d)).cuerpo).toEqual({ tipo: 'salida', hora: '16:35', estado: 'valida', nueva: true });
  });
});
