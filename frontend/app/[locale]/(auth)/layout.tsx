import LocaleSwitcher from "@/components/layout/LocaleSwitcher";

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <main className="bg-background relative flex min-h-svh items-center justify-center p-4">
      {/* Staff can pick their language before signing in. */}
      <div className="absolute top-4 right-4">
        <LocaleSwitcher />
      </div>
      {children}
    </main>
  );
}
