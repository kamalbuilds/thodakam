import type { Metadata } from 'next';
import { Results } from '@/components/results';

export const metadata: Metadata = { title: 'Results: Thoda Kam' };

export default function ResultsPage() {
  return <Results />;
}
