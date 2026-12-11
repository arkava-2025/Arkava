import { describe, expect, it } from 'vitest';
import { COLUMNAS_ACTIVIDAD_OBRA, validarAvanceForm, validarNovedadForm } from './reportes';

const UUID = '3f2b1c4d-5e6f-4a7b-8c9d-0e1f2a3b4c5d';
const UUID2 = '11111111-2222-4333-8444-555555555555';
const HOY = '2027-02-10';
const FOTO = Buffer.from(new Uint8Array(50_000)).toString('base64');

const fd = (campos: Record<string, string | string[]>) => {
  const f = new FormData();
  for (const [k, v] of Object.entries(campos)) for (const x of Array.isArray(v) ? v : [v]) f.append(k, x);
  return f;
};

describe('el portal obra no pide precios', () => {
  it('las columnas de actividades no incluyen valor_unitario', () => {
    expect(COLUMNAS_ACTIVIDAD_OBRA).not.toMatch(/valor/);
  });
});

describe('validarAvanceForm', () => {
  const base = { id: UUID, proyecto_actividad_id: UUID, cantidad: '40,5', fecha: HOY, participantes: [UUID, UUID2] };

  it('acepta un avance con coma decimal y cuadrilla', () => {
    const r = validarAvanceForm(fd(base), HOY);
    expect(r.ok && r.datos).toMatchObject({ cantidad: 40.5, fecha: HOY, participantes: [UUID, UUID2], fotos: [] });
  });

  it('rechaza cantidad cero, sin cuadrilla, fecha fuera de rango y más de 3 fotos', () => {
    expect(validarAvanceForm(fd({ ...base, cantidad: '0' }), HOY).ok).toBe(false);
    expect(validarAvanceForm(fd({ ...base, participantes: [] }), HOY).ok).toBe(false);
    expect(validarAvanceForm(fd({ ...base, fecha: '2027-02-07' }), HOY).ok).toBe(false);
    expect(validarAvanceForm(fd({ ...base, fecha: '2027-02-11' }), HOY).ok).toBe(false);
    expect(validarAvanceForm(fd({ ...base, foto: [FOTO, FOTO, FOTO, FOTO] }), HOY).ok).toBe(false);
  });

  it('decodifica las fotos y rechaza las de más de 300 KB', () => {
    const r = validarAvanceForm(fd({ ...base, foto: [FOTO] }), HOY);
    expect(r.ok && r.datos.fotos[0].length).toBe(50_000);
    const grande = Buffer.from(new Uint8Array(400_000)).toString('base64');
    expect(validarAvanceForm(fd({ ...base, foto: [grande] }), HOY).ok).toBe(false);
  });
});

describe('validarNovedadForm', () => {
  it('exige tipo permitido al encargado y descripción', () => {
    expect(validarNovedadForm(fd({ id: UUID, tipo: 'material', descripcion: 'Faltó estuco' })).ok).toBe(true);
    expect(validarNovedadForm(fd({ id: UUID, tipo: 'tardanza', descripcion: 'x' })).ok).toBe(false);
    expect(validarNovedadForm(fd({ id: UUID, tipo: 'material', descripcion: ' ' })).ok).toBe(false);
  });

  it('la persona es opcional', () => {
    const r = validarNovedadForm(fd({ id: UUID, tipo: 'ausencia', descripcion: 'No vino', empleado_id: UUID2 }));
    expect(r.ok && r.datos.empleadoId).toBe(UUID2);
  });
});

describe('cantidad del avance en formato colombiano', () => {
  const base = { id: UUID, proyecto_actividad_id: UUID, fecha: HOY, participantes: [UUID] };
  const cantidad = (c: string) => {
    const r = validarAvanceForm(fd({ ...base, cantidad: c }), HOY);
    return r.ok ? r.datos.cantidad : null;
  };

  it('punto de miles y coma decimal', () => {
    expect(cantidad('1.500')).toBe(1500);
    expect(cantidad('1.500,5')).toBe(1500.5);
    expect(cantidad('40,5')).toBe(40.5);
    expect(cantidad('40.5')).toBe(40.5);
    expect(cantidad('320')).toBe(320);
  });

  it('rechaza lo que se guardaría como cero o no cabe', () => {
    expect(cantidad('0,004')).toBeNull();
    expect(cantidad('1000000000000')).toBeNull();
    expect(cantidad('abc')).toBeNull();
  });
});
