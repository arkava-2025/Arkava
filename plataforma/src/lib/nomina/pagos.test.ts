import { describe, expect, it } from 'vitest';
import { agruparPagos, csvBancolombia, csvNequi, csvOtros, referenciaPago, type PagoPersona } from './pagos';

const p = (c: Partial<PagoPersona>): PagoPersona => ({ documento: '1036000000', nombre: 'Ana', banco: 'bancolombia', tipo_cuenta: 'ahorros', numero: '12345678901', neto: 900000, ...c });

describe('pagos', () => {
  const pagos = [
    p({ nombre: 'Zoe' }),
    p({ nombre: 'Beto', banco: 'nequi', tipo_cuenta: 'deposito', numero: '3001234567', neto: 450000 }),
    p({ nombre: 'Carla', banco: 'otro', numero: '999' }),
    p({ nombre: 'Dani', banco: null, tipo_cuenta: null, numero: null, neto: 100000 }),
    p({ nombre: 'Eva', neto: 0 }),
  ];

  it('agrupa por Bancolombia, Nequi y el resto; los netos en cero no se pagan', () => {
    const g = agruparPagos(pagos);
    expect(g.bancolombia.map((x) => x.nombre)).toEqual(['Zoe']);
    expect(g.nequi.map((x) => x.nombre)).toEqual(['Beto']);
    expect(g.otros.map((x) => x.nombre)).toEqual(['Carla', 'Dani']);
    expect(g.totales).toEqual({ bancolombia: 900000, nequi: 450000, otros: 1000000 });
    expect(g.enCero).toBe(1);
  });

  it('arma los CSV con ";", BOM para Excel, valores sin separadores y nombres a salvo de fórmulas', () => {
    const ref = referenciaPago('2027-02-01', '2027-02-14');
    expect(ref).toBe('NOMINA 0102-1402');
    const b = csvBancolombia([p({ nombre: '=SUMA(A1);x' })], ref);
    expect(b.startsWith('﻿Tipo documento;')).toBe(true);
    expect(b).toContain(`CC;1036000000;"'=SUMA(A1);x";Ahorros;12345678901;900000;NOMINA 0102-1402`);
    expect(csvNequi([pagos[1]], ref)).toContain('3001234567;Beto;1036000000;450000;');
    expect(csvOtros([pagos[3]])).toContain('Dani;1036000000;;;;100000;Sin cuenta registrada');
  });
});
