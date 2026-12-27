'use client';

import { useActionState } from 'react';
import { Aviso } from '@/components/panel/ui';
import { anular, resolver, resolverAdelantoAccion, resolverCanjeAccion, type EstadoResolver } from './acciones';

export const FormResolver = ({ clase, id }: { clase: 'permiso' | 'incapacidad' | 'adelanto' | 'canje'; id: string }) => {
  const [estado, accion, pendiente] = useActionState<EstadoResolver, FormData>(
    clase === 'adelanto' ? resolverAdelantoAccion.bind(null, id) : clase === 'canje' ? resolverCanjeAccion.bind(null, id) : resolver.bind(null, clase, id),
    {},
  );
  if (estado.exito) return <Aviso tipo="exito">{estado.exito}</Aviso>;
  return (
    <form action={accion} className="flex flex-col gap-2">
      <input
        name="comentario"
        maxLength={300}
        placeholder="Comentario para el empleado (obligatorio si rechazas)"
        className="w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm outline-none focus:border-marca"
      />
      <div className="flex gap-2">
        <button type="submit" name="decision" value="aprobar" disabled={pendiente} className="rounded-lg bg-marca px-4 py-2 text-sm font-semibold text-white hover:bg-marca-claro disabled:opacity-50">
          Aprobar
        </button>
        <button type="submit" name="decision" value="rechazar" disabled={pendiente} className="rounded-lg border border-alerta-borde px-4 py-2 text-sm font-medium text-alerta-tinta hover:bg-alerta-fondo disabled:opacity-50">
          Rechazar
        </button>
      </div>
      {estado.error ? <Aviso>{estado.error}</Aviso> : null}
    </form>
  );
};

export const FormAnular = ({ clase, id }: { clase: 'permiso' | 'incapacidad'; id: string }) => {
  const [estado, accion, pendiente] = useActionState<EstadoResolver, FormData>(anular.bind(null, clase, id), {});
  if (estado.exito) return <Aviso tipo="exito">{estado.exito}</Aviso>;
  return (
    <details className="text-sm">
      <summary className="accion accion-peligro cursor-pointer">Anular (aprobada por error)</summary>
      <form action={accion} className="mt-2 flex flex-col gap-2">
        <input name="comentario" maxLength={300} required placeholder="Por qué se anula (lo ve el empleado)" className="w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm outline-none focus:border-marca" />
        <div>
          <button type="submit" disabled={pendiente} className="rounded-lg border border-alerta-borde px-4 py-2 text-sm font-medium text-alerta-tinta hover:bg-alerta-fondo disabled:opacity-50">
            Anular
          </button>
        </div>
        {estado.error ? <Aviso>{estado.error}</Aviso> : null}
      </form>
    </details>
  );
};
