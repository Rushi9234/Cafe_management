import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { DemoAdminClient } from '@/components/demo/DemoAdminClient';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Demo Admin | Alandi Cafes',
  robots: { index: false, follow: false },
};

export default function DemoAdminPage() {
  if (process.env.DEMO_ENABLED === 'false') {
    notFound();
  }
  return <DemoAdminClient />;
}
