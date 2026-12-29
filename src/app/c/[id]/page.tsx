import type { Metadata } from 'next';
import { CallScreen } from '@/components/call-screen';

export const metadata: Metadata = { title: 'A customer is calling', robots: { index: false } };

export default async function CallPage({ params }: { params: Promise<{ id: string }> }) {
  return <CallScreen id={(await params).id} />;
}
