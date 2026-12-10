'use client';

import { CampoTexto } from '@/components/panel/ui';

type V = Record<string, string> | undefined;

export const CamposPersonales = ({ valores, errores }: { valores: V; errores: V }) => (
  <div className="grid gap-4 sm:grid-cols-2">
    <CampoTexto etiqueta="Nombres" name="nombres" defaultValue={valores?.nombres} error={errores?.nombres} required />
    <CampoTexto etiqueta="Apellidos" name="apellidos" defaultValue={valores?.apellidos} error={errores?.apellidos} required />
    <CampoTexto etiqueta="Cédula" name="documento" inputMode="numeric" defaultValue={valores?.documento} error={errores?.documento} required />
    <CampoTexto etiqueta="Cargo" name="cargo" placeholder="Oficial, ayudante, pintor…" defaultValue={valores?.cargo} error={errores?.cargo} />
    <CampoTexto etiqueta="Celular" name="telefono" type="tel" defaultValue={valores?.telefono} error={errores?.telefono} />
    <CampoTexto etiqueta="Correo" name="email" type="email" defaultValue={valores?.email} error={errores?.email} />
    <CampoTexto etiqueta="Fecha de ingreso" name="fecha_ingreso" type="date" defaultValue={valores?.fecha_ingreso} error={errores?.fecha_ingreso} />
  </div>
);
