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

describe('validarImportacion — lo que hace Excel', () => {
  const ENC = 'Cédula;Nombres;Apellidos;Tipo de pago;Tarifa diaria;Tipo de contrato;Inicio de contrato;Número de cuenta;Banco;Tipo de cuenta;Fecha de ingreso';
  const fila = (tarifa: string, cuenta = '12345678901', cedula = '71234567') => `${cedula};Ana;Ruiz;Día;${tarifa};Obra labor;01/02/2027;${cuenta};Bancolombia;Ahorros;01/02/2027`;

  it('la tarifa con decimales o signo de pesos no se multiplica', () => {
    for (const [tarifa, esperado] of [['$ 80.000,00', 80000], ['80.000,50', 80000.5], ['85000', 85000]] as const) {
      const r = validarImportacion(`${ENC}\n${fila(tarifa)}`, '2027-02-10', new Set());
      expect(r.validas[0]?.datos.tarifa?.diaria).toBe(esperado);
    }
  });

  it('reconoce encabezados con "de" y avisa las columnas que no entiende', () => {
    const r = validarImportacion(`${ENC};Talla de dotación\n${fila('80000')};M`, '2027-02-10', new Set());
    expect(r.validas[0].datos).toMatchObject({ fecha_ingreso: '2027-02-01', cuenta: { numero: '12345678901', tipo_cuenta: 'ahorros' } });
    expect(r.ignoradas).toEqual(['Talla de dotación']);
  });

  it('números que Excel convirtió a notación científica no pasan', () => {
    const r = validarImportacion(`${ENC}\n${fila('80000', '1,23457E+11')}`, '2027-02-10', new Set());
    expect(r.errores[0].mensajes[0]).toBe('El número de cuenta salió de Excel como 1,23457E+11: formatea esa columna como Texto y vuelve a guardar.');
  });

  it('un archivo que no está en UTF-8 se rechaza con instrucciones', () => {
    expect(validarImportacion('C�dula;Nombres\n1;Ana', '2027-02-10', new Set()).noUtf8).toBe(true);
  });

  it('una comilla suelta dentro de una celda no mezcla filas', () => {
    expect(leerCsv('a;b\n1/2";x\n3;y')).toEqual([['a', 'b'], ['1/2"', 'x'], ['3', 'y']]);
  });

  it('avisa si el archivo trae más filas de las que se leen', () => {
    const filas = Array.from({ length: 502 }, (_, i) => fila('80000', '12345678901', String(70000000 + i)));
    expect(validarImportacion(`${ENC}\n${filas.join('\n')}`, '2027-02-10', new Set()).recortadas).toBe(2);
  });
});

describe('validarImportacion — obra y rol', () => {
  const ENC = 'Cédula;Nombres;Apellidos;Tipo pago;Tipo contrato;Inicio contrato;Obra;Rol';
  const f = (cedula: string, obra = '', rol = '') => `${cedula};Ana;Pérez;Destajo;Obra labor;01/02/2027;${obra};${rol}`;
  const obras = [
    { id: 'p1', nombre: 'Edificio Norte', codigo: 'ARK-2027-001' },
    { id: 'p2', nombre: 'Casa Envigado', codigo: 'ARK-2027-002' },
  ];
  const leer = (...filas: string[]) => validarImportacion([ENC, ...filas].join('\n'), '2027-02-10', new Set(), obras);

  it('asigna por nombre (sin tildes ni mayúsculas) o por código, desde el inicio del contrato', () => {
    const r = leer(f('710000001', 'edificio norte'), f('710000002', 'ARK-2027-002', 'Encargado'), f('710000003'));
    expect(r.errores).toEqual([]);
    expect(r.validas.map((v) => v.obra)).toEqual([
      { proyecto_id: 'p1', obra: 'Edificio Norte', rol: 'trabajador', desde: '2027-02-01' },
      { proyecto_id: 'p2', obra: 'Casa Envigado', rol: 'encargado', desde: '2027-02-01' },
      null,
    ]);
  });

  it('obra desconocida, rol inválido, rol sin obra y dos encargados en la misma obra', () => {
    const r = leer(f('710000004', 'Torre Sur'), f('710000005', 'Edificio Norte', 'jefe'), f('710000006', '', 'trabajador'), f('710000007', 'Edificio Norte', 'encargado'), f('710000008', 'Edificio Norte', 'encargado'));
    expect(r.errores.map((e) => [e.fila, e.mensajes.join(' ')])).toEqual([
      [2, 'No hay una obra activa llamada "Torre Sur" (usa el nombre o el código de Obras).'],
      [3, 'El rol "jefe" no existe: escribe trabajador o encargado.'],
      [4, 'Pusiste rol pero no la obra.'],
      [6, 'La obra Edificio Norte ya tiene encargado en la fila 5: solo puede haber uno.'],
    ]);
    expect(r.validas.map((v) => v.fila)).toEqual([5]);
  });

  it('dos importaciones seguidas no comparten resultados', () => {
    leer(f('710000009'));
    expect(leer(f('7100000010')).validas).toHaveLength(1);
  });
});
