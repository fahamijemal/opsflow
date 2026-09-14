import { PortalAuthGate } from '@/components/shell/PortalAuthGate';

export default function PortalLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <PortalAuthGate>{children}</PortalAuthGate>;
}
