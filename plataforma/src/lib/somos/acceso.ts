/** A dónde mandar a quien entra a Somos Arkava (null = puede seguir). */
export const destinoSomos = (empleado: { pin_temporal: boolean } | null): '/login' | null => (empleado ? null : '/login');
