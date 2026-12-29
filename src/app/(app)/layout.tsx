import { HistoryProvider } from '@/components/history';
import { Shell } from '@/components/shell';

export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <HistoryProvider>
      <Shell>{children}</Shell>
    </HistoryProvider>
  );
}
