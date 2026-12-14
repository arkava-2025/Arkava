/** A dónde mandar a quien entra a Somos Arkava (null = puede seguir). */
export const destinoSomos = (
  empleado: { pin_temporal: boolean } | null,
  opciones: { permitirTemporal: boolean },
): '/login' | '/pin' | null => {
  if (!empleado) return '/login';
  // Con el PIN temporal que entregó admin solo se puede elegir uno propio.
  if (empleado.pin_temporal && !opciones.permitirTemporal) return '/pin';
  return null;
};
