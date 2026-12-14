import DashboardLayout from "@/components/layout/DashboardLayout";
import AuthGate from "@/features/auth/components/AuthGate";

export default function DashboardGroupLayout({ children }: { children: React.ReactNode }) {
  return (
    <AuthGate>
      <DashboardLayout>{children}</DashboardLayout>
    </AuthGate>
  );
}
