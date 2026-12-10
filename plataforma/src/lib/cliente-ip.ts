import 'server-only';
import { headers } from 'next/headers';

/** En Vercel la primera IP de x-forwarded-for es la del cliente. */
export const clienteIp = async (): Promise<string> => {
  const store = await headers();
  return store.get('x-forwarded-for')?.split(',')[0]?.trim() || 'desconocida';
};
