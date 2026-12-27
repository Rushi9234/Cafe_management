import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { DemoGuestClient } from '@/components/demo/DemoGuestClient';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Demo Cafe | Alandi Cafes',
  robots: { index: false, follow: false },
};

export default function DemoPage() {
  if (process.env.DEMO_ENABLED === 'false') {
    notFound();
  }
  return <DemoGuestClient />;
}
