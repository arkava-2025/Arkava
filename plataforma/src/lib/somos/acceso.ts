/** A dónde mandar a quien entra a Somos Arkava (null = puede seguir). */
export const destinoSomos = (empleado: object | null): '/login' | null => (empleado ? null : '/login');
