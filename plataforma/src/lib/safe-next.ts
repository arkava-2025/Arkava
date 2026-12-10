/**
 * A dónde volver después del login. Solo rutas de este mismo panel: un `next`
 * que apunte afuera sería un open redirect, el enlace perfecto para un
 * phishing que arranca en el login real.
 *
 * No basta con mirar que empiece por "/": el navegador lee `/\evil.com` como
 * `//evil.com`, que es otro dominio. Por eso se resuelve como URL contra un
 * origen de prueba y se exige que el origen no cambie.
 */
const PROBE_ORIGIN = 'http://panel.invalid';

export const safeNext = (value: unknown): string => {
  const next = typeof value === 'string' ? value : '';
  if (!next.startsWith('/') || next.startsWith('//') || next.startsWith('/\\')) return '/';
  // Tabs y saltos de línea los borra el navegador antes de resolver la URL.
  if (/[\u0000-\u001f\u007f]/.test(next)) return '/';
  try {
    const url = new URL(next, PROBE_ORIGIN);
    if (url.origin !== PROBE_ORIGIN) return '/';
    return `${url.pathname}${url.search}${url.hash}`;
  } catch {
    return '/';
  }
};
