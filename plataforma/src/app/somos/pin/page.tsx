import { redirect } from 'next/navigation';

/** El PIN ya no se cambia: siempre son los últimos 4 de la cédula. */
export default function PinSomos() {
  redirect('/');
}
