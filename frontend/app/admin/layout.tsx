import "./admin-ui.css";

import type { Metadata } from "next";

export const metadata: Metadata = {
  robots: {
    index: false,
    follow: false,
  },
};

import { Suspense } from "react";

import { SidebarInset, SidebarProvider } from "@/components/ui/sidebar";
import { AppSidebar } from "@/components/admin/app-sidebar";
import { AdminHeader } from "@/components/admin/admin-header";
import AdminAuthGuard from "@/components/admin/admin-auth-guard";

export default function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <AdminAuthGuard>
    <SidebarProvider
      style={
        {
          "--sidebar-width": "248px",
          "--sidebar-width-icon": "56px",
        } as React.CSSProperties
      }
    >
      <Suspense fallback={null}>
        <AppSidebar />
      </Suspense>

      <SidebarInset className="surely-admin-shell min-w-0 bg-white">
        <Suspense fallback={null}>
          <AdminHeader />
        </Suspense>

        <main className="flex-1 p-5 md:p-8">{children}</main>
      </SidebarInset>
    </SidebarProvider>
    </AdminAuthGuard>
  );
}
