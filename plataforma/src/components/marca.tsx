import Image from 'next/image';

/**
 * Logo de Arkava (el mismo de la web). Verde sobre fondos blancos; blanco sobre
 * el verde de la marca. La altura se da con className (el ancho se ajusta solo).
 */
export const Logo = ({ variante = 'verde', className = 'h-10 w-auto', prioridad = false }: { variante?: 'verde' | 'blanco'; className?: string; prioridad?: boolean }) => (
  <Image src={`/marca/logo-${variante}.png`} alt="Arkava" width={922} height={447} className={className} priority={prioridad} />
);
