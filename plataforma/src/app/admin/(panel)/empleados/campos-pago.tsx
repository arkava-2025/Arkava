'use client';

import { CampoSelect, CampoTexto } from '@/components/panel/ui';
import { BANCOS, ETIQUETAS, TIPOS_CUENTA, type TipoPago } from '@/lib/empleados/tipos';

type V = Record<string, string> | undefined;
type E = Record<string, string> | undefined;

/** Campos de tarifa. Destajo no exige la diaria; los recargos vacíos se calculan por ley en la nómina. */
export const CamposTarifa = ({ tipoPago, valores, errores, conFecha }: { tipoPago: TipoPago; valores: V; errores: E; conFecha?: boolean }) => (
  <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
    {conFecha ? (
      <CampoTexto
        etiqueta="Vigente desde"
        name="tarifa_vigente_desde"
        type="date"
        defaultValue={valores?.tarifa_vigente_desde}
        error={errores?.tarifa_vigente_desde}
        required
      />
    ) : null}
    <CampoTexto
      etiqueta={tipoPago === 'destajo' ? 'Tarifa diaria (opcional)' : 'Tarifa diaria'}
      name="tarifa_diaria"
      inputMode="numeric"
      placeholder="Ej. 80.000"
      defaultValue={valores?.tarifa_diaria}
      error={errores?.tarifa_diaria}
      required={tipoPago !== 'destajo'}
    />
    <CampoTexto etiqueta="Hora extra" name="tarifa_hora_extra" inputMode="numeric" placeholder="Por ley si se deja vacío" defaultValue={valores?.tarifa_hora_extra} error={errores?.tarifa_hora_extra} />
    <CampoTexto etiqueta="Dominical" name="tarifa_dominical" inputMode="numeric" placeholder="Por ley si se deja vacío" defaultValue={valores?.tarifa_dominical} error={errores?.tarifa_dominical} />
    <CampoTexto etiqueta="Festivo" name="tarifa_festivo" inputMode="numeric" placeholder="Por ley si se deja vacío" defaultValue={valores?.tarifa_festivo} error={errores?.tarifa_festivo} />
    <CampoTexto
      etiqueta="Auxilio de transporte por día"
      name="tarifa_auxilio_transporte_dia"
      inputMode="numeric"
      placeholder="Opcional"
      defaultValue={valores?.tarifa_auxilio_transporte_dia}
      error={errores?.tarifa_auxilio_transporte_dia}
    />
  </div>
);

export const CamposCuenta = ({ valores, errores }: { valores: V; errores: E }) => (
  <div className="grid gap-4 sm:grid-cols-3">
    <CampoSelect
      etiqueta="Banco"
      name="cuenta_banco"
      vacio="Elige…"
      opciones={BANCOS.map((b) => [b, ETIQUETAS[b]])}
      defaultValue={valores?.cuenta_banco ?? ''}
      error={errores?.cuenta_banco}
    />
    <CampoSelect
      etiqueta="Tipo de cuenta"
      name="cuenta_tipo"
      vacio="Elige…"
      opciones={TIPOS_CUENTA.map((t) => [t, ETIQUETAS[t]])}
      defaultValue={valores?.cuenta_tipo ?? ''}
      error={errores?.cuenta_tipo}
    />
    <CampoTexto
      etiqueta="Número"
      name="cuenta_numero"
      inputMode="numeric"
      autoComplete="off"
      defaultValue={valores?.cuenta_numero}
      error={errores?.cuenta_numero}
      ayuda="Siempre a nombre del empleado. En Nequi, el celular."
    />
  </div>
);
