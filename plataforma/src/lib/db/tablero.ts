import 'server-only';
import { supabaseAdmin } from '@/lib/supabase';
import { revisar } from '@/lib/db/empleados';
import { datosSemana } from '@/lib/db/asistencia';
import { listarPeriodos, todas } from '@/lib/db/nomina';
import { saldosDeEmpleados } from '@/lib/db/puntos';
import { tableroSemana } from '@/lib/asistencia/semana';
import { destajoPorObra, diasDelMes, resumenMes, type AvanceObra } from '@/lib/asistencia/tablero';

/** Todo lo del tablero de admin para un mes 'YYYY-MM'. */
export const datosTablero = async (mes: string, hoy: string) => {
  const db = supabaseAdmin();
  const dias = diasDelMes(mes);
  const [semana, actividades, llamados, puntos, periodos] = await Promise.all([
    datosSemana(dias, hoy),
    db.from('proyecto_actividades').select('id, proyecto_id, cantidad_meta, valor_unitario, proyectos!inner(nombre, estado)').eq('activa', true).in('proyectos.estado', ['activo', 'pausado']),
    db.from('llamados_atencion').select('estado').gte('fecha', dias[0]).lte('fecha', dias.at(-1)!).in('estado', ['emitido', 'firmado']),
    saldosDeEmpleados(),
    listarPeriodos(),
  ]);
  const acts = revisar(actividades) as unknown as { id: string; proyecto_id: string; cantidad_meta: number | null; valor_unitario: number | null; proyectos: { nombre: string } }[];
  const avances = acts.length
    ? await todas<{ estado: AvanceObra['estado']; cantidad_medida: number | null; valor_unitario: number | null; proyecto_actividades: { proyecto_id: string } }>((a, b) =>
        db
          .from('avances')
          .select('estado, cantidad_medida, valor_unitario, proyecto_actividades!inner(proyecto_id)')
          .in('proyecto_actividades.proyecto_id', [...new Set(acts.map((x) => x.proyecto_id))])
          .order('id')
          .range(a, b),
      )
    : [];
  const filas = tableroSemana(semana);
  return {
    asistencia: resumenMes(filas, semana.festivos),
    destajo: destajoPorObra(
      acts.map((a) => ({
        proyecto_id: a.proyecto_id,
        obra: a.proyectos.nombre,
        cantidad_meta: a.cantidad_meta === null ? null : Number(a.cantidad_meta),
        valor_unitario: a.valor_unitario === null ? null : Number(a.valor_unitario),
      })),
      avances.map((a) => ({
        proyecto_id: a.proyecto_actividades.proyecto_id,
        estado: a.estado,
        cantidad_medida: a.cantidad_medida === null ? null : Number(a.cantidad_medida),
        valor_unitario: a.valor_unitario === null ? null : Number(a.valor_unitario),
      })),
    ),
    llamados: (revisar(llamados) as unknown[]).length,
    pasivo: puntos.pasivo,
    conSaldo: puntos.saldos.filter((s) => s.saldo > 0).length,
    nomina: periodos.find((p) => p.estado === 'cerrado' || p.estado === 'pagado') ?? null,
    empleados: semana.empleados.length,
  };
};
