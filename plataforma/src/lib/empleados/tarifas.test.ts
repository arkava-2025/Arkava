import { describe, expect, it } from 'vitest';
import { tarifaVigente } from './tarifas';

const t = (vigente_desde: string) => ({ vigente_desde });

describe('tarifaVigente', () => {
  it('es la de vigencia más reciente que ya empezó', () => {
    expect(tarifaVigente([t('2026-01-01'), t('2027-01-01'), t('2026-11-01')], '2026-12-10')).toEqual(t('2026-11-01'));
  });

  it('una que empieza hoy ya aplica', () => {
    expect(tarifaVigente([t('2026-01-01'), t('2026-12-10')], '2026-12-10')).toEqual(t('2026-12-10'));
  });

  it('si todas son futuras o no hay, no hay vigente', () => {
    expect(tarifaVigente([t('2027-01-01')], '2026-12-10')).toBeNull();
    expect(tarifaVigente([], '2026-12-10')).toBeNull();
  });
});
