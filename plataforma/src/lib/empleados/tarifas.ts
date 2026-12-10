/**
 * La tarifa que aplica hoy: la de vigencia más reciente que ya empezó. Una
 * tarifa con fecha futura queda programada y no aplica hasta su día.
 * Las fechas 'YYYY-MM-DD' se comparan como texto.
 */
export const tarifaVigente = <T extends { vigente_desde: string }>(tarifas: T[], hoy: string): T | null =>
  tarifas
    .filter((t) => t.vigente_desde <= hoy)
    .reduce<T | null>((mejor, t) => (!mejor || t.vigente_desde > mejor.vigente_desde ? t : mejor), null);
