import { describe, expect, it } from 'vitest';
import { validarIncapacidad, validarSolicitudPermiso } from './solicitudes';

const fd = (c: Record<string, string>) => {
  const f = new FormData();
  for (const [k, v] of Object.entries(c)) f.append(k, v);
  return f;
};
const HOY = '2027-02-10';

describe('validarSolicitudPermiso', () => {
  it('día(s) y salida temprana con hora', () => {
    expect(validarSolicitudPermiso(fd({ tipo: 'dias', fecha_inicio: '2027-02-15', fecha_fin: '2027-02-16', motivo: 'Matrimonio de mi hermana' }), HOY)).toEqual({
      ok: true,
      datos: { tipo: 'dias', fecha_inicio: '2027-02-15', fecha_fin: '2027-02-16', hora: null, motivo: 'Matrimonio de mi hermana' },
    });
    expect(validarSolicitudPermiso(fd({ tipo: 'salida_temprana', fecha_inicio: '2027-02-11', hora: '14:00', motivo: 'Cita médica' }), HOY)).toMatchObject({
      ok: true,
      datos: { fecha_fin: '2027-02-11', hora: '14:00' },
    });
  });

  it('se puede justificar hasta 7 días atrás y pedir hasta 90 días adelante; máximo 30 días seguidos', () => {
    const p = (inicio: string, fin = inicio) => validarSolicitudPermiso(fd({ tipo: 'dias', fecha_inicio: inicio, fecha_fin: fin, motivo: 'x' }), HOY).ok;
    expect(p('2027-02-03')).toBe(true);
    expect(p('2027-02-02')).toBe(false);
    expect(p('2027-05-11')).toBe(true);
    expect(p('2027-05-12')).toBe(false);
    expect(p('2027-02-11', '2027-03-12')).toBe(true);
    expect(p('2027-02-11', '2027-03-13')).toBe(false);
  });

  it('sin motivo o salida sin hora no pasa', () => {
    expect(validarSolicitudPermiso(fd({ tipo: 'dias', fecha_inicio: '2027-02-11', motivo: ' ' }), HOY).ok).toBe(false);
    expect(validarSolicitudPermiso(fd({ tipo: 'llegada_tarde', fecha_inicio: '2027-02-11', motivo: 'x' }), HOY).ok).toBe(false);
  });
});

describe('validarIncapacidad', () => {
  it('tipo, fechas y entidad', () => {
    expect(validarIncapacidad(fd({ tipo: 'enfermedad_general', fecha_inicio: '2027-02-08', fecha_fin: '2027-02-12', entidad: 'Sura EPS', observacion: '' }), HOY)).toEqual({
      ok: true,
      datos: { tipo: 'enfermedad_general', fecha_inicio: '2027-02-08', fecha_fin: '2027-02-12', entidad: 'Sura EPS', observacion: null },
    });
  });

  it('desde hasta 30 días atrás; fin después del inicio; máximo 180 días; entidad obligatoria', () => {
    const i = (c: Record<string, string>) =>
      validarIncapacidad(fd({ tipo: 'licencia', fecha_inicio: '2027-02-08', fecha_fin: '2027-02-12', entidad: 'Sura', ...c }), HOY).ok;
    expect(i({ fecha_inicio: '2027-01-11', fecha_fin: '2027-01-12' })).toBe(true);
    expect(i({ fecha_inicio: '2027-01-10', fecha_fin: '2027-01-12' })).toBe(false);
    expect(i({ fecha_fin: '2027-02-07' })).toBe(false);
    expect(i({ fecha_fin: '2027-08-08' })).toBe(false);
    expect(i({ entidad: '' })).toBe(false);
    expect(i({ tipo: 'gripa' })).toBe(false);
    expect(i({ tipo: 'toString' })).toBe(false);
    // 180 días contando el primero y el último.
    expect(i({ fecha_inicio: '2027-02-10', fecha_fin: '2027-08-08' })).toBe(true);
    expect(i({ fecha_inicio: '2027-02-10', fecha_fin: '2027-08-09' })).toBe(false);
  });
});
