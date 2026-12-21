import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Logo } from '@/components/marca';
import { BotonImprimir } from '@/components/panel/boton-imprimir';
import { reglasVigentes } from '@/lib/db/cierre';
import { requireAdmin } from '@/lib/guardias';

export const metadata: Metadata = { title: 'Instructivo — Admin Arkava' };

/** Hojas carta para imprimir y pegar junto a la tablet o entregar a cada persona. */
const instructivos = (puntos: number): Record<string, { titulo: string; subtitulo: string; bloques: { titulo: string; pasos: string[] }[]; pie: string }> => ({
  empleado: {
    titulo: 'Cómo marcar tu asistencia',
    subtitulo: 'Para todo el equipo de obra',
    bloques: [
      {
        titulo: 'Al llegar y al salir',
        pasos: [
          'En la tablet de la obra, busca y toca tu nombre.',
          'Escribe tu PIN: los últimos 4 dígitos de tu cédula. La tablet toma una foto y registra la hora.',
          'La primera vez del día es tu entrada; la segunda, tu salida. No olvides marcar al salir.',
          'Mira el mensaje en la pantalla: dice la hora y si llegaste a tiempo.',
        ],
      },
      {
        titulo: 'Tus puntos',
        pasos: [
          `Llegar a tiempo y marcar la salida suma ${puntos} puntos cada día.`,
          'Llegar tarde o salir antes sin permiso resta puntos.',
          'Domingos y festivos suman si trabajas a tiempo y nunca restan.',
          'Los puntos valen dinero: entre más acumules, más vale cada punto.',
        ],
      },
      {
        titulo: 'En tu celular: somos.arkava.com.co',
        pasos: [
          'Entra con tu cédula y tu PIN: los últimos 4 dígitos de tu cédula. Ese PIN no se cambia.',
          'Ahí ves tus puntos, cuánto valen en pesos, tus jornadas y tus llamados de atención.',
          'En "Pagos" están tus colillas de nómina y lo que te falta por pagar de préstamos o adelantos.',
          'En "Permisos" pides permisos y reportas incapacidades con la foto del soporte. Así no pierdes puntos ese día.',
          'Cuando hay temporada de canje, en "Puntos" cambias tus puntos por dinero; te llega en la siguiente nómina.',
        ],
      },
    ],
    pie: 'Tu PIN son los últimos 4 dígitos de tu cédula. Si la tablet dice que está bloqueado, avísale a tu encargado o a administración. Nunca compartas tu PIN.',
  },
  encargado: {
    titulo: 'Guía del encargado de obra',
    subtitulo: 'Modo encargado en la tablet',
    bloques: [
      {
        titulo: 'Entrar al modo encargado',
        pasos: [
          'En la tablet toca "Modo encargado" y escribe tu PIN.',
          'Se cierra solo después de 10 minutos sin uso. Necesita internet.',
        ],
      },
      {
        titulo: 'Reportar avances',
        pasos: [
          'Elige la actividad, escribe la cantidad hecha (por ejemplo, 40 m2), la fecha (hoy o hasta 2 días atrás) y quiénes trabajaron.',
          'Toma hasta 3 fotos del trabajo terminado.',
          'Reporta solo lo que de verdad quedó hecho: administración lo mide en obra y se paga sobre lo medido.',
          'Lo reportado no se puede editar: si te equivocas, avísale a administración.',
        ],
      },
      {
        titulo: 'Reportar novedades',
        pasos: [
          'Faltó material, se dañó un equipo, hubo un incidente o alguien no vino: repórtalo el mismo día con una foto si se puede.',
        ],
      },
      {
        titulo: 'Cuidar la asistencia',
        pasos: [
          'Recuérdale al equipo marcar al llegar y al salir.',
          'Si no hay internet, la tablet guarda las marcaciones y las envía sola cuando vuelve la señal.',
          'Mantén la tablet cargada y en un lugar visible a la entrada de la obra.',
        ],
      },
    ],
    pie: 'Cualquier problema con la tablet o con un PIN, avísale a administración.',
  },
});

export default async function Instructivo({ params }: { params: Promise<{ tipo: string }> }) {
  await requireAdmin();
  const { tipo } = await params;
  const hoja = instructivos((await reglasVigentes()).puntualidad)[tipo];
  if (!hoja) notFound();
  return (
    <div className="max-w-3xl">
      <div className="mb-5 flex flex-wrap items-center gap-3 print:hidden">
        <Link href="/guia" className="text-sm text-neutral-500 hover:text-marca">← Guía</Link>
        <BotonImprimir texto="Imprimir instructivo" />
        <Link href={`/guia/imprimir/${tipo === 'empleado' ? 'encargado' : 'empleado'}`} className="text-sm text-marca underline">
          Ver el del {tipo === 'empleado' ? 'encargado' : 'empleado'}
        </Link>
      </div>
      <article className="rounded-2xl border border-neutral-200 bg-white p-8 print:border-0 print:p-0">
        <header className="flex items-center justify-between gap-4 border-b-2 border-marca pb-4">
          <div>
            <h1 className="text-3xl font-bold text-tinta">{hoja.titulo}</h1>
            <p className="mt-1 text-lg text-neutral-600">{hoja.subtitulo}</p>
          </div>
          <Logo className="h-16 w-auto" />
        </header>
        {hoja.bloques.map((b) => (
          <section key={b.titulo} className="mt-6 break-inside-avoid">
            <h2 className="text-xl font-semibold text-marca">{b.titulo}</h2>
            <ol className="mt-2 list-decimal space-y-1.5 pl-6 text-lg text-neutral-800">
              {b.pasos.map((p) => (
                <li key={p}>{p}</li>
              ))}
            </ol>
          </section>
        ))}
        <p className="mt-8 rounded-xl bg-suave px-4 py-3 text-base text-marca">{hoja.pie}</p>
      </article>
    </div>
  );
}
