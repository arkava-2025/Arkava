import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { diasDelMes, mesVecino } from '@/lib/asistencia/tablero';
import { urlsFirmadas } from '@/lib/db/asistencia';
import { reportesConFotos } from '@/lib/db/evidencia';
import { obtenerProyecto } from '@/lib/db/proyectos';
import { hoyBogota } from '@/lib/fechas';
import { requireAdmin } from '@/lib/guardias';
import { armarEvidencia, type FiltrosEvidencia } from '@/lib/proyectos/evidencia';
import { Galeria } from './galeria';

export const metadata: Metadata = { title: 'Evidencia de la obra — Admin Arkava' };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
const nombreMes = (mes: string) => `${MESES[Number(mes.slice(5)) - 1]} ${mes.slice(0, 4)}`;
const claseSelect = 'rounded-lg border border-neutral-300 bg-white px-3 py-2';

type Params = { mes?: string; tipo?: string; actividad?: string; persona?: string };

export default async function EvidenciaObra({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<Params> }) {
  await requireAdmin();
  const { id } = await params;
  if (!UUID.test(id)) notFound();
  const q = await searchParams;
  const actual = hoyBogota().slice(0, 7);
  const mes = q.mes && /^\d{4}-(0[1-9]|1[0-2])$/.test(q.mes) && q.mes <= actual ? q.mes : actual;
  const filtros: FiltrosEvidencia = {
    tipo: q.tipo === 'avance' || q.tipo === 'novedad' ? q.tipo : undefined,
    actividad: q.actividad && UUID.test(q.actividad) ? q.actividad : undefined,
    persona: q.persona && UUID.test(q.persona) ? q.persona : undefined,
  };

  const dias = diasDelMes(mes);
  const [ficha, reportes] = await Promise.all([obtenerProyecto(id), reportesConFotos(id, dias[0], dias.at(-1)!)]);
  if (!ficha) notFound();
  const e = armarEvidencia(reportes, filtros);
  // Una hora: la galería se recorre con calma.
  const urls = await urlsFirmadas('obra', e.dias.flatMap((d) => d.fotos.map((f) => f.ruta)), 3600);
  const enlaceMes = (m: string) => {
    const u = new URLSearchParams({ mes: m });
    for (const [k, v] of Object.entries(filtros)) if (v) u.set(k, v);
    return `/proyectos/${id}/evidencia?${u}`;
  };

  return (
    <div className="max-w-6xl">
      <Link href={`/proyectos/${id}`} className="text-sm text-neutral-500 hover:text-marca">← {ficha.proyecto.nombre}</Link>
      <header className="mb-5 mt-2 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold text-tinta">Evidencia de la obra</h1>
          <p className="mt-1 text-sm text-neutral-500">Las fotos que suben los encargados con sus avances y novedades, por día.</p>
        </div>
        <nav className="flex items-center gap-2 text-sm" aria-label="Mes">
          <Link href={enlaceMes(mesVecino(mes, -1))} className="rounded-lg border border-neutral-300 px-3 py-1.5 hover:bg-neutral-50" aria-label="Mes anterior">←</Link>
          <span className="min-w-36 text-center font-medium capitalize text-tinta">{nombreMes(mes)}</span>
          {mes < actual ? (
            <Link href={enlaceMes(mesVecino(mes, 1))} className="rounded-lg border border-neutral-300 px-3 py-1.5 hover:bg-neutral-50" aria-label="Mes siguiente">→</Link>
          ) : (
            <span className="rounded-lg border border-neutral-200 px-3 py-1.5 text-neutral-300" aria-hidden>→</span>
          )}
        </nav>
      </header>

      <form className="flex flex-wrap gap-2 text-sm">
        <input type="hidden" name="mes" value={mes} />
        <label htmlFor="tipo" className="sr-only">Tipo</label>
        <select id="tipo" name="tipo" defaultValue={filtros.tipo ?? ''} className={claseSelect}>
          <option value="">Avances y novedades</option>
          <option value="avance">Solo avances</option>
          <option value="novedad">Solo novedades</option>
        </select>
        <label htmlFor="actividad" className="sr-only">Actividad</label>
        <select id="actividad" name="actividad" defaultValue={filtros.actividad ?? ''} className={claseSelect}>
          <option value="">Todas las actividades</option>
          {e.actividades.map((a) => (
            <option key={a.id} value={a.id}>{a.nombre}</option>
          ))}
        </select>
        <label htmlFor="persona" className="sr-only">Quién reportó</label>
        <select id="persona" name="persona" defaultValue={filtros.persona ?? ''} className={claseSelect}>
          <option value="">Todos los encargados</option>
          {e.personas.map((p) => (
            <option key={p.id} value={p.id}>{p.nombre}</option>
          ))}
        </select>
        <button type="submit" className="rounded-lg border border-neutral-300 bg-white px-4 py-2 font-medium hover:bg-neutral-50">Filtrar</button>
        {filtros.tipo || filtros.actividad || filtros.persona ? (
          <Link href={`/proyectos/${id}/evidencia?mes=${mes}`} className="self-center px-2 text-neutral-500 underline hover:text-marca">Quitar filtros</Link>
        ) : null}
      </form>

      <p className="mt-4 text-sm text-neutral-600">
        {e.totalFotos === 0
          ? 'No hay fotos en este mes con estos filtros.'
          : `${e.totalFotos} ${e.totalFotos === 1 ? 'foto' : 'fotos'} de ${e.reportes} ${e.reportes === 1 ? 'reporte' : 'reportes'}.`}
      </p>
      <Galeria dias={e.dias} urls={urls} hoy={hoyBogota()} obraId={id} />
    </div>
  );
}
