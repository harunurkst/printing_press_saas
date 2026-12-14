import AuthGate from "@/features/auth/components/AuthGate";

/** Signed-in pages without the dashboard chrome (sidebar/header), for printing. */
export default function PrintLayout({ children }: { children: React.ReactNode }) {
  return <AuthGate>{children}</AuthGate>;
}
