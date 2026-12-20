'use client';

import { useActionState } from 'react';
import { Aviso, BotonPrimario, Seccion } from '@/components/panel/ui';
import { HojaPines } from '@/components/panel/hoja-pines';
import { formatoCOP } from '@/lib/dinero';
import { importar, previsualizar, type EstadoImportar } from './acciones';

const PLANTILLA =
  'Cédula;Nombres;Apellidos;Teléfono;Correo;Cargo;Fecha ingreso;Tipo pago;Tarifa diaria;Tipo contrato;Inicio contrato;Fin contrato;Banco;Tipo cuenta;Número cuenta\n' +
  '999000001;Nombre de ejemplo;Apellidos de ejemplo;3000000000;;Oficial;01/02/2027;Día;80.000;Obra labor;01/02/2027;;Bancolombia;Ahorros;00000000000\n';

export const Importar = () => {
  const [vista, previa] = useActionState<EstadoImportar, FormData>(previsualizar, {});
  const [resultado, crear] = useActionState<EstadoImportar, FormData>(importar, {});

  if (resultado.pines) {
    return (
      <div className="flex flex-col gap-4">
        <div className="flex flex-col gap-2 print:hidden">
          {resultado.pines.length ? (
            <Aviso tipo="exito">
              Se {resultado.pines.length === 1 ? 'creó 1 empleado' : `crearon ${resultado.pines.length} empleados`}, cada uno con su PIN inicial: los últimos 4 dígitos de su cédula.
            </Aviso>
          ) : (
            <Aviso>No se creó ningún empleado.</Aviso>
          )}
          {resultado.sinPin?.length ? (
            <Aviso>Se crearon pero sin PIN (genéraselo desde la Hoja de PIN): {resultado.sinPin.join(', ')}.</Aviso>
          ) : null}
          {resultado.fallidos?.length ? <Aviso>No se pudieron crear: {resultado.fallidos.map((f) => `${f.nombre} (${f.error})`).join('; ')}</Aviso> : null}
          {resultado.invalidas ? <Aviso>{resultado.invalidas} filas no se crearon porque tienen errores: corrígelas y vuelve a cargar el archivo (las ya creadas saldrán como existentes).</Aviso> : null}
        </div>
        {resultado.pines.length ? <HojaPines pines={resultado.pines} /> : null}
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
          <li>Fechas como 01/02/2027 (día/mes/año) o 2027-02-01. Valores con o sin puntos (80.000).</li>
          <li>Antes de llenar, selecciona las columnas de cédula, teléfono y número de cuenta y dales formato <strong>Texto</strong>: si no, Excel los daña (1,23E+11) o les quita los ceros iniciales.</li>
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
        {r?.ignoradas.length ? (
          <p className="mt-3 text-sm text-neutral-600">Columnas que no se reconocen y se ignoran: {r.ignoradas.join(', ')}.</p>
        ) : null}
        {r?.recortadas ? <div className="mt-3"><Aviso>El archivo trae {r.recortadas} filas de más: solo se leen las primeras 500. Divide el archivo.</Aviso></div> : null}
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
              <div className="overflow-x-auto rounded-xl border border-neutral-200">
                <p className="border-b border-neutral-100 px-3 py-2 text-xs text-neutral-500">Revisa sobre todo las tarifas antes de crear:</p>
                <table className="w-full text-left text-xs">
                  <thead className="bg-neutral-50 uppercase tracking-wide text-neutral-500">
                    <tr>
                      <th className="px-3 py-2 font-medium">Fila</th>
                      <th className="px-3 py-2 font-medium">Nombre</th>
                      <th className="px-3 py-2 font-medium">Cédula</th>
                      <th className="px-3 py-2 font-medium">Pago</th>
                      <th className="px-3 py-2 text-right font-medium">Tarifa diaria</th>
                      <th className="px-3 py-2 font-medium">Contrato</th>
                      <th className="px-3 py-2 font-medium">Cuenta</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-neutral-100">
                    {r.validas.map((v) => (
                      <tr key={v.fila}>
                        <td className="px-3 py-1.5 text-neutral-500">{v.fila}</td>
                        <td className="px-3 py-1.5 font-medium">{v.nombre}</td>
                        <td className="px-3 py-1.5 tabular-nums">{v.documento}</td>
                        <td className="px-3 py-1.5">{v.pago}</td>
                        <td className="px-3 py-1.5 text-right tabular-nums">{v.tarifa === null ? '—' : formatoCOP(v.tarifa)}</td>
                        <td className="px-3 py-1.5">{v.contrato}</td>
                        <td className="px-3 py-1.5">{v.cuenta ?? '—'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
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
