'use client';

import { useActionState, type ReactNode } from 'react';
import { Aviso, BotonPrimario, CampoTexto } from '@/components/panel/ui';
import type { ParametroFila } from '@/lib/db/nomina';
import type { ReglasAdelantos } from '@/lib/db/prestamos';
import { abrir, agregarLinea, aprobarSinAvisos, cargarParalelo, cerrar, guardarAdelantos, guardarParametros, recalcular, type EstadoNomina } from './acciones';

const Mensaje = ({ e }: { e: EstadoNomina }) => (e.error ? <Aviso>{e.error}</Aviso> : e.exito ? <Aviso tipo="exito">{e.exito}</Aviso> : null);
const secundario = 'rounded-lg border border-neutral-300 bg-white px-4 py-2 text-sm font-medium text-neutral-700 hover:bg-neutral-50 disabled:opacity-50';

/** Botón de una acción de colilla (aprobar, devolver, quitar línea) que muestra el error si falla. */
export const BotonAccion = ({ accion, className, pendiente, children }: { accion: () => Promise<EstadoNomina>; className: string; pendiente: string; children: ReactNode }) => {
  const [estado, ejecutar, enCurso] = useActionState<EstadoNomina, FormData>(() => accion(), {});
  return (
    <form action={ejecutar} className="inline-flex flex-col items-start gap-1">
      <button type="submit" disabled={enCurso} className={className}>{enCurso ? pendiente : children}</button>
      {estado.error ? <span className="text-xs text-red-700">{estado.error}</span> : null}
    </form>
  );
};

export const FormAbrir = ({ sugerido }: { sugerido: string }) => {
  const [estado, accion] = useActionState<EstadoNomina, FormData>(abrir, {});
  return (
    <form action={accion} className="flex flex-wrap items-end gap-3">
      <div className="w-48"><CampoTexto etiqueta="Lunes en que empieza" name="inicio" type="date" defaultValue={sugerido} required /></div>
      <BotonPrimario pendiente="Abriendo y calculando…">Abrir periodo</BotonPrimario>
      <div className="w-full"><Mensaje e={estado} /></div>
    </form>
  );
};

export const AccionesPeriodo = ({ periodoId }: { periodoId: string }) => {
  const [r, recalc, recalculando] = useActionState<EstadoNomina, FormData>(recalcular.bind(null, periodoId), {});
  const [a, aprobar, aprobando] = useActionState<EstadoNomina, FormData>(aprobarSinAvisos.bind(null, periodoId), {});
  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap gap-2">
        <form action={recalc}>
          <button type="submit" disabled={recalculando} className={secundario}>{recalculando ? 'Recalculando…' : 'Recalcular borradores'}</button>
        </form>
        <form action={aprobar}>
          <button type="submit" disabled={aprobando} className={secundario}>{aprobando ? 'Aprobando…' : 'Aprobar las que no tienen avisos'}</button>
        </form>
      </div>
      <Mensaje e={r} />
      <Mensaje e={a} />
    </div>
  );
};

export const FormLinea = ({ liq, ruta, conceptos }: { liq: string; ruta: string; conceptos: { codigo: string; nombre: string; clase: 'devengo' | 'deduccion' }[] }) => {
  const [estado, accion] = useActionState<EstadoNomina, FormData>(agregarLinea.bind(null, liq, ruta), {});
  const campo = 'w-full rounded-lg border border-neutral-300 bg-white px-3 py-2 text-sm outline-none focus:border-marca';
  return (
    <form action={accion} className="grid gap-2 sm:grid-cols-[12rem_1fr_5rem_6rem_8rem_auto] sm:items-end">
      <label className="flex flex-col gap-1 text-xs font-medium text-neutral-600">
        Concepto
        <select name="concepto" className={campo} defaultValue="devengo:otro">
          <optgroup label="Devengos">
            {conceptos.filter((c) => c.clase === 'devengo').map((c) => <option key={c.codigo} value={`devengo:${c.codigo}`}>{c.nombre}</option>)}
          </optgroup>
          <optgroup label="Deducciones">
            {conceptos.filter((c) => c.clase === 'deduccion').map((c) => <option key={c.codigo} value={`deduccion:${c.codigo}`}>{c.nombre}</option>)}
          </optgroup>
        </select>
      </label>
      <label className="flex flex-col gap-1 text-xs font-medium text-neutral-600">Detalle<input name="detalle" required maxLength={120} className={campo} placeholder="Ej. Horas extra 3 feb" /></label>
      <label className="flex flex-col gap-1 text-xs font-medium text-neutral-600">Unidad<input name="unidad" defaultValue="UND" maxLength={8} className={campo} /></label>
      <label className="flex flex-col gap-1 text-xs font-medium text-neutral-600">Cantidad<input name="cantidad" defaultValue="1" inputMode="decimal" className={campo} /></label>
      <label className="flex flex-col gap-1 text-xs font-medium text-neutral-600">Valor unitario<input name="valor" inputMode="numeric" required className={campo} placeholder="Ej. 15.000" /></label>
      <BotonPrimario pendiente="Agregando…">Agregar</BotonPrimario>
      <div className="sm:col-span-6"><Mensaje e={estado} /></div>
    </form>
  );
};

export const FormParalelo = ({ periodoId }: { periodoId: string }) => {
  const [estado, accion] = useActionState<EstadoNomina, FormData>(cargarParalelo.bind(null, periodoId), {});
  return (
    <form action={accion} className="flex flex-col gap-2">
      <textarea
        name="texto"
        rows={6}
        className="w-full rounded-lg border border-neutral-300 px-3 py-2 font-mono text-sm outline-none focus:border-marca"
        placeholder={'Una persona por línea: cédula;neto (o nombre;cédula;neto)\n1036000000;1.250.000'}
      />
      <div><BotonPrimario pendiente="Cargando…">Cargar netos del Excel</BotonPrimario></div>
      <Mensaje e={estado} />
    </form>
  );
};

export const FormParametros = ({ base }: { base: ParametroFila | null }) => {
  const [estado, accion] = useActionState<EstadoNomina, FormData>(guardarParametros, {});
  const pct = (n: number | undefined) => (n === undefined ? '' : String(Math.round(n * 10000) / 100));
  return (
    <form action={accion} className="flex flex-col gap-3">
      <div className="grid gap-3 sm:grid-cols-3">
        <CampoTexto etiqueta="Vigente desde" name="vigente_desde" type="date" defaultValue={base?.vigente_desde ?? ''} required />
        <CampoTexto etiqueta="Salario mínimo (mes)" name="smmlv" inputMode="numeric" defaultValue={base ? String(base.smmlv) : ''} required />
        <CampoTexto etiqueta="Auxilio de transporte (mes)" name="auxilio_transporte_mes" inputMode="numeric" defaultValue={base ? String(base.auxilio_transporte_mes) : ''} required />
        <CampoTexto etiqueta="Seguridad social por catorcena" name="seguridad_social_periodo" inputMode="numeric" defaultValue={base?.seguridad_social_periodo ? String(base.seguridad_social_periodo) : ''} ayuda="Vacío = no se descuenta" />
        <CampoTexto etiqueta="Recargo dominical (%)" name="recargo_dominical" inputMode="decimal" defaultValue={pct(base?.recargo_dominical)} required />
        <CampoTexto etiqueta="Recargo festivo (%)" name="recargo_festivo" inputMode="decimal" defaultValue={pct(base?.recargo_festivo)} required />
        <CampoTexto etiqueta="Recargo hora extra diurna (%)" name="recargo_extra_diurna" inputMode="decimal" defaultValue={pct(base?.recargo_extra_diurna)} required />
        <CampoTexto etiqueta="Retenido sobre destajo (%)" name="porcentaje_retenido" inputMode="decimal" defaultValue={pct(base?.porcentaje_retenido)} required />
        <CampoTexto etiqueta="Tolerancia antes de sugerir horas extra (min)" name="tolerancia_extra_min" inputMode="numeric" defaultValue={String(base?.tolerancia_extra_min ?? 30)} required />
      </div>
      <CampoTexto etiqueta="Nota" name="nota" defaultValue={base?.nota ?? ''} />
      <label className="flex items-center gap-2 text-sm text-neutral-700">
        <input type="checkbox" name="confirmado" defaultChecked={false} /> Valores confirmados con el contador (márcalo cada vez que guardes valores revisados)
      </label>
      <div><BotonPrimario>Guardar vigencia</BotonPrimario></div>
      <Mensaje e={estado} />
    </form>
  );
};

export const FormAdelantos = ({ reglas }: { reglas: ReglasAdelantos }) => {
  const [estado, accion] = useActionState<EstadoNomina, FormData>(guardarAdelantos, {});
  return (
    <form action={accion} className="flex flex-col gap-3">
      <label className="flex items-center gap-2 text-sm text-neutral-700">
        <input type="checkbox" name="habilitados" defaultChecked={reglas.habilitados} /> Los empleados pueden pedir préstamos desde Somos
      </label>
      <div className="grid gap-3 sm:grid-cols-2">
        <CampoTexto
          etiqueta="Tope: % del salario base de la catorcena"
          name="porcentaje"
          inputMode="decimal"
          defaultValue={reglas.porcentaje === null ? '' : String(reglas.porcentaje)}
          ayuda="Ej. 18. Salario base = tarifa diaria × días. Vacío = sin tope por %"
        />
        <CampoTexto etiqueta="Días laborales de una catorcena" name="dias_catorcena" inputMode="numeric" defaultValue={String(reglas.dias_catorcena)} ayuda="Lunes a sábado de dos semanas: 12" required />
        <CampoTexto etiqueta="Monto máximo por préstamo (opcional)" name="maximo" inputMode="numeric" defaultValue={reglas.maximo === null ? '' : String(reglas.maximo)} ayuda="Tope en pesos además del %. Vacío = sin tope en pesos" />
        <CampoTexto etiqueta="Préstamos a la vez por persona" name="max_activos" inputMode="numeric" defaultValue={String(reglas.max_activos)} ayuda="En revisión o con saldo por descontar" required />
      </div>
      <p className="text-xs text-neutral-500">El empleado ve en Somos → Pagos cuánto tiene disponible: el % del salario base menos lo que ya debe o tiene pedido. Lo apruebas en Solicitudes y se descuenta completo en la siguiente nómina.</p>
      <div><BotonPrimario>Guardar reglas</BotonPrimario></div>
      <Mensaje e={estado} />
    </form>
  );
};

export const FormCerrar = ({ periodoId, listas, total }: { periodoId: string; listas: number; total: number }) => {
  const [estado, accion] = useActionState<EstadoNomina, FormData>(cerrar.bind(null, periodoId), {});
  return (
    <form action={accion} className="flex flex-col gap-3">
      <p className="text-sm text-neutral-700">
        {listas} de {total} colillas aprobadas. Al cerrar, las colillas quedan definitivas con la cuenta de pago de hoy y los avances pagados pasan a liquidados. Un error después se corrige con una línea en el siguiente periodo.
      </p>
      <label className="flex items-center gap-2 text-sm text-neutral-700">
        <input type="checkbox" name="confirmo" /> Revisé las colillas y quiero cerrar el periodo
      </label>
      <div><BotonPrimario pendiente="Cerrando…">Cerrar periodo</BotonPrimario></div>
      <Mensaje e={estado} />
    </form>
  );
};
