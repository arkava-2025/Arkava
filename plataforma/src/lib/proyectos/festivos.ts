/**
 * Festivos de Colombia (Ley 51 de 1983, "Ley Emiliani"): unos fijos, otros se
 * trasladan al lunes siguiente si no caen en lunes, y los de Semana Santa y
 * los que dependen de ella se calculan desde el domingo de Pascua.
 * Se trabaja en UTC para que la zona horaria no corra los días.
 */

const iso = (d: Date) => d.toISOString().slice(0, 10);
const dia = (anio: number, mes: number, d: number) => new Date(Date.UTC(anio, mes - 1, d));
const sumarDias = (d: Date, n: number) => new Date(d.getTime() + n * 86_400_000);
const alLunes = (d: Date) => sumarDias(d, (8 - d.getUTCDay()) % 7);

/** Domingo de Pascua (algoritmo anónimo gregoriano de Meeus/Jones/Butcher). */
export const pascua = (anio: number): string => {
  const a = anio % 19;
  const b = Math.floor(anio / 100);
  const c = anio % 100;
  const d = Math.floor(b / 4);
  const e = b % 4;
  const f = Math.floor((b + 8) / 25);
  const g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4);
  const k = c % 4;
  const l = (32 + 2 * e + 2 * i - h - k) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451);
  const mes = Math.floor((h + l - 7 * m + 114) / 31);
  const diaMes = ((h + l - 7 * m + 114) % 31) + 1;
  return iso(dia(anio, mes, diaMes));
};

export interface Festivo {
  fecha: string;
  nombre: string;
}

export const festivosColombia = (anio: number): Festivo[] => {
  const p = new Date(`${pascua(anio)}T00:00:00Z`);
  const lista: [Date, string][] = [
    [dia(anio, 1, 1), 'Año Nuevo'],
    [alLunes(dia(anio, 1, 6)), 'Reyes Magos'],
    [alLunes(dia(anio, 3, 19)), 'San José'],
    [sumarDias(p, -3), 'Jueves Santo'],
    [sumarDias(p, -2), 'Viernes Santo'],
    [dia(anio, 5, 1), 'Día del Trabajo'],
    [sumarDias(p, 43), 'Ascensión del Señor'],
    [sumarDias(p, 64), 'Corpus Christi'],
    [sumarDias(p, 71), 'Sagrado Corazón'],
    [alLunes(dia(anio, 6, 29)), 'San Pedro y San Pablo'],
    [dia(anio, 7, 20), 'Día de la Independencia'],
    [dia(anio, 8, 7), 'Batalla de Boyacá'],
    [alLunes(dia(anio, 8, 15)), 'Asunción de la Virgen'],
    [alLunes(dia(anio, 10, 12)), 'Día de la Raza'],
    [alLunes(dia(anio, 11, 1)), 'Todos los Santos'],
    [alLunes(dia(anio, 11, 11)), 'Independencia de Cartagena'],
    [dia(anio, 12, 8), 'Inmaculada Concepción'],
    [dia(anio, 12, 25), 'Navidad'],
  ];
  return lista.map(([d, nombre]) => ({ fecha: iso(d), nombre })).sort((x, y) => x.fecha.localeCompare(y.fecha));
};
