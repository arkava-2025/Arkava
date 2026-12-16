import type { Metadata } from 'next';
import Link from 'next/link';
import { Seccion } from '@/components/panel/ui';
import { hoyBogota } from '@/lib/fechas';
import { requireAdmin } from '@/lib/guardias';
import { ImportarSaldos } from '../formularios';

export const metadata: Metadata = { title: 'Saldos del Excel — Admin Arkava' };
export const maxDuration = 300;

export default async function SaldosIniciales() {
  await requireAdmin();
  return (
    <div className="max-w-5xl">
      <Link href="/nomina/prestamos" className="text-sm text-neutral-500 hover:text-marca">← Préstamos</Link>
      <h1 className="mt-2 text-2xl font-semibold text-tinta">Cargar saldos del Excel</h1>
      <p className="mt-1 text-sm text-neutral-500">
        Una sola vez, al empezar: lo que cada persona debe (préstamos, adelantos, arriendos) y lo que tiene retenido según el último periodo del Excel. Copia los saldos de la hoja, no la modifiques. Revisa la vista previa y marca solo los que estén bien.
      </p>
      <div className="mt-5">
        <Seccion titulo="Pegar saldos" descripcion="Tipos: préstamo, adelanto, arriendo o retenido. El retenido entra sin obra; al devolverlo se elige “Sin obra”.">
          <ImportarSaldos hoy={hoyBogota()} />
        </Seccion>
      </div>
    </div>
  );
}
