import type { Metadata } from 'next';
import { MarcoAcceso } from '@/components/acceso';
import { FormularioLogin } from './formulario';

export const metadata: Metadata = { title: 'Entrar — Somos Arkava' };

export default async function LoginSomos({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const { next } = await searchParams;
  return (
    <MarcoAcceso titulo="Somos Arkava" subtitulo="El talento nos une. Entra con tu cédula y tu PIN.">
      <FormularioLogin next={next ?? '/'} />
    </MarcoAcceso>
  );
}
