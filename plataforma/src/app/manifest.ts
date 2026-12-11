import type { MetadataRoute } from 'next';

/** App instalable de la tablet de obra (solo el portal obra lo enlaza en su layout). */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'Arkava Obra',
    short_name: 'Arkava Obra',
    description: 'Marcación de asistencia en obra',
    start_url: '/',
    display: 'standalone',
    orientation: 'any',
    background_color: '#F9F6E7',
    theme_color: '#2E483E',
    icons: [{ src: '/icono-obra.svg', sizes: 'any', type: 'image/svg+xml', purpose: 'any' }],
  };
}
