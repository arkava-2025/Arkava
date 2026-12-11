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
  /** Obra de la tablet al momento de marcar. */
  proyectoId?: string;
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

/**
 * Qué hacer con la respuesta del servidor a una marcación de la cola. Solo se
 * descarta lo definitivo para esa marcación (400, 403, 409). La tablet sin obra
 * o desemparejada (401), los límites (429), los errores del servidor y la falta
 * de red se reintentan: la marcación no se pierde.
 */
export const resultadoDeEnvio = (red: boolean, status: number): ResultadoEnvio => {
  if (!red) return 'sin_red';
  if (status === 200) return 'ok';
  return [400, 403, 409].includes(status) ? 'rechazada' : 'sin_red';
};
