import { describe, expect, it } from 'vitest';
import { leerCsv, validarImportacion } from './importar';

const ENCABEZADO = 'Cédula;Nombres;Apellidos;Teléfono;Correo;Cargo;Fecha ingreso;Tipo pago;Tarifa diaria;Tipo contrato;Inicio contrato;Fin contrato;Banco;Tipo cuenta;Número cuenta';

describe('leerCsv', () => {
  it('separador ; o , , comillas, BOM y filas vacías', () => {
    expect(leerCsv('﻿a;b\r\n1;"x;y"\r\n\r\n')).toEqual([['a', 'b'], ['1', 'x;y']]);
    expect(leerCsv('a,b\n"con ""comillas""",2\n')).toEqual([['a', 'b'], ['con "comillas"', '2']]);
  });
});

describe('validarImportacion', () => {
  const fila = (c: Partial<Record<string, string>> = {}) =>
    [
      c.cedula ?? '1.036.123.456',
      c.nombres ?? 'Luis',
      c.apellidos ?? 'Gómez',
      c.telefono ?? '3001234567',
      c.correo ?? '',
      c.cargo ?? 'Oficial',
      c.ingreso ?? '01/02/2027',
      c.pago ?? 'Día',
      c.tarifa ?? '$ 80.000',
      c.contrato ?? 'Obra labor',
      c.inicio ?? '2027-02-01',
      c.fin ?? '',
      c.banco ?? 'Bancolombia',
      c.tipoCuenta ?? 'Ahorros',
      c.cuenta ?? '123-456789-01',
    ].join(';');

  it('convierte una fila válida con las mismas reglas del formulario', () => {
    const r = validarImportacion(`${ENCABEZADO}\n${fila()}`, '2027-02-10', new Set());
    expect(r.errores).toEqual([]);
    expect(r.validas[0]).toMatchObject({
      fila: 2,
      datos: {
        documento: '1036123456',
        nombres: 'Luis',
        fecha_ingreso: '2027-02-01',
        tipo_pago: 'dia',
        contrato: { tipo: 'obra_labor', fecha_inicio: '2027-02-01', fecha_fin: null },
        tarifa: { diaria: 80000, vigente_desde: '2027-02-01' },
        cuenta: { banco: 'bancolombia', tipo_cuenta: 'ahorros', numero: '12345678901' },
      },
    });
  });

  it('errores por fila en español; cédulas repetidas en el archivo o ya existentes', () => {
    const texto = [ENCABEZADO, fila(), fila(), fila({ cedula: '999', nombres: '' }), fila({ cedula: '55555555', pago: 'quincenal' })].join('\n');
    const r = validarImportacion(texto, '2027-02-10', new Set(['55555555']));
    expect(r.validas.map((v) => v.fila)).toEqual([2]);
    expect(r.errores.map((e) => [e.fila, e.mensajes[0]])).toEqual([
      [3, 'La cédula 1036123456 está repetida en el archivo.'],
      [4, 'Escribe la cédula completa.'],
      [5, 'La cédula 55555555 ya existe en la plataforma.'],
    ]);
    expect(r.errores[1].mensajes).toContain('Escribe los nombres.');
  });

  it('acepta columnas en otro orden y sin las opcionales; destajo sin tarifa', () => {
    const texto = 'nombres,apellidos,cedula,tipo_pago,tipo_contrato,inicio_contrato\nAna,Ruiz,43123456,destajo,prestacion servicios,2027-02-01';
    const r = validarImportacion(texto, '2027-02-10', new Set());
    expect(r.errores).toEqual([]);
    expect(r.validas[0].datos).toMatchObject({ documento: '43123456', tipo_pago: 'destajo', tarifa: null, cuenta: null, contrato: { tipo: 'prestacion_servicios' } });
  });

  it('sin las columnas obligatorias avisa qué falta', () => {
    expect(validarImportacion('nombres;apellidos\nAna;Ruiz', '2027-02-10', new Set()).faltan).toEqual(['cedula', 'tipo_pago', 'tipo_contrato', 'inicio_contrato']);
  });
});
