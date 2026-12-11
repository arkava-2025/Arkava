import type { Almacen, Pendiente } from '@/lib/asistencia/cola';

/** Cola de marcaciones sin conexión en IndexedDB: sobrevive a que la tablet se reinicie. */

const BD = 'arkava-obra';
const STORE = 'pendientes';

const abrir = (): Promise<IDBDatabase> =>
  new Promise((resolve, reject) => {
    const req = indexedDB.open(BD, 1);
    req.onupgradeneeded = () => req.result.createObjectStore(STORE, { keyPath: 'id' });
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });

const operar = async <T>(modo: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> => {
  const db = await abrir();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE, modo);
    const req = fn(tx.objectStore(STORE));
    tx.oncomplete = () => {
      db.close();
      resolve(req.result);
    };
    tx.onerror = () => reject(tx.error);
  });
};

export const almacenIdb: Almacen & { guardar(p: Pendiente): Promise<void>; contar(): Promise<number> } = {
  listar: () => operar<Pendiente[]>('readonly', (s) => s.getAll() as IDBRequest<Pendiente[]>),
  quitar: async (id) => {
    await operar('readwrite', (s) => s.delete(id));
  },
  guardar: async (p) => {
    await operar('readwrite', (s) => s.put(p));
  },
  contar: () => operar<number>('readonly', (s) => s.count()),
};
