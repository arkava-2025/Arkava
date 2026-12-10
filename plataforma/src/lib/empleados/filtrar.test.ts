import { describe, expect, it } from 'vitest';
import { filtrarEmpleados } from './filtrar';

const e = (nombres: string, apellidos: string, documento: string, estado = 'activo', tipo_pago = 'dia') =>
  ({ nombres, apellidos, documento, estado, tipo_pago }) as const;

const LISTA = [
  e('José', 'Zapata', '1036120001'),
  e('Ana', 'Álvarez', '7000111', 'activo', 'destajo'),
  e('Luis', 'Mejía', '1036129999', 'retirado'),
];

describe('filtrarEmpleados', () => {
  it('busca sin tildes ni mayúsculas', () => {
    expect(filtrarEmpleados(LISTA, { q: 'jose' }).map((x) => x.nombres)).toEqual(['José']);
    expect(filtrarEmpleados(LISTA, { q: 'ALVAREZ' }).map((x) => x.nombres)).toEqual(['Ana']);
  });

  it('busca por cédula aunque se escriba con puntos', () => {
    expect(filtrarEmpleados(LISTA, { q: '1.036.12' }).map((x) => x.nombres)).toEqual(['José']);
  });

  it('por defecto oculta retirados y con todos los muestra', () => {
    expect(filtrarEmpleados(LISTA, {})).toHaveLength(2);
    expect(filtrarEmpleados(LISTA, { estado: 'todos' })).toHaveLength(3);
    expect(filtrarEmpleados(LISTA, { estado: 'retirado' }).map((x) => x.nombres)).toEqual(['Luis']);
  });

  it('filtra por tipo de pago', () => {
    expect(filtrarEmpleados(LISTA, { tipoPago: 'destajo' }).map((x) => x.nombres)).toEqual(['Ana']);
  });

  it('ordena por apellidos', () => {
    expect(filtrarEmpleados(LISTA, { estado: 'todos' }).map((x) => x.apellidos)).toEqual(['Álvarez', 'Mejía', 'Zapata']);
  });
});
