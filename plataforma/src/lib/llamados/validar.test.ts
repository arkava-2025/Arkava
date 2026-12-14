import { describe, expect, it } from 'vitest';
import { contenidoCoincide, validarArchivoFirma, validarLlamado } from './validar';

const UUID = '3f2b1c4d-5e6f-4a7b-8c9d-0e1f2a3b4c5d';
const fd = (c: Record<string, string>) => {
  const f = new FormData();
  for (const [k, v] of Object.entries(c)) f.append(k, v);
  return f;
};

describe('validarLlamado', () => {
  it('acepta un llamado manual completo', () => {
    const r = validarLlamado(fd({ empleado_id: UUID, fecha: '2027-02-03', motivo: 'otro', descripcion: ' Uso indebido de herramientas ' }), '2027-02-04');
    expect(r.ok && r.datos).toEqual({ empleado_id: UUID, fecha: '2027-02-03', motivo: 'otro', descripcion: 'Uso indebido de herramientas' });
  });

  it('rechaza fecha futura, motivo inválido, sin descripción o descripción muy larga', () => {
    const base = { empleado_id: UUID, fecha: '2027-02-03', motivo: 'otro', descripcion: 'x' };
    expect(validarLlamado(fd({ ...base, fecha: '2027-02-05' }), '2027-02-04').ok).toBe(false);
    expect(validarLlamado(fd({ ...base, motivo: 'chisme' }), '2027-02-04').ok).toBe(false);
    expect(validarLlamado(fd({ ...base, descripcion: '  ' }), '2027-02-04').ok).toBe(false);
    expect(validarLlamado(fd({ ...base, descripcion: 'x'.repeat(1201) }), '2027-02-04').ok).toBe(false);
    expect(validarLlamado(fd({ ...base, empleado_id: 'abc' }), '2027-02-04').ok).toBe(false);
  });
});

describe('validarArchivoFirma', () => {
  it('opcional; si viene debe ser JPG, PNG o PDF de hasta 1,5 MB', () => {
    expect(validarArchivoFirma(null)).toEqual({ ok: true, archivo: null });
    expect(validarArchivoFirma(new File([], ''))).toEqual({ ok: true, archivo: null });
    expect(validarArchivoFirma(new File(['x'], 'firma.jpg', { type: 'image/jpeg' }))).toMatchObject({ ok: true, extension: 'jpg' });
    expect(validarArchivoFirma(new File(['x'], 'f.pdf', { type: 'application/pdf' }))).toMatchObject({ ok: true, extension: 'pdf' });
    expect(validarArchivoFirma(new File(['x'], 'f.gif', { type: 'image/gif' })).ok).toBe(false);
    expect(validarArchivoFirma(new File([new Uint8Array(1_600_000)], 'f.png', { type: 'image/png' })).ok).toBe(false);
  });
});

describe('contenidoCoincide', () => {
  it('el contenido debe ser del tipo declarado', () => {
    expect(contenidoCoincide(new Uint8Array([0x25, 0x50, 0x44, 0x46, 0x2d]), 'application/pdf')).toBe(true);
    expect(contenidoCoincide(new Uint8Array([0xff, 0xd8, 0xff, 0xe0]), 'image/jpeg')).toBe(true);
    expect(contenidoCoincide(new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d]), 'image/png')).toBe(true);
    expect(contenidoCoincide(new TextEncoder().encode('<html>'), 'image/jpeg')).toBe(false);
    expect(contenidoCoincide(new Uint8Array([0xff, 0xd8, 0xff]), 'application/pdf')).toBe(false);
  });
});
