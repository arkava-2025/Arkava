/**
 * Íconos de señal del panel: trazo de 2 px, esquinas redondeadas, 24 × 24.
 * Heredan el color del texto (currentColor).
 */
const TRAZOS = {
  alerta: 'M12 3.5 2.8 19.5h18.4L12 3.5zM12 10v4.2M12 17.2v.1',
  atencion: 'M12 7.5V12l3 2M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0z',
  info: 'M12 11v5.5M12 7.8v.1M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0z',
  exito: 'm7.5 12.5 3 3 6-6.5M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0z',
} as const;

export type Tono = keyof typeof TRAZOS;

export const IconoSenal = ({ tono, className = 'h-5 w-5' }: { tono: Tono; className?: string }) => (
  <svg viewBox="0 0 24 24" className={`shrink-0 ${className}`} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
    <path d={TRAZOS[tono]} />
  </svg>
);
