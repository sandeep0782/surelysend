import { Suspense, type ReactNode } from "react";
import OrganizationDashboardShell from "./organization-dashboard-shell";

export default function Layout({ children }: { children: ReactNode }) {
  return (
    <Suspense fallback={<div className="p-6 text-sm text-slate-500">Loading organization…</div>}>
      <OrganizationDashboardShell>{children}</OrganizationDashboardShell>
    </Suspense>
  );
}
