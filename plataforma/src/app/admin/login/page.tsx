import type { Metadata } from 'next';
import { MarcoAcceso } from '@/components/acceso';
import { FormularioLogin } from './formulario';

export const metadata: Metadata = { title: 'Entrar — Admin Arkava' };

export default async function LoginAdmin({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const { next } = await searchParams;
  return (
    <MarcoAcceso titulo="Administración" subtitulo="Panel interno de Arkava">
      <FormularioLogin next={next ?? '/'} />
    </MarcoAcceso>
  );
}
