/**
 * Parseo de dinero en formato colombiano: punto separa miles, coma separa
 * decimales. "12.500.000,55" → 12500000.55
 *
 * Vive aparte y sin dependencias para poder probarlo solo. Es el único lugar
 * donde un texto se convierte en pesos: si esto falla, se guarda plata mala.
 */
export const parseMoney = (input: string | null | undefined): number => {
  if (input == null) return 0;

  // Se conservan dígitos, coma, punto y el signo menos inicial.
  const cleaned = String(input).trim().replace(/[^\d.,-]/g, '');
  if (!cleaned) return 0;

  const negative = cleaned.startsWith('-');
  const body = cleaned.replace(/-/g, '');
  if (!body) return 0;

  const lastComma = body.lastIndexOf(',');
  const lastDot = body.lastIndexOf('.');

  let normalized: string;

  if (lastComma === -1 && lastDot === -1) {
    normalized = body;
  } else if (lastComma > lastDot) {
    // Formato colombiano: la coma es el decimal, los puntos son miles.
    normalized = `${body.slice(0, lastComma).replace(/[.,]/g, '')}.${body
      .slice(lastComma + 1)
      .replace(/[.,]/g, '')}`;
  } else {
    // El punto va de último. Puede ser decimal ("1234.56") o separador de
    // miles ("12.500.000"). Se distingue por cuántos dígitos lo siguen:
    // exactamente 1 o 2 → decimal; 3 → miles.
    const tail = body.slice(lastDot + 1);
    const isDecimal = tail.length > 0 && tail.length <= 2 && !tail.includes('.');
    normalized = isDecimal
      ? `${body.slice(0, lastDot).replace(/[.,]/g, '')}.${tail}`
      : body.replace(/[.,]/g, '');
  }

  const value = Number(normalized);
  if (!Number.isFinite(value)) return 0;

  // La columna es numeric(14,2): redondear aquí evita que Postgres lo haga
  // por su cuenta y que la cifra mostrada difiera de la guardada.
  const rounded = Math.round(value * 100) / 100;
  return negative ? -rounded : rounded;
};

/** Los montos del negocio nunca son negativos; los rechaza en cero. */
export const parsePositiveMoney = (input: string | null | undefined): number => {
  const value = parseMoney(input);
  return value > 0 ? value : 0;
};

const COP = new Intl.NumberFormat('es-CO', { style: 'currency', currency: 'COP', maximumFractionDigits: 0 });

const MONTO = new Intl.NumberFormat('es-CO', { maximumFractionDigits: 0 });

/** Pesos sin centavos ("$ 62.000"). Sin valor → raya. */
export const formatoCOP = (valor: number | null | undefined): string =>
  valor == null ? '—' : COP.format(valor);

/** Monto para un campo de formulario ("62.000"), sin signo de pesos. */
export const formatoMonto = (valor: number | null | undefined): string =>
  valor == null ? '' : MONTO.format(valor);

/** Valor inicial de un campo de dinero: número o texto ya escrito. */
export const valorCampoDinero = (valor: string | number | null | undefined): string => {
  if (valor == null || valor === '') return '';
  if (typeof valor === 'number') return formatoMonto(valor);
  const n = leerMonto(valor);
  return n === null ? valor : formatoMonto(n);
};

/**
 * Mientras se escribe: solo pesos enteros con puntos de miles. "80000" → "80.000".
 * Lo que va después de una coma son centavos y se descarta, para que no se sumen como pesos.
 */
export const formatearEntradaDinero = (texto: string): string => {
  const digitos = texto.split(',')[0].replace(/\D/g, '').replace(/^0+(?=\d)/, '');
  return digitos.replace(/\B(?=(\d{3})+(?!\d))/g, '.');
};

/**
 * Monto escrito en un formulario. A diferencia de parseMoney, no adivina:
 * cualquier carácter que no sea dígito, punto, coma, espacio o "$" invalida
 * el valor ("8O.000" con letra O no puede volverse 8.000). Una coma seguida
 * de exactamente 3 dígitos es de miles ("80,000" = ochenta mil, como lo
 * escribe un teclado de celular en inglés). Devuelve null si no es válido.
 */
export const leerMonto = (entrada: string): number | null => {
  const s = entrada.trim().replace(/^\$\s*/, '').replace(/\s/g, '');
  if (!s || !/^[\d.,]+$/.test(s)) return null;
  const comaDeMiles = /^\d{1,3}(,\d{3})+$/.test(s);
  const valor = parseMoney(comaDeMiles ? s.replace(/,/g, '') : s);
  return valor > 0 ? valor : null;
};
