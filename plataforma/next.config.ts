import type { NextConfig } from 'next';

/**
 * Cabeceras de seguridad en todas las respuestas (mismo criterio que
 * Comfort-Design/admin). La cámara queda permitida en el propio origen: la
 * tablet de obra toma la foto de cada marcación.
 */
const securityHeaders = [
  {
    key: 'Content-Security-Policy',
    value: "frame-ancestors 'none'; base-uri 'self'; object-src 'none'; form-action 'self'",
  },
  { key: 'X-Frame-Options', value: 'DENY' },
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  { key: 'Referrer-Policy', value: 'same-origin' },
  {
    key: 'Permissions-Policy',
    value: 'camera=(self), microphone=(), geolocation=(), payment=(), usb=()',
  },
  // Los tres portales son internos: robots.txt lo pide y esto cubre a quien no lo lea.
  { key: 'X-Robots-Tag', value: 'noindex, nofollow' },
];

const nextConfig: NextConfig = {
  poweredByHeader: false,
  // En local cada portal se abre por su subdominio: admin.localhost:3000,
  // somos.localhost:3000, obra.localhost:3000.
  allowedDevOrigins: ['*.localhost'],
  async headers() {
    return [{ source: '/:path*', headers: securityHeaders }];
  },
  turbopack: {
    rules: {
      '*.css': {
        loaders: ['@tailwindcss/turbopack'],
        as: '*.css',
      },
    },
  },
  devIndicators: false,
  // El encargado envía hasta 3 fotos comprimidas por reporte (en base64).
  experimental: { serverActions: { bodySizeLimit: '2mb' } },
};

export default nextConfig;
