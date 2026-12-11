import type { Metadata, Viewport } from 'next';
import type { ReactNode } from 'react';
import { requireDispositivo } from '@/lib/guardias';

export const metadata: Metadata = {
  title: 'Arkava Obra',
  manifest: '/manifest.webmanifest',
  appleWebApp: { capable: true, title: 'Arkava Obra', statusBarStyle: 'default' },
};

export const viewport: Viewport = { themeColor: '#2E483E' };

export default async function LayoutTablet({ children }: { children: ReactNode }) {
  await requireDispositivo();
  return children;
}
