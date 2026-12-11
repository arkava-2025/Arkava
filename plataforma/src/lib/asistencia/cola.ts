/**
 * Cola de marcaciones hechas sin internet. El almacén real es IndexedDB en la
 * tablet; aquí solo vive la regla de envío para poder probarla.
 * Nunca guarda el PIN: sin conexión no se pide.
 */
export interface Pendiente {
  id: string;
  empleadoId: string;
  nombre: string;
  /** JPEG en base64. */
  foto: string;
  horaDispositivo: string;
}

export interface Almacen {
  listar(): Promise<Pendiente[]>;
  quitar(id: string): Promise<void>;
}

/** ok = registrada; rechazada = el servidor dijo que no (no se reintenta); sin_red = se reintenta luego. */
export type ResultadoEnvio = 'ok' | 'rechazada' | 'sin_red';

export const sincronizarCola = async (
  almacen: Almacen,
  enviar: (p: Pendiente) => Promise<ResultadoEnvio>,
): Promise<{ enviadas: number; rechazadas: Pendiente[]; pendientes: number }> => {
  const cola = (await almacen.listar()).sort((a, b) => a.horaDispositivo.localeCompare(b.horaDispositivo));
  let enviadas = 0;
  const rechazadas: Pendiente[] = [];
  for (const [i, p] of cola.entries()) {
    const r = await enviar(p);
    if (r === 'sin_red') return { enviadas, rechazadas, pendientes: cola.length - i };
    await almacen.quitar(p.id);
    if (r === 'ok') enviadas += 1;
    else rechazadas.push(p);
  }
  return { enviadas, rechazadas, pendientes: 0 };
};
