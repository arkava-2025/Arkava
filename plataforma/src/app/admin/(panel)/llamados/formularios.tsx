'use client';

import { useActionState } from 'react';
import { Aviso, BotonPeligro, BotonPrimario, CampoSelect, CampoTexto } from '@/components/panel/ui';
import { ETIQUETA_MOTIVO } from '@/lib/llamados/memorando';
import { MOTIVOS } from '@/lib/llamados/validar';
import { anular, crear, emitir, firmar, guardarFirmante, type EstadoLlamado } from './acciones';

const Mensaje = ({ e }: { e: EstadoLlamado }) =>
  e.error ? <Aviso>{e.error}</Aviso> : e.exito ? <Aviso tipo="exito">{e.exito}</Aviso> : null;

export const FormNuevoLlamado = ({ empleados, hoy }: { empleados: [string, string][]; hoy: string }) => {
  const [estado, accion] = useActionState<EstadoLlamado, FormData>(crear, {});
  const e = estado.errores;
  return (
    <form action={accion} className="flex flex-col gap-4">
      <div className="grid gap-4 sm:grid-cols-3">
        <CampoSelect etiqueta="Empleado" name="empleado_id" vacio="Elige…" opciones={empleados} defaultValue="" error={e?.empleado_id} />
        <CampoTexto etiqueta="Fecha del hecho" name="fecha" type="date" defaultValue={hoy} max={hoy} error={e?.fecha} required />
        <CampoSelect etiqueta="Motivo" name="motivo" opciones={MOTIVOS.map((m) => [m, ETIQUETA_MOTIVO[m]])} defaultValue="otro" error={e?.motivo} />
      </div>
      <label className="flex flex-col gap-1 text-sm font-medium text-neutral-700">
        Qué pasó (aparece en el memorando)
        <textarea name="descripcion" rows={3} maxLength={1200} required className="rounded-lg border border-neutral-300 px-3 py-2 text-sm font-normal outline-none focus:border-marca" />
        {e?.descripcion ? <span className="text-xs font-normal text-red-600">{e.descripcion}</span> : null}
      </label>
      <Mensaje e={estado} />
      <div><BotonPrimario>Crear llamado</BotonPrimario></div>
    </form>
  );
};

export const FormFirmante = ({ actual }: { actual: string }) => {
  const [estado, accion] = useActionState<EstadoLlamado, FormData>(guardarFirmante, {});
  return (
    <form action={accion} className="flex flex-wrap items-end gap-3">
      <div className="w-72"><CampoTexto etiqueta="Nombre de quien firma los memorandos" name="firmante" defaultValue={actual} maxLength={120} /></div>
      <BotonPrimario>Guardar</BotonPrimario>
      <div className="w-full"><Mensaje e={estado} /></div>
    </form>
  );
};

export const FormEmitir = ({ id }: { id: string }) => {
  const [estado, accion] = useActionState<EstadoLlamado, FormData>(emitir.bind(null, id), {});
  return (
    <form action={accion} className="flex flex-col gap-2">
      <div><BotonPrimario pendiente="Generando…">Emitir memorando (PDF)</BotonPrimario></div>
      <Mensaje e={estado} />
    </form>
  );
};

export const FormFirmar = ({ id }: { id: string }) => {
  const [estado, accion] = useActionState<EstadoLlamado, FormData>(firmar.bind(null, id), {});
  return (
    <form action={accion} className="flex flex-col gap-3">
      <label className="flex flex-col gap-1 text-sm font-medium text-neutral-700">
        Foto o escaneo del memorando firmado (opcional)
        <input type="file" name="firma" accept="image/jpeg,image/png,application/pdf" className="text-sm font-normal" />
        <span className="text-xs font-normal text-neutral-500">JPG, PNG o PDF, hasta 1,5 MB.</span>
      </label>
      <div><BotonPrimario>Marcar como firmado</BotonPrimario></div>
      <Mensaje e={estado} />
    </form>
  );
};

export const FormAnular = ({ id }: { id: string }) => {
  const [estado, accion] = useActionState<EstadoLlamado, FormData>(anular.bind(null, id), {});
  return (
    <form action={accion} className="flex flex-col gap-3">
      <CampoTexto etiqueta="Por qué se anula" name="motivo" placeholder="Ej. tenía permiso verbal del encargado" required />
      <div><BotonPeligro>Anular llamado</BotonPeligro></div>
      <Mensaje e={estado} />
    </form>
  );
};
