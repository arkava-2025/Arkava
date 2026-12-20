/** Valor en pesos de un saldo con la escala por tramos (misma regla que valor_puntos en SQL). */
export interface TramoEscala {
  desde: number;
  hasta: number;
  valor_por_punto: number;
}

export const ESCALA_POR_DEFECTO: TramoEscala[] = [
  { desde: 1, hasta: 800, valor_por_punto: 150 },
  { desde: 801, hasta: 1600, valor_por_punto: 300 },
  { desde: 1601, hasta: 2400, valor_por_punto: 500 },
];

export const valorPuntos = (puntos: number, escala: TramoEscala[]): number =>
  puntos <= 0 ? 0 : escala.reduce((total, t) => total + Math.max(0, Math.min(puntos, t.hasta) - (t.desde - 1)) * t.valor_por_punto, 0);

/** Tramos con el valor acumulado al final de cada uno (para mostrar la escala). */
export const tramosConAcumulado = (escala: TramoEscala[]): (TramoEscala & { acumulado: number })[] =>
  [...escala].sort((a, b) => a.desde - b.desde).map((t) => ({ ...t, acumulado: valorPuntos(t.hasta, escala) }));
