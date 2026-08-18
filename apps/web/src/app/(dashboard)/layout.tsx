import type { ReactNode } from 'react';
import { DashboardAuthGate } from '@/components/shell/DashboardAuthGate';

export default function DashboardLayout({ children }: { children: ReactNode }) {
  return <DashboardAuthGate>{children}</DashboardAuthGate>;
}
