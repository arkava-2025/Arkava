import { describe, expect, it } from 'vitest';
import { resultadoDeEnvio, sincronizarCola, type Almacen, type Pendiente } from './cola';

const p = (id: string, hora: string): Pendiente => ({ id, empleadoId: 'e', nombre: 'N', foto: 'x', horaDispositivo: hora });

const memoria = (iniciales: Pendiente[]): Almacen & { datos: Pendiente[] } => {
  const datos = [...iniciales];
  return {
    datos,
    listar: async () => [...datos],
    quitar: async (id) => {
      const i = datos.findIndex((x) => x.id === id);
      if (i >= 0) datos.splice(i, 1);
    },
  };
};

describe('sincronizarCola', () => {
  it('envía en orden de hora y vacía la cola', async () => {
    const a = memoria([p('b', '2027-02-01T21:00:00Z'), p('a', '2027-02-01T12:00:00Z')]);
    const orden: string[] = [];
    const r = await sincronizarCola(a, async (x) => (orden.push(x.id), 'ok'));
    expect(orden).toEqual(['a', 'b']);
    expect(r).toEqual({ enviadas: 2, rechazadas: [], pendientes: 0 });
  });

  it('se detiene al primer error de red y deja el resto', async () => {
    const a = memoria([p('a', '1'), p('b', '2'), p('c', '3')]);
    const r = await sincronizarCola(a, async (x) => (x.id === 'b' ? 'sin_red' : 'ok'));
    expect(r).toEqual({ enviadas: 1, rechazadas: [], pendientes: 2 });
    expect(a.datos.map((x) => x.id)).toEqual(['b', 'c']);
  });

  it('las rechazadas salen de la cola y se reportan', async () => {
    const a = memoria([p('a', '1'), p('b', '2')]);
    const r = await sincronizarCola(a, async (x) => (x.id === 'a' ? 'rechazada' : 'ok'));
    expect(r.rechazadas.map((x) => x.id)).toEqual(['a']);
    expect(r).toMatchObject({ enviadas: 1, pendientes: 0 });
  });

  it('cola vacía no envía nada', async () => {
    expect(await sincronizarCola(memoria([]), async () => 'ok')).toEqual({ enviadas: 0, rechazadas: [], pendientes: 0 });
  });
});

describe('resultadoDeEnvio', () => {
  it('solo descarta lo definitivo para esa marcación', () => {
    expect(resultadoDeEnvio(true, 200)).toBe('ok');
    for (const s of [400, 403, 409]) expect(resultadoDeEnvio(true, s)).toBe('rechazada');
    // Tablet desemparejada o sin obra, límites, servidor caído o sin red: se conserva.
    for (const s of [401, 429, 500, 503]) expect(resultadoDeEnvio(true, s)).toBe('sin_red');
    expect(resultadoDeEnvio(false, 0)).toBe('sin_red');
  });
});
