import type { Metadata } from 'next';
import { Etiqueta, Seccion } from '@/components/panel/ui';
import { listarEmpleados } from '@/lib/db/empleados';
import { listarPermisos } from '@/lib/db/permisos';
import { formatoFecha, hoyBogota } from '@/lib/fechas';
import { requireAdmin } from '@/lib/guardias';
import { ETIQUETA_PERMISO } from '@/lib/reglas/permisos';
import { anular } from './acciones';
import { FormPermiso } from './formulario';

export const metadata: Metadata = { title: 'Permisos — Admin Arkava' };

export default async function Permisos() {
  await requireAdmin();
  const [permisos, empleados] = await Promise.all([listarPermisos(), listarEmpleados()]);
  const hoy = hoyBogota();
  const opciones = empleados.filter((e) => e.estado === 'activo').map((e) => [e.id, `${e.nombres} ${e.apellidos}`] as [string, string]);
  return (
    <div className="max-w-4xl">
      <h1 className="text-2xl font-semibold text-tinta">Permisos</h1>
      <p className="mt-1 text-sm text-neutral-500">Con un permiso aprobado no se resta por llegar tarde, salir antes o faltar ese día. Si cubre días pasados, se corrigen de inmediato. Los que piden los empleados desde Somos se aprueban en <a href="/solicitudes" className="text-marca underline">Solicitudes</a>.</p>
      <div className="mt-6 flex flex-col gap-5">
        <Seccion titulo="Registrar permiso">
          <FormPermiso empleados={opciones} hoy={hoy} />
        </Seccion>
        <Seccion titulo={`Permisos (${permisos.length})`}>
          {permisos.length === 0 ? (
            <p className="text-sm text-neutral-500">Sin permisos registrados.</p>
          ) : (
            <ul className="divide-y divide-neutral-100">
              {permisos.map((p) => (
                <li key={p.id} className="flex flex-wrap items-center justify-between gap-2 py-2 text-sm">
                  <span className={p.estado === 'cancelada' ? 'text-neutral-400 line-through' : ''}>
                    <strong className="font-medium">{p.empleado}</strong> · {ETIQUETA_PERMISO[p.tipo]}
                    {p.hora ? ` ${p.hora}` : ''} · {formatoFecha(p.fecha_inicio)}
                    {p.fecha_fin !== p.fecha_inicio ? ` → ${formatoFecha(p.fecha_fin)}` : ''} · {p.motivo}
                    {p.remunerado ? ' · remunerado' : ''}
                  </span>
                  {p.estado === 'aprobada' ? (
                    <form action={anular.bind(null, p.id)}>
                      <button type="submit" className="text-xs text-red-700 underline">Anular</button>
                    </form>
                  ) : (
                    <Etiqueta>{p.estado === 'cancelada' ? 'Anulado' : p.estado}</Etiqueta>
                  )}
                </li>
              ))}
            </ul>
          )}
        </Seccion>
      </div>
    </div>
  );
}
