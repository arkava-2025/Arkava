'use client';

import Link from 'next/link';
import { useActionState, useState } from 'react';
import { Aviso, BotonPrimario, CampoSelect, CampoTexto, Seccion, claseBotonSecundario } from '@/components/panel/ui';
import { ETIQUETAS, TIPOS_CONTRATO, TIPOS_PAGO, type TipoPago } from '@/lib/empleados/tipos';
import { ETIQUETAS_PROYECTO, ROLES } from '@/lib/proyectos/tipos';
import { CamposCuenta, CamposTarifa } from '../campos-pago';
import { CamposPersonales } from '../campos-personales';
import type { EstadoFormulario } from '../estado-formulario';
import { crear } from './acciones';

export const FormularioNuevo = ({ hoy, obras }: { hoy: string; obras: { id: string; nombre: string }[] }) => {
  const [estado, accion] = useActionState<EstadoFormulario, FormData>(crear, {});
  const v = estado.valores;
  const e = estado.errores;
  const [tipoPago, setTipoPago] = useState<TipoPago>((v?.tipo_pago as TipoPago) ?? 'dia');

  return (
    <form action={accion} className="flex flex-col gap-5">
      <Seccion titulo="Datos personales">
        <CamposPersonales valores={v} errores={e} />
      </Seccion>

      <Seccion titulo="Pago y contrato">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <CampoSelect
            etiqueta="Tipo de pago"
            name="tipo_pago"
            opciones={TIPOS_PAGO.map((t) => [t, ETIQUETAS[t]])}
            value={tipoPago}
            onChange={(ev) => setTipoPago(ev.target.value as TipoPago)}
            error={e?.tipo_pago}
          />
          <CampoSelect
            etiqueta="Tipo de contrato"
            name="contrato_tipo"
            opciones={TIPOS_CONTRATO.map((t) => [t, ETIQUETAS[t]])}
            defaultValue={v?.contrato_tipo ?? 'obra_labor'}
            error={e?.contrato_tipo}
          />
          <CampoTexto
            etiqueta="Inicio del contrato"
            name="contrato_fecha_inicio"
            type="date"
            defaultValue={v?.contrato_fecha_inicio ?? hoy}
            error={e?.contrato_fecha_inicio}
            required
          />
          <CampoTexto
            etiqueta="Fin del contrato"
            name="contrato_fecha_fin"
            type="date"
            defaultValue={v?.contrato_fecha_fin}
            error={e?.contrato_fecha_fin}
            ayuda="Opcional (obra o labor suele no tenerlo)"
          />
        </div>
      </Seccion>

      <Seccion
        titulo="Obra"
        descripcion="La tablet de la obra solo muestra a los asignados. Si no eliges obra, queda sin asignar y se asigna después desde su ficha."
      >
        <div className="grid gap-4 sm:grid-cols-3">
          <CampoSelect
            etiqueta="Obra"
            name="proyecto_id"
            vacio="Sin asignar por ahora"
            opciones={obras.map((o) => [o.id, o.nombre])}
            defaultValue={v?.proyecto_id ?? ''}
            error={e?.proyecto_id}
          />
          <CampoTexto etiqueta="Desde" name="desde_obra" type="date" defaultValue={v?.desde_obra ?? hoy} error={e?.desde_obra} />
          <CampoSelect
            etiqueta="Rol en la obra"
            name="rol"
            opciones={ROLES.map((r) => [r, ETIQUETAS_PROYECTO[r]])}
            defaultValue={v?.rol ?? 'trabajador'}
            error={e?.rol}
          />
        </div>
      </Seccion>

      <Seccion titulo="Tarifa" descripcion="Arranca con el contrato. Los recargos vacíos se calcularán por ley en la nómina.">
        <CamposTarifa tipoPago={tipoPago} valores={v} errores={e} />
      </Seccion>

      <Seccion titulo="Cuenta de pago" descripcion="Opcional; se puede agregar después.">
        <CamposCuenta valores={v} errores={e} />
      </Seccion>

      {estado.error ? <Aviso>{estado.error}</Aviso> : null}
      {e ? <Aviso>Revisa los campos marcados.</Aviso> : null}

      <div className="flex gap-3">
        <BotonPrimario pendiente="Creando…">Crear empleado</BotonPrimario>
        <Link href="/empleados" className={claseBotonSecundario}>
          Cancelar
        </Link>
      </div>
    </form>
  );
};
