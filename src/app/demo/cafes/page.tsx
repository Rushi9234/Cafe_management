import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { DemoPickerClient } from '@/components/demo/DemoPickerClient';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Demo Cafes | Alandi Cafes',
  robots: { index: false, follow: false },
};

export default function DemoCafesPage() {
  if (process.env.DEMO_ENABLED !== 'true') {
    notFound();
  }
  return <DemoPickerClient />;
}
