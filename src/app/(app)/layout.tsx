import { AppShell } from "@/components/layout/app-shell";

export default function AuthenticatedLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  // Slot badge jumlah approval PENDING_APPROVAL; dihubungkan ke data HITL pada tahap F3.
  return <AppShell pendingApprovalsCount={0}>{children}</AppShell>;
}
