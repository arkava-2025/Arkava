import { normalizarDocumento } from '@/lib/credenciales';
import type { EstadoEmpleado, TipoPago } from './tipos';

const plano = (s: string) => s.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase().trim();

export interface FiltroEmpleados {
  q?: string;
  /** Por defecto solo activos: los retirados no estorban en el día a día. */
  estado?: EstadoEmpleado | 'todos';
  tipoPago?: TipoPago | 'todos';
}

export const filtrarEmpleados = <
  T extends { nombres: string; apellidos: string; documento: string; estado: string; tipo_pago: string },
>(
  lista: readonly T[],
  f: FiltroEmpleados,
): T[] => {
  const q = plano(f.q ?? '');
  const qDigitos = normalizarDocumento(q);
  const estado = f.estado ?? 'activo';
  return lista
    .filter((e) => estado === 'todos' || e.estado === estado)
    .filter((e) => !f.tipoPago || f.tipoPago === 'todos' || e.tipo_pago === f.tipoPago)
    .filter((e) => {
      if (!q) return true;
      const nombre = plano(`${e.nombres} ${e.apellidos}`);
      // Una búsqueda con letras no debe casar cédulas por sus dígitos sueltos.
      const porCedula = qDigitos.length > 0 && /^[\d.\s]+$/.test(q) && e.documento.includes(qDigitos);
      return nombre.includes(q) || porCedula;
    })
    .sort((a, b) => plano(a.apellidos).localeCompare(plano(b.apellidos)) || plano(a.nombres).localeCompare(plano(b.nombres)));
};
