'use client';

import { CampoSelect, CampoTexto } from '@/components/panel/ui';
import { ESTADOS_PROYECTO, ETIQUETAS_PROYECTO, TIPOS_PROYECTO } from '@/lib/proyectos/tipos';

type V = Record<string, string> | undefined;

export const CamposProyecto = ({ valores, errores }: { valores: V; errores: V }) => (
  <div className="grid gap-4 sm:grid-cols-2">
    <CampoTexto etiqueta="Nombre de la obra" name="nombre" placeholder="Ej. Hotel Calle Flora — piso 3" defaultValue={valores?.nombre} error={errores?.nombre} required />
    <CampoTexto etiqueta="Cliente" name="cliente" defaultValue={valores?.cliente} error={errores?.cliente} />
    <CampoTexto etiqueta="Dirección" name="direccion" defaultValue={valores?.direccion} error={errores?.direccion} />
    <div className="grid grid-cols-2 gap-4">
      <CampoSelect etiqueta="Tipo" name="tipo" opciones={TIPOS_PROYECTO.map((t) => [t, ETIQUETAS_PROYECTO[t]])} defaultValue={valores?.tipo ?? 'residencial'} error={errores?.tipo} />
      <CampoSelect etiqueta="Estado" name="estado" opciones={ESTADOS_PROYECTO.map((e) => [e, ETIQUETAS_PROYECTO[e]])} defaultValue={valores?.estado ?? 'activo'} error={errores?.estado} />
    </div>
    <CampoTexto etiqueta="Inicio" name="fecha_inicio" type="date" defaultValue={valores?.fecha_inicio} error={errores?.fecha_inicio} />
    <CampoTexto etiqueta="Fin estimado" name="fecha_fin_estimada" type="date" defaultValue={valores?.fecha_fin_estimada} error={errores?.fecha_fin_estimada} />
  </div>
);

export const CamposHorario = ({ valores, errores }: { valores: V; errores: V }) => (
  <div className="grid gap-4 sm:grid-cols-3 lg:grid-cols-6">
    <CampoTexto etiqueta="Entrada" name="hora_entrada" type="time" defaultValue={valores?.hora_entrada ?? '07:00'} error={errores?.hora_entrada} required />
    <CampoTexto etiqueta="Salida (lun–vie)" name="hora_salida" type="time" defaultValue={valores?.hora_salida ?? '16:30'} error={errores?.hora_salida} required />
    <CampoTexto etiqueta="Salida sábado" name="hora_salida_sabado" type="time" defaultValue={valores?.hora_salida_sabado ?? '12:00'} error={errores?.hora_salida_sabado} required />
    <CampoTexto etiqueta="Suma puntos hasta (min)" name="corte_puntos_min" inputMode="numeric" defaultValue={valores?.corte_puntos_min ?? '10'} error={errores?.corte_puntos_min} required />
    <CampoTexto etiqueta="Resta desde (min)" name="corte_tarde_min" inputMode="numeric" defaultValue={valores?.corte_tarde_min ?? '20'} error={errores?.corte_tarde_min} required />
    <CampoTexto etiqueta="Llamado después de (min)" name="corte_grave_min" inputMode="numeric" defaultValue={valores?.corte_grave_min ?? '30'} error={errores?.corte_grave_min} required />
  </div>
);
