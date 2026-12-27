import "../admin/admin-ui.css";
import type { Metadata } from "next";
import OrganizationAuthGuard from "@/components/organization/organization-auth-guard";
import WorkspaceShell from "@/components/organization/workspace-shell";
export const metadata: Metadata = { robots: { index: false, follow: false } };
export default function DashboardLayout({children}:{children:React.ReactNode}) {
  return <OrganizationAuthGuard><WorkspaceShell>{children}</WorkspaceShell></OrganizationAuthGuard>;
}
