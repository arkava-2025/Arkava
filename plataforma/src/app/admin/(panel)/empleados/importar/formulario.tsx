'use client';

import { useActionState } from 'react';
import { Aviso, BotonPrimario, Seccion } from '@/components/panel/ui';
import { HojaPines } from '@/components/panel/hoja-pines';
import { importar, previsualizar, type EstadoImportar } from './acciones';

const PLANTILLA =
  'Cédula;Nombres;Apellidos;Teléfono;Correo;Cargo;Fecha ingreso;Tipo pago;Tarifa diaria;Tipo contrato;Inicio contrato;Fin contrato;Banco;Tipo cuenta;Número cuenta\n' +
  '1036123456;Luis Alberto;Gómez Ruiz;3001234567;;Oficial;01/02/2027;Día;80.000;Obra labor;01/02/2027;;Bancolombia;Ahorros;12345678901\n';

export const Importar = () => {
  const [vista, previa] = useActionState<EstadoImportar, FormData>(previsualizar, {});
  const [resultado, crear] = useActionState<EstadoImportar, FormData>(importar, {});

  if (resultado.pines) {
    return (
      <div className="flex flex-col gap-4">
        <Aviso tipo="exito">Se crearon {resultado.pines.length} empleados, cada uno con un PIN temporal.</Aviso>
        {resultado.fallidos?.length ? (
          <Aviso>
            No se pudieron crear: {resultado.fallidos.map((f) => `${f.nombre} (${f.error})`).join('; ')}
          </Aviso>
        ) : null}
        <HojaPines pines={resultado.pines} />
      </div>
    );
  }

  const r = vista.resumen;
  return (
    <div className="flex flex-col gap-5">
      <Seccion titulo="1. Prepara el archivo" descripcion="En Excel: una fila por persona y, al guardar, elige “CSV UTF-8 (delimitado por comas)”.">
        <ul className="list-disc space-y-1 pl-5 text-sm text-neutral-700">
          <li>Obligatorias: cédula, nombres, apellidos, tipo de pago (día, destajo o mixto), tipo de contrato (obra labor o prestación de servicios) e inicio del contrato.</li>
          <li>Opcionales: teléfono, correo, cargo, fecha de ingreso, tarifa diaria (obligatoria si el pago es por día o mixto), fin del contrato, banco, tipo de cuenta y número.</li>
          <li>Fechas como 01/02/2027 o 2027-02-01. Valores con o sin puntos (80.000).</li>
        </ul>
        <a
          href={`data:text/csv;charset=utf-8,${encodeURIComponent('﻿' + PLANTILLA)}`}
          download="plantilla-empleados-arkava.csv"
          className="mt-3 inline-block text-sm font-medium text-marca underline"
        >
          Descargar plantilla →
        </a>
      </Seccion>

      <Seccion titulo="2. Carga el archivo y revisa">
        <form action={previa} className="flex flex-wrap items-center gap-3">
          <input type="file" name="archivo" accept=".csv,text/csv" required className="text-sm" />
          <BotonPrimario pendiente="Revisando…">Revisar archivo</BotonPrimario>
        </form>
        {vista.error ? <div className="mt-3"><Aviso>{vista.error}</Aviso></div> : null}
        {resultado.error ? <div className="mt-3"><Aviso>{resultado.error}</Aviso></div> : null}
        {r?.faltan.length ? <div className="mt-3"><Aviso>Al archivo le faltan estas columnas: {r.faltan.join(', ')}.</Aviso></div> : null}
        {r && !r.faltan.length ? (
          <div className="mt-4 flex flex-col gap-4">
            <p className="text-sm">
              <strong className="text-marca">{r.validas.length} {r.validas.length === 1 ? 'listo' : 'listos'} para crear</strong>
              {r.errores.length ? <> · <strong className="text-red-700">{r.errores.length} con errores</strong> (corrígelos en el archivo y vuelve a cargarlo, o créalos sin ellos)</> : null}
            </p>
            {r.errores.length ? (
              <ul className="divide-y divide-neutral-100 rounded-xl border border-red-200 bg-red-50/40 text-sm">
                {r.errores.map((e) => (
                  <li key={e.fila} className="px-3 py-2">
                    <strong>Fila {e.fila}</strong> · {e.nombre}: <span className="text-red-800">{e.mensajes.join(' ')}</span>
                  </li>
                ))}
              </ul>
            ) : null}
            {r.validas.length ? (
              <details className="text-sm">
                <summary className="cursor-pointer text-neutral-700">Ver {r.validas.length === 1 ? 'el que se va' : `los ${r.validas.length} que se van`} a crear</summary>
                <ul className="mt-2 grid gap-1 sm:grid-cols-2">
                  {r.validas.map((v) => (
                    <li key={v.fila}>{v.nombre} <span className="text-neutral-500">· {v.documento}</span></li>
                  ))}
                </ul>
              </details>
            ) : null}
            {r.validas.length ? (
              <form action={crear}>
                <input type="hidden" name="texto" value={vista.texto ?? ''} />
                <BotonPrimario pendiente="Creando empleados…">Crear {r.validas.length} {r.validas.length === 1 ? 'empleado y generar su PIN' : 'empleados y generar sus PIN'}</BotonPrimario>
              </form>
            ) : null}
          </div>
        ) : null}
      </Seccion>
    </div>
  );
};
