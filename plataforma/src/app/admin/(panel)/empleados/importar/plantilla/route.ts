import { requireAdmin } from '@/lib/guardias';
import { escribirXlsx } from '@/lib/empleados/xlsx';

const ENCABEZADO = [
  'Cédula',
  'Nombres',
  'Apellidos',
  'Teléfono',
  'Correo',
  'Cargo',
  'Fecha ingreso',
  'Tipo pago',
  'Tarifa diaria',
  'Tipo contrato',
  'Inicio contrato',
  'Fin contrato',
  'Banco',
  'Tipo cuenta',
  'Número cuenta',
  'Obra',
  'Rol',
];
const EJEMPLO = ['999000001', 'Nombre de ejemplo', 'Apellidos de ejemplo', '3000000000', '', 'Oficial', '01/02/2027', 'Día', '80.000', 'Obra labor', '01/02/2027', '', 'Bancolombia', 'Ahorros', '00000000000', '', 'Trabajador'];
// Cédula, teléfono y número de cuenta en formato Texto: Excel no les quita ceros ni los pasa a 1,23E+11.
const TEXTO = new Set([0, 3, 14]);
const ANCHOS = [14, 20, 20, 13, 24, 14, 13, 11, 13, 22, 14, 13, 13, 12, 16, 22, 12];

export const GET = async () => {
  await requireAdmin();
  const archivo = escribirXlsx('Empleados', [ENCABEZADO, EJEMPLO], TEXTO, ANCHOS);
  return new Response(archivo.buffer as ArrayBuffer, {
    headers: {
      'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      'Content-Disposition': 'attachment; filename="plantilla-empleados-arkava.xlsx"',
      'Cache-Control': 'no-store',
    },
  });
};
