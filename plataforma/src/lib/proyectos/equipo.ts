/** Una asignación aplica entre desde y hasta, ambos incluidos; sin hasta, sigue abierta. */
export const vigenteEn = (a: { desde: string; hasta: string | null }, fecha: string): boolean =>
  a.desde <= fecha && (a.hasta === null || a.hasta >= fecha);

/** Equipo de una obra en una fecha: el encargado primero y luego por nombre. */
export const equipoEnFecha = <T extends { desde: string; hasta: string | null; rol: string; nombre: string }>(
  asignaciones: readonly T[],
  fecha: string,
): T[] =>
  asignaciones
    .filter((a) => vigenteEn(a, fecha))
    .sort((a, b) => (a.rol === b.rol ? a.nombre.localeCompare(b.nombre, 'es') : a.rol === 'encargado' ? -1 : 1));
