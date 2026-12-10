import type { ReactNode } from 'react';
import { requireDispositivo } from '@/lib/guardias';

export default async function LayoutTablet({ children }: { children: ReactNode }) {
  await requireDispositivo();
  return <div className="min-h-dvh bg-neutral-50 p-6">{children}</div>;
}
